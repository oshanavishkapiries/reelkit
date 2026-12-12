#!/usr/bin/env python3
"""OpenRouter: generate images, video clips and speech (or a whole voice-over) with cloud models, for when the
local tools and free libraries don't have what a video needs. It costs money, so nothing is generated without a
plan the user has approved.

The flow (every step prints what to do next):
  status   [--model ID ...]                 key check, credit left, what that buys with a model
  models   image|video|speech [--search W]  list models with their price (public catalogue, no key needed)
  show     <model>                          one model: price, sizes, durations, voices
  add      <slug> image|video|speech|voiceover --model ID --as FILE --prompt/--text ...   put an item in the plan
  remove   <slug> <id> | --all              take items out of the plan
  plan     <slug>                           show the plan, its estimate, approval and spend
  estimate <slug>                           price every item, check it against the model, show credit before/after
  approve  <slug> [--budget USD]            record that THE USER approved this estimate (run only after they said yes)
  run      <slug> [--only ID,..] [--kind K] generate the approved items into assets/ (voiceover -> voice/)

Keys come from <repo>/.env (see .env.example): OPENROUTER_API_KEY (required), OPENROUTER_MANAGEMENT_KEY
(optional, shows the whole account balance), OPENROUTER_API_ORIGIN (optional regional origin).
Every generated file is logged in assets/SOURCES.txt with its model and prompt. Standard library only.
"""
import argparse
import base64
import hashlib
import json
import math
import mimetypes
import os
import re
import shutil
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import wave
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "core"))
import rk  # noqa: E402

ORIGINS = ("https://openrouter.ai", "https://eu.openrouter.ai", "https://us.openrouter.ai")
KINDS = ("image", "video", "speech", "voiceover")
CACHE = rk.STATE / "openrouter"
CATALOG_TTL = 6 * 3600
CHARS_PER_SECOND = 15.0  # speech rate used to guess audio length from text
MARGIN = 1.15  # default approved budget = estimate x this (token-priced models vary)


# ---------------------------------------------------------------- keys and HTTP

def load_env():
    """Read <repo>/.env into os.environ (real environment variables win). Returns the path."""
    p = rk.ROOT / ".env"
    if p.exists():
        for line in p.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            k, v = k.strip().removeprefix("export ").strip(), v.strip()
            if len(v) >= 2 and v[0] == v[-1] and v[0] in "\"'":
                v = v[1:-1]
            if v and k not in os.environ:
                os.environ[k] = v
    return p


def origin():
    o = os.environ.get("OPENROUTER_API_ORIGIN", "").strip().rstrip("/") or ORIGINS[0]
    if o not in ORIGINS:
        rk.die(f"OPENROUTER_API_ORIGIN must be one of {', '.join(ORIGINS)}")
    return o


def api_key(required=True):
    k = os.environ.get("OPENROUTER_API_KEY", "").strip()
    if not k and required:
        rk.die("no OpenRouter key. Copy .env.example to .env in the reelkit folder and set OPENROUTER_API_KEY "
               "(create one at https://openrouter.ai/settings/keys). See skills/setup/SKILL.md.")
    return k


def mask(k):
    return f"{k[:8]}…{k[-4:]}" if len(k) > 16 else "(set)"


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **kw):  # never forward the key to another host
        return None


_OPEN = urllib.request.build_opener(_NoRedirect)


def http(method, path, body=None, key=None, raw=False, timeout=180, quiet=False):
    """Call the OpenRouter API. path is /api/v1/... or a full URL on the configured origin.
    Returns parsed JSON, or (bytes, headers) when raw. Errors end the program with the API's message."""
    url = path if path.startswith("http") else origin() + path
    if not url.startswith(origin() + "/"):
        rk.die(f"refusing to send the key to {urllib.parse.urlsplit(url).netloc}")
    h = {"User-Agent": "reelkit", "X-Title": "reelkit"}
    if key:
        h["Authorization"] = f"Bearer {key}"
    data = None
    if body is not None:
        data = json.dumps(body).encode()
        h["Content-Type"] = "application/json"
    req = urllib.request.Request(url, data=data, headers=h, method=method)
    try:
        with _OPEN.open(req, timeout=timeout) as r:
            b = r.read()
            return (b, dict(r.headers)) if raw else json.loads(b or b"{}")
    except urllib.error.HTTPError as e:
        try:
            msg = json.loads(e.read()).get("error", {})
            msg = msg.get("message", msg) if isinstance(msg, dict) else msg
        except Exception:
            msg = e.reason
        if quiet:
            raise
        hint = {401: " (check OPENROUTER_API_KEY in .env)", 402: " (not enough credit: top up at https://openrouter.ai/settings/credits)",
                403: " (this key may not be allowed to do that)", 429: " (rate limited: wait a moment and retry)"}.get(e.code, "")
        rk.die(f"OpenRouter {method} {urllib.parse.urlsplit(url).path}: HTTP {e.code}: {msg}{hint}")
    except urllib.error.URLError as e:
        if quiet:
            raise
        rk.die(f"cannot reach {origin()}: {e.reason}")


# ---------------------------------------------------------------- balance

def balance():
    """What the key may still spend. Uses the key's own limit/usage, and the account balance when
    OPENROUTER_MANAGEMENT_KEY is set. 'left' is the smallest known limit, or None when unknown."""
    key = api_key(required=False)
    if not key:
        return {"key": {}, "left": None, "nokey": True}
    k = None
    for p in ("/api/v1/key", "/api/v1/auth/key"):
        try:
            k = http("GET", p, key=key, quiet=True).get("data")
            break
        except urllib.error.HTTPError as e:
            if e.code == 401:
                rk.die("OpenRouter rejected OPENROUTER_API_KEY (HTTP 401): check the key in .env")
        except urllib.error.URLError as e:
            rk.die(f"cannot reach {origin()}: {e.reason}")
    b = {"key": k or {}}
    lefts = []
    if k and k.get("limit") is not None:
        rem = k.get("limit_remaining")
        rem = float(rem) if rem is not None else float(k["limit"]) - float(k.get("usage") or 0)
        b["key_left"] = rem
        lefts.append(rem)
    mk = os.environ.get("OPENROUTER_MANAGEMENT_KEY", "").strip()
    if mk:
        try:
            c = http("GET", "/api/v1/credits", key=mk, quiet=True)["data"]
            b["account_total"], b["account_used"] = float(c["total_credits"]), float(c["total_usage"])
            b["account_left"] = b["account_total"] - b["account_used"]
            lefts.append(b["account_left"])
        except Exception as e:  # a wrong management key must not block generation
            b["account_error"] = str(getattr(e, "code", e))
    b["left"] = min(lefts) if lefts else None
    return b


