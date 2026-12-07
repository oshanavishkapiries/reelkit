#!/usr/bin/env python3
"""reelkit tool library: find the tools, components and theme features any style can use.

  python3 tools/tools.py search photo person        best matches for the words (tools first)
  python3 tools/tools.py show images                everything about one entry (usage, example, output)
  python3 tools/tools.py list [--kind tool|component|helper|theme] [--kit lib|motion|archive]
  python3 tools/tools.py check                      verify the registry against the files (paths, exports)

The registry is tools/index.json. Every entry works in every style: "made_for" only says which style
the piece was first designed for. Standard library only.
"""
import argparse
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
INDEX = ROOT / "tools" / "index.json"
KIND_ORDER = {"tool": 0, "theme": 1, "component": 2, "helper": 3}


def load():
    return json.loads(INDEX.read_text(encoding="utf-8"))


def words(s):
    return [w for w in re.split(r"[^a-z0-9]+", s.lower()) if w]


def score(e, terms):
    """Exact id/name/tag hits weigh most, then words in the summary."""
    sid, name = e["id"].lower(), e.get("name", "").lower()
    tags = {t.lower() for t in e.get("tags", [])}
    tag_words = set(w for t in tags for w in words(t))
    text = set(words(e.get("summary", "") + " " + e.get("notes", "")))
    total = 0
    for t in terms:
        s = 0
        if t == sid or t in words(name):
            s = 10
        elif t in tags or t in tag_words:
            s = 6
        elif any(x.startswith(t) for x in tags | tag_words | {sid}):
            s = 4
        elif t in text or any(x.startswith(t) for x in text):
            s = 2
        if not s:
            return 0  # every word must match somewhere
        total += s
    return total


def line(e, kits):
    where = e.get("path") or kits.get(e.get("kit", ""), {}).get("import", "")
    made = f"  (made for {e['made_for']})" if e.get("made_for") else ""
    return f"  {e['kind']:9} {e['id']:16} {where:28} {e['summary'][:90]}{'…' if len(e['summary']) > 90 else ''}{made}"


def cmd_search(a, reg):
    terms = words(" ".join(a.words))
    hits = sorted(((score(e, terms), e) for e in reg["entries"]), key=lambda x: (-x[0], KIND_ORDER.get(x[1]["kind"], 9)))
    hits = [e for s, e in hits if s > 0][: a.limit]
    if not hits:
        print(f"nothing matches {' '.join(a.words)!r}. Try fewer or simpler words, or: python3 tools/tools.py list")
        sys.exit(1)
    for e in hits:
        print(line(e, reg["kits"]))
    print("\nmore: python3 tools/tools.py show <id>")


def cmd_show(a, reg):
    e = next((x for x in reg["entries"] if x["id"].lower() == a.id.lower()), None)
    if not e:
        sys.exit(f"no entry {a.id!r}. Search: python3 tools/tools.py search <words>")
    kit = reg["kits"].get(e.get("kit", ""))
    print(f"{e['name']}  [{e['kind']}]")
    print(f"  {e['summary']}")
    if e.get("path"):
        print(f"  file:    {e['path']}")
    if kit:
        print(f"  kit:     {e['kit']} ({kit['file']}), import {{{e['id'] if e['kind'] == 'component' else '...'}}} from '{kit['import']}'")
    if e.get("made_for"):
        print(f"  made for {e['made_for']} (works in every style)")
    for k in ("use", "example", "output", "notes"):
        if e.get(k):
            v = e[k].replace("\n", "\n           ")
            print(f"  {k + ':':8} {v}")
    if e.get("needs"):
        print(f"  needs:   {', '.join(e['needs'])}")
    if e.get("related"):
        print(f"  related: {', '.join(e['related'])}")
    if e["kind"] == "tool" and e.get("path"):
        print(f"  help:    python3 {e['path']} --help")
    elif kit:
        print(f"  props:   read the comment above `export const {e['id']}` in {kit['file']}")


