#!/usr/bin/env python3
"""reelkit: script -> voice-over -> word timings -> Remotion motion graphics -> MP4.

All heavy work (TTS, Whisper, npm, Remotion) runs on Google Colab through the `colab` CLI;
this machine only edits files and orchestrates. See PLAYBOOK.md for the full workflow.

  rk new <slug> [--brand B] [--title T]   scaffold projects/<slug>
  rk voice <slug> [--voice V]             TTS (Kokoro) -> voice/vo.wav, voice/voice_timing.json
  rk words <slug>                         Whisper word timings -> voice/words.json, voice/word_timings.txt
  rk sync <slug>                          (local) generate timing/keys/brand code, assemble build/remotion
  rk stills <slug> <sec>... [--safe]      render review stills on Colab -> build/review/sheet*.jpg
  rk render <slug> [--detach]             full render on Colab -> build/out/<slug>.mp4
  rk jobs [--kill] | rk log <job> | rk status | rk down [--all]

Global: --session NAME (default $RK_SESSION or "reelkit"), --gpu T4 (only when creating a session).
Env: RK_COLAB_AUTH=adc|oauth2 passes --auth to every colab call (default: the CLI's own default).
"""
import argparse, base64, hashlib, io, json, os, re, shutil, struct, subprocess, sys, tarfile, time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TEMPLATE, BRANDS, PROJECTS, REMOTE = ROOT / "template", ROOT / "brands", ROOT / "projects", ROOT / "tools" / "remote"
CACHE = ROOT / ".rk-cache"  # per-session upload bookkeeping (gitignored)
RK = "/content/rk"

ARGS = None


def say(*a):
    print("[rk]", *a, flush=True)


def die(msg):
    print(f"[rk] ERROR: {msg}", file=sys.stderr, flush=True)
    sys.exit(1)


# ---------------------------------------------------------------- colab CLI wrapper

def colab(*args, timeout=120, tries=4, check=True):
    """Run a colab CLI command, retrying transient network failures (the VPS<->Colab link drops now and then)."""
    auth = ["--auth", os.environ["RK_COLAB_AUTH"]] if os.environ.get("RK_COLAB_AUTH") else []  # oauth2 | adc
    cmd = ["colab", *auth, *args]
    if args and args[0] not in ("sessions", "new"):
        cmd[2 + len(auth):2 + len(auth)] = ["-s", ARGS.session]
    out = ""
    for i in range(tries):
        try:
            p = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)
            out = p.stdout + p.stderr
            # ignore job log text (it can contain anything) when looking for transport errors
            meta = re.sub(r"RK_TAIL_BEGIN.*RK_TAIL_END", "", out, flags=re.S)
            transient = re.search(r"Network is unreachable|Connection (was )?(lost|reset|refused)|Temporary failure in name", meta)
            if p.returncode == 0 and not transient:
                return out
        except subprocess.TimeoutExpired:
            out = f"timeout after {timeout}s"
        if i < tries - 1:
            time.sleep(5 * (i + 1))
    if check:
        die(f"colab {' '.join(args[:2])} failed: {out.strip()[-600:]}")
    return out


def sessions():
    out = colab("sessions", check=False)
    return {k: v for k, v in re.findall(r"^\[([^\]]+)\]\s+(\S+)", out, re.M) if k != "colab"}  # "[colab] ..." lines are CLI messages


def ensure_session():
    s = sessions()
    if ARGS.session not in s:
        say(f"creating Colab session '{ARGS.session}'" + (f" with GPU {ARGS.gpu}" if ARGS.gpu else " (CPU)"))
        extra = ["--gpu", ARGS.gpu] if ARGS.gpu else []
        colab("new", "-s", ARGS.session, *extra, timeout=600, tries=2)
        s = sessions()
        if ARGS.session not in s:
            die("session did not come up; check `colab sessions`")
    sid = s[ARGS.session]
    push_tools(sid)
    return sid


def cache(sid):
    CACHE.mkdir(exist_ok=True)
    p = CACHE / f"{sid}.json"
    return p, (json.loads(p.read_text()) if p.exists() else {})


def remember(sid, key, value):
    p, d = cache(sid)
    d[key] = value
    p.write_text(json.dumps(d, indent=1))


def upload(local, remote):
    colab("upload", str(local), remote, timeout=600)


def download(remote, local):
    Path(local).parent.mkdir(parents=True, exist_ok=True)
    colab("download", remote, str(local), timeout=600)
    if not Path(local).exists():
        die(f"download of {remote} produced no file")


