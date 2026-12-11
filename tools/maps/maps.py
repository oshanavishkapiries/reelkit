#!/usr/bin/env python3
"""Draw a political atlas map for a video, locally, from Natural Earth country shapes (public domain).

  python3 tools/maps/maps.py find soviet ukraine "united states"    country codes (ADM0_A3) to use below
  python3 tools/maps/maps.py presets                                 named country groups (ussr, warsaw-pact, nato-1949, ...)
  python3 tools/maps/maps.py render <slug> europe --bbox -12,34,80,72 \\
      --group "ussr;accent;UNION OF SOVIET SOCIALIST REPUBLICS" --group "USA,GBR,FRA;ally"

Writes projects/<slug>/assets/maps/<name>.svg (sea, coastal shallows, graticule, land, borders; no text)
and <name>.json (projection bbox, size, the labels and points to draw). Scenes show it with <MapView>
from '@rk/dossier':  import EUROPE from '@project/assets/maps/europe.json';  <MapView map={EUROPE} ...>
Labels are drawn by MapView in the style's own fonts (an SVG shown as an image cannot load web fonts).

--group "CODES;COLOUR;LABEL;LON,LAT"  CODES = comma list of ADM0_A3 codes or a preset name; COLOUR =
  accent | ally | enemy | neutral | dim | #hex (theme dossier.map colours when the style has them);
  LABEL (optional) = one big label for the group, placed at LON,LAT (default: its largest country's
  label point). Countries in a group lose their inner borders, so a group reads as one state.
--point "NAME@LON,LAT"  a city or base: dot + label.   --labels auto|none   country names (auto by zoom).
The first run downloads ne_50m_admin_0_countries (~3 MB) into .reelkit/maps/ and logs the source.
Standard library only.
"""
import argparse
import json
import math
import re
import sys
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "core"))
import rk  # noqa: E402

DATA_URL = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson"
DATA = rk.STATE / "maps" / "ne_50m_admin_0_countries.geojson"
CREDIT = "Natural Earth 1:50m Admin 0 Countries | public domain | naturalearthdata.com | " + DATA_URL

PRESETS = {
    "ussr": "RUS,UKR,BLR,MDA,EST,LVA,LTU,GEO,ARM,AZE,KAZ,UZB,TKM,KGZ,TJK",
    "warsaw-pact": "RUS,UKR,BLR,MDA,EST,LVA,LTU,GEO,ARM,AZE,KAZ,UZB,TKM,KGZ,TJK,POL,DEU,CZE,SVK,HUN,ROU,BGR,ALB",
    "nato-1949": "USA,CAN,GBR,FRA,BEL,NLD,LUX,NOR,DNK,ISL,ITA,PRT",
    "eu": "AUT,BEL,BGR,HRV,CYP,CZE,DNK,EST,FIN,FRA,DEU,GRC,HUN,IRL,ITA,LVA,LTU,LUX,MLT,NLD,POL,PRT,ROU,SVK,SVN,ESP,SWE",
    "yugoslavia": "SVN,HRV,BIH,SRB,MNE,MKD,KOS",
    "arab-league": "DZA,BHR,COM,DJI,EGY,IRQ,JOR,KWT,LBN,LBY,MRT,MAR,OMN,PSX,QAT,SAU,SOM,SDN,SYR,TUN,ARE,YEM",
}

# default palette (the dossier atlas look); a style's theme.json "dossier": {"map": {...}} overrides it
PALETTE = {
    "sea": "#a9d2e0", "shallow": "#d3ecf2", "land": "#71877a", "border": "#c9d6cf", "grid": "#ffffff",
    "accent": "#c25048", "ally": "#4f7fa8", "enemy": "#c25048", "neutral": "#b9a77a", "dim": "#93a39a",
}


def load():
    if not DATA.exists():
        DATA.parent.mkdir(parents=True, exist_ok=True)
        rk.say(f"downloading Natural Earth countries (public domain) -> {DATA}")
        req = urllib.request.Request(DATA_URL, headers={"User-Agent": "reelkit/2.0 (local video tool)"})
        with urllib.request.urlopen(req, timeout=120) as r:
            DATA.write_bytes(r.read())
    return json.loads(DATA.read_text())["features"]


