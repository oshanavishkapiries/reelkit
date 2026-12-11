#!/usr/bin/env python3
"""Video clips for a reel: find free footage, look inside it, cut short clips and fit them to the frame.

  python3 video.py search <slug> "apollo 13 moon"         search Wikimedia Commons for free-licence videos,
      [--n 8] [--max-minutes 0] [--any-license]          grab 4 frames from each, write a numbered contact sheet
  python3 video.py scan <slug> <source> [--every 10]     contact sheet of one video, a frame every N seconds,
      [--from 0] [--to END]                              each tile stamped with its time (find the moments)
  python3 video.py cut <slug> <source> --from 12.5 --to 18 --as clip.mp4
      [--fit 9:16|16:9|4:5|1:1|1080x1920|video|none]     cut a clip into assets/ (H.264, no audio by default)
      [--mode cover|contain|blur] [--focus 0.5,0.5]      cover = fill and crop round the focus point;
      [--crop x,y,w,h] [--speed 1.0] [--fps 30]          contain = letterbox; blur = blurred copy behind
      [--audio] [--credit "..."]
  python3 video.py still <slug> <source> --at 14.2 --as frame.jpg   one frame as an image (for a Print, a poster)
  python3 video.py probe <source>                        duration, size, fps, codecs

<source> is any of:
  <set>:<n>        a search result (`video.py search` printed the set name and numbers)
  a file path      your own recording or a file in assets/ (e.g. assets/clip.mp4)
  an https:// URL  a video file online (give --credit with its licence)

Remote videos are never downloaded whole: ffmpeg seeks over HTTP and reads only the seconds it needs, so
a 2 GB archive film costs a few MB per clip. Every cut and still is logged in assets/SOURCES.txt
(name | licence | author | page | source time range), like images.py.

Licences: search keeps only licences that allow commercial use and modification (public domain, CC0,
CC BY, CC BY-SA); --any-license keeps everything (check rights before publishing). Recordings of films,
TV, trailers or other people's videos are not free footage: find the original source instead.

Needs ffmpeg/ffprobe on PATH; the contact sheets need Pillow (skipped if missing). Standard library otherwise.
"""
import argparse
import concurrent.futures as cf
import html
import json
import re
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.parse
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "core"))
import rk  # noqa: E402

UA = "reelkit/2.0 (local explainer-video tool; python-urllib)"
ASPECTS = {"9:16": (1080, 1920), "16:9": (1920, 1080), "4:5": (1080, 1350), "1:1": (1080, 1080)}


# ---------------------------------------------------------------- helpers

def need_ffmpeg():
    for b in ("ffmpeg", "ffprobe"):
        if not shutil.which(b):
            rk.die(f"{b} not found. Install ffmpeg (e.g. `sudo apt install ffmpeg`) and try again.")


def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        tail = (r.stderr or "").strip().splitlines()[-6:]
        rk.die("ffmpeg failed:\n  " + "\n  ".join(tail))
    return r.stdout


def strip_html(s):
    return html.unescape(re.sub(r"<[^>]+>", "", s or "")).strip()


def open_licence(lic):
    u = (lic or "").upper()
    return not re.search(r"\bNC\b|\bND\b|NON-?COMMERCIAL|NO ?DERIV|FAIR USE", u)


def fmt_t(s):
    s = max(0.0, float(s))
    return f"{int(s // 3600)}:{int(s % 3600 // 60):02d}:{s % 60:05.2f}" if s >= 3600 else f"{int(s // 60)}:{s % 60:05.2f}"


def parse_t(v):
    """seconds from 12.5, 1:02.5 or 1:02:03"""
    if v is None:
        return None
    s = 0.0
    for p in str(v).split(":"):
        s = s * 60 + float(p)
    return s