def targz(files, arc_root=None):
    """files: list of (path, arcname). Returns bytes."""
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode="w:gz") as t:
        for p, arc in files:
            t.add(p, arcname=arc)
    return buf.getvalue()


def push_bytes(sid, data, remote, key=None):
    """Upload bytes; with `key`, skip when the same content was already uploaded to this session."""
    h = hashlib.md5(data).hexdigest()
    if key and cache(sid)[1].get(key) == h:
        return False
    tmp = CACHE / "upload.tmp"
    CACHE.mkdir(exist_ok=True)
    tmp.write_bytes(data)
    upload(tmp, remote)
    tmp.unlink()
    if key:
        remember(sid, key, h)
    return True


def push_tools(sid):
    data = targz([(p, p.name) for p in sorted(REMOTE.glob("*.py"))])
    if push_bytes(sid, data, f"/content/rk_tools.tgz", key="tools"):
        rexec("import os,tarfile; os.makedirs('/content/rk/tools',exist_ok=True); tarfile.open('/content/rk_tools.tgz').extractall('/content/rk/tools'); print('ok')")


def rexec(code=None, file=None, env=None):
    """Execute python on the Colab kernel (short calls only; long work goes through job())."""
    args = ["exec"]
    if code is not None:
        CACHE.mkdir(exist_ok=True)
        file = CACHE / "exec.py"
        file.write_text(code)
    args += ["-f", str(file)]
    for k, v in (env or {}).items():
        args += ["--env", f"{k}={v}"]
    return colab(*args, timeout=90)


def tail(job, n=1500):
    out = rexec(file=REMOTE / "tail.py", env={"RK_JOB": job, "RK_N": n})
    m = re.search(r"RK_TAIL_BEGIN\n(.*)RK_TAIL_END", out, re.S)
    return m.group(1) if m else ""


def job(name, cmd, progress=r".+", poll=10, detach=False):
    """Start `cmd` detached on Colab and (unless detach) poll its log until RK_EXIT. Re-attaches if already running."""
    b64 = base64.b64encode(cmd.encode()).decode()  # survives --env quoting and newlines
    out = rexec(file=REMOTE / "job.py", env={"RK_JOB": name, "RK_CMD_B64": b64})
    if "RK_BUSY" in out:
        say(f"job '{name}' is already running, attaching to it")
    elif "RK_STARTED" not in out:
        die(f"could not start job {name}: {out[-400:]}")
    if detach:
        say(f"job '{name}' started; follow with `rk log {name}`")
        return None
    return wait(name, progress, poll)


def wait(name, progress=r".+", poll=10):
    last, t0 = None, time.time()
    while True:
        txt = tail(name, 3000)
        m = re.search(r"RK_EXIT=(\d+)", txt)
        lines = [l for l in txt.splitlines() if l.strip() and re.search(progress, l) and not l.startswith("RK_EXIT")]
        if lines and lines[-1] != last:
            last = lines[-1]
            say(f"{name} [{int(time.time() - t0)}s] {last.strip()[:160]}")
        if m:
            rc = int(m.group(1))
            if rc != 0:
                print(txt[-2500:])
                die(f"job '{name}' failed (exit {rc}); full log: rk log {name}")
            return txt
        time.sleep(poll)


# remote setup steps; each is idempotent via a marker file
SETUP = {
    "node": f"""[ -f {RK}/.node_ok ] && exit 0
which node && node -v || (curl -fsSL https://deb.nodesource.com/setup_20.x | bash - && apt-get install -y nodejs)
apt-get install -y -qq libnss3 libatk1.0-0t64 libatk-bridge2.0-0t64 libcups2t64 libdrm2 libxcomposite1 libxdamage1 libxrandr2 libgbm1 libasound2t64 libpango-1.0-0 libcairo2 libxkbcommon0
node -v && touch {RK}/.node_ok""",
    "tts": f"""[ -f {RK}/.tts_ok ] && exit 0
pip install -q --no-deps kokoro misaki soundfile
pip install -q num2words spacy phonemizer-fork espeakng-loader addict regex loguru huggingface_hub transformers soundfile
python3 -c 'from kokoro import KPipeline; print("kokoro ok")' && touch {RK}/.tts_ok""",
    "whisper": f"""[ -f {RK}/.whisper_ok ] && exit 0
pip install -q faster-whisper soundfile && python3 -c 'import faster_whisper; print("whisper ok")' && touch {RK}/.whisper_ok""",
}