def code(f):
    return f["properties"]["ADM0_A3"]


def norm(s):
    return re.sub(r"[^a-z0-9]", "", s.lower())


# ---------------------------------------------------------------- projection (Web Mercator)

def merc(lon, lat):
    lat = max(-85.0, min(85.0, lat))
    return (lon + 180) / 360, (1 - math.log(math.tan(math.radians(lat)) + 1 / math.cos(math.radians(lat))) / math.pi) / 2


def inv_lat(y):
    return math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y))))


class View:
    def __init__(self, bbox, width, height=None):
        lon0, lat0, lon1, lat1 = bbox
        x0, y1 = merc(lon0, lat0)
        x1, y0 = merc(lon1, lat1)
        if height:  # widen the latitude span to fit the requested aspect, around the centre
            want = (x1 - x0) * height / width
            cy = (y0 + y1) / 2
            y0, y1 = cy - want / 2, cy + want / 2
        self.x0, self.y0, self.x1, self.y1 = x0, y0, x1, y1
        self.w = width
        self.h = round(width * (y1 - y0) / (x1 - x0))
        self.bbox = [lon0, round(inv_lat(y1), 4), lon1, round(inv_lat(y0), 4)]

    def px(self, lon, lat):
        x, y = merc(lon, lat)
        return (x - self.x0) / (self.x1 - self.x0) * self.w, (y - self.y0) / (self.y1 - self.y0) * self.h


def rings(geom):
    if geom["type"] == "Polygon":
        return [geom["coordinates"]]
    if geom["type"] == "MultiPolygon":
        return geom["coordinates"]
    return []


def path_of(view, geom, pad):
    out = []
    for poly in rings(geom):
        for ring in poly:
            pts = [view.px(lon, lat) for lon, lat in ring]
            xs, ys = [p[0] for p in pts], [p[1] for p in pts]
            if max(xs) < -pad or min(xs) > view.w + pad or max(ys) < -pad or min(ys) > view.h + pad:
                continue
            if max(xs) - min(xs) > view.w * 3:  # a ring wrapped round the antimeridian: skip rather than smear
                continue
            out.append("M" + " L".join(f"{x:.1f},{y:.1f}" for x, y in pts) + "Z")
    return "".join(out)


def colour(name, pal):
    return name if name.startswith("#") else pal.get(name, pal["accent"])


def area(geom):
    best = 0
    for poly in rings(geom):
        r = poly[0]
        a = abs(sum(r[i][0] * r[i - 1][1] - r[i - 1][0] * r[i][1] for i in range(len(r)))) / 2
        best = max(best, a)
    return best


# ---------------------------------------------------------------- commands

def cmd_find(a):
    feats = load()
    for q in a.query:
        n = norm(q)
        hits = [f for f in feats if any(n in norm(str(f["properties"].get(k) or "")) for k in ("NAME", "NAME_LONG", "ADMIN", "FORMAL_EN", "ADM0_A3"))]
        rk.say(f"{q}:")
        for f in hits[:8]:
            p = f["properties"]
            rk.say(f"  {p['ADM0_A3']}  {p['NAME']}  (label at {p['LABEL_X']:.2f},{p['LABEL_Y']:.2f})")
        if not hits:
            rk.say("  (none)")


def cmd_presets(a):
    for k, v in PRESETS.items():
        rk.say(f"  {k:12s} {v}")


