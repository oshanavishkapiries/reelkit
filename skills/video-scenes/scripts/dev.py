#!/usr/bin/env python3
"""Dev mode: Remotion Studio with live reload for one project. Never renders a video.

  python3 dev.py <slug> [--port 3000] [--no-open]

Runs sync, starts `remotion studio` from the engine with RK_PROJECT set, and keeps watching
script.json, voice/ and assets/: when they change it re-syncs and Studio reloads.
Edits to scenes/*.tsx reload in Studio directly. Stop with Ctrl+C (or kill the process).
"""
import argparse
import os
import subprocess
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[3] / "core"))
import rk  # noqa: E402


def stamp(d):
    paths = [d / "script.json", *(d / "voice").glob("*.json"), *(d / "voice").glob("*.wav"), *(d / "scenes").glob("S*.tsx"), *(d / "thumbnail").glob("*.tsx")]
    if (d / "assets").exists():
        paths += [p for p in (d / "assets").rglob("*") if p.is_file()]
    # scene and thumbnail files are in the stamp only so that adding/removing one regenerates gen/scenes.ts and gen/thumbcomp.ts
    return tuple(sorted((str(p), p.stat().st_mtime) if p.suffix != ".tsx" else (str(p), 0) for p in paths if p.exists()))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("slug")
    ap.add_argument("--port", type=int, default=3000)
    ap.add_argument("--no-open", action="store_true", help="do not open a browser tab")
    a = ap.parse_args()
    rk.require_engine()
    d, _ = rk.project(a.slug)
    rk.sync(a.slug)
    cmd = [rk.npx(), "remotion", "studio", "src/index.ts", f"--port={a.port}"] + (["--no-open"] if a.no_open else [])
    env = {**os.environ, "RK_PROJECT": str(d.resolve())}
    proc = subprocess.Popen(cmd, cwd=rk.ENGINE, env=env)
    rk.say(f"Studio starting on http://localhost:{a.port} for {a.slug} (dev mode: preview only, no render)")
    last = stamp(d)
    try:
        while proc.poll() is None:
            time.sleep(1)
            now = stamp(d)
            if now != last:
                last = now
                try:
                    rk.sync(a.slug, quiet=True)
                    rk.say("re-synced (script/voice/assets changed)")
                except SystemExit:
                    rk.say("sync failed; fix the error above, Studio keeps the previous version")
    except KeyboardInterrupt:
        pass
    finally:
        if proc.poll() is None:
            proc.terminate()
    sys.exit(proc.returncode or 0)


if __name__ == "__main__":
    main()