def cmd_list(a, reg):
    es = [e for e in reg["entries"] if (not a.kind or e["kind"] == a.kind) and (not a.kit or e.get("kit") == a.kit)]
    for e in sorted(es, key=lambda e: (KIND_ORDER.get(e["kind"], 9), e.get("kit", ""), e["id"].lower())):
        print(line(e, reg["kits"]))
    print(f"\n{len(es)} entries. Kits: " + ", ".join(f"{k} ({v['import']})" for k, v in reg["kits"].items()))


def cmd_check(a, reg):
    problems = []
    ids = [e["id"] for e in reg["entries"]]
    for d in {i for i in ids if ids.count(i) > 1}:
        problems.append(f"duplicate id {d!r}")
    exported = {}
    for k, kit in reg["kits"].items():
        f = ROOT / kit["file"]
        if not f.exists():
            problems.append(f"kit {k}: missing file {kit['file']}")
            continue
        exported[k] = set(re.findall(r"^export const ([A-Za-z]\w*)", f.read_text(encoding="utf-8"), re.M))
    registered = set()
    for e in reg["entries"]:
        for field in ("id", "kind", "name", "summary", "tags"):
            if not e.get(field):
                problems.append(f"{e.get('id', '?')}: missing {field}")
        if e.get("path") and not (ROOT / e["path"]).exists():
            problems.append(f"{e['id']}: path {e['path']} does not exist")
        if e["kind"] in ("component", "helper"):
            if e.get("kit") not in reg["kits"]:
                problems.append(f"{e['id']}: unknown kit {e.get('kit')!r}")
                continue
            names = re.findall(r"[A-Za-z]\w*", e["name"]) if e["kind"] == "helper" or "/" in e["name"] else [e["id"]]
            for n in names:
                registered.add((e["kit"], n))
                if n not in exported.get(e["kit"], set()):
                    problems.append(f"{e['id']}: {n} is not exported by {reg['kits'][e['kit']]['file']}")
        for r in e.get("related", []):
            if r not in ids:
                problems.append(f"{e['id']}: related {r!r} is not in the registry")
    # every exported React component in a kit should be findable
    for k, names in exported.items():
        src = (ROOT / reg["kits"][k]["file"]).read_text(encoding="utf-8")
        comps = set(re.findall(r"^export const ([A-Z]\w*): React\.FC", src, re.M)) - {"Bg"}
        for n in sorted(comps - {x for kk, x in registered if kk == k}):
            problems.append(f"{reg['kits'][k]['file']}: component {n} is not in tools/index.json")
    # what styles say they use must exist
    styles = json.loads((ROOT / "styles" / "index.json").read_text(encoding="utf-8"))["styles"]
    for st in styles:
        for k in st.get("kits", []):
            if k not in reg["kits"]:
                problems.append(f"style {st['id']}: kit {k!r} is not in tools/index.json")
        for t in st.get("tools", []):
            if t not in ids:
                problems.append(f"style {st['id']}: tool {t!r} is not in tools/index.json")
    if problems:
        print("\n".join("  " + p for p in problems))
        sys.exit(1)
    print(f"tool library OK: {len(reg['entries'])} entries, kits {', '.join(reg['kits'])}")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("search", help="find entries by words")
    s.add_argument("words", nargs="+")
    s.add_argument("--limit", type=int, default=10)
    s = sub.add_parser("show", help="everything about one entry")
    s.add_argument("id")
    s = sub.add_parser("list", help="list entries")
    s.add_argument("--kind", choices=list(KIND_ORDER))
    s.add_argument("--kit")
    sub.add_parser("check", help="verify the registry against the files")
    a = ap.parse_args()
    {"search": cmd_search, "show": cmd_show, "list": cmd_list, "check": cmd_check}[a.cmd](a, load())


if __name__ == "__main__":
    main()