def usd(x, approx=False):
    if x is None:
        return "?"
    s = f"${x:,.2f}" if x >= 1 or x == 0 else f"${x:.3f}" if x >= 0.01 else f"${x:.4f}"
    return ("~" if approx else "") + s


def balance_lines(b):
    k = b["key"]
    if b.get("nokey"):
        return ["no OPENROUTER_API_KEY in .env yet: prices are shown, but credit can't be checked and nothing can run"]
    out = []
    if "account_left" in b:
        out.append(f"account credit: {usd(b['account_left'])} left (bought {usd(b['account_total'])}, used {usd(b['account_used'])})")
    elif "account_error" in b:
        out.append(f"account credit: unknown (OPENROUTER_MANAGEMENT_KEY refused: {b['account_error']})")
    else:
        out.append("account credit: unknown (set OPENROUTER_MANAGEMENT_KEY in .env to see it)")
    if k.get("limit") is not None:
        out.append(f"this key: limit {usd(float(k['limit']))}, {usd(b['key_left'])} left, used {usd(float(k.get('usage') or 0))}")
    else:
        out.append(f"this key: no spending limit, used {usd(float(k.get('usage') or 0))} so far")
    if k.get("is_free_tier"):
        out.append("free tier: only ':free' models work until credit is added")
    return out


# ---------------------------------------------------------------- catalogue and prices

def _cached(name, path):
    CACHE.mkdir(parents=True, exist_ok=True)
    f = CACHE / f"{name}.json"
    if f.exists() and time.time() - f.stat().st_mtime < CATALOG_TTL:
        return rk.read_json(f)
    d = http("GET", path, timeout=60)
    rk.write_json(f, d)
    return d


def catalog(kind):
    if kind == "image":
        return {m["id"]: m for m in _cached("images", "/api/v1/images/models")["data"]}
    if kind == "video":
        return {m["id"]: m for m in _cached("videos", "/api/v1/videos/models")["data"]}
    sp = {m["id"]: m for m in _cached("speech", "/api/v1/audio/speech/models")["data"]}
    for m in _cached("speech-prices", "/api/v1/models?output_modalities=speech")["data"]:
        if m["id"] in sp:
            sp[m["id"]]["pricing"] = m.get("pricing", {})
    return sp


def model(kind, mid):
    cat = catalog("speech" if kind == "voiceover" else kind)
    if mid not in cat:
        near = [m for m in cat if mid.split("/")[-1].lower() in m.lower()][:6]
        rk.die(f"no {kind} model {mid!r}" + (f"; did you mean {', '.join(near)}" if near else f"; list them with: models {kind}"))
    return cat[mid]


def image_endpoint(mid):
    safe = re.sub(r"[^A-Za-z0-9._-]", "_", mid)
    eps = _cached(f"img-ep-{safe}", f"/api/v1/images/models/{mid}/endpoints")
    eps = eps.get("data", eps).get("endpoints", []) if isinstance(eps.get("data", eps), dict) else []
    return eps[0] if eps else {}


def learned():
    f = CACHE / "observed-prices.json"
    return rk.read_json(f) if f.exists() else {}


def learn(mid, unit_cost):
    d = learned()
    d[mid] = {"cost": unit_cost, "at": now()}
    CACHE.mkdir(parents=True, exist_ok=True)
    rk.write_json(CACHE / "observed-prices.json", d)


MEGAPIXELS = {"512": 0.26, "768": 0.59, "1k": 1.05, "1.5k": 2.36, "2k": 4.19, "2.5k": 6.55, "3.5k": 12.8, "4k": 16.8, "8k": 67.1}


def image_price(mid, p):
    """(usd per image, approx, note) for one image with params p (resolution, quality)."""
    res = str(p.get("resolution") or "").lower()
    q = str(p.get("quality") or "").lower()
    lines = [x for x in image_endpoint(mid).get("pricing", []) if x.get("billable") == "output_image"]
    per_img = [x for x in lines if x.get("unit") == "image"]
    if per_img and not res and not any(not x.get("variant") for x in per_img):
        res = "1k"  # size-tiered prices and no size asked: models default to 1K
    if per_img:
        def ok(v):
            parts = v.lower().split("_")
            return (not res or res in parts or v.lower() == res) and (not q or q in parts or not {"low", "medium", "high"} & set(parts))
        if res in ("2k", "2.5k", "3.5k", "4k", "8k"):
            hi = [x for x in per_img if x.get("variant") == "high_resolution"]
            if hi:
                return float(hi[0]["cost_usd"]), False, ""
        m = [x for x in per_img if x.get("variant") and ok(x["variant"])]
        if m:
            return max(float(x["cost_usd"]) for x in m), False, ""
        base = [x for x in per_img if not x.get("variant")]
        if base:
            return float(base[0]["cost_usd"]), False, ""
        sized = [x for x in per_img if re.search(r"(^|_)(\d+(\.\d+)?k|\d{3,4})$", x["variant"] or "")]
        return max(float(x["cost_usd"]) for x in (sized or per_img)), True, "price depends on size"
    mp = [x for x in lines if x.get("unit") == "megapixel"]
    if mp:
        return float(mp[0]["cost_usd"]) * MEGAPIXELS.get(res or "1k", 1.05), True, "priced per megapixel"
    tok = [x for x in lines if x.get("unit") == "token"]
    if tok:
        seen = learned().get(mid)
        if seen:
            return seen["cost"], True, "from an earlier run"
        if mid.startswith("google/"):
            n = 2000 if res in ("4k", "8k") else 1300
        elif mid.startswith("openai/"):
            n = {"low": 300, "medium": 1100}.get(q, 4200)
        else:
            n = 2500
        return float(tok[0]["cost_usd"]) * n, True, "priced per token, guessed"
    return None, True, "no price published"


def _res_of(key):
    for part in key.split("_"):
        if re.fullmatch(r"\d+p|\d+(\.\d+)?k", part):
            return part
    return None


