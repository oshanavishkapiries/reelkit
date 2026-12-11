#!/usr/bin/env python3
"""Check a project's script.json before recording the voice-over.

  python3 check_script.py <slug>

Reports per-scene word counts and estimated seconds, the total against the target duration
and the platform cap, and key phrases that do not appear in their scene text.
Exit code 1 when something must be fixed (over the cap, broken keys, empty scenes).
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[3] / "core"))
import rk  # noqa: E402


def main():
    if len(sys.argv) != 2:
        rk.die("usage: check_script.py <slug>")
    d, s = rk.project(sys.argv[1])
    f = rk.fmt(s)
    if not rk.narrated(s):
        tm = rk.timeline_timing(s)
        print(f"{s.get('title')}  ·  {f['platform']} {f['aspect']}  ·  no narration (music and sound effects)")
        for sc, x in zip(tm["scenes"], s["scenes"]):
            print(f"  S{sc['scene']:<2} {sc['start']:6.2f}s +{sc['duration']:5.2f}s  {(x.get('text') or '')[:70]}")
        print(f"\ntotal {tm['total']:.2f}s, platform cap {f['max_seconds']}s")
        if tm["total"] > f["max_seconds"]:
            rk.die("over the platform cap: shorten scenes")
        print("script OK. Next: the video-scenes skill (skills/video-scenes); no voice-over step.")
        return
    v = s.get("voice", {})
    rate = rk.WPS * v.get("speed", 1.0)
    errors, warns = [], []
    print(f"{s.get('title')}  ·  {f['platform']} {f['aspect']}  ·  style {s.get('style') or '(not chosen yet)'}  ·  voice {v.get('name')}")
    for i, sc in enumerate(s["scenes"], 1):
        text = sc["text"] if isinstance(sc, dict) else sc
        n = len(text.split())
        print(f"  S{i:<2} {n:4d} words  ~{n / rate:5.1f}s  {text[:70]}{'…' if len(text) > 70 else ''}")
        if n == 0:
            errors.append(f"scene {i} is empty")
        if "Hook sentence that stops the scroll" in text or "The idea, explained simply" in text:
            errors.append(f"scene {i} still has placeholder text")
        low = " " + " ".join(rk.norm(w) for w in text.split()) + " "
        for k in (sc.get("keys", []) if isinstance(sc, dict) else []):
            k = {"show": k} if isinstance(k, str) else k
            if "at" in k:
                continue
            say = k.get("say", k["show"])
            if " " + " ".join(rk.norm(w) for w in say.split() if rk.norm(w)) + " " not in low:
                errors.append(f"scene {i}: key {say!r} is not in the scene text (use \"say\" with the exact spoken words)")
    est = rk.estimate_seconds(s)
    target = f.get("target_seconds")
    print(f"\nestimated length {est:.0f}s" + (f" (target {target}s)" if target else "") + f", platform cap {f['max_seconds']}s")
    if est > f["max_seconds"]:
        errors.append(f"estimated {est:.0f}s is over the {f['platform']} cap of {f['max_seconds']}s: cut text")
    elif target and abs(est - target) > max(8, target * 0.15):
        warns.append(f"estimated {est:.0f}s vs target {target}s: {'cut' if est > target else 'add'} about {abs(est - target) * rate:.0f} words")
    if f["platform"] in ("reels", "tiktok", "shorts") and s["scenes"]:
        first = s["scenes"][0]
        n = len((first["text"] if isinstance(first, dict) else first).split())
        if n / rate > 6:
            warns.append(f"the hook (scene 1) takes ~{n / rate:.0f}s; short-form hooks work best under ~5s")
    for w in warns:
        print("  warn:", w)
    for e in errors:
        print("  FIX: ", e)
    if errors:
        sys.exit(1)
    print("script OK. Next: the video-voice skill (skills/video-voice) (or start scenes on draft timing with the video-scenes skill (skills/video-scenes))")


if __name__ == "__main__":
    main()