def probe(src):
    d = json.loads(run(["ffprobe", "-v", "error", *(["-user_agent", UA] if re.match(r"https?://", src) else []),
                       "-print_format", "json", "-show_format", "-show_streams", src]))
    v = next((s for s in d.get("streams", []) if s.get("codec_type") == "video"), {})
    a = next((s for s in d.get("streams", []) if s.get("codec_type") == "audio"), None)
    n, _, dd = (v.get("avg_frame_rate") or v.get("r_frame_rate") or "0/1").partition("/")
    fps = float(n) / float(dd) if dd and float(dd) else 0
    return {"duration": float(d.get("format", {}).get("duration") or v.get("duration") or 0),
            "width": v.get("width"), "height": v.get("height"), "fps": round(fps, 3) if 0 < fps < 1000 else None,
            "vcodec": v.get("codec_name"), "audio": a.get("codec_name") if a else None,
            "size": int(d.get("format", {}).get("size") or 0)}


def preview_url(url):
    """Wikimedia keeps small transcodes of every video (…/transcoded/a/ab/NAME/NAME.480p.vp9.webm):
    previews and scans read those, so a contact sheet costs little; cuts read the original."""
    m = re.match(r"(https://upload\.wikimedia\.org/wikipedia/commons)/(\w/\w\w)/([^?/]+)", url or "")
    if not m:
        return url
    alt = f"{m.group(1)}/transcoded/{m.group(2)}/{m.group(3)}/{m.group(3)}.480p.vp9.webm"
    try:
        req = urllib.request.Request(alt, method="HEAD", headers={"User-Agent": UA})
        urllib.request.urlopen(req, timeout=20)
        return alt
    except Exception:
        return url.split("?")[0]


def inp(src):
    """ffmpeg input args: remote files get a polite user agent (Wikimedia throttles anonymous clients)"""
    return (["-user_agent", UA] if re.match(r"https?://", src) else []) + ["-i", src]


def grab(src, t, out, width=480, tries=4):
    """one frame at t seconds (fast seek: -ss before -i, works over HTTP range requests). Retries with
    back-off when the server says 429 Too Many Requests."""
    cmd = ["ffmpeg", "-v", "error", "-y", "-ss", f"{t:.3f}", *inp(src), "-frames:v", "1",
           "-vf", f"scale={width}:-2", "-q:v", "3", str(out)]
    for k in range(tries):
        r = subprocess.run(cmd, capture_output=True, text=True)
        if r.returncode == 0 and Path(out).exists():
            return out
        if "429" not in (r.stderr or "") or k == tries - 1:
            raise RuntimeError((r.stderr or "").strip().splitlines()[-1:] or "ffmpeg failed")
        time.sleep(3 * (k + 1))