def video_rate(m, p):
    """(usd per second of output, minimum per clip, approx, note) for model m with params p."""
    skus = {k: float(v) / (100 if k.startswith("cents") else 1) for k, v in (m.get("pricing_skus") or {}).items()}
    res = str(p.get("resolution") or "").lower() or None
    audio = p.get("generate_audio")
    if audio is None:
        audio = bool(m.get("generate_audio"))
    minimum = skus.get("minimum_cents_per_generation", 0.0)
    out = {k: v for k, v in skus.items()
           if re.match(r"(duration_seconds|cents_per_second_output|cents_per_video_output_second)", k)
           and not re.search(r"reference|input|long_|continuation", k)}
    approx, note = False, ""
    if not out:
        toks = {k: v for k, v in skus.items() if k.startswith("video_tokens") and "video_input" not in k}
        if not toks:
            return None, minimum, True, "no per-second price published"
        out, approx, note = toks, True, "priced per video token, guessed"
    if any("with_audio" in k or "without_audio" in k for k in out):
        want = "without_audio" if not audio else "with_audio"
        sel = {k: v for k, v in out.items() if want in k}
        if not sel and audio:  # token SKUs: the base key is the with-audio price
            sel = {k: v for k, v in out.items() if "without_audio" not in k}
        out = sel or out
    qs = {k: v for k, v in out.items() if re.search(r"_(low|high)(_|$)", k)}
    if qs:
        want = str(p.get("quality") or "high").lower()
        out = {k: v for k, v in qs.items() if f"_{want}" in k} or qs
    by_res = {k: v for k, v in out.items() if res and _res_of(k) == res}
    plain = {k: v for k, v in out.items() if not _res_of(k)}
    if by_res:
        out = by_res
    elif plain:
        out = plain
    else:
        approx, note = True, note or "no price for this resolution, used the highest"
    rate = max(out.values())
    if next(iter(out)).startswith("video_tokens"):
        short = int(re.sub(r"\D", "", res or "720") or 720)
        short = {1: 1080, 2: 1440, 4: 2160}.get(short, short) if (res or "").endswith("k") else short
        rate *= short * short * 16 / 9 * 24 / 1024  # tokens per second ~ w*h*fps/1024
    return rate, minimum, approx, note


def speech_price(m, chars):
    """(usd, approx, note) for speaking `chars` characters."""
    pr = m.get("pricing") or {}
    per_char, comp = float(pr.get("prompt") or 0), float(pr.get("completion") or 0)
    secs = chars / CHARS_PER_SECOND
    if comp and not per_char:
        return comp * secs, True, "priced per second of audio, length guessed"
    if comp:
        return per_char * chars + comp * secs * 25, True, "audio tokens guessed"
    return per_char * chars, False, ""


# ---------------------------------------------------------------- plan file

def now():
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def plan_path(d):
    return d / "openrouter" / "plan.json"


def load_plan(d):
    p = plan_path(d)
    return rk.read_json(p) if p.exists() else {"items": [], "spent": 0.0}


def save_plan(d, plan):
    plan_path(d).parent.mkdir(parents=True, exist_ok=True)
    rk.write_json(plan_path(d), plan)


def item_text(it, script):
    if it["kind"] == "voiceover":
        return "\n".join(rk.scene_texts(script))
    return it.get("text") or ""


def plan_hash(plan, script):
    todo = [{k: it.get(k) for k in ("id", "kind", "model", "prompt", "params", "as")} | {"text": item_text(it, script)}
            for it in plan["items"] if it.get("status") != "done"]
    return hashlib.sha256(json.dumps(todo, sort_keys=True).encode()).hexdigest()[:16]


def pending(plan):
    return [it for it in plan["items"] if it.get("status") != "done"]


def default_aspect(script):
    return rk.fmt(script)["aspect"]


# ---------------------------------------------------------------- commands: look around

def cmd_status(a):
    env = load_env()
    key = api_key()
    rk.say(f"OpenRouter key {mask(key)} from {env if env.exists() else 'the environment'}, origin {origin()}")
    b = balance()
    for line in balance_lines(b):
        print("  " + line)
    for mid in a.model or []:
        for kind in ("image", "video", "speech"):
            if mid in catalog(kind):
                print("  " + buys(kind, catalog(kind)[mid], b["left"], {}))
                break
        else:
            print(f"  {mid}: not an image, video or speech model")
    if b["left"] is None:
        print("  (credit left is unknown, so plans can't be checked against it; the user's dashboard shows it: "
              "https://openrouter.ai/settings/credits)")


def unit_price(kind, m, p):
    """(price, unit label, approx)"""
    if kind == "image":
        c, ap, _ = image_price(m["id"], p)
        return c, "image", ap
    if kind == "video":
        r, _, ap, _ = video_rate(m, p)
        return r, "second", ap
    c, ap, _ = speech_price(m, 1000)
    return c, "1000 characters", ap


def buys(kind, m, left, p):
    price, unit, ap = unit_price(kind, m, p)
    s = f"{m['id']}: {usd(price, ap)} per {unit}"
    if left is not None and price:
        n = left / price
        what = {"image": f"{int(n)} images", "second": f"{n:.0f} s of video",
                "1000 characters": f"{n * 1000 / CHARS_PER_SECOND / 60:.0f} min of speech"}[unit]
        s += f" -> {usd(left)} buys about {what}"
    return s