def setup(step):
    job(f"setup-{step}", SETUP[step], progress=r"ok$|node|v\d+|ERROR|error")


# ---------------------------------------------------------------- project files

def proj(slug):
    d = PROJECTS / slug
    if not (d / "script.json").exists():
        die(f"no project at {d} (create one with `rk new {slug}`)")
    return d, json.loads((d / "script.json").read_text())


def brand(name):
    d = BRANDS / name
    if not (d / "brand.json").exists():
        die(f"no brand at {d}")
    return d, json.loads((d / "brand.json").read_text())


def norm(w):
    return re.sub(r"[^a-z0-9']", "", w.lower())


def find_phrase(words, phrase, after=0.0):
    ps = [norm(x) for x in phrase.split() if norm(x)]
    for i, w in enumerate(words):
        if w["start"] < after - 0.01:
            continue
        if all(i + k < len(words) and norm(words[i + k]["word"]) == p for k, p in enumerate(ps)):
            return w["start"]
    return None


def scene_of(t, starts):
    return max(i for i, s in enumerate(starts) if t >= s - 0.01) + 1


def write_word_doc(d, timing, words):
    starts = [s["start"] for s in timing["scenes"]]
    out = [f"WORD TIMING — vo.wav, voice {timing.get('voice', '?')} (total {timing['total']:.2f}s)", ""]
    cur = None
    for w in words:
        sc = scene_of(w["start"], starts)
        if sc != cur:
            s = timing["scenes"][sc - 1]
            out += ["", f"== Scene {sc}  [{s['start']:.2f} – {s['start'] + s['duration']:.2f}]"]
            cur = sc
        out.append(f"{w['start']:8.2f} {w['end']:8.2f}  {w['word']}")
    (d / "voice" / "word_timings.txt").write_text("\n".join(out) + "\n")


# ---------------------------------------------------------------- commands

def cmd_new(a):
    d = PROJECTS / a.slug
    if d.exists():
        die(f"{d} already exists")
    brand(a.brand)
    (d / "scenes").mkdir(parents=True)
    (d / "assets").mkdir()
    (d / "voice").mkdir()
    script = {
        "title": a.title or a.slug,
        "brand": a.brand,
        "voice": {"name": "af_heart", "speed": 1.0, "gap": 0.6, "tail_pad": 1.5},
        "max_seconds": 180,
        "outro": {"seconds": 3.0},
        "scenes": [
            {"text": "Hook sentence that stops the scroll. Then the problem in one line.", "keys": ["stops the scroll"]},
            {"text": "The idea, explained simply, with one concrete example.", "keys": ["one concrete example"]},
        ],
    }
    (d / "script.json").write_text(json.dumps(script, indent=1, ensure_ascii=False) + "\n")
    for p in (TEMPLATE / "example-scenes").glob("*.tsx"):
        shutil.copy(p, d / "scenes" / p.name)
    say(f"created {d}. Next: write script.json, then `rk voice {a.slug}` and `rk words {a.slug}`")


def cmd_voice(a):
    d, s = proj(a.slug)
    ensure_session()
    setup("tts")
    w = f"{RK}/work/{a.slug}"
    rexec(f"import os; os.makedirs('{w}', exist_ok=True); print('ok')")
    upload(d / "script.json", f"{w}/script.json")
    voice = a.voice or s.get("voice", {}).get("name", "af_heart")
    job(f"voice-{a.slug}", f"cd {w} && python3 {RK}/tools/tts.py script.json voice {voice}", progress=r"scene|TOTAL|Error")
    for f in ("voice_timing.json", "vo.wav"):
        download(f"{w}/voice/{f}", d / "voice" / f)
    t = json.loads((d / "voice" / "voice_timing.json").read_text())
    say(f"voice-over {t['total']:.1f}s (speech {t['speech_end']:.1f}s), max {s.get('max_seconds', 180)}s. Next: rk words {a.slug}")
    if t["speech_end"] > s.get("max_seconds", 180):
        say("WARNING: speech is longer than max_seconds; shorten the script")