def cmd_render(a):
    d, script = rk.project(a.slug)
    pal = dict(PALETTE)
    try:
        _, theme = rk.style(script.get("style") or rk.styles_index()["default"])
        pal.update((theme.get("dossier") or {}).get("map") or {})
    except SystemExit:
        pass
    feats = load()
    by = {code(f): f for f in feats}
    bbox = [float(v) for v in a.bbox.split(",")]
    if len(bbox) != 4 or bbox[0] >= bbox[2] or bbox[1] >= bbox[3]:
        rk.die("--bbox is west,south,east,north in degrees, e.g. -12,34,80,72")
    view = View(bbox, a.width, a.height)
    pad = view.w * 0.05

    groups, fill, merged, glabels = [], {}, set(), []
    for g in a.group or []:
        parts = [p.strip() for p in g.split(";")]
        codes = PRESETS.get(parts[0].lower(), parts[0])
        codes = [c.strip().upper() for c in codes.split(",") if c.strip()]
        bad = [c for c in codes if c not in by]
        if bad:
            rk.die(f"unknown country code(s) {', '.join(bad)}. Look them up: python3 tools/maps/maps.py find <name>")
        col = colour(parts[1] if len(parts) > 1 and parts[1] else "accent", pal)
        for c in codes:
            fill[c] = col
            if len(codes) > 1:
                merged.add(c)
        if len(parts) > 2 and parts[2]:
            if len(parts) > 3 and parts[3]:
                lon, lat = (float(v) for v in parts[3].split(","))
            else:
                big = max(codes, key=lambda c: area(by[c]["geometry"]))
                lon, lat = by[big]["properties"]["LABEL_X"], by[big]["properties"]["LABEL_Y"]
            glabels.append({"text": parts[2], "lon": lon, "lat": lat, "rank": 0, "group": True, "on": col, "codes": codes})
        groups.append(codes)

    land, borders, shallows = [], [], []
    for f in feats:
        p = path_of(view, f["geometry"], pad)
        if not p:
            continue
        c = code(f)
        col = fill.get(c, pal["land"])
        land.append(f'<path d="{p}" fill="{col}" stroke="{col}" stroke-width="1.2"/>')
        shallows.append(p)
        if c not in merged:
            borders.append(p)
    # inner borders of merged groups are skipped above; their outer edge still shows where they meet a
    # neighbour (drawn by the neighbour's own border)
    sw = max(1.2, view.w / 1600)
    grid = []
    step = 10 if (bbox[2] - bbox[0]) > 30 else 5
    for lon in range(-180, 181, step):
        x, _ = view.px(lon, 0)
        if 0 <= x <= view.w:
            grid.append(f"M{x:.1f},0 L{x:.1f},{view.h}")
    for lat in range(-80, 81, step):
        _, y = view.px(0, lat)
        if 0 <= y <= view.h:
            grid.append(f"M0,{y:.1f} L{view.w},{y:.1f}")

    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" width="{view.w}" height="{view.h}" viewBox="0 0 {view.w} {view.h}">