def cmd_models(a):
    load_env()
    cat = catalog(a.kind)
    rows = []
    for mid, m in cat.items():
        blob = (mid + " " + m.get("name", "") + " " + m.get("description", "")).lower()
        if a.search and not all(w.lower() in blob for w in a.search):
            continue
        if a.kind == "image":
            sp = m.get("supported_parameters", {})
            caps = ", ".join(f"{k} {'/'.join(map(str, v.get('values', [])[:6]))}" for k, v in sp.items() if k in ("resolution",) and v.get("values"))
            refs = sp.get("input_references", {}).get("max")
            caps = "; ".join(x for x in (caps, f"refs {refs}" if refs else "",
                                          "transparent bg" if "transparent" in str(sp.get("background", "")) else "") if x)
        elif a.kind == "video":
            d = m.get("supported_durations") or []
            d = [x for x in d if x and x > 0]
            caps = "; ".join(x for x in ("/".join(m.get("supported_resolutions") or []), f"{min(d)}-{max(d)} s" if d else "",
                                          "audio" if m.get("generate_audio") else "",
                                          "first frame" if m.get("supported_frame_images") else "") if x)
        else:
            v = (m.get("output_modalities") or [{}])[0].get("supported_parameters", {}).get("voice", {})
            caps = f"{len(v.get('values', []))} voices" if v.get("type") == "enum" else "voice: see docs"
            fm = (m.get("output_modalities") or [{}])[0].get("supported_parameters", {}).get("response_format", {}).get("values", [])
            caps += f"; {'/'.join(fm)}"
        price, unit, ap = unit_price(a.kind, m, {}) if a.kind != "image" or a.prices else (None, "image", True)
        rows.append((price if price is not None else 9e9, mid, usd(price, ap) + f"/{unit}" if price is not None else "", caps))
    rows.sort(key=lambda r: (r[0], r[1]) if a.sort == "price" else (0, r[1]))
    for _, mid, pr, caps in rows[: a.limit]:
        print(f"{mid:44} {pr:22} {caps}")
    print(f"\n{len(rows)} {a.kind} models" + ("" if a.kind != "image" or a.prices else
          " (add --prices to fetch each image model's price; slower)") + f". Details: openrouter.py show <model>")


def cmd_show(a):
    load_env()
    for kind in ("image", "video", "speech"):
        cat = catalog(kind)
        if a.model in cat:
            m = cat[a.model]
            print(f"{a.model} ({kind}): {m.get('name', '')}\n  {m.get('description', '')}")
            if kind == "image":
                print("  parameters: " + json.dumps(m.get("supported_parameters", {})))
                for x in image_endpoint(a.model).get("pricing", []):
                    print(f"  price: {x.get('billable')} {x.get('variant') or ''} {usd(float(x['cost_usd']))} per {x.get('unit')}")
            elif kind == "video":
                for k in ("supported_durations", "supported_resolutions", "supported_aspect_ratios", "supported_frame_images", "generate_audio"):
                    print(f"  {k}: {m.get(k)}")
                print("  price: " + ", ".join(f"{k} {v}" for k, v in (m.get("pricing_skus") or {}).items()))
            else:
                sp = (m.get("output_modalities") or [{}])[0].get("supported_parameters", {})
                for k, v in sp.items():
                    print(f"  {k}: {', '.join(map(str, v.get('values', []))) if v.get('type') == 'enum' else v}")
                print(f"  price: {m.get('pricing')} (prompt = per character; completion = per second or audio token)")
            return
    rk.die(f"no image, video or speech model {a.model!r}")


# ---------------------------------------------------------------- commands: plan

def cmd_add(a):
    d, s = rk.project(a.slug)
    load_env()
    m = model(a.kind, a.model)
    plan = load_plan(d)
    n = 1 + sum(1 for it in plan["items"] if it["kind"] == a.kind)
    iid = a.id or f"{a.kind}{n}"
    if any(it["id"] == iid for it in plan["items"]):
        rk.die(f"there is already an item {iid!r}; pass --id or remove it first")
    p = {}
    if a.kind == "image":
        if not a.prompt or not a.as_name:
            rk.die("an image needs --prompt and --as <file name>")
        p = {"aspect_ratio": a.aspect or default_aspect(s), "resolution": a.resolution, "quality": a.quality,
             "background": a.background, "n": 1, "refs": a.ref or []}
    elif a.kind == "video":
        if not a.prompt or not a.as_name:
            rk.die("a video clip needs --prompt and --as <file name>.mp4")
        p = {"aspect_ratio": a.aspect or default_aspect(s), "resolution": a.resolution, "duration": a.duration,
             "generate_audio": a.audio, "first_frame": a.first_frame, "last_frame": a.last_frame, "refs": a.ref or []}
    elif a.kind == "speech":
        if not a.text or not a.as_name:
            rk.die("speech needs --text and --as <file name>.mp3")
        p = {"voice": a.voice, "speed": a.speed, "instructions": a.instructions, "format": a.format}
    else:
        if not rk.narrated(s):
            rk.die('narration is off in script.json ("narration": false): no voice-over to make')
        p = {"voice": a.voice, "speed": a.speed or s.get("voice", {}).get("speed"), "instructions": a.instructions, "format": a.format}
    for f in (p.get("refs") or []) + [p.get("first_frame"), p.get("last_frame")]:
        if f and not (d / "assets" / f).exists():
            rk.die(f"no assets/{f} in {a.slug}")
    it = {"id": iid, "kind": a.kind, "model": m["id"], "prompt": a.prompt, "text": a.text,
          "params": {k: v for k, v in p.items() if v not in (None, [], "")},
          "as": a.as_name if a.kind != "voiceover" else "voice/vo.wav", "why": a.why, "status": "planned", "added": now()}
    plan["items"].append(it)
    plan.pop("approval", None)
    save_plan(d, plan)
    rk.say(f"added {iid}: {a.kind} with {m['id']} -> {it['as']}")
    print(f"next: add more items, then `python3 tools/openrouter/openrouter.py estimate {a.slug}`")


def cmd_remove(a):
    d, _ = rk.project(a.slug)
    if not a.all and not a.ids:
        rk.die("give item ids, or --all")
    plan = load_plan(d)
    keep = [it for it in plan["items"] if it.get("status") == "done" or (not a.all and it["id"] not in a.ids)]
    gone = len(plan["items"]) - len(keep)
    plan["items"] = keep
    plan.pop("approval", None)
    plan.pop("estimate", None)
    save_plan(d, plan)
    rk.say(f"removed {gone} planned item(s); finished items stay in the log")


def describe(it):
    p = it.get("params", {})
    if it["kind"] == "image":
        bits = [p.get("resolution") or "", p.get("aspect_ratio") or "", p.get("quality") or ""]
    elif it["kind"] == "video":
        bits = [f"{p.get('duration', '?')} s", p.get("resolution") or "", p.get("aspect_ratio") or "",
                "audio" if p.get("generate_audio") else "", "from " + p["first_frame"] if p.get("first_frame") else ""]
    else:
        bits = [p.get("voice") or "default voice"]
    what = (it.get("prompt") or it.get("text") or "the whole script").replace("\n", " ")
    return " ".join(b for b in bits if b), (what[:46] + "…") if len(what) > 47 else what