def sheet(tiles, out, cols=4, tw=360):
    """tiles = [(image path or None, label)] -> one contact sheet"""
    try:
        from PIL import Image, ImageDraw
    except ImportError:
        rk.say("Pillow missing: no contact sheet (frames are in the folder)")
        return None
    ims = []
    for p, label in tiles:
        im = None
        if p and Path(p).exists():
            im = Image.open(p).convert("RGB")
            im.thumbnail((tw, tw))
        ims.append((im, label))
    th = max((im.height for im, _ in ims if im), default=tw * 9 // 16)
    rows = (len(ims) + cols - 1) // cols
    S = Image.new("RGB", (cols * (tw + 8) + 8, rows * (th + 40) + 8), (24, 24, 24))
    dr = ImageDraw.Draw(S)
    for i, (im, label) in enumerate(ims):
        x, y = 8 + (i % cols) * (tw + 8), 8 + (i // cols) * (th + 40)
        if im:
            S.paste(im, (x + (tw - im.width) // 2, y + (th - im.height) // 2))
        else:
            dr.rectangle([x, y, x + tw, y + th], outline=(90, 90, 90))
            dr.text((x + 10, y + th // 2), "no frame", fill=(160, 160, 160))
        dr.text((x + 2, y + th + 6), label, fill=(235, 235, 235))
    S.save(out, quality=88)
    return out


# ---------------------------------------------------------------- sources

def resolve(slug, source):
    """-> (input for ffmpeg, credit). Accepts set:n, a local path or an https URL."""
    d, _ = rk.project(slug)
    m = re.fullmatch(r"([\w.-]+):(\d+)", source or "")
    if m:
        cand = d / "build" / "videos" / m.group(1) / "candidates.json"
        if not cand.exists():
            rk.die(f"no search set {m.group(1)!r} (looked for {cand}). Run `video.py search {slug} \"...\"` first.")
        items = {c["n"]: c for c in rk.read_json(cand)["items"]}
        c = items.get(int(m.group(2)))
        if not c:
            rk.die(f"no candidate #{m.group(2)} in {m.group(1)} (have {', '.join(map(str, items))})")
        return c["url"], {"licence": c["licence"], "author": c["author"], "page": c["page"], "via": "wikimedia"}
    if re.match(r"https?://", source or ""):
        return source, {"licence": "unknown", "author": "unknown", "page": source, "via": "url"}
    p = Path(source).expanduser()
    if not p.is_absolute() and not p.exists():
        p = d / source
    if not p.exists():
        rk.die(f"source not found: {source}")
    return str(p.resolve()), {"licence": "user supplied", "author": "user", "page": str(p), "via": "file"}


def src_wikimedia(query, n, any_licence):
    url = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode({
        "action": "query", "format": "json", "generator": "search", "gsrnamespace": 6,
        "gsrsearch": f"{query} filetype:video", "gsrlimit": min(n * 3, 50),
        "prop": "imageinfo", "iiprop": "url|size|mime|extmetadata",
        "iiextmetadatafilter": "LicenseShortName|LicenseUrl|Artist|ObjectName"})
    d = json.loads(urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=30).read())
    pages = sorted((d.get("query") or {}).get("pages", {}).values(), key=lambda p: p.get("index", 0))
    out = []
    for p in pages:
        ii = (p.get("imageinfo") or [{}])[0]
        m = ii.get("extmetadata") or {}
        v = lambda k: (m.get(k) or {}).get("value", "")
        lic = strip_html(v("LicenseShortName")) or "unknown"
        if not any_licence and not open_licence(lic):
            continue
        out.append({"source": "wikimedia", "title": p["title"].removeprefix("File:").rsplit(".", 1)[0],
                    "url": ii.get("url"), "page": ii.get("descriptionurl"), "author": strip_html(v("Artist")) or "unknown",
                    "licence": lic, "width": ii.get("width"), "height": ii.get("height"),
                    "duration": float(ii.get("duration") or 0), "bytes": ii.get("size")})
    return out


# ---------------------------------------------------------------- commands

FRACS = (0.12, 0.37, 0.62, 0.87)


def cmd_search(a):
    need_ffmpeg()
    d, _ = rk.project(a.slug)
    name = a.set or re.sub(r"[^a-z0-9]+", "-", a.query.lower()).strip("-")[:40]
    dest = d / "build" / "videos" / name
    dest.mkdir(parents=True, exist_ok=True)
    found = src_wikimedia(a.query, a.n, a.any_license)
    if a.max_minutes:
        found = [c for c in found if c["duration"] <= a.max_minutes * 60]
    found = found[: a.n]
    if not found:
        rk.die("no videos found. Try simpler words, or --any-license.")
    for i, c in enumerate(found, 1):
        c["n"] = i
    rk.say(f"{len(found)} video(s); grabbing 4 frames from each (seeking over HTTP, no full download) ...")

    def frames(c):
        outs = []
        src = preview_url(c["url"])
        for k, f in enumerate(FRACS):
            o = dest / f"{c['n']:02d}-{k}.jpg"
            try:
                outs.append(grab(src, (c["duration"] or 20) * f, o, 360))
            except RuntimeError as e:
                rk.say(f"#{c['n']}: no frame at {fmt_t((c['duration'] or 20) * f)} ({e})")
                outs.append(None)
            time.sleep(1.0)  # one request at a time: Wikimedia throttles bursts (HTTP 429, retry-after 600 s)
        return outs

    allf = [frames(c) for c in found]
    tiles = []
    for c, fs in zip(found, allf):
        for k, f in enumerate(fs):
            lab = f"#{c['n']} {fmt_t((c['duration'] or 20) * FRACS[k])}"
            if k == 0:
                lab += f"  {c['width']}x{c['height']} {fmt_t(c['duration'])}"
            tiles.append((f, lab))
    rk.write_json(dest / "candidates.json", {"query": a.query, "items": found})
    out = sheet(tiles, dest / "sheet.jpg", cols=4, tw=300)
    for c in found:
        print(f"  #{c['n']:<2} {c['title'][:70]:70} {c['width']}x{c['height']} {fmt_t(c['duration'])}  {c['licence']}")
    if out:
        rk.say(f"contact sheet (one row per video): {out}  (look at it)")
    rk.say(f"next: video.py scan {a.slug} {name}:<n> --every 10   to find the moments, then `cut`")


def cmd_scan(a):
    need_ffmpeg()
    d, _ = rk.project(a.slug)
    src, _ = resolve(a.slug, a.source)
    info = probe(src)
    t0 = parse_t(a.start) or 0.0
    t1 = min(parse_t(a.end) or info["duration"], info["duration"])
    times = []
    t = t0
    while t < t1 and len(times) < a.max:
        times.append(t)
        t += a.every
    if len(times) >= a.max:
        rk.say(f"capped at {a.max} frames; use --from/--to or a larger --every for the rest")
    tag = re.sub(r"[^a-z0-9]+", "-", Path(a.source).name.lower())[-40:].strip("-")
    dest = d / "build" / "videos" / "scan" / tag
    dest.mkdir(parents=True, exist_ok=True)

    if src.startswith("http"):
        # remote: one streamed read of the range from the small preview copy, not a request per frame
        for f in dest.glob("*.jpg"):
            f.unlink()
        run(["ffmpeg", "-v", "error", "-y", "-ss", f"{t0:.3f}", "-to", f"{times[-1] + 0.5:.3f}", *inp(preview_url(src)),
             "-vf", f"fps=1/{a.every},scale=360:-2", "-q:v", "3", str(dest / "s%04d.jpg")])
        fs = sorted(dest.glob("s*.jpg"))[: len(times)]
        fs += [None] * (len(times) - len(fs))
    else:
        def one(t):
            try:
                return grab(src, t, dest / f"{t:08.2f}.jpg", 360)
            except RuntimeError:
                return None

        with cf.ThreadPoolExecutor(6) as ex:
            fs = list(ex.map(one, times))
    out = sheet([(f, fmt_t(t)) for f, t in zip(fs, times)], dest / "sheet.jpg", cols=a.cols, tw=300)
    rk.say(f"{len(times)} frames {fmt_t(t0)}-{fmt_t(t1)} of {fmt_t(info['duration'])} ({info['width']}x{info['height']})")
    if out:
        rk.say(f"scan sheet: {out}  (each tile shows its time; look at it)")
    rk.say(f"next: video.py cut {a.slug} {a.source} --from <t> --to <t> --as clip.mp4 --fit 9:16")


def project_size(script):
    plat = rk.read_json(rk.ROOT / "engine" / "platforms.json")
    f = script.get("format", {})
    aspect = f.get("aspect") or plat["platforms"].get(f.get("platform"), {}).get("aspect", "9:16")
    return tuple(plat["aspects"].get(aspect, (1080, 1920)))


def fit_filter(fit, mode, focus, psize):
    if fit in (None, "none"):
        return []
    if fit == "video":
        W, H = psize
    elif fit in ASPECTS:
        W, H = ASPECTS[fit]
    elif re.fullmatch(r"\d+x\d+", fit):
        W, H = map(int, fit.split("x"))
    else:
        rk.die(f"--fit {fit!r}: use 9:16, 16:9, 4:5, 1:1, WxH, video or none")
    W, H = W // 2 * 2, H // 2 * 2
    if mode == "contain":
        return [f"scale={W}:{H}:force_original_aspect_ratio=decrease", f"pad={W}:{H}:(ow-iw)/2:(oh-ih)/2:black", "setsar=1"]
    if mode == "blur":
        return [f"split[a][b];[a]scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},boxblur=30:2,eq=brightness=-0.12[bg];"
                f"[b]scale={W}:{H}:force_original_aspect_ratio=decrease[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2,setsar=1"]
    fx, fy = focus
    return [f"scale={W}:{H}:force_original_aspect_ratio=increase", f"crop={W}:{H}:(iw-{W})*{fx}:(ih-{H})*{fy}", "setsar=1"]


def log_source(d, name, credit, extra):
    with (d / "assets" / "SOURCES.txt").open("a", encoding="utf-8") as f:
        f.write(f"{name} | {credit['licence']} | {credit['author']} | {credit['page']} | via {credit['via']} | {extra}\n")


def cmd_cut(a):
    need_ffmpeg()
    d, script = rk.project(a.slug)
    src, credit = resolve(a.slug, a.source)
    if a.credit:
        credit = {**credit, "licence": a.credit}
    info = probe(src)
    t0, t1 = parse_t(a.start) or 0.0, parse_t(a.end)
    if t1 is None:
        t1 = info["duration"]
    if t1 <= t0:
        rk.die("--to must be after --from")
    if info["duration"] and t0 >= info["duration"]:
        rk.die(f"--from {t0}s is past the end ({fmt_t(info['duration'])})")
    vf = []
    if a.crop:
        x, y, w, h = a.crop.split(",")
        vf.append(f"crop={w}:{h}:{x}:{y}")
    if a.speed != 1.0:
        vf.append(f"setpts=PTS/{a.speed}")
    focus = tuple(float(v) for v in a.focus.split(",")) if a.focus else (0.5, 0.5)
    vf += fit_filter(a.fit, a.mode, focus, project_size(script))
    vf += [f"fps={a.fps}", "format=yuv420p"]
    (d / "assets").mkdir(parents=True, exist_ok=True)
    name = a.as_name if Path(a.as_name).suffix else a.as_name + ".mp4"
    out = d / "assets" / name
    graph = ",".join(vf)
    cmd = ["ffmpeg", "-v", "error", "-y", "-ss", f"{t0:.3f}", "-to", f"{t1:.3f}", *inp(src),
           "-filter_complex" if "[" in graph else "-vf", graph]
    if a.audio and info["audio"]:
        if a.speed != 1.0:
            cmd += ["-af", f"atempo={max(0.5, min(2.0, a.speed))}"]
        cmd += ["-c:a", "aac", "-b:a", "160k"]
    else:
        cmd += ["-an"]
    cmd += ["-c:v", "libx264", "-preset", "medium", "-crf", str(a.crf), "-movflags", "+faststart", str(out)]
    rk.say(f"cutting {fmt_t(t0)}-{fmt_t(t1)} ({t1 - t0:.1f}s{'' if a.speed == 1 else f' at {a.speed}x'}) from "
           f"{'a remote file' if src.startswith('http') else Path(src).name} ...")
    run(cmd)
    got = probe(str(out))
    log_source(d, name, credit, f"{fmt_t(t0)}-{fmt_t(t1)}" + (f" speed {a.speed}x" if a.speed != 1 else ""))
    rk.say(f"assets/{name}  {got['width']}x{got['height']}, {got['duration']:.2f}s, {got['size'] // 1024} KB; credit logged in assets/SOURCES.txt")
    rk.say(f"use it: <OffthreadVideo src={{staticFile('{name}')}} muted /> (or the style's footage frame); look at a still first")


def cmd_still(a):
    need_ffmpeg()
    d, _ = rk.project(a.slug)
    src, credit = resolve(a.slug, a.source)
    t = parse_t(a.at) or 0.0
    (d / "assets").mkdir(parents=True, exist_ok=True)
    name = a.as_name if Path(a.as_name).suffix else a.as_name + ".jpg"
    with tempfile.TemporaryDirectory() as tmp:
        o = Path(tmp) / "f.png"
        run(["ffmpeg", "-v", "error", "-y", "-ss", f"{t:.3f}", *inp(src), "-frames:v", "1", str(o)])
        run(["ffmpeg", "-v", "error", "-y", "-i", str(o), "-q:v", "2", str(d / "assets" / name)])
    log_source(d, name, credit, f"still at {fmt_t(t)}")
    rk.say(f"assets/{name}  (frame at {fmt_t(t)}); credit logged in assets/SOURCES.txt")


def cmd_probe(a):
    need_ffmpeg()
    src = a.source if re.match(r"https?://", a.source) else str(Path(a.source).expanduser())
    i = probe(src)
    print(f"duration {fmt_t(i['duration'])} ({i['duration']:.2f}s)  {i['width']}x{i['height']}  fps {i['fps']}  "
          f"video {i['vcodec']}  audio {i['audio'] or 'none'}  {i['size'] // 1048576} MB")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = ap.add_subparsers(dest="cmd", required=True)
    s = sp.add_parser("search", help="find free-licence videos on Wikimedia Commons")
    s.add_argument("slug"); s.add_argument("query")
    s.add_argument("--n", type=int, default=8); s.add_argument("--set")
    s.add_argument("--max-minutes", type=float, default=0, help="skip videos longer than this (0 = any)")
    s.add_argument("--any-license", action="store_true")
    s = sp.add_parser("scan", help="contact sheet of one video with time stamps")
    s.add_argument("slug"); s.add_argument("source")
    s.add_argument("--every", type=float, default=10)
    s.add_argument("--from", dest="start"); s.add_argument("--to", dest="end")
    s.add_argument("--max", type=int, default=48); s.add_argument("--cols", type=int, default=6)
    s = sp.add_parser("cut", help="cut a clip into assets/, fitted to the frame")
    s.add_argument("slug"); s.add_argument("source")
    s.add_argument("--from", dest="start", required=True); s.add_argument("--to", dest="end")
    s.add_argument("--as", dest="as_name", required=True)
    s.add_argument("--fit", default="none", help="9:16, 16:9, 4:5, 1:1, WxH, video (the project's size) or none")
    s.add_argument("--mode", choices=["cover", "contain", "blur"], default="cover")
    s.add_argument("--focus", help="cover crop centre as x,y fractions (default 0.5,0.5)")
    s.add_argument("--crop", help="crop x,y,w,h in source px before fitting")
    s.add_argument("--speed", type=float, default=1.0, help="0.5 = slow motion, 2 = double speed")
    s.add_argument("--fps", type=int, default=30); s.add_argument("--crf", type=int, default=20)
    s.add_argument("--audio", action="store_true", help="keep the clip's sound (off by default)")
    s.add_argument("--credit", help="licence/credit line for a URL or file source")
    s = sp.add_parser("still", help="one frame as an image in assets/")
    s.add_argument("slug"); s.add_argument("source"); s.add_argument("--at", required=True)
    s.add_argument("--as", dest="as_name", required=True)
    s = sp.add_parser("probe", help="duration, size, fps, codecs of a file or URL")
    s.add_argument("source")
    a = ap.parse_args()
    {"search": cmd_search, "scan": cmd_scan, "cut": cmd_cut, "still": cmd_still, "probe": cmd_probe}[a.cmd](a)


if __name__ == "__main__":
    main()
