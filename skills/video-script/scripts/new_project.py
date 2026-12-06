#!/usr/bin/env python3
"""Create a video project from the interview answers.

  python3 new_project.py "<title>" --platform reels --duration 60 [--aspect 9:16] [--style excalidraw-dark]
      [--safe-area on|off] [--voice af_heart] [--speed 1.0] [--brand beetlecode] [--slug my-video] [--brief brief.json | --brief-json '{...}']

Writes projects/<slug>/: brief.json (the answers), script.json (format, voice, style and
placeholder scenes for the agent to replace), and empty scenes/, assets/, voice/.
Prints the slug. Refuses to overwrite an existing project.
"""
import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[3] / "core"))
import rk  # noqa: E402


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("title")
    ap.add_argument("--slug")
    ap.add_argument("--platform", default="reels")
    ap.add_argument("--aspect")
    ap.add_argument("--safe-area", choices=["on", "off"], help="on = keep content inside the platform's safe area (UI rails, captions); off = full frame. Ask the user.")
    ap.add_argument("--duration", type=int, default=60, help="target length in seconds")
    ap.add_argument("--style", help="style id from styles/index.json (can be chosen later in video-scenes)")
    ap.add_argument("--voice", default="af_heart")
    ap.add_argument("--speed", type=float, default=1.0)
    ap.add_argument("--brand", help="brands/<name> for the outro logo")
    ap.add_argument("--brief", help="path to a JSON file with the interview answers")
    ap.add_argument("--brief-json", help="the interview answers as a JSON string")
    a = ap.parse_args()

    slug = a.slug or rk.slugify(a.title)
    d = rk.PROJECTS / slug
    if d.exists():
        rk.die(f"{d} already exists; pick another --slug or edit that project")
    reg = rk.platforms()
    if a.platform not in reg["platforms"]:
        rk.die(f"unknown platform {a.platform!r}; one of {', '.join(reg['platforms'])}")
    if a.style:
        rk.style(a.style)  # validates
    if a.brand and not (rk.BRANDS / a.brand / "brand.json").exists():
        rk.die(f"no brand at {rk.BRANDS / a.brand}")
    cap = reg["platforms"][a.platform]["max_seconds"]
    if a.duration > cap:
        rk.die(f"{a.duration}s is longer than the {reg['platforms'][a.platform]['name']} cap of {cap}s")

    brief = {}
    if a.brief:
        brief = rk.read_json(a.brief)
    elif a.brief_json:
        brief = json.loads(a.brief_json)
    brief = {"title": a.title, "platform": a.platform, "duration": a.duration, **brief}

    fmt = {"platform": a.platform, "duration": a.duration}
    if a.aspect:
        fmt["aspect"] = a.aspect
    if a.safe_area:
        fmt["safe_area"] = a.safe_area == "on"
    script = {
        "title": a.title,
        "format": fmt,
        "style": a.style,
        "voice": {"name": a.voice, "speed": a.speed, "gap": 0.6, "tail_pad": 1.5},
        "scenes": [
            {"text": "Hook sentence that stops the scroll. Then the problem in one line.", "keys": ["stops the scroll"]},
            {"text": "The idea, explained simply, with one concrete example.", "keys": ["one concrete example"]},
        ],
    }
    if a.brand:
        script["brand"] = a.brand
        script["outro"] = {"seconds": 3.0}
    for sub in ("scenes", "assets", "voice"):
        (d / sub).mkdir(parents=True)
    rk.write_json(d / "brief.json", brief)
    rk.write_json(d / "script.json", script)
    words = int(a.duration * rk.WPS * a.speed * 0.92)
    rk.say(f"created {d}")
    rk.say(f"target {a.duration}s ≈ {words} spoken words at speed {a.speed}. Replace the placeholder scenes in script.json,")
    rk.say(f"then check it: python3 check_script.py {slug}")
    print(slug)


if __name__ == "__main__":
    main()