<defs><filter id="soft" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="{view.w / 260:.1f}"/></filter>
<radialGradient id="sea" cx="50%" cy="45%" r="75%"><stop offset="0" stop-color="{pal['sea']}"/><stop offset="1" stop-color="{pal['sea']}" stop-opacity="0.82"/></radialGradient></defs>
<rect width="100%" height="100%" fill="#7fb4c9"/><rect width="100%" height="100%" fill="url(#sea)"/>
<g filter="url(#soft)" fill="none" stroke="{pal['shallow']}" stroke-width="{view.w / 90:.1f}" stroke-linejoin="round" opacity="0.9"><path d="{''.join(shallows)}"/></g>
<path d="{''.join(grid)}" stroke="{pal['grid']}" stroke-opacity="0.28" stroke-width="{sw:.1f}" fill="none"/>
<g stroke-linejoin="round">{''.join(land)}</g>
<path d="{''.join(borders)}" fill="none" stroke="{pal['border']}" stroke-opacity="0.75" stroke-width="{sw:.1f}" stroke-linejoin="round"/>
</svg>'''

    # automatic country labels: bigger countries first, more of them the closer the view
    span = bbox[2] - bbox[0]
    maxrank = 2 if span > 150 else 3 if span > 80 else 4 if span > 40 else 5 if span > 18 else 6
    labels = list(glabels)
    grouped = {c for gl in glabels for c in gl["codes"]}
    if a.labels == "auto":
        for f in feats:
            p = f["properties"]
            c = code(f)
            if c in grouped or p.get("LABELRANK", 9) > maxrank:
                continue
            x, y = view.px(p["LABEL_X"], p["LABEL_Y"])
            if 0.04 * view.w < x < 0.96 * view.w and 0.04 * view.h < y < 0.96 * view.h:
                labels.append({"text": p["NAME"].upper(), "lon": p["LABEL_X"], "lat": p["LABEL_Y"], "rank": p["LABELRANK"], "on": fill.get(c, pal["land"])})
    # drop labels that would collide (estimated at on-screen size: ~30 px letters, wide tracking),
    # keeping group labels and bigger countries first
    k = 1.15  # typical map scale on screen (MapView covers the frame)
    kept, boxes = [], []
    for gl in sorted(labels, key=lambda l: l["rank"]):
        x, y = view.px(gl["lon"], gl["lat"])
        size = (44 if gl.get("group") else 32) / k
        w2, h2 = len(gl["text"]) * size * (1.15 if gl.get("group") else 0.85) / 2, size * 0.8
        box = (x - w2, y - h2, x + w2, y + h2)
        if not gl.get("group") and any(box[0] < b[2] and b[0] < box[2] and box[1] < b[3] and b[1] < box[3] for b in boxes):
            continue
        boxes.append(box)
        kept.append(gl)
    labels = kept
    for gl in labels:
        gl.pop("codes", None)
    points = []
    for pt in a.point or []:
        name, _, ll = pt.partition("@")
        lon, lat = (float(v) for v in ll.split(","))
        points.append({"text": name.strip(), "lon": lon, "lat": lat})

    out = d / "assets" / "maps"
    out.mkdir(parents=True, exist_ok=True)
    (out / f"{a.name}.svg").write_text(svg)
    meta = {"src": f"maps/{a.name}.svg", "bbox": view.bbox, "w": view.w, "h": view.h, "labels": labels, "points": points,
            "colors": {k: pal[k] for k in ("accent", "ally", "enemy", "neutral", "land", "sea")}}
    rk.write_json(out / f"{a.name}.json", meta)
    src = d / "assets" / "SOURCES.txt"
    line = f"maps/{a.name}.svg | {CREDIT}"
    if not src.exists() or line not in src.read_text():
        with src.open("a") as fh:
            fh.write(line + "\n")
    kb = (out / f"{a.name}.svg").stat().st_size // 1024
    rk.say(f"wrote {out / (a.name + '.svg')} ({view.w}x{view.h}, {kb} KB, {len(labels)} labels) and {a.name}.json")
    var = re.sub(r"[^A-Za-z0-9]", "_", a.name).upper()
    rk.say(f"in a scene:  import {var} from '@project/assets/maps/{a.name}.json';  <MapView map={{{var}}} at={{...}} cam={{[...]}}>...</MapView>")


def main():
    ap = argparse.ArgumentParser(description="Political atlas maps from Natural Earth (public domain), drawn locally.")
    sub = ap.add_subparsers(dest="cmd", required=True)
    f = sub.add_parser("find", help="look up country codes")
    f.add_argument("query", nargs="+")
    sub.add_parser("presets", help="list named country groups")
    r = sub.add_parser("render", help="draw a map into a project's assets/maps/")
    r.add_argument("slug")
    r.add_argument("name", help="file name, e.g. europe")
    r.add_argument("--bbox", required=True, help="west,south,east,north in degrees")
    r.add_argument("--width", type=int, default=2400, help="px (default 2400)")
    r.add_argument("--height", type=int, help="px; widens the latitude span to this aspect")
    r.add_argument("--group", action="append", help='"CODES;COLOUR;LABEL;LON,LAT" (repeatable)')
    r.add_argument("--point", action="append", help='"NAME@LON,LAT" (repeatable)')
    r.add_argument("--labels", choices=["auto", "none"], default="auto")
    a = ap.parse_args()
    {"find": cmd_find, "presets": cmd_presets, "render": cmd_render}[a.cmd](a)


if __name__ == "__main__":
    main()