def show_plan(d, plan, script, est=None):
    rows = est["rows"] if est else {}
    print(f"\n  {'id':10} {'kind':9} {'model':34} {'settings':22} {'cost':>9}  file")
    for it in plan["items"]:
        sett, what = describe(it)
        if it.get("status") == "done":
            cost = usd(it.get("cost")) + " ✓"
        elif it["id"] in rows:
            r = rows[it["id"]]
            cost = usd(r["cost"], r["approx"])
        else:
            cost = "-"
        print(f"  {it['id']:10} {it['kind']:9} {it['model'][:34]:34} {sett[:22]:22} {cost:>9}  {it['as']}")
        print(f"  {'':10} \"{what}\"" + (f"  ({it['why']})" if it.get("why") else ""))


def cmd_plan(a):
    d, s = rk.project(a.slug)
    plan = load_plan(d)
    if not plan["items"]:
        print("the plan is empty. Add items with: openrouter.py add <slug> image|video|speech|voiceover ...")
        return
    est = plan.get("estimate") if plan.get("estimate", {}).get("hash") == plan_hash(plan, s) else None
    show_plan(d, plan, s, est)
    print(f"\n  spent so far: {usd(plan.get('spent', 0.0))}")
    ap = plan.get("approval")
    if ap and ap["hash"] == plan_hash(plan, s):
        print(f"  approved {ap['at']}: budget {usd(ap['budget'])}. Run it: openrouter.py run {a.slug}")
    elif pending(plan):
        print(f"  not approved. Next: openrouter.py estimate {a.slug}")


def estimate_item(it, d, s):
    """Price and validate one item. Returns (cost, approx, note, problems)."""
    p, probs = it.get("params", {}), []
    k = it["kind"]
    m = model(k, it["model"])
    if k == "image":
        sp = m.get("supported_parameters", {})
        for f, key in (("aspect_ratio", "aspect_ratio"), ("resolution", "resolution"), ("quality", "quality"), ("background", "background")):
            vals = sp.get(key, {}).get("values")
            if p.get(f) and vals and p[f] not in vals:
                probs.append(f"{f} {p[f]} not supported (one of {', '.join(map(str, vals))})")
            elif p.get(f) and not vals and f in ("aspect_ratio", "background") and key not in sp:
                probs.append(f"this model does not take {f}; remove it or pick another model")
        refs = len(p.get("refs", []))
        mx = sp.get("input_references", {}).get("max")
        if refs and not mx:
            probs.append("this model takes no reference images")
        elif refs and refs > mx:
            probs.append(f"at most {mx} reference images")
        c, ap, note = image_price(m["id"], p)
        return (c * p.get("n", 1) if c is not None else None), ap, note, probs
    if k == "video":
        for f, key in (("resolution", "supported_resolutions"), ("aspect_ratio", "supported_aspect_ratios"), ("duration", "supported_durations")):
            vals = m.get(key)
            if p.get(f) is not None and vals and p[f] not in vals and -1 not in (vals if f == "duration" else []):
                probs.append(f"{f} {p[f]} not supported (one of {', '.join(map(str, vals))})")
        if p.get("duration") is None:
            ds = [x for x in (m.get("supported_durations") or []) if x and x > 0]
            probs.append(f"give --duration (seconds; this model: {', '.join(map(str, ds)) or 'see show'})")
        if (p.get("first_frame") or p.get("last_frame")) and not m.get("supported_frame_images"):
            probs.append("this model takes no first/last frame image")
        rate, minimum, ap, note = video_rate(m, p)
        cost = max(rate * (p.get("duration") or 0), minimum) if rate is not None else None
        return cost, ap, note, probs
    sp = (m.get("output_modalities") or [{}])[0].get("supported_parameters", {})
    voices = sp.get("voice", {})
    if voices.get("type") == "enum":
        if not p.get("voice"):
            probs.append(f"give --voice (one of {', '.join(voices['values'][:12])}{' …' if len(voices['values']) > 12 else ''})")
        elif p["voice"] not in voices["values"]:
            probs.append(f"voice {p['voice']} not offered by this model (see: openrouter.py show {m['id']})")
    fmts = sp.get("response_format", {}).get("values")
    if p.get("format") and fmts and p["format"] not in fmts:
        probs.append(f"format {p['format']} not supported (one of {', '.join(fmts)})")
    rng = sp.get("speed", {})
    if p.get("speed") and rng.get("type") == "range" and not rng["min"] <= p["speed"] <= rng["max"]:
        probs.append(f"speed must be {rng['min']}-{rng['max']}")
    text = item_text(it, s)
    c, ap, note = speech_price(m, len(text))
    return c, ap, note, probs


def cmd_estimate(a):
    d, s = rk.project(a.slug)
    load_env()
    plan = load_plan(d)
    todo = pending(plan)
    if not todo:
        rk.die("nothing to estimate: the plan has no open items. Add some with openrouter.py add")
    rows, total, any_approx, problems = {}, 0.0, False, []
    for it in todo:
        c, ap, note, probs = estimate_item(it, d, s)
        if c is None:
            probs.append(f"no price could be worked out for {it['model']}: pick another model")
        rows[it["id"]] = {"cost": c, "approx": ap, "note": note}
        total += c or 0
        any_approx |= ap
        problems += [f"{it['id']}: {x}" for x in probs]
    b = balance()
    plan["estimate"] = {"hash": plan_hash(plan, s), "total": round(total, 4), "approx": any_approx, "rows": rows, "at": now(),
                        "left": b["left"]}
    plan.pop("approval", None)
    save_plan(d, plan)

    rk.say(f"OpenRouter plan for {a.slug}: {len(todo)} item(s) to generate")
    show_plan(d, plan, s, plan["estimate"])
    print(f"\n  {'total':>88} {usd(total, any_approx)}")
    for it in todo:
        if rows[it["id"]]["note"]:
            print(f"  ~ {it['id']}: {rows[it['id']]['note']}")
    print()
    for line in balance_lines(b):
        print("  " + line)
    if b["left"] is not None:
        after = b["left"] - total
        print(f"  after this plan: about {usd(after)} left")
        seen = set()
        for it in todo:
            key = (it["kind"], it["model"])
            if key in seen or it["kind"] == "voiceover":
                continue
            seen.add(key)
            m = model(it["kind"], it["model"])
            print("    " + buys(it["kind"], m, max(after, 0), it.get("params", {})))
        if after < 0:
            problems.append(f"not enough credit: the plan needs {usd(total)} but only {usd(b['left'])} is left")
    plan["estimate"]["problems"] = problems
    save_plan(d, plan)
    if problems:
        print("\nfix before approval:")
        for x in problems:
            print(f"  - {x}")
        sys.exit(1)
    budget = math.ceil((total * MARGIN + 0.01) * 100) / 100
    print(f"\nnext: show this table, the total and the credit to the user and ask them to approve it."
          f"\n      Only after they say yes: openrouter.py approve {a.slug}   (budget {usd(budget)}, the run stops before going over it)")