def cmd_words(a):
    d, s = proj(a.slug)
    vo = d / "voice" / "vo.wav"
    if not vo.exists():
        die(f"no {vo}; run `rk voice {a.slug}` first")
    sid = ensure_session()
    setup("whisper")
    w = f"{RK}/work/{a.slug}"
    rexec(f"import os; os.makedirs('{w}/voice', exist_ok=True); print('ok')")
    push_bytes(sid, vo.read_bytes(), f"{w}/voice/vo.wav", key=f"vo:{a.slug}")
    job(f"words-{a.slug}", f"cd {w} && python3 {RK}/tools/words.py voice/vo.wav voice/words.json", progress=r"WORDS|Error|Downloading")
    download(f"{w}/voice/words.json", d / "voice" / "words.json")
    timing = json.loads((d / "voice" / "voice_timing.json").read_text())
    data = json.loads((d / "voice" / "words.json").read_text())
    starts = [x["start"] for x in timing["scenes"]]
    for x in data["words"]:
        x["scene"] = scene_of(x["start"], starts)
    (d / "voice" / "words.json").write_text(json.dumps(data, indent=1))
    write_word_doc(d, timing, data["words"])
    say(f"{len(data['words'])} words -> voice/word_timings.txt. Next: write scenes, then `rk sync {a.slug}`")


def ts_json(v):
    return json.dumps(v, ensure_ascii=False)


def cmd_sync(a, quiet=False):
    d, s = proj(a.slug)
    bd, b = brand(s.get("brand", "beetlecode"))
    build, vd = d / "build", d / "voice"
    for f in ("voice_timing.json", "words.json"):
        if not (vd / f).exists():
            die(f"missing voice/{f}; run `rk voice` and `rk words` first")
    timing = json.loads((vd / "voice_timing.json").read_text())
    words = json.loads((vd / "words.json").read_text())["words"]
    starts = [x["start"] for x in timing["scenes"]]
    if len(starts) != len(s["scenes"]):
        die(f"script.json has {len(s['scenes'])} scenes but the voice-over has {len(starts)}; re-run `rk voice`")
    # outro: the centered logo takes over at a spoken phrase, a fixed time, or right after the
    # speech ends, and holds for outro.seconds; the video is cut at max_seconds
    o = s.get("outro", {})
    at = o.get("at")
    if isinstance(at, dict):
        t = find_phrase(words, at["say"], starts[-1])
        if t is None:
            die(f"outro phrase not found in the voice-over: {at['say']!r}")
        logo_at = t + at.get("offset", 0)
    elif at is not None:
        logo_at = float(at)
    else:
        logo_at = timing["speech_end"] + 0.3
    total = round(min(float(s.get("max_seconds", 180)), max(timing["total"], logo_at + o.get("seconds", 3.0))), 2)

    # key phrases -> times
    keys, bad = [], []
    for i, sc in enumerate(s["scenes"]):
        after = starts[i]
        for k in (sc.get("keys", []) if isinstance(sc, dict) else []):
            k = {"show": k} if isinstance(k, str) else k
            if "at" in k:
                t = float(k["at"])
            else:
                t = find_phrase(words, k.get("say", k["show"]), after)
                if t is None:
                    bad.append(f"scene {i + 1}: {k.get('say', k['show'])!r}")
                    continue
                after = t
            keys.append((round(t + k.get("offset", 0), 2), k["show"]))
    if bad:
        die("key phrases not found in the spoken words (use {\"show\": ..., \"say\": <exact spoken words>} or \"at\"):\n  "
            + "\n  ".join(bad) + "\n  see voice/word_timings.txt")
    keys.sort()

    # assemble build/remotion = engine template + brand + project scenes + generated code
    r = build / "remotion"
    r.mkdir(parents=True, exist_ok=True)
    if r.exists():
        for p in r.iterdir():
            if p.name not in ("node_modules", "out", "stills"):
                shutil.rmtree(p) if p.is_dir() else p.unlink()
    for p in TEMPLATE.iterdir():
        if p.name == "example-scenes":
            continue
        (shutil.copytree if p.is_dir() else shutil.copy)(p, r / p.name)
    shutil.copytree(d / "scenes", r / "src" / "scenes", dirs_exist_ok=True)
    pub = r / "public"
    pub.mkdir(exist_ok=True)
    shutil.copy(vd / "vo.wav", pub / "vo.wav")
    shutil.copy(bd / b.get("logo", "logo.svg"), pub / "logo.svg")
    if (d / "assets").exists():
        shutil.copytree(d / "assets", pub, dirs_exist_ok=True)

    g = r / "src" / "gen"
    g.mkdir(parents=True, exist_ok=True)
    head = "// generated by `rk sync`; do not edit\n"
    f = b["fonts"]
    mod = lambda fam: "@remotion/google-fonts/" + fam["family"].replace(" ", "")
    (g / "brand.ts").write_text(head +
        f"import {{loadFont as loadHand}} from '{mod(f['hand'])}';\n"
        f"import {{loadFont as loadUi}} from '{mod(f['ui'])}';\n\n"
        f"export const BRAND = {ts_json(b)} as const;\n"
        f"export const HAND = loadHand('normal', {{weights: {ts_json(f['hand']['weights'])}, subsets: ['latin']}}).fontFamily;\n"
        f"export const UI = loadUi('normal', {{weights: {ts_json(f['ui']['weights'])}, subsets: ['latin']}}).fontFamily;\n")
    (g / "timing.ts").write_text(head +
        f"export const SCENE_STARTS = {ts_json(starts)};\n"
        f"export const TOTAL = {total};\n"
        f"export const LOGO_AT = {round(logo_at, 2)};\n")
    (g / "keys.ts").write_text(head + "export const KEYS: [number, string][] = [\n"
        + "".join(f"  [{t}, {ts_json(x)}],\n" for t, x in keys) + "];\n")
    (g / "words.ts").write_text(head + "// [start, end, word]\nexport const WORDS: [number, number, string][] = "
        + ts_json([[w["start"], w["end"], w["word"]] for w in words]) + ";\n")
    scenes = sorted((p for p in (r / "src" / "scenes").glob("S*.tsx") if re.fullmatch(r"S\d+", p.stem)), key=lambda p: int(p.stem[1:]))
    if len(scenes) != len(starts):
        die(f"{len(scenes)} scene files (scenes/S1.tsx..) but {len(starts)} script scenes")
    (g / "scenes.ts").write_text(head + "".join(f"import {{{p.stem}}} from '../scenes/{p.stem}';\n" for p in scenes)
        + f"\nexport const SCENES = [{', '.join(p.stem for p in scenes)}];\n")
    if not quiet:
        say(f"total {total:.2f}s · logo at {logo_at:.2f}s · scenes at {starts}")
        for t, x in keys:
            say(f"  key {t:7.2f}  {x}")
    return r


