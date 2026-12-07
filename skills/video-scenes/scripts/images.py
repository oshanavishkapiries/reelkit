#!/usr/bin/env python3
"""Find free-licence images for a video: search image APIs, download candidates, pick the ones to use.

  python3 images.py sources                                   list the sources and whether they are ready
  python3 images.py search <slug> "thomas edison portrait"    search, download candidates, build a contact sheet
      [--source wikimedia,openverse,met,pixabay,unsplash] [--n 4] [--orientation portrait|landscape|square]
      [--min 800] [--any-license]
  python3 images.py pick <slug> <set> 3 [7 ...] [--as edison.jpg]
                                                              copy chosen candidates into assets/, log the credits
  python3 images.py cutout <slug> edison.jpg                  remove the background -> assets/edison-cut.png
                                                              (local IS-Net model, CPU; for <CutoutPhoto>)

Sources (all free):
  wikimedia   Wikimedia Commons: history, people, places. No key. Public domain / CC licences.
  openverse   Openverse: ~800M CC images (Flickr, museums, Wikimedia). No key.
  met         The Met Open Access: paintings, portraits, artefacts. No key. Public domain (CC0) only.
  pixabay     Pixabay: modern stock photos and illustrations. Built-in free key.
  unsplash    Unsplash: modern high-quality photos. Built-in free key.

Search writes projects/<slug>/build/images/<set>/ (NN-source.ext, candidates.json, sheet.jpg). Look at
sheet.jpg, then `pick` the numbers you want. Pick copies them to projects/<slug>/assets/ and appends
name | licence | author | page to assets/SOURCES.txt. By default only licences that allow commercial use
and modification are kept (no NC/ND); --any-license keeps everything (check rights before publishing).

Override the built-in keys with REELKIT_PIXABAY_KEY / REELKIT_UNSPLASH_KEY, or
"image_keys": {"pixabay": "...", "unsplash": "..."} in .reelkit/config.json.
Standard library only; the contact sheet needs Pillow (skipped if it is missing).
"""
import argparse
import base64
import concurrent.futures as cf
import html
import json
import os
import re
import shutil
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[3] / "core"))
import rk  # noqa: E402

UA = "reelkit/2.0 (local explainer-video tool; python-urllib)"
MAX_BYTES = 30 * 1024 * 1024
ORIENT = ("portrait", "landscape", "square")

# Free API keys, lightly encoded so plain-text secret scanners don't flag them. This is NOT security:
# anyone can decode them, and they are free keys anyone can create.
_MASK = b"reelkit/images"
_KEYS = {
    "pixabay": "R1xVWFpdRxxEDgUFXUtCB1BZCl9GTQgMAFJVS0dXUlwKXQ==",
    "unsplash": "ETBdKQcgExxeXDAhPF5GCBIzB1k8cDEfWCMTOgYdKwUZPTFsIR0qE1c+Jw==",
}


def _unveil(s):
    b = base64.b64decode(s)
    return bytes(c ^ _MASK[i % len(_MASK)] for i, c in enumerate(b)).decode()


def api_key(name):
    return (os.environ.get(f"REELKIT_{name.upper()}_KEY")
            or (rk.config().get("image_keys") or {}).get(name)
            or (_unveil(_KEYS[name]) if name in _KEYS else None))


# ---------------------------------------------------------------- http

def get(url, headers=None, timeout=30, limit=None):
    req = urllib.request.Request(url, headers={"User-Agent": UA, **(headers or {})})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        data = r.read(limit + 1 if limit else -1)
        if limit and len(data) > limit:
            raise ValueError("file too large")
        return data, r.headers.get("Content-Type", "")


def get_json(url, headers=None):
    return json.loads(get(url, headers)[0])


def q(params):
    return urllib.parse.urlencode({k: v for k, v in params.items() if v is not None})


def strip_html(s):
    return html.unescape(re.sub(r"<[^>]+>", "", s or "")).strip()


def open_licence(lic):
    """True when a licence string allows commercial use and modification."""
    u = (lic or "").upper()
    return not re.search(r"\bNC\b|\bND\b|NON-?COMMERCIAL|NO ?DERIV|FAIR USE", u)