def cmd_approve(a):
    d, s = rk.project(a.slug)
    plan = load_plan(d)
    est = plan.get("estimate")
    if not est or est["hash"] != plan_hash(plan, s):
        rk.die(f"the plan changed since its estimate (or has none). Run: openrouter.py estimate {a.slug}")
    if est.get("problems"):
        rk.die("the estimate has problems to fix first:\n  - " + "\n  - ".join(est["problems"]))
    budget = a.budget if a.budget is not None else math.ceil((est["total"] * MARGIN + 0.01) * 100) / 100
    if budget < est["total"]:
        rk.die(f"budget {usd(budget)} is below the estimate {usd(est['total'])}")
    plan["approval"] = {"hash": est["hash"], "budget": budget, "estimate": est["total"], "at": now(), "spent_before": plan.get("spent", 0.0)}
    save_plan(d, plan)
    rk.say(f"approved: {len(pending(plan))} item(s), estimate {usd(est['total'], est['approx'])}, budget {usd(budget)}")
    print(f"next: python3 tools/openrouter/openrouter.py run {a.slug}")


# ---------------------------------------------------------------- generation

def data_url(path):
    mime = mimetypes.guess_type(str(path))[0] or "image/png"
    return f"data:{mime};base64,{base64.b64encode(path.read_bytes()).decode()}"


def generation_cost(gid, key):
    """Actual cost of a finished generation (the stats can lag a few seconds)."""
    for _ in range(4):
        try:
            g = http("GET", f"/api/v1/generation?id={urllib.parse.quote(gid)}", key=key, quiet=True)["data"]
            if g.get("total_cost") is not None:
                return float(g["total_cost"])
        except Exception:
            pass
        time.sleep(2)
    return None


def log_source(d, name, it):
    with (d / "assets" / "SOURCES.txt").open("a", encoding="utf-8") as f:
        what = (it.get("prompt") or it.get("text") or "").replace("\n", " ").replace("|", "/")
        f.write(f"{name} | AI-generated, OpenRouter {it['model']} | {datetime.now():%Y-%m-%d} | prompt: {what}\n")


def fix_ext(name, mime):
    ext = mimetypes.guess_extension(mime or "") or ""
    ext = {".jpe": ".jpg", ".jpeg": ".jpg"}.get(ext, ext)
    p = Path(name)
    if ext and p.suffix.lower() != ext:
        return str(p.with_suffix(ext))
    return name


def gen_image(d, it, key):
    p = it["params"]
    body = {"model": it["model"], "prompt": it["prompt"], "n": p.get("n", 1)}
    for f in ("aspect_ratio", "resolution", "quality", "background"):
        if p.get(f):
            body[f] = p[f]
    if p.get("refs"):
        body["input_references"] = [{"type": "image_url", "image_url": {"url": data_url(d / "assets" / r)}} for r in p["refs"]]
    r = http("POST", "/api/v1/images", body, key=key, timeout=600)
    out = r["data"][0]
    name = fix_ext(it["as"], out.get("media_type"))
    if out.get("b64_json"):
        blob = base64.b64decode(out["b64_json"])
    else:
        with urllib.request.urlopen(urllib.request.Request(out["url"], headers={"User-Agent": "reelkit"}), timeout=120) as f:
            blob = f.read()
    (d / "assets" / name).write_bytes(blob)
    cost = (r.get("usage") or {}).get("cost")
    return name, (float(cost) if cost is not None else None), []


def gen_video(d, it, key):
    p = it["params"]
    body = {"model": it["model"], "prompt": it["prompt"]}
    for f in ("duration", "resolution", "aspect_ratio", "generate_audio"):
        if p.get(f) is not None:
            body[f] = p[f]
    frames = [{"type": "image_url", "image_url": {"url": data_url(d / "assets" / p[k])}, "frame_type": k}
              for k in ("first_frame", "last_frame") if p.get(k)]
    if frames:
        body["frame_images"] = frames
    if p.get("refs"):
        body["input_references"] = [{"type": "image_url", "image_url": {"url": data_url(d / "assets" / r)}} for r in p["refs"]]
    job = http("POST", "/api/v1/videos", body, key=key)
    poll = job.get("polling_url") or f"{origin()}/api/v1/videos/{job['id']}"
    t0 = time.time()
    st = job
    while st.get("status") not in ("completed", "failed", "cancelled", "expired"):
        if time.time() - t0 > 30 * 60:
            rk.die(f"{it['id']}: still {st.get('status')} after 30 min (job {job['id']}); check https://openrouter.ai/activity")
        time.sleep(15)
        st = http("GET", poll, key=key)
        print(f"  {it['id']}: {st.get('status')} ({time.time() - t0:.0f} s)", flush=True)
    if st["status"] != "completed":
        raise RuntimeError(f"video {st['status']}: {st.get('error', 'no reason given')}")
    blob, _ = http("GET", st["unsigned_urls"][0], key=key, raw=True, timeout=600)
    name = it["as"] if it["as"].lower().endswith((".mp4", ".webm", ".mov")) else it["as"] + ".mp4"
    out = d / "assets" / name
    out.write_bytes(blob)
    cost = (st.get("usage") or {}).get("cost")
    return name, (float(cost) if cost is not None else None), preview_frames(d, out, it["id"])


