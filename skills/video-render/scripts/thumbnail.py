#!/usr/bin/env python3
"""Thumbnail for a video: one still image at the video's size (same aspect ratio) and in its style.

  python3 thumbnail.py <slug> --scaffold                 copy a starter to projects/<slug>/thumbnail/Thumbnail.tsx to design
  python3 thumbnail.py <slug> --preview                  quick look at half size -> projects/<slug>/build/thumbnail/preview.png
  python3 thumbnail.py <slug> --out <folder> [--name <file>] [--format png|jpg]     final image

render.py calls this automatically after the video. Without projects/<slug>/thumbnail/Thumbnail.tsx the
automatic layout is used (engine/src/thumbnail.tsx, settings in script.json "thumbnail").
"""
import argparse
import shutil
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[3] / "core"))
import rk  # noqa: E402

EXT = {"png": "png", "jpg": "jpg"}


def scaffold(slug):
    d, _ = rk.project(slug)
    p = d / "thumbnail" / "Thumbnail.tsx"
    if p.exists():
        rk.die(f"{p} already exists; edit it directly")
    p.parent.mkdir(exist_ok=True)
    shutil.copy(rk.ENGINE / "thumbnail-stub.tsx", p)
    rk.say(f"created {p}: edit it, then check it with --preview")
    rk.sync(slug, quiet=True)


def render_thumbnail(info, out_file, scale=1.0):
    """Render the Thumbnail still of a synced project (info = rk.sync result) to out_file (.png or .jpg).
    Returns True on success. Never raises for a failed render, so a thumbnail problem can't lose a finished video."""
    out_file = Path(out_file)
    out_file.parent.mkdir(parents=True, exist_ok=True)
    jpg = out_file.suffix.lower() in (".jpg", ".jpeg")
    args = ["still", "src/index.ts", "Thumbnail", str(out_file), f"--image-format={'jpeg' if jpg else 'png'}", "--overwrite", f"--scale={scale}"]
    if jpg:
        args.append("--jpeg-quality=92")
    args += rk.browser_args()
    r = rk.remotion(args, info["dir"])
    return r.returncode == 0 and out_file.exists()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("slug")
    ap.add_argument("--scaffold", action="store_true", help="create projects/<slug>/thumbnail/Thumbnail.tsx from the starter")
    ap.add_argument("--preview", action="store_true", help="half-size image in build/thumbnail/, nothing else")
    ap.add_argument("--out", help="folder for the final image")
    ap.add_argument("--name", help="file name (default: <slug>-thumbnail.<ext>)")
    ap.add_argument("--format", choices=EXT, default="png")
    a = ap.parse_args()
    rk.require_engine()
    if a.scaffold:
        scaffold(a.slug)
        return
    if not a.preview and not a.out:
        rk.die("pass --preview to look at it, or --out <folder> for the final image")
    info = rk.sync(a.slug, quiet=True)
    f = info["format"]
    custom = (info["dir"] / "thumbnail" / "Thumbnail.tsx").exists()
    if a.preview:
        target, scale = info["dir"] / "build" / "thumbnail" / "preview.png", 0.5
    else:
        name = a.name or f"{a.slug}-thumbnail.{EXT[a.format]}"
        if not name.lower().endswith((".png", ".jpg", ".jpeg")):
            name += "." + EXT[a.format]
        target, scale = Path(a.out).expanduser().resolve() / name, 1.0
    rk.say(f"thumbnail {f['width']}x{f['height']} ({f['aspect']}) · style {info['style']['id']} · {'custom design' if custom else 'automatic layout'}")
    if not render_thumbnail(info, target, scale):
        rk.die("thumbnail render failed (see output above)")
    rk.say(f"THUMBNAIL {target}  ({target.stat().st_size / 1e6:.2f} MB)")


if __name__ == "__main__":
    main()