def prep_remote(a, sid, r):
    """Upload the assembled project and make it runnable on Colab. Returns the remote dir."""
    w = f"{RK}/work/{a.slug}/remotion"
    code = targz([(p, p.relative_to(r).as_posix()) for p in sorted(r.rglob("*"))
                  if p.is_file() and not any(x in p.relative_to(r).parts for x in ("public", "node_modules", "out", "stills"))])
    assets = targz([(p, p.relative_to(r).as_posix()) for p in sorted((r / "public").rglob("*")) if p.is_file()])
    rexec(f"import os; os.makedirs('{w}', exist_ok=True); print('ok')")
    push_bytes(sid, code, f"{RK}/work/{a.slug}/code.tgz")
    new_assets = push_bytes(sid, assets, f"{RK}/work/{a.slug}/assets.tgz", key=f"assets:{a.slug}")
    say("uploaded code" + (" + assets" if new_assets else " (assets unchanged)"))
    # node_modules are shared between projects with the same package.json
    return w, f"""set -e
cd {w} && rm -rf src && tar xzf ../code.tgz && tar xzf ../assets.tgz
H=$(md5sum package.json | cut -c1-12); NM={RK}/nm/$H
if [ ! -d $NM/node_modules ]; then mkdir -p $NM && cp package.json $NM/ && (cd $NM && npm install --no-audit --no-fund 2>&1 | tail -3); fi
ln -sfn $NM/node_modules node_modules
npx tsc -p . && echo TSC_OK"""


def cmd_stills(a):
    d, s = proj(a.slug)
    r = cmd_sync(a, quiet=True)
    sid = ensure_session()
    setup("node")
    w, prep = prep_remote(a, sid, r)
    times = " ".join(str(float(x)) for x in a.times)
    env = f"COMP={'ReelSafe' if a.safe else 'Reel'} SCALE={a.scale}"
    out = job(f"stills-{a.slug}", f"{prep}\nrm -f sheet*.jpg\n{env} node stills.mjs {times}\npython3 {RK}/tools/sheet.py",
              progress=r"still|TSC_OK|SHEETS|error|Error|added")
    n = int(re.search(r"SHEETS (\d+)", out).group(1))
    rv = d / "build" / "review"
    shutil.rmtree(rv, ignore_errors=True)
    for i in range(n):
        download(f"{w}/sheet{i}.jpg", rv / f"sheet{i}.jpg")
    if a.pngs:
        for x in a.times:
            download(f"{w}/stills/{float(x):.1f}.png", rv / f"{float(x):.1f}.png")
    say(f"review images in {rv}: " + ", ".join(sorted(p.name for p in rv.iterdir())))