def preview_frames(d, video, iid):
    """Three stills (start, middle, end) to look at before using the clip."""
    if not shutil.which("ffmpeg"):
        return []
    try:
        dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(video)],
                                   capture_output=True, text=True).stdout.strip() or 0)
    except Exception:
        dur = 0
    outd = d / "build" / "openrouter" / iid
    outd.mkdir(parents=True, exist_ok=True)
    shots = []
    for k, t in enumerate((0.1, dur / 2, max(dur - 0.15, 0))):
        f = outd / f"frame{k + 1}.jpg"
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-ss", f"{t:.2f}", "-i", str(video), "-frames:v", "1", "-vf", "scale=540:-2", str(f)])
        if f.exists():
            shots.append(f)
    return shots


def speak(it, text, key, m):
    """One TTS request -> (bytes, extension, cost or None)."""
    p = it["params"]
    fmts = (m.get("output_modalities") or [{}])[0].get("supported_parameters", {}).get("response_format", {}).get("values") or ["mp3"]
    fmt = p.get("format") or ("wav" if "wav" in fmts else "mp3" if "mp3" in fmts else fmts[0])
    body = {"model": it["model"], "input": text, "response_format": fmt}
    for f in ("voice", "speed", "instructions"):
        if p.get(f):
            body[f] = p[f]
    blob, headers = http("POST", "/api/v1/audio/speech", body, key=key, raw=True, timeout=600)
    gid = {k.lower(): v for k, v in headers.items()}.get("x-generation-id")
    return blob, fmt, (generation_cost(gid, key) if gid else None)


def to_wav(src, dst, rate=24000):
    """Any audio OpenRouter returns -> mono 16-bit wav. Raw .pcm is 16-bit 24 kHz mono (the OpenAI speech format)."""
    if not shutil.which("ffmpeg"):
        rk.die("ffmpeg is needed to convert OpenRouter audio; install it (apt install ffmpeg)")
    raw = ["-f", "s16le", "-ar", "24000", "-ac", "1"] if src.suffix == ".pcm" else []
    r = subprocess.run(["ffmpeg", "-y", "-v", "error", *raw, "-i", str(src), "-ac", "1", "-ar", str(rate), "-sample_fmt", "s16", str(dst)],
                       capture_output=True, text=True)
    if r.returncode:
        rk.die(f"could not decode {src.name}: {r.stderr.strip()}")


def gen_speech(d, it, key):
    m = model("speech", it["model"])
    blob, fmt, cost = speak(it, it["text"], key, m)
    name = str(Path(it["as"]).with_suffix("." + fmt))
    (d / "assets" / name).write_bytes(blob)
    if fmt == "pcm":  # no player reads raw pcm: keep a wav instead
        wav = str(Path(name).with_suffix(".wav"))
        to_wav(d / "assets" / name, d / "assets" / wav)
        (d / "assets" / name).unlink()
        name = wav
    return name, cost, []


