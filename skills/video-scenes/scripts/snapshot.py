#!/usr/bin/env python3
"""Single-frame PNG snapshots, so the agent can look at its own layout. Not a video render.

  python3 snapshot.py <slug> <seconds...> [--safe] [--scale 0.5]

Writes projects/<slug>/build/snapshots/<sec>.png (old snapshots are removed first).
--safe draws the platform safe area as a dashed green box.
"""
import argparse
import os
import shutil
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[3] / "core"))
import rk  # noqa: E402


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("slug")
    ap.add_argument("times", nargs="+", type=float)
    ap.add_argument("--safe", action="store_true")
    ap.add_argument("--scale", type=float, default=0.5)
    a = ap.parse_args()
    rk.require_engine()
    info = rk.sync(a.slug, quiet=True)
    d = info["dir"]
    bad = [t for t in a.times if t < 0 or t >= info["total"]]
    if bad:
        rk.die(f"times out of range (video is {info['total']:.2f}s): {bad}")
    out = d / "build" / "snapshots"
    shutil.rmtree(out, ignore_errors=True)
    env = {**os.environ, "RK_PROJECT": str(d.resolve()), "COMP": "ReelSafe" if a.safe else "Reel", "SCALE": str(a.scale)}
    b = rk.config().get("browser") or {}
    if b.get("path"):
        env["RK_BROWSER"], env["RK_CHROME_MODE"] = b["path"], b.get("mode", "chrome-for-testing")
    r = subprocess.run(["node", "snapshot.mjs", str(out), *[str(t) for t in a.times]], cwd=rk.ENGINE, env=env)
    if r.returncode:
        rk.die("snapshot failed (see output above)")
    rk.say(f"snapshots in {out}")


if __name__ == "__main__":
    main()