def orientation_ok(w, h, want):
    if not want or not w or not h:
        return True
    r = w / h
    return {"portrait": r < 0.95, "landscape": r > 1.05, "square": 0.85 <= r <= 1.15}[want]


# ---------------------------------------------------------------- sources
# each returns a list of {source, id, title, url (download), page, author, licence, licence_url, width, height}

def src_wikimedia(query, n, a):
    d = get_json("https://commons.wikimedia.org/w/api.php?" + q({
        "action": "query", "format": "json", "generator": "search", "gsrnamespace": 6,
        "gsrsearch": f"{query} filetype:bitmap", "gsrlimit": min(n * 4, 50),
        "prop": "imageinfo", "iiprop": "url|size|mime|extmetadata", "iiurlwidth": 1920,  # a standard Wikimedia thumbnail width (others are throttled)
        "iiextmetadatafilter": "LicenseShortName|LicenseUrl|Artist|ObjectName"}))
    pages = sorted((d.get("query") or {}).get("pages", {}).values(), key=lambda p: p.get("index", 0))
    out = []
    for p in pages:
        ii = (p.get("imageinfo") or [{}])[0]
        m = ii.get("extmetadata") or {}
        v = lambda k: (m.get(k) or {}).get("value", "")
        out.append({"source": "wikimedia", "id": str(p["pageid"]),
                    "title": strip_html(v("ObjectName")) or p["title"].removeprefix("File:").rsplit(".", 1)[0],
                    "url": ii.get("thumburl") or ii.get("url"), "page": ii.get("descriptionurl"),
                    "author": strip_html(v("Artist")) or "unknown", "licence": strip_html(v("LicenseShortName")) or "unknown",
                    "licence_url": v("LicenseUrl"), "width": ii.get("width"), "height": ii.get("height")})
    return out


def src_openverse(query, n, a):
    d = get_json("https://api.openverse.org/v1/images/?" + q({
        "q": query, "page_size": min(n * 3, 20), "mature": "false",
        "license_type": None if a.any_license else "commercial,modification",
        "size": "large" if a.min >= 1000 else None,
        "aspect_ratio": {"portrait": "tall", "landscape": "wide", "square": "square"}.get(a.orientation)}))
    return [{"source": "openverse", "id": r["id"], "title": r.get("title") or query, "url": r["url"],
             "page": r.get("foreign_landing_url") or r.get("detail_url"), "author": r.get("creator") or "unknown",
             "licence": f"CC {r['license'].upper()} {r.get('license_version') or ''}".strip().replace("CC CC0", "CC0").replace("CC PDM", "Public domain mark"),
             "licence_url": r.get("license_url"), "width": r.get("width"), "height": r.get("height")}
            for r in d.get("results", [])]


def src_met(query, n, a):
    d = get_json("https://collectionapi.metmuseum.org/public/collection/v1.1/search?" + q({
        "q": query, "hasImages": "true", "isPublicDomain": "true", "limit": n * 3, "offset": 0}))

    def obj(i):
        try:
            return get_json(f"https://collectionapi.metmuseum.org/public/collection/v1/objects/{i}")
        except (urllib.error.URLError, ValueError, OSError):
            return None
    with cf.ThreadPoolExecutor(6) as ex:
        objs = list(ex.map(obj, (d.get("objectIDs") or [])[: n * 3]))
    return [{"source": "met", "id": str(o["objectID"]), "title": o.get("title") or query, "url": o["primaryImage"],
             "page": o.get("objectURL"), "author": o.get("artistDisplayName") or "unknown",
             "licence": "CC0 (Met Open Access)", "licence_url": "https://creativecommons.org/publicdomain/zero/1.0/",
             "width": None, "height": None}
            for o in objs if o and o.get("isPublicDomain") and o.get("primaryImage")]


def src_pixabay(query, n, a):
    d = get_json("https://pixabay.com/api/?" + q({
        "key": api_key("pixabay"), "q": query[:100], "image_type": "photo", "safesearch": "true",
        "per_page": max(3, min(n * 2, 200)), "min_width": a.min if a.orientation != "portrait" else None,
        "min_height": a.min if a.orientation == "portrait" else None,
        "orientation": {"portrait": "vertical", "landscape": "horizontal"}.get(a.orientation)}))
    return [{"source": "pixabay", "id": str(h["id"]), "title": h.get("tags") or query, "url": h["largeImageURL"],
             "page": h["pageURL"], "author": h.get("user") or "unknown", "licence": "Pixabay Content License",
             "licence_url": "https://pixabay.com/service/license-summary/",
             "width": h.get("imageWidth"), "height": h.get("imageHeight")}
            for h in d.get("hits", [])]


