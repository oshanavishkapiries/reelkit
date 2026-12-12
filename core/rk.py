"""reelkit core: paths, config, project loading and `sync` (code generation for the engine).

Every skill script imports this module. Standard library only, so it runs on the system
python; the voice scripts run in the reelkit venv (see setup).
"""
import json
import os
import platform
import re
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]  # the reelkit repo / plugin root
ENGINE = ROOT / "engine"
STYLES = ROOT / "styles"
BRANDS = ROOT / "brands"
STATE = Path(os.environ.get("REELKIT_STATE", ROOT / ".reelkit"))  # local, gitignored: venv, models, config
PROJECTS = Path(os.environ.get("REELKIT_PROJECTS", ROOT / "projects"))  # gitignored
CONFIG = STATE / "config.json"
WPS = 2.6  # spoken words per second at speed 1.0, used for draft timing and length estimates


def say(*a):
    print("[reelkit]", *a, flush=True)


def die(msg, code=1):
    print(f"[reelkit] ERROR: {msg}", file=sys.stderr, flush=True)
    sys.exit(code)


def read_json(p):
    return json.loads(Path(p).read_text(encoding="utf-8"))


def write_json(p, d):
    Path(p).parent.mkdir(parents=True, exist_ok=True)
    Path(p).write_text(json.dumps(d, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")


# ---------------------------------------------------------------- config / environment

def config():
    return read_json(CONFIG) if CONFIG.exists() else {}


def load_env():
    """Read <repo>/.env (keys for the optional cloud tools) into os.environ; real environment
    variables win. Returns the path. Never print the values."""
    p = ROOT / ".env"
    if p.exists():
        for line in p.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            k, v = k.strip().removeprefix("export ").strip(), v.strip()
            if len(v) >= 2 and v[0] == v[-1] and v[0] in "\"'":
                v = v[1:-1]
            if v and k not in os.environ:
                os.environ[k] = v
    return p


def save_config(d):
    write_json(CONFIG, d)


def venv_python():
    win = platform.system() == "Windows"
    return STATE / "venv" / ("Scripts/python.exe" if win else "bin/python")


def npx():
    return "npx.cmd" if platform.system() == "Windows" else "npx"


def browser_args():
    """Remotion CLI flags for the Chrome that setup picked (system Chrome, or Remotion's own)."""
    b = config().get("browser") or {}
    if b.get("path"):
        return [f"--browser-executable={b['path']}", f"--chrome-mode={b.get('mode', 'chrome-for-testing')}"]
    return []


def require_engine():
    if not (ENGINE / "node_modules" / "remotion").exists():
        die("engine dependencies are missing. Run the setup skill (skills/setup) first (python3 skills/setup/scripts/setup.py).")


def icon_catalog():
    """The installed Simple Icons catalogue (tech brand logos, CC0), or None before setup has run."""
    f = ENGINE / "node_modules" / "simple-icons" / "data" / "simple-icons.json"
    return read_json(f) if f.exists() else None


def remotion(args, project_dir, **kw):
    """Run the Remotion CLI from the engine for one project."""
    require_engine()
    env = {**os.environ, "RK_PROJECT": str(Path(project_dir).resolve())}
    return subprocess.run([npx(), "remotion", *args], cwd=ENGINE, env=env, **kw)


# ---------------------------------------------------------------- projects

def slugify(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")[:48] or "video"


def project(slug):
    d = PROJECTS / slug
    if not (d / "script.json").exists():
        die(f"no project at {d}. Create one with the video-script skill (skills/video-script).")
    return d, read_json(d / "script.json")


def platforms():
    return read_json(ENGINE / "platforms.json")


def fmt(script):
    """Resolve script.json "format" into width/height/fps/safe/max_seconds.
    format.safe_area: true = platform safe area, false = full frame (40 px edge margin); unset = platform default,
    but the skills must ask the user first. format.safe overrides the margins explicitly."""
    f = script.get("format", {})
    reg = platforms()
    pid = f.get("platform", "reels")
    if pid not in reg["platforms"]:
        die(f"unknown platform {pid!r}; one of {', '.join(reg['platforms'])}")
    p = reg["platforms"][pid]
    aspect = f.get("aspect", p["aspect"])
    if aspect not in reg["aspects"]:
        die(f"unknown aspect {aspect!r}; one of {', '.join(reg['aspects'])}")
    w, h = reg["aspects"][aspect]
    # a custom aspect on a platform keeps a generic margin instead of the platform's UI rails
    safe = p["safe"] if aspect == p["aspect"] else {"top": 64, "bottom": 96, "left": 64, "right": 64}
    if f.get("safe_area") is False:  # the user opted out of the platform safe area: full frame, thin edge margin only
        safe = {"top": 40, "bottom": 40, "left": 40, "right": 40}
    return {"platform": pid, "aspect": aspect, "width": w, "height": h, "fps": f.get("fps", p["fps"]),
            "safe": f.get("safe", safe), "max_seconds": f.get("max_seconds", p["max_seconds"]),
            "target_seconds": f.get("duration")}


def styles_index():
    return read_json(STYLES / "index.json")


def style(sid):
    idx = styles_index()
    ent = next((s for s in idx["styles"] if s["id"] == sid), None)
    if not ent:
        die(f"unknown style {sid!r}; available: {', '.join(s['id'] for s in idx['styles'])}")
    d = STYLES / ent["path"]
    return d, read_json(d / "theme.json")


def scene_texts(script):
    return [sc["text"] if isinstance(sc, dict) else sc for sc in script["scenes"]]


def estimate_seconds(script):
    v = script.get("voice", {})
    speed = v.get("speed", 1.0)
    words = sum(len(t.split()) for t in scene_texts(script))
    n = len(script["scenes"])
    return words / (WPS * speed) + v.get("gap", 0.6) * max(n - 1, 0) + v.get("tail_pad", 1.5)


# ---------------------------------------------------------------- word timing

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
    """voice/word_timings.txt: the human/AI-readable timing sheet used to write scenes."""
    starts = [s["start"] for s in timing["scenes"]]
    out = [f"WORD TIMING: vo.wav, voice {timing.get('voice', '?')} (total {timing['total']:.2f}s)", ""]
    cur = None
    for w in words:
        sc = scene_of(w["start"], starts)
        if sc != cur:
            s = timing["scenes"][sc - 1]
            out += ["", f"== Scene {sc}  [{s['start']:.2f} - {s['start'] + s['duration']:.2f}]"]
            cur = sc
        out.append(f"{w['start']:8.2f} {w['end']:8.2f}  {w['word']}")
    (d / "voice" / "word_timings.txt").write_text("\n".join(out) + "\n", encoding="utf-8")


def draft_timing(script):
    """Estimated timing from the script text, so scenes can be built before the voice-over."""
    v = script.get("voice", {})
    rate = WPS * v.get("speed", 1.0)
    gap, pad = v.get("gap", 0.6), v.get("tail_pad", 1.5)
    t, scenes, words = 0.0, [], []
    for i, text in enumerate(scene_texts(script), 1):
        ws = text.split()
        dur = max(len(ws) / rate, 1.0)
        for k, w in enumerate(ws):
            a = t + k / rate
            words.append({"word": w, "start": round(a, 2), "end": round(a + 0.9 / rate, 2), "scene": i})
        scenes.append({"scene": i, "start": round(t, 2), "duration": round(dur, 2)})
        t += dur + gap
    speech_end = t - gap
    return {"voice": "draft", "total": round(speech_end + pad, 2), "speech_end": round(speech_end, 2), "scenes": scenes}, words


def narrated(script):
    """False when the video has no voice-over: script.json "narration": false (music and sound effects only)."""
    return script.get("narration", True) is not False


def timeline_timing(script):
    """Timing of a video without narration: each scene lasts its "seconds" (or "bars" of the script's
    "tempo": {"bpm": 120, "beats_per_bar": 4}). Final, not a draft."""
    tempo = script.get("tempo") or {}
    bar = 60.0 / tempo.get("bpm", 120) * tempo.get("beats_per_bar", 4)
    t, scenes = 0.0, []
    for i, sc in enumerate(script["scenes"], 1):
        sc = sc if isinstance(sc, dict) else {}
        dur = float(sc["seconds"]) if "seconds" in sc else float(sc["bars"]) * bar if "bars" in sc else None
        if dur is None:
            die(f'narration is off: give scene {i} "seconds" (or "bars") in script.json')
        scenes.append({"scene": i, "start": round(t, 3), "duration": round(dur, 3)})
        t += dur
    return {"voice": "none", "total": round(t, 3), "speech_end": round(t, 3), "scenes": scenes}


def voice_state(d, script):
    """Returns (timing, words, real). real=False means draft timing (no voice-over yet or stale).
    Without narration the timing comes from the scenes' seconds and is final (real=True, no words)."""
    if not narrated(script):
        return timeline_timing(script), [], True
    vd = d / "voice"
    if (vd / "voice_timing.json").exists() and (vd / "words.json").exists() and (vd / "vo.wav").exists():
        timing = read_json(vd / "voice_timing.json")
        if len(timing["scenes"]) == len(script["scenes"]):
            return timing, read_json(vd / "words.json")["words"], True
        say(f"voice-over has {len(timing['scenes'])} scenes but script.json has {len(script['scenes'])}: "
            "using DRAFT timing until you re-run the video-voice skill (skills/video-voice)")
    timing, words = draft_timing(script)
    return timing, words, False


# ---------------------------------------------------------------- sync (codegen)

def ts(v):
    return json.dumps(v, ensure_ascii=False)


def scene_files(d):
    return sorted((p for p in (d / "scenes").glob("S*.tsx") if re.fullmatch(r"S\d+", p.stem)), key=lambda p: int(p.stem[1:]))


def sound_config(s, d, pub, st=None):
    """Background music and sound effects for the engine.

    script.json "audio": {"music": {"file": "music.mp3", "volume": 0.16} | false,
                          "sfx": {"volume": 0.7, "scene": "swell" | null, "scene_lead": 0.78, "key": "pop" | null} | false}
    Music defaults to assets/music.(wav|mp3|m4a|ogg) when present. Effects need the library
    (python3 tools/sound/sound.py sfx); scene/key are the automatic effects.
    scene_lead = seconds the scene sound starts before the cut (0.78 for "swell", which rises into the cut;
    about 0.12 for sounds that hit at their start, like "whoosh").
    """
    cfg = s.get("audio") or {}
    music = None
    m = cfg.get("music", {})
    if m is not False:
        m = m if isinstance(m, dict) else {}
        f = m.get("file") or next((x.name for x in sorted((d / "assets").glob("music.*")) if x.suffix.lower() in (".wav", ".mp3", ".m4a", ".ogg")), None) if (d / "assets").exists() else m.get("file")
        if f and (pub / f).exists():
            music = {"file": f, "volume": m.get("volume", 0.16), "duck": m.get("duck", 0.45)}
        elif f:
            say(f"WARNING: music file {f!r} not found in assets/")
    sfx = None
    e = cfg.get("sfx", {})
    if e is not False and (pub / "sfx").exists():
        e = e if isinstance(e, dict) else {}
        sd = (st or {}).get("sfx", {})  # a style may change the automatic defaults
        scene = e.get("scene", sd.get("scene", "swell"))
        lead = e.get("scene_lead", sd.get("scene_lead") if "scene" not in e else None)
        if lead is None:
            lead = 0.78 if scene == "swell" else 0.12
        if scene and not (pub / "sfx" / f"{scene}.wav").exists():
            say(f"WARNING: scene sound {scene!r} not found: rebuild the library (sound.py sfx) or add assets/sfx/{scene}.wav")
        sfx = {"volume": e.get("volume", 0.7), "scene": scene, "scene_lead": lead, "key": e.get("key", sd.get("key", "pop"))}
    return {"music": music, "sfx": sfx}


def thumbnail_config(s, d, pub, has_logo):
    """The thumbnail's settings for the engine (build/gen/thumbnail.ts).

    script.json "thumbnail" (all optional): {"title": text (default: the video title), "accent": [words shown as
    highlighted chips], "kicker": small label above, "subtitle": line under the title, "image": file in assets/,
    "icons": [tech logo names], "logo": false to hide the brand logo, "at": seconds of the video the clock is set to}.
    """
    t = s.get("thumbnail") or {}
    image = t.get("image")
    if image and not (pub / image).exists():
        say(f"WARNING: thumbnail image {image!r} not found in assets/")
        image = None
    return {"title": t.get("title") or s.get("title") or "Untitled", "accent": list(t.get("accent", [])),
            "kicker": t.get("kicker"), "subtitle": t.get("subtitle"), "image": image, "icons": list(t.get("icons", [])),
            "logo": bool(has_logo) and t.get("logo", True) is not False, "at": float(t.get("at", 0))}


def sync(slug, quiet=False, strict=False):
    """Write <project>/build/gen/*.ts and build/public/ from script.json, style, voice and brand.

    strict=True (render) refuses draft timing and missing scene files.
    """
    d, s = project(slug)
    f = fmt(s)
    sd, st = style(s.get("style") or styles_index()["default"])
    timing, words, real = voice_state(d, s)
    if strict and not real:
        die("no voice-over for the current script. Run the video-voice skill (skills/video-voice) first (or pass --allow-draft).")
    starts = [x["start"] for x in timing["scenes"]]

    # brand (optional): a logo for the outro
    logo = None
    if s.get("brand"):
        bd = BRANDS / s["brand"]
        if not (bd / "brand.json").exists():
            die(f"no brand at {bd}")
        b = read_json(bd / "brand.json")
        logo = bd / b.get("logo", "logo.svg")
    if (d / "assets" / "logo.svg").exists():
        logo = d / "assets" / "logo.svg"

    # outro: the logo takes over at a spoken phrase, a fixed time, or right after the speech
    o = s.get("outro", {})
    at = o.get("at")
    if isinstance(at, dict):
        t = find_phrase(words, at["say"], starts[-1])
        if t is None:
            if real:
                die(f"outro phrase not found in the voice-over: {at['say']!r}")
            t = timing["speech_end"]
        logo_at = t + at.get("offset", 0)
    elif at is not None:
        logo_at = float(at)
    else:
        logo_at = timing["speech_end"] + 0.3
    end = logo_at + o.get("seconds", 3.0) if logo else timing["total"]
    total = round(min(float(f["max_seconds"]), max(timing["total"], end)), 2)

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
        msg = ("key phrases not found in the spoken words (use {\"show\": ..., \"say\": <exact spoken words>} or \"at\"):\n  "
               + "\n  ".join(bad) + "\n  see voice/word_timings.txt")
        if real:
            die(msg)
        say("WARNING (draft timing): " + msg)
    keys.sort()

    scenes = scene_files(d)
    if strict and len(scenes) != len(starts):
        die(f"{len(scenes)} scene files (scenes/S1.tsx..) but {len(starts)} script scenes. Run the video-scenes skill (skills/video-scenes).")

    # public/: voice-over, logo, project assets
    pub = d / "build" / "public"
    if pub.exists():
        shutil.rmtree(pub)
    pub.mkdir(parents=True)
    sfx_lib = STATE / "sfx"  # built by tools/sound/sound.py sfx; project assets/sfx/ overrides
    if sfx_lib.exists():
        shutil.copytree(sfx_lib, pub / "sfx")
    if (d / "assets").exists():
        shutil.copytree(d / "assets", pub, dirs_exist_ok=True)
    audio = sound_config(s, d, pub, st)
    vo = real and narrated(s)  # a voice-over to play (none when narration is off)
    if vo:
        shutil.copy(d / "voice" / "vo.wav", pub / "vo.wav")
    if logo:
        shutil.copy(logo, pub / "logo.svg")

    g = d / "build" / "gen"
    g.mkdir(parents=True, exist_ok=True)
    head = "// generated by reelkit sync; do not edit\n"
    fo = st["fonts"]
    mod = lambda fam: "@remotion/google-fonts/" + fam["family"].replace(" ", "")
    files = {
        "style.ts": head
        + f"import {{loadFont as loadDisplay}} from '{mod(fo['display'])}';\n"
        + f"import {{loadFont as loadUi}} from '{mod(fo['ui'])}';\n\n"
        + f"export const STYLE: any = {ts(st)};\n"
        + f"export const DISPLAY = loadDisplay('normal', {{weights: {ts(fo['display']['weights'])}, subsets: ['latin']}}).fontFamily;\n"
        + f"export const UI = loadUi('normal', {{weights: {ts(fo['ui']['weights'])}, subsets: ['latin']}}).fontFamily;\n",
        "timing.ts": head
        + f"export const FORMAT = {ts(f)};\n"
        + f"export const SCENE_STARTS = {ts(starts)};\n"
        + f"export const TOTAL = {total};\n"
        + f"export const LOGO_AT = {round(logo_at, 2)};\n"
        + f"export const HAS_AUDIO = {ts(vo)};\n"
        + f"export const BPM = {ts((s.get('tempo') or {}).get('bpm', 0))};\n"
        + f"export const LOGO = {ts(bool(logo))};\n"
        + f"export const DRAFT = {ts(not real)};\n"
        + f"export const SOUND = {ts(audio)};\n",
        # thumbnail: settings, and the component (the project's own thumbnail/Thumbnail.tsx, else the automatic one)
        "thumbnail.ts": head + f"export const THUMB: any = {ts(thumbnail_config(s, d, pub, logo))};\n",
        "thumbcomp.ts": head + ("export {Thumbnail} from '@project/thumbnail/Thumbnail';\n" if (d / "thumbnail" / "Thumbnail.tsx").exists()
                                else "export {DefaultThumbnail as Thumbnail} from '@rk/thumbnail';\n"),
        "keys.ts": head + "export const KEYS: [number, string][] = [\n" + "".join(f"  [{t}, {ts(x)}],\n" for t, x in keys) + "];\n",
        "words.ts": head + "// [start, end, word]\nexport const WORDS: [number, number, string][] = "
        + ts([[w["start"], w["end"], w["word"]] for w in words]) + ";\n",
        # missing scene files render as an empty placeholder so Studio still opens
        "scenes.ts": head + "import React from 'react';\n"
        + "".join(f"import {{S{i} as S{i}_}} from '@project/scenes/S{i}';\n" for i in range(1, len(starts) + 1) if (d / "scenes" / f"S{i}.tsx").exists())
        + "const Missing: React.FC = () => null;\n"
        + "export const SCENES: React.FC[] = ["
        + ", ".join(f"S{i}_" if (d / "scenes" / f"S{i}.tsx").exists() else "Missing" for i in range(1, len(starts) + 1)) + "];\n",
    }
    for name, text in files.items():
        p = g / name
        if not p.exists() or p.read_text(encoding="utf-8") != text:  # untouched files don't trigger a Studio reload
            p.write_text(text, encoding="utf-8")
    if not quiet:
        say(f"{f['platform']} {f['width']}x{f['height']} · style {st['id']} · {('voice-over' if vo else 'no narration: scene seconds') if real else 'DRAFT timing (no voice yet)'}")
        say(f"total {total:.2f}s (cap {f['max_seconds']}s) · scenes at {starts}" + (f" · logo at {logo_at:.2f}s" if logo else ""))
        missing = [f"S{i}" for i in range(1, len(starts) + 1) if not (d / "scenes" / f"S{i}.tsx").exists()]
        if missing:
            say(f"scene files not written yet: {', '.join(missing)}")
        for t, x in keys:
            say(f"  key {t:7.2f}  {x}")
    return {"dir": d, "script": s, "format": f, "style": st, "total": total, "real": real, "starts": starts}


if __name__ == "__main__":
    # python3 core/rk.py sync <slug>
    if len(sys.argv) == 3 and sys.argv[1] == "sync":
        sync(sys.argv[2])
    else:
        print("usage: python3 core/rk.py sync <slug>")
