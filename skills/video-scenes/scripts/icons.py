#!/usr/bin/env python3
"""Search the tech logo pack (Simple Icons, installed by setup) for the name to use in <TechIcon name="...">.

  python3 skills/video-scenes/scripts/icons.py redis postgres "node.js"     look up one or more names
  python3 skills/video-scenes/scripts/icons.py --exact redis docker         exit 1 if a name has no icon

Prints:  slug   title   #brand-colour. Pass the slug (or the title) to <TechIcon name=...>.
Matches slug, title and known aliases, best match first. Offline: it reads engine/node_modules/simple-icons.
"""
import argparse
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[3] / "core"))
import rk  # noqa: E402


def norm(s):
    return re.sub(r"[^a-z0-9]", "", s.lower())


def names(ic):
    out = {norm(ic["slug"]), norm(ic["title"])}
    for v in (ic.get("aliases") or {}).values():
        out.update(norm(x if isinstance(x, str) else x.get("title", "")) for x in v)
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("query", nargs="+")
    ap.add_argument("--exact", action="store_true", help="only accept an exact slug/title/alias match; exit 1 if any is missing")
    ap.add_argument("--limit", type=int, default=6)
    a = ap.parse_args()
    cat = rk.icon_catalog()
    if not cat:
        rk.die("the icon pack is not installed. Run the setup skill first (python3 skills/setup/scripts/setup.py).")
    missing = 0
    for q in a.query:
        n = norm(q)
        exact = [ic for ic in cat if n in names(ic)]
        hits = exact or ([] if a.exact else sorted((ic for ic in cat if n and (n in norm(ic["slug"]) or n in norm(ic["title"]))), key=lambda ic: len(ic["slug"])))
        print(f"{q!r}:" + ("" if hits else "  no icon found (use a Lucide icon or a text Chip instead)"))
        missing += not hits
        for ic in hits[: a.limit]:
            print(f"  {ic['slug']:<24} {ic['title']:<28} #{ic['hex']}")
    sys.exit(1 if missing and a.exact else 0)


if __name__ == "__main__":
    main()