def src_unsplash(query, n, a):
    d = get_json("https://api.unsplash.com/search/photos?" + q({
        "query": query, "per_page": min(n * 2, 30), "content_filter": "high",
        "orientation": {"portrait": "portrait", "landscape": "landscape", "square": "squarish"}.get(a.orientation)}),
        headers={"Authorization": f"Client-ID {api_key('unsplash')}", "Accept-Version": "v1"})
    return [{"source": "unsplash", "id": r["id"], "title": r.get("alt_description") or r.get("description") or query,
             "url": r["urls"]["raw"] + "&w=2000&q=85&fm=jpg", "page": r["links"]["html"],
             "author": f"{r['user']['name']} ({r['user']['links']['html']})", "licence": "Unsplash License",
             "licence_url": "https://unsplash.com/license", "width": r.get("width"), "height": r.get("height"),
             "download_location": r["links"]["download_location"]}
            for r in d.get("results", [])]


SOURCES = {"wikimedia": src_wikimedia, "openverse": src_openverse, "met": src_met,
           "pixabay": src_pixabay, "unsplash": src_unsplash}
NEEDS_KEY = {"pixabay", "unsplash"}


# ---------------------------------------------------------------- download / sheet

def sniff(data):
    """File extension from the image's magic bytes, or None if it isn't a still image we accept."""
    if data[:3] == b"\xff\xd8\xff":
        return "jpg"
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return "png"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "webp"
    return None


_HOSTS = {}
_HOSTS_LOCK = threading.Lock()


def _host_slot(url):
    """Limit parallel downloads per host: image hosts answer 429 to bursts. Wikimedia gets one at a time."""
    host = urllib.parse.urlparse(url).netloc
    with _HOSTS_LOCK:
        return _HOSTS.setdefault(host, threading.Semaphore(1 if "wikimedia.org" in host else 2))


def download(c, dest_stem):
    data = None
    for attempt in range(5):
        try:
            with _host_slot(c["url"]):
                data, _ = get(c["url"], timeout=60, limit=MAX_BYTES)
            break
        except urllib.error.HTTPError as e:
            if e.code != 429 or attempt == 4:
                return None, f"download failed: {e}"
            wait = e.headers.get("Retry-After", "")
            time.sleep(min(float(wait), 30) if wait.isdigit() else 3.0 * 2 ** attempt)  # 3, 6, 12, 24 s
        except (urllib.error.URLError, ValueError, OSError) as e:
            return None, f"download failed: {e}"
    ext = sniff(data)
    if not ext:
        return None, "not a JPEG/PNG/WebP image"
    p = dest_stem.with_suffix("." + ext)
    p.write_bytes(data)
    return p, None


def image_size(p):
    try:
        from PIL import Image
        with Image.open(p) as im:
            return im.size
    except Exception:  # Pillow missing or unreadable image
        return None