def gen_voiceover(d, s, it, key):
    """Whole voice-over, one request per scene, joined with the script's gaps -> voice/vo.wav + voice_timing.json,
    the same files Kokoro writes. Word timings still come from local Whisper (voice.py --words-only)."""
    m = model("speech", it["model"])
    v = s.get("voice", {})
    gap, pad, rate = v.get("gap", 0.6), v.get("tail_pad", 1.5), 24000
    vd = d / "voice"
    parts = vd / "openrouter"
    parts.mkdir(parents=True, exist_ok=True)
    frames, meta, t, total_cost, known = [], [], 0.0, 0.0, True
    texts = rk.scene_texts(s)
    for i, text in enumerate(texts, 1):
        blob, fmt, cost = speak(it, text, key, m)
        raw = parts / f"s{i}.{fmt}"
        raw.write_bytes(blob)
        wavf = parts / f"s{i}.wav"
        to_wav(raw, wavf, rate)
        with wave.open(str(wavf)) as w:
            pcm = w.readframes(w.getnframes())
        dur = len(pcm) / 2 / rate
        meta.append({"scene": i, "start": round(t, 2), "duration": round(dur, 2)})
        tail = gap if i < len(texts) else pad
        frames += [pcm, b"\x00\x00" * int(tail * rate)]
        t += dur + gap
        if cost is None:
            known = False
        else:
            total_cost += cost
        print(f"  scene {i}: {dur:.1f}s", flush=True)
    with wave.open(str(vd / "vo.wav"), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(b"".join(frames))
    total = sum(len(f) for f in frames) / 2 / rate
    rk.write_json(vd / "voice_timing.json", {"voice": it["params"].get("voice") or "default", "engine": "openrouter", "model": it["model"],
                                             "speed": it["params"].get("speed"), "total": round(total, 2),
                                             "speech_end": round(t - gap, 2), "scenes": meta})
    with (d / "assets" / "SOURCES.txt").open("a", encoding="utf-8") as f:
        f.write(f"voice/vo.wav | AI voice, OpenRouter {it['model']} voice {it['params'].get('voice') or 'default'} | {datetime.now():%Y-%m-%d}\n")
    return "voice/vo.wav", (total_cost if known else None), []


def cmd_run(a):
    d, s = rk.project(a.slug)
    load_env()
    key = api_key()
    plan = load_plan(d)
    ap = plan.get("approval")
    if not ap or ap["hash"] != plan_hash(plan, s):
        why = "the plan or the script changed after approval" if ap else "the plan is not approved"
        rk.die(f"{why}. Run `openrouter.py estimate {a.slug}`, show the user the cost and credit, and after they agree "
               f"`openrouter.py approve {a.slug}`.")
    todo = pending(plan)
    if a.only:
        todo = [it for it in todo if it["id"] in a.only.split(",")]
    if a.kind:
        todo = [it for it in todo if it["kind"] == a.kind]
    if not todo:
        rk.say("nothing to generate" + (f" (no open {a.kind} item in the plan)" if a.kind else ""))
        sys.exit(2 if a.kind else 0)
    est = plan["estimate"]["rows"]
    b = balance()
    need = sum(est[it["id"]]["cost"] or 0 for it in todo)
    if b["left"] is not None and b["left"] < need:
        rk.die(f"not enough credit: {usd(b['left'])} left, these items need about {usd(need)}. Top up at https://openrouter.ai/settings/credits")
    (d / "assets").mkdir(exist_ok=True)
    spent_run = plan.get("spent", 0.0) - ap.get("spent_before", 0.0)
    looks = []
    for it in todo:
        guess = est[it["id"]]["cost"] or 0
        if spent_run + guess > ap["budget"] + 1e-9:
            rk.die(f"stopping before {it['id']}: it would take the spend to about {usd(spent_run + guess)}, over the approved "
                   f"budget {usd(ap['budget'])}. Ask the user before going on (re-estimate and approve).")
        rk.say(f"{it['id']}: {it['kind']} with {it['model']}")
        try:
            if it["kind"] == "image":
                name, cost, shots = gen_image(d, it, key)
            elif it["kind"] == "video":
                name, cost, shots = gen_video(d, it, key)
            elif it["kind"] == "speech":
                name, cost, shots = gen_speech(d, it, key)
            else:
                name, cost, shots = gen_voiceover(d, s, it, key)
        except RuntimeError as e:
            it["status"], it["error"] = "failed", str(e)
            save_plan(d, plan)
            rk.say(f"{it['id']} failed: {e}")
            continue
        approx = cost is None
        cost = guess if cost is None else cost
        if it["kind"] == "image" and not approx:
            learn(it["model"], cost / max(it["params"].get("n", 1), 1))
        if it["kind"] != "voiceover":
            log_source(d, name, it)
        it.update({"status": "done", "file": name, "cost": round(cost, 4), "cost_approx": approx, "done": now()})
        it.pop("error", None)
        plan["spent"] = round(plan.get("spent", 0.0) + cost, 4)
        spent_run += cost
        save_plan(d, plan)
        where = name if name.startswith("voice/") else f"assets/{name}"
        print(f"  -> {where}  ({usd(cost, approx)})")
        looks.append((it, where, shots))
    plan["approval"]["hash"] = plan_hash(plan, s)  # the finished items are out of the hash; the rest stays approved
    save_plan(d, plan)
    b2 = balance()
    rk.say(f"spent this run: {usd(spent_run)} of the approved {usd(ap['budget'])}; total for {a.slug}: {usd(plan['spent'])}"
           + (f"; credit left {usd(b2['left'])}" if b2["left"] is not None else ""))
    print("\nreview before use (skills/video-scenes/SKILL.md, 'Generated media'): look at every file, check it is the subject asked for,"
          "\nhas no broken hands/faces/text, nothing harmful or misleading, and fits the style. Files:")
    for it, where, shots in looks:
        print(f"  {it['id']}: projects/{a.slug}/{where}" + "".join(f"\n      still: {x.relative_to(rk.ROOT) if x.is_relative_to(rk.ROOT) else x}" for x in shots))
    if any(it["kind"] == "voiceover" for it, _, _ in looks):
        print(f"\nvoice-over written. Word timings: python3 skills/video-voice/scripts/voice.py {a.slug} --words-only")
    if any(it.get("status") == "failed" for it in plan["items"]):
        print(f"\nsome items failed (see above). Change them, then estimate and ask again: openrouter.py plan {a.slug}")


# ---------------------------------------------------------------- main

def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("status", help="key check, credit left, and what it buys")
    p.add_argument("--model", nargs="*", help="show the price of these models and how many the credit buys")
    p = sub.add_parser("models", help="list image, video or speech models with prices")
    p.add_argument("kind", choices=("image", "video", "speech"))
    p.add_argument("--search", nargs="*", help="words that must all appear in the id, name or description")
    p.add_argument("--sort", choices=("price", "name"), default="price")
    p.add_argument("--prices", action="store_true", help="image models: fetch each model's price (one request per model)")
    p.add_argument("--limit", type=int, default=60)
    p = sub.add_parser("show", help="one model's details, price and voices")
    p.add_argument("model")
    p = sub.add_parser("add", help="add an item to the project's plan")
    p.add_argument("slug")
    p.add_argument("kind", choices=KINDS)
    p.add_argument("--model", required=True)
    p.add_argument("--as", dest="as_name", help="file name in assets/ (image .png/.jpg, video .mp4, speech .mp3)")
    p.add_argument("--prompt", help="image/video: what to generate")
    p.add_argument("--text", help="speech: the words to say")
    p.add_argument("--aspect", help="aspect ratio (default: the video's, e.g. 9:16)")
    p.add_argument("--resolution", help="image 1K/2K/4K, video 720p/1080p (see show)")
    p.add_argument("--quality", help="image quality where the model has it: low/medium/high")
    p.add_argument("--background", help="image: transparent/opaque where supported")
    p.add_argument("--duration", type=int, help="video: seconds")
    p.add_argument("--audio", action=argparse.BooleanOptionalAction, default=None, help="video: generate sound (--no-audio to turn off)")
    p.add_argument("--first-frame", help="video: start from this file in assets/ (image-to-video)")
    p.add_argument("--last-frame", help="video: end on this file in assets/")
    p.add_argument("--ref", nargs="*", help="reference images in assets/ (style or subject guidance)")
    p.add_argument("--voice", help="speech/voiceover: voice id (see show <model>)")
    p.add_argument("--speed", type=float, help="speech/voiceover: speaking speed")
    p.add_argument("--instructions", help="speech/voiceover: delivery notes, where the model takes them")
    p.add_argument("--format", help="speech: mp3/wav/... (default: wav if offered, else mp3)")
    p.add_argument("--id", help="item id (default kind + number)")
    p.add_argument("--why", help="what it is for (scene, reason), shown to the user")
    p = sub.add_parser("remove", help="remove planned items")
    p.add_argument("slug")
    p.add_argument("ids", nargs="*")
    p.add_argument("--all", action="store_true")
    p = sub.add_parser("plan", help="show the plan, estimate, approval and spend")
    p.add_argument("slug")
    p = sub.add_parser("estimate", help="price and check the plan against the models and the credit")
    p.add_argument("slug")
    p = sub.add_parser("approve", help="record the user's approval of the current estimate")
    p.add_argument("slug")
    p.add_argument("--budget", type=float, help=f"most this run may spend in USD (default estimate x {MARGIN})")
    p = sub.add_parser("run", help="generate the approved items")
    p.add_argument("slug")
    p.add_argument("--only", help="comma-separated item ids")
    p.add_argument("--kind", choices=KINDS)
    a = ap.parse_args()
    {"status": cmd_status, "models": cmd_models, "show": cmd_show, "add": cmd_add, "remove": cmd_remove, "plan": cmd_plan,
     "estimate": cmd_estimate, "approve": cmd_approve, "run": cmd_run}[a.cmd](a)


if __name__ == "__main__":
    main()
