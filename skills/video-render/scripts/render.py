#!/usr/bin/env python3
"""Final render: one MP4 (or other format) into a folder the user picked.

  python3 render.py <slug> --out <folder> [--name <file>] [--quality high|medium|draft]
      [--codec h264|h265|vp9|prores] [--concurrency N] [--allow-draft] [--safe]
      [--no-thumbnail] [--thumbnail-format png|jpg]

Refuses to render with draft timing (no voice-over) unless --allow-draft. Renders to
projects/<slug>/build/out/ first, checks the duration, then copies to --out.
Also makes a thumbnail (one image, same size and style as the video) next to it: <name>-thumbnail.png.
"""
import argparse
import json
import os
import shutil
import subprocess
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[3] / "core"))
import rk  # noqa: E402

sys.path.insert(0, str(Path(__file__).resolve().parent))
from thumbnail import render_thumbnail  # noqa: E402

CRF = {"high": 16, "medium": 21, "draft": 28}
EXT = {"h264": "mp4", "h265": "mp4", "vp9": "webm", "prores": "mov"}


def duration(path):
    """Seconds, via system ffprobe or the one Remotion ships."""
    for cmd in (["ffprobe"], [rk.npx(), "remotion", "ffprobe"]):
        if cmd[0] == "ffprobe" and not shutil.which("ffprobe"):
            continue
        try:
            r = subprocess.run(cmd + ["-v", "error", "-show_entries", "format=duration", "-of", "json", str(path)],
                               cwd=rk.ENGINE, env={**os.environ, "RK_PROJECT": str(path.parent)}, capture_output=True, text=True, timeout=120)
            return float(json.loads(r.stdout)["format"]["duration"])
        except (OSError, ValueError, KeyError, subprocess.TimeoutExpired):
            continue
    return None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("slug")
    ap.add_argument("--out", required=True, help="folder to store the final video in")
    ap.add_argument("--name", help="file name (default: <slug>.<ext>)")
    ap.add_argument("--quality", choices=CRF, default="high")
    ap.add_argument("--codec", choices=EXT, default="h264")
    ap.add_argument("--concurrency", type=int, help="parallel browser tabs (default: Remotion picks from CPU count)")
    ap.add_argument("--allow-draft", action="store_true", help="render even without a voice-over (silent, draft timing)")
    ap.add_argument("--safe", action="store_true", help="render with the safe-area outline (for checking only)")
    ap.add_argument("--no-thumbnail", action="store_true", help="skip the automatic thumbnail")
    ap.add_argument("--thumbnail-format", choices=["png", "jpg"], default="png", help="thumbnail file type (jpg for platforms with a size limit)")
    a = ap.parse_args()
    rk.require_engine()

    info = rk.sync(a.slug, strict=not a.allow_draft)
    d, total, f = info["dir"], info["total"], info["format"]
    ext = EXT[a.codec]
    name = a.name or f"{a.slug}.{ext}"
    if not name.endswith("." + ext):
        name += "." + ext
    out_dir = Path(a.out).expanduser().resolve()
    out_dir.mkdir(parents=True, exist_ok=True)
    tmp = d / "build" / "out" / name
    tmp.parent.mkdir(parents=True, exist_ok=True)

    # the thumbnail first: it takes seconds, so a broken thumbnail design shows up before the long video render
    thumb = None
    if not a.no_thumbnail:
        stem = name.rsplit(".", 1)[0]
        thumb = out_dir / f"{stem}-thumbnail.{a.thumbnail_format}"
        rk.say(f"thumbnail {f['width']}x{f['height']} ({f['aspect']}), same size and style as the video")
        if not render_thumbnail(info, thumb):
            rk.say("WARNING: thumbnail failed (see above); the video render continues. Fix it, then run skills/video-render/scripts/thumbnail.py")
            thumb = None

    args = ["render", "src/index.ts", "ReelSafe" if a.safe else "Reel", str(tmp), f"--codec={a.codec}", "--overwrite"]
    if a.codec in ("h264", "h265", "vp9"):
        args.append(f"--crf={CRF[a.quality]}")
    if a.concurrency:
        args.append(f"--concurrency={a.concurrency}")
    args += rk.browser_args()
    frames = int(total * f["fps"] + 0.999)
    rk.say(f"rendering {a.slug}: {f['width']}x{f['height']} {f['fps']}fps, {total:.1f}s = {frames} frames, {a.codec} {a.quality}")
    t0 = time.time()
    r = rk.remotion(args, d)
    if r.returncode:
        rk.die("render failed (see output above)")
    took = time.time() - t0

    got = duration(tmp)
    if got is not None and abs(got - total) > 0.5:
        rk.say(f"WARNING: file is {got:.2f}s but the video should be {total:.2f}s")
    final = out_dir / name
    if final.resolve() != tmp.resolve():
        shutil.copy2(tmp, final)
    size = final.stat().st_size / 1e6
    rk.say(f"done in {took / 60:.1f} min ({took / max(frames, 1):.2f}s/frame)")
    rk.say(f"VIDEO {final}  ({size:.1f} MB, {got if got is not None else total:.2f}s)")
    if thumb:
        mb = thumb.stat().st_size / 1e6
        rk.say(f"THUMBNAIL {thumb}  ({mb:.2f} MB, {f['width']}x{f['height']})")
        if f["platform"] == "youtube" and mb > 2:
            rk.say("WARNING: YouTube thumbnails must be under 2 MB: re-run with --thumbnail-format jpg")


if __name__ == "__main__":
    main()
