#!/usr/bin/env python3
"""Prepare a project for scene work: set the style and create stub scenes.

  python3 scaffold.py <slug> [--style <id>] [--safe-area on|off] [--list-styles]

--style writes script.json "style". Then every script scene without scenes/S<n>.tsx gets a
stub (from engine/scene-stub.tsx) that already compiles and is timed to its first words.
Existing scene files are never touched. Ends with a sync.
"""
import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[3] / "core"))
import rk  # noqa: E402


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("slug", nargs="?")
    ap.add_argument("--style")
    ap.add_argument("--safe-area", choices=["on", "off"], help="platform safe area on/off (writes script.json format.safe_area). Ask the user first.")
    ap.add_argument("--list-styles", action="store_true")
    a = ap.parse_args()
    idx = rk.styles_index()
    if a.list_styles:
        for s in idx["styles"]:
            star = " (default)" if s["id"] == idx["default"] else ""
            print(f"{s['id']}{star}: {s['summary']}  best for: {', '.join(s['best_for'])}")
        return
    if not a.slug:
        ap.error("slug is required")
    d, s = rk.project(a.slug)
    if a.style:
        rk.style(a.style)  # validates
        s["style"] = a.style
        rk.write_json(d / "script.json", s)
        rk.say(f"style -> {a.style}")
    if a.safe_area:
        s.setdefault("format", {})["safe_area"] = a.safe_area == "on"
        rk.write_json(d / "script.json", s)
        rk.say(f"safe area -> {a.safe_area}")
    elif "safe_area" not in s.get("format", {}):
        rk.die("safe area not decided yet. Ask the user whether to keep content inside the platform safe area, then pass --safe-area on|off.")
    if not s.get("style"):
        rk.die("no style chosen yet. Ask the user, then pass --style <id> (see --list-styles).")

    stub = (rk.ENGINE / "scene-stub.tsx").read_text(encoding="utf-8")
    (d / "scenes").mkdir(exist_ok=True)
    made = []
    for i, text in enumerate(rk.scene_texts(s), 1):
        p = d / "scenes" / f"S{i}.tsx"
        if p.exists():
            continue
        words = text.split()
        cue = " ".join(words[:3])
        title = " ".join(words[:5]).rstrip(".,!?:;")
        clean = lambda x: x.replace("\\", "").replace('"', "").replace("'", "")
        body = (stub.replace("__N__", str(i)).replace("__TEXT__", text.replace("\n", " "))
                .replace("__CUE__", clean(cue)).replace("__TITLE__", clean(title)))
        p.write_text(body, encoding="utf-8")
        made.append(p.name)
    rk.say(f"stub scenes created: {', '.join(made)}" if made else "all scene files already exist")
    extra = [p.name for p in rk.scene_files(d) if int(p.stem[1:]) > len(s["scenes"])]
    if extra:
        rk.say(f"WARNING: {', '.join(extra)} have no script scene and are ignored; delete them if they are leftovers")
    ent = next(x for x in idx["styles"] if x["id"] == s["style"])
    if ent.get("kits") or ent.get("tools"):
        rk.say(f"TOOLS: {s['style']} uses kits {', '.join(ent.get('kits', []))} and tools {', '.join(ent.get('tools', []))}. "
               "Details: python3 tools/tools.py show <id>; find more: python3 tools/tools.py search <words>")
    ref = rk.STYLES / s["style"] / "reference"
    imgs = sorted(p for p in ref.rglob("*") if p.suffix.lower() in (".jpg", ".jpeg", ".png", ".webp")) if ref.exists() else []
    if imgs:
        rk.say(f"REFERENCE: open and look at these example frames of the {s['style']} style before writing scenes (read {ref / 'README.md'}):")
        for p in imgs:
            rk.say(f"  {p}")
    rk.sync(a.slug)


if __name__ == "__main__":
    main()