def mp4_duration(p):
    b = Path(p).read_bytes()
    i = b.find(b"mvhd")
    if i < 0:
        return None
    if b[i + 4] == 1:
        ts, dur = struct.unpack(">IQ", b[i + 24:i + 36])
    else:
        ts, dur = struct.unpack(">II", b[i + 16:i + 24])
    return dur / ts


def cmd_render(a):
    d, s = proj(a.slug)
    name = f"render-{a.slug}"
    out_remote = f"{RK}/work/{a.slug}/remotion/out/{a.slug}.mp4"
    if not a.download_only:
        r = cmd_sync(a, quiet=True)
        sid = ensure_session()
        setup("node")
        w, prep = prep_remote(a, sid, r)
        # --gl=angle: a T4 via angle-egl was not faster here (Chrome screenshots + JPEG encode are CPU-bound)
        res = job(name, f"{prep}\nrm -rf out\nnpx remotion render src/index.ts Reel out/{a.slug}.mp4 --gl=angle "
                        f"--concurrency={a.concurrency} --crf={a.crf}\necho RENDER_DONE",
                  progress=r"Rendered|Encoded|Stitched|TSC_OK|error|Error", poll=60, detach=a.detach)
        if a.detach:
            say(f"re-run `rk render {a.slug} --download-only` once `rk log {name}` shows RK_EXIT=0")
            return
    else:
        ensure_session()
        if not re.search(r"RK_EXIT=0", tail(name)):
            die(f"render is not finished; check `rk log {name}`")
    local = d / "build" / "out" / f"{a.slug}.mp4"
    download(out_remote, local)
    dur = mp4_duration(local)
    say(f"{local} · {local.stat().st_size / 1e6:.1f} MB · {dur:.2f}s")


def cmd_jobs(a):
    ensure_session()
    print(rexec(file=REMOTE / "ps.py", env={"RK_KILL": "1" if a.kill else "0"}))


def cmd_log(a):
    ensure_session()
    print(tail(a.job, a.n))


def cmd_status(a):
    s = sessions()
    if not s:
        say("no active Colab sessions")
    for k, v in s.items():
        say(f"session {k}: {v}")
    if ARGS.session in s:
        print(rexec(file=REMOTE / "ps.py", env={"RK_KILL": "0"}))


def cmd_down(a):
    names = list(sessions()) if a.all else [ARGS.session]
    for n in names:
        ARGS.session = n
        say(f"stopping session {n} (everything on that VM is deleted)")
        colab("stop", check=False)
    for p in CACHE.glob("*.json") if CACHE.exists() else []:
        p.unlink()
    say("remaining sessions: " + (", ".join(sessions()) or "none"))


def main():
    global ARGS
    ap = argparse.ArgumentParser(prog="rk", description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--session", default=os.environ.get("RK_SESSION", "reelkit"))
    ap.add_argument("--gpu", default=os.environ.get("RK_GPU"), help="GPU for a NEW session, e.g. T4 (default CPU)")
    sp = ap.add_subparsers(dest="cmd", required=True)
    p = sp.add_parser("new"); p.add_argument("slug"); p.add_argument("--brand", default="beetlecode"); p.add_argument("--title")
    p = sp.add_parser("voice"); p.add_argument("slug"); p.add_argument("--voice")
    p = sp.add_parser("words"); p.add_argument("slug")
    p = sp.add_parser("sync"); p.add_argument("slug")
    p = sp.add_parser("stills"); p.add_argument("slug"); p.add_argument("times", nargs="+", type=float)
    p.add_argument("--safe", action="store_true", help="outline the platform safe area")
    p.add_argument("--scale", type=float, default=0.5); p.add_argument("--pngs", action="store_true", help="also download each still")
    p = sp.add_parser("render"); p.add_argument("slug"); p.add_argument("--detach", action="store_true")
    p.add_argument("--download-only", action="store_true"); p.add_argument("--concurrency", type=int, default=2); p.add_argument("--crf", type=int, default=18)
    p = sp.add_parser("jobs"); p.add_argument("--kill", action="store_true")
    p = sp.add_parser("log"); p.add_argument("job"); p.add_argument("-n", type=int, default=3000)
    sp.add_parser("status")
    p = sp.add_parser("down"); p.add_argument("--all", action="store_true")
    ARGS = ap.parse_args()
    globals()[f"cmd_{ARGS.cmd}"](ARGS)


if __name__ == "__main__":
    main()