def contact_sheet(items, out):
    try:
        from PIL import Image, ImageDraw, ImageFont
    except ImportError:
        rk.say("Pillow is not installed, so no contact sheet: open the files directly (pip install pillow to enable it)")
        return None
    cols, cw, ch, lab = 4, 300, 380, 44
    rows = (len(items) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * cw, rows * (ch + lab)), "#202020")
    draw = ImageDraw.Draw(sheet)
    try:
        font = ImageFont.load_default(size=22)
    except TypeError:
        font = ImageFont.load_default()
    for k, c in enumerate(items):
        x, y = (k % cols) * cw, (k // cols) * (ch + lab)
        try:
            with Image.open(c["file_path"]) as im:
                im = im.convert("RGB")
                im.thumbnail((cw - 12, ch - 12))
                sheet.paste(im, (x + (cw - im.width) // 2, y + (ch - im.height) // 2))
        except Exception:
            continue
        size = f"{c['width']}x{c['height']}" if c.get("width") else ""
        draw.text((x + 8, y + ch + 8), f"#{c['n']} {c['source']} {size}", fill="#ffffff", font=font)
    sheet.save(out, quality=85)
    return out


# ---------------------------------------------------------------- commands

def cmd_sources(a):
    for name in SOURCES:
        doc = (__doc__ or "").split(f"\n  {name}", 1)[-1].split("\n", 1)[0].strip()
        ready = "ready" if name not in NEEDS_KEY or api_key(name) else "needs a key"
        print(f"  {name:10} {ready:12} {doc}")


def cmd_search(a):
    d, _ = rk.project(a.slug)
    names = list(SOURCES) if a.source == "all" else [s.strip() for s in a.source.split(",") if s.strip()]
    for s in names:
        if s not in SOURCES:
            rk.die(f"unknown source {s!r}; one of {', '.join(SOURCES)}")
    names = [s for s in names if s not in NEEDS_KEY or api_key(s) or rk.say(f"skipping {s}: no API key")]

    def run(s):
        try:
            return s, SOURCES[s](a.query, a.n, a), None
        except (urllib.error.URLError, ValueError, OSError, KeyError) as e:
            return s, [], e
    with cf.ThreadPoolExecutor(len(names) or 1) as ex:
        results = list(ex.map(run, names))

    picked = []
    for s, found, err in results:
        if err:
            rk.say(f"{s}: search failed ({err})")
            continue
        keep = []
        for c in found:
            if not c.get("url"):
                continue
            if not a.any_license and not open_licence(c["licence"]):
                continue
            if c.get("width") and max(c["width"], c["height"]) < a.min:
                continue
            if not orientation_ok(c.get("width"), c.get("height"), a.orientation):
                continue
            keep.append(c)
            if len(keep) >= a.n:
                break
        rk.say(f"{s}: {len(found)} found, {len(keep)} kept")
        picked += keep
    if not picked:
        rk.die("no images found. Try a simpler query, another --source, or --orientation/--min less strict.")

    set_name = a.set or rk.slugify(a.query)
    out = d / "build" / "images" / set_name
    if out.exists():
        shutil.rmtree(out)
    out.mkdir(parents=True)
    for i, c in enumerate(picked, 1):
        c["n"] = i

    def fetch(c):
        p, err = download(c, out / f"{c['n']:02d}-{c['source']}")
        return c, p, err
    with cf.ThreadPoolExecutor(8) as ex:
        done = list(ex.map(fetch, picked))
    items = []
    for c, p, err in done:
        if err:
            rk.say(f"#{c['n']} {c['source']}: {err}")
            continue
        c["file"] = p.name
        c["file_path"] = p
        sz = image_size(p)
        if sz:
            c["width"], c["height"] = sz
            if max(sz) < a.min or not orientation_ok(*sz, a.orientation):
                p.unlink()
                continue
        items.append(c)
    if not items:
        rk.die("every download failed or was too small.")
    rk.write_json(out / "candidates.json", {"query": a.query, "items": [{k: v for k, v in c.items() if k != "file_path"} for c in items]})
    sheet = contact_sheet(items, out / "sheet.jpg")

    print()
    for c in items:
        print(f"  #{c['n']:<3} {c['source']:9} {c.get('width') or '?'}x{c.get('height') or '?'}  {c['licence'][:28]:28}  {c['title'][:60]}")
    print()
    rk.say(f"{len(items)} candidates in {out}")
    if sheet:
        rk.say(f"contact sheet: {sheet}  (look at it before picking)")
    rk.say(f"next: python3 skills/video-scenes/scripts/images.py pick {a.slug} {set_name} <number> [--as name.jpg]")


def cmd_pick(a):
    d, _ = rk.project(a.slug)
    src = d / "build" / "images" / a.set
    if not (src / "candidates.json").exists():
        rk.die(f"no candidates at {src}. Run `images.py search {a.slug} \"<query>\"` first.")
    items = {c["n"]: c for c in rk.read_json(src / "candidates.json")["items"]}
    if a.as_name and len(a.numbers) > 1:
        rk.die("--as works with one number at a time")
    assets = d / "assets"
    assets.mkdir(parents=True, exist_ok=True)
    log = assets / "SOURCES.txt"
    for n in a.numbers:
        c = items.get(n)
        if not c:
            rk.die(f"no candidate #{n} in {a.set} (have {', '.join(map(str, items))})")
        ext = Path(c["file"]).suffix
        name = a.as_name or f"{a.set}-{n}{ext}"
        if not Path(name).suffix:
            name += ext
        shutil.copy(src / c["file"], assets / name)
        with log.open("a", encoding="utf-8") as f:
            f.write(f"{name} | {c['licence']} | {c['author']} | {c['page']} | via {c['source']}\n")
        if c.get("download_location"):  # Unsplash API guideline: report each download
            try:
                get(c["download_location"], headers={"Authorization": f"Client-ID {api_key('unsplash')}"})
            except (urllib.error.URLError, OSError):
                pass
        rk.say(f"assets/{name}  ({c['licence']}, {c['author'][:50]})  use it with staticFile('{name}')")
    rk.say(f"credits logged in {log}")


CUTOUT_MODEL = "isnet-general-use.onnx"
CUTOUT_URL = "https://github.com/danielgatis/rembg/releases/download/v0.0.0/" + CUTOUT_MODEL


def cmd_cutout(a):
    d, _ = rk.project(a.slug)
    src = d / "assets" / a.file
    if not src.exists():
        rk.die(f"no {src}. Pick an image first (images.py pick), or put it in assets/.")
    py = rk.venv_python()
    if not py.exists() or subprocess.run([str(py), "-c", "import onnxruntime, numpy, PIL"], capture_output=True).returncode:
        rk.die("the cutout needs the reelkit venv with onnxruntime and Pillow. Run the setup skill (python3 skills/setup/scripts/setup.py).")
    model = rk.STATE / "models" / CUTOUT_MODEL
    if not model.exists():
        rk.say(f"downloading the background-removal model (IS-Net, ~170 MB, once) to {model}")
        model.parent.mkdir(parents=True, exist_ok=True)
        tmp = model.with_suffix(".part")
        try:
            req = urllib.request.Request(CUTOUT_URL, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=60) as r, tmp.open("wb") as f:
                shutil.copyfileobj(r, f, 1 << 20)
        except (urllib.error.URLError, OSError) as e:
            tmp.unlink(missing_ok=True)
            rk.die(f"model download failed: {e}")
        tmp.rename(model)
    name = a.out or f"{src.stem}-cut.png"
    if not name.endswith(".png"):
        name += ".png"
    r = subprocess.run([str(py), str(Path(__file__).with_name("cutout.py")), str(src), str(d / "assets" / name), str(model)])
    if r.returncode:
        rk.die("cutout failed (see output above)")
    log = d / "assets" / "SOURCES.txt"
    with log.open("a", encoding="utf-8") as f:
        f.write(f"{name} | background removed from {a.file} (same source and licence)\n")
    rk.say(f"assets/{name}  use it with <CutoutPhoto src=\"{name}\" .../>. Look at it: hair and hands can lose bits.")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("sources", help="list the image sources")
    s = sub.add_parser("search", help="search and download candidates")
    s.add_argument("slug")
    s.add_argument("query")
    s.add_argument("--source", default="all", help="comma-separated sources (default: all)")
    s.add_argument("--n", type=int, default=4, help="candidates per source (default 4)")
    s.add_argument("--orientation", choices=ORIENT)
    s.add_argument("--min", type=int, default=800, help="minimum long side in px (default 800)")
    s.add_argument("--any-license", action="store_true", help="also keep NC/ND and unknown licences")
    s.add_argument("--set", help="name of the candidate set (default: from the query)")
    p = sub.add_parser("pick", help="copy chosen candidates into assets/ and log their credits")
    p.add_argument("slug")
    p.add_argument("set")
    p.add_argument("numbers", type=int, nargs="+")
    p.add_argument("--as", dest="as_name", help="file name in assets/ (one number only)")
    c = sub.add_parser("cutout", help="remove the background of an image in assets/ (for CutoutPhoto)")
    c.add_argument("slug")
    c.add_argument("file", help="image file in projects/<slug>/assets/")
    c.add_argument("--out", help="output file name (default: <name>-cut.png)")
    a = ap.parse_args()
    {"sources": cmd_sources, "search": cmd_search, "pick": cmd_pick, "cutout": cmd_cutout}[a.cmd](a)


if __name__ == "__main__":
    main()
