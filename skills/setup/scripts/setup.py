#!/usr/bin/env python3
"""reelkit setup: install everything needed to make videos locally. Safe to re-run.

  python3 setup.py            install / repair everything
  python3 setup.py --check    only report what is installed and what is missing
  flags: --skip-voice  (no Python TTS/Whisper)   --skip-browser   --chrome <path>

Steps:
  1. Node.js >= 18 + npm, Python >= 3.9
  2. Remotion engine + icon pack: npm install in engine/ (Remotion, roughjs for the hand-drawn look,
     simple-icons = 3000+ tech brand logos used by <TechIcon>)
  3. Browser: use the system Google Chrome / Chromium if there is one, else let Remotion
     download its own Chrome Headless Shell
  4. Voice: a Python venv in .reelkit/venv with kokoro-onnx (TTS) + faster-whisper (word timings)
     + pillow (photo cutouts; the background-removal model downloads on first `images.py cutout`)
  5. Models: Kokoro v1.0 (~330 MB) and Whisper small.en (~480 MB) into .reelkit/models
Writes .reelkit/config.json.
"""
import argparse
import os
import platform
import shutil
import subprocess
import sys
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[3] / "core"))
import rk  # noqa: E402

KOKORO = "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/"
KOKORO_FILES = ["kokoro-v1.0.onnx", "voices-v1.0.bin"]
PY_DEPS = ["kokoro-onnx>=0.4", "soundfile", "numpy", "faster-whisper>=1.0", "pillow"]  # pillow: photo cutouts (images.py cutout)
WHISPER = "small.en"
OK, NO, WARN = "ok  ", "MISS", "warn"


def run(cmd, **kw):
    print("  $", " ".join(str(c) for c in cmd), flush=True)
    return subprocess.run(cmd, **kw)


def version(cmd):
    try:
        return subprocess.run(cmd, capture_output=True, text=True, timeout=30).stdout.strip()
    except (OSError, subprocess.TimeoutExpired):
        return None


def find_chrome():
    """System Chrome/Chromium, most common install locations per OS."""
    names = ["google-chrome", "google-chrome-stable", "chrome", "chromium", "chromium-browser"]
    for n in names:
        p = shutil.which(n)
        if p:
            return p
    sysname = platform.system()
    cands = []
    if sysname == "Darwin":
        cands = ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
                 str(Path.home() / "Applications/Google Chrome.app/Contents/MacOS/Google Chrome"),
                 "/Applications/Chromium.app/Contents/MacOS/Chromium"]
    elif sysname == "Windows":
        for base in (os.environ.get("PROGRAMFILES"), os.environ.get("PROGRAMFILES(X86)"), os.environ.get("LOCALAPPDATA")):
            if base:
                cands.append(str(Path(base) / "Google/Chrome/Application/chrome.exe"))
    else:
        cands = ["/opt/google/chrome/chrome", "/snap/bin/chromium", "/usr/lib/chromium/chromium"]
    return next((c for c in cands if Path(c).exists()), None)


def download(url, dest):
    if dest.exists() and dest.stat().st_size > 0:
        return
    tmp = dest.with_suffix(dest.suffix + ".part")
    print(f"  downloading {url}", flush=True)
    with urllib.request.urlopen(url) as r, open(tmp, "wb") as f:
        total, done, last = int(r.headers.get("Content-Length") or 0), 0, -1
        while chunk := r.read(1 << 20):
            f.write(chunk)
            done += len(chunk)
            pct = done * 100 // total if total else -1
            if pct >= last + 10:
                print(f"    {pct}% ({done >> 20} MB)", flush=True)
                last = pct
    tmp.replace(dest)


def remotion_shell():
    base = rk.ENGINE / "node_modules" / ".remotion" / "chrome-headless-shell"
    return next((p for p in base.rglob("chrome-headless-shell") if p.is_file()), None) if base.exists() else None


# Debian/Ubuntu packages for the shared libraries Chrome needs (from Remotion's Linux docs).
# lib -> package; t64 names first, older names as fallback.
LIB_PKGS = {
    "libnss3.so": ["libnss3"], "libdbus-1.so.3": ["libdbus-1-3"], "libatk-1.0.so.0": ["libatk1.0-0t64", "libatk1.0-0"],
    "libatk-bridge-2.0.so.0": ["libatk-bridge2.0-0t64", "libatk-bridge2.0-0"], "libatspi.so.0": ["libatspi2.0-0t64", "libatspi2.0-0"],
    "libgbm.so.1": ["libgbm1"], "libasound.so.2": ["libasound2t64", "libasound2"], "libXrandr.so.2": ["libxrandr2"],
    "libxkbcommon.so.0": ["libxkbcommon0"], "libXfixes.so.3": ["libxfixes3"], "libXcomposite.so.1": ["libxcomposite1"],
    "libXdamage.so.1": ["libxdamage1"], "libpango-1.0.so.0": ["libpango-1.0-0"], "libcairo.so.2": ["libcairo2"],
    "libcups.so.2": ["libcups2t64", "libcups2"],
}


def missing_libs(binary):
    """Shared libraries a Linux Chrome binary cannot find (empty on macOS/Windows)."""
    if platform.system() != "Linux" or not binary or not shutil.which("ldd"):
        return []
    out = subprocess.run(["ldd", str(binary)], capture_output=True, text=True).stdout
    return [ln.split()[0] for ln in out.splitlines() if "not found" in ln]


def fix_libs(binary, check):
    libs = missing_libs(binary)
    if not libs:
        return True
    pkgs = []
    for lib in libs:
        cands = LIB_PKGS.get(lib, [])
        avail = [p for p in cands if not subprocess.run(["apt-cache", "show", p], capture_output=True).returncode] if shutil.which("apt-cache") else []
        pkgs.append(avail[0] if avail else (cands[0] if cands else lib))
    cmd = ["apt-get", "install", "-y", "--no-install-recommends", *sorted(set(pkgs))]
    print(f"  Chrome is missing system libraries: {', '.join(libs)}")
    if check or not shutil.which("apt-get"):
        print("  install them with your package manager; on Debian/Ubuntu:\n    sudo " + " ".join(cmd))
        return False
    pre = [] if os.geteuid() == 0 else ["sudo"]
    run(pre + ["apt-get", "update", "-qq"])
    if run(pre + cmd).returncode:
        print("  could not install them automatically; run:\n    sudo " + " ".join(cmd))
        return False
    return not missing_libs(binary)


def make_venv(py):
    """Create .reelkit/venv. Falls back for Pythons without ensurepip (Debian/Ubuntu without python3-venv)."""
    if py.exists() and not run([str(py), "-m", "pip", "--version"], capture_output=True).returncode:
        return
    venv = rk.STATE / "venv"
    if shutil.which("uv"):
        if not run(["uv", "venv", "--seed", "--allow-existing", "--python", sys.executable, str(venv)]).returncode:
            return
    if not py.exists() and not run([sys.executable, "-m", "venv", str(venv)], capture_output=True).returncode:
        return
    # no ensurepip: make the venv without pip, then bootstrap pip with get-pip.py
    print("  this Python has no ensurepip; bootstrapping pip with get-pip.py")
    if not py.exists() and run([sys.executable, "-m", "venv", "--without-pip", str(venv)]).returncode:
        rk.die("could not create a venv. Install the venv module (Debian/Ubuntu: sudo apt install python3-venv) or uv, then re-run.")
    gp = rk.STATE / "get-pip.py"
    download("https://bootstrap.pypa.io/get-pip.py", gp)
    if run([str(py), str(gp), "-q"]).returncode:
        rk.die("pip bootstrap failed. Install python3-venv (Debian/Ubuntu) or uv, then re-run setup.")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true")
    ap.add_argument("--skip-voice", action="store_true")
    ap.add_argument("--skip-browser", action="store_true")
    ap.add_argument("--chrome", help="path to a Chrome/Chromium binary to use")
    a = ap.parse_args()
    cfg = rk.config()
    report, failed = [], False

    def line(state, what, detail=""):
        report.append(f"  [{state}] {what}" + (f": {detail}" if detail else ""))
        print(report[-1], flush=True)

    # 1. Node + Python
    print("\n== 1/6 Node.js and Python")
    node = version(["node", "-v"])
    major = int(node.lstrip("v").split(".")[0]) if node else 0
    if major >= 18:
        line(OK, "node", node)
    else:
        failed = True
        line(NO, "node >= 18", "install from https://nodejs.org (LTS), then re-run setup")
    npm_v = version([rk.npx().replace("npx", "npm"), "-v"])
    line(OK if npm_v else NO, "npm", npm_v or "comes with Node.js")
    line(OK if sys.version_info >= (3, 9) else NO, "python", platform.python_version())
    if failed and not a.check:
        rk.die("fix the missing tools above, then re-run setup")

    # 2. Remotion engine
    print("\n== 2/6 Remotion engine and icon pack (engine/node_modules)")
    nm = rk.ENGINE / "node_modules"
    need = ["remotion", "roughjs", "simple-icons"]  # an older install may lack the newer packages: npm install adds them
    if any(not (nm / n).exists() for n in need) and not a.check:
        r = run([rk.npx().replace("npx", "npm"), "install", "--no-audit", "--no-fund"], cwd=rk.ENGINE)
        if r.returncode:
            rk.die("npm install failed (see output above)")
    ok = (nm / "remotion").exists()
    line(OK if ok else NO, "remotion", "installed" if ok else "run setup without --check")
    ok = (nm / "roughjs").exists()
    line(OK if ok else NO, "roughjs (hand-drawn shapes)", "installed" if ok else "run setup without --check")
    cat = rk.icon_catalog()
    line(OK if cat else NO, "simple-icons (tech logos, CC0)", f"{len(cat)} icons; search with tools/icons/icons.py" if cat else "run setup without --check")

    # 3. Browser
    print("\n== 3/6 Browser for rendering")
    if not a.skip_browser:
        # Remotion's own Chrome Headless Shell is the default: system Chrome failed to load video clips
        # mid-render (net::ERR_FAILED). A system Chrome is used only with --chrome <path>, or as a fallback.
        chrome = a.chrome
        shell = None if chrome else remotion_shell()
        if chrome:
            cfg["browser"] = {"path": chrome, "mode": "chrome-for-testing", "source": "system"}
            line(OK, "system Chrome", chrome)
        elif shell:
            cfg["browser"] = {"path": None, "source": "remotion"}
            line(OK, "Chrome Headless Shell", shell)
        elif not a.check:
            print("  downloading Remotion's Chrome Headless Shell")
            r = run([rk.npx(), "remotion", "browser", "ensure"], cwd=rk.ENGINE, env={**os.environ, "RK_PROJECT": str(rk.ROOT)})
            if not r.returncode:
                cfg["browser"] = {"path": None, "source": "remotion"}
                line(OK, "Chrome Headless Shell", "downloaded by Remotion")
            elif find_chrome():
                chrome = find_chrome()
                cfg["browser"] = {"path": chrome, "mode": "chrome-for-testing", "source": "system"}
                line(OK, "system Chrome (fallback)", chrome)
            else:
                failed = True
                line(NO, "browser", "download failed; install Google Chrome and re-run setup")
        else:
            src = (cfg.get("browser") or {}).get("source")
            line(OK if src else NO, "browser", src or "none found")
        b = cfg.get("browser") or {}
        binary = b.get("path") or remotion_shell()
        if binary:
            ok = fix_libs(binary, a.check)
            line(OK if ok else NO, "browser system libraries", "complete" if ok else "missing (see command above)")
        if not a.check:
            rk.save_config(cfg)

    # 4 + 5. Voice tools and models
    py = rk.venv_python()
    models = rk.STATE / "models"
    if not a.skip_voice:
        print("\n== 4/6 Voice tools (.reelkit/venv)")
        if not a.check:
            make_venv(py)
            if run([str(py), "-c", "import kokoro_onnx, faster_whisper, soundfile, PIL"], capture_output=True).returncode:
                if shutil.which("uv"):
                    r = run(["uv", "pip", "install", "-q", "--python", str(py), *PY_DEPS])
                else:
                    run([str(py), "-m", "pip", "install", "-q", "--upgrade", "pip"])
                    r = run([str(py), "-m", "pip", "install", "-q", *PY_DEPS])
                if r.returncode:
                    rk.die("pip install failed (see output above)")
        ok = py.exists() and not subprocess.run([str(py), "-c", "import kokoro_onnx, faster_whisper, soundfile, PIL"], capture_output=True).returncode
        line(OK if ok else NO, "kokoro-onnx + faster-whisper + pillow", str(py) if ok else "not installed")

        print("\n== 5/6 Voice models (.reelkit/models)")
        models.mkdir(parents=True, exist_ok=True)
        if not a.check:
            for fn in KOKORO_FILES:
                download(KOKORO + fn, models / fn)
            if ok:
                run([str(py), "-c", f"from faster_whisper import WhisperModel; WhisperModel('{WHISPER}', device='cpu', compute_type='int8', download_root=r'{models / 'whisper'}')"])
        have = all((models / fn).exists() for fn in KOKORO_FILES)
        line(OK if have else NO, "Kokoro v1.0 model", str(models))
        wh = (models / "whisper").exists() and any((models / "whisper").rglob("model.bin"))
        line(OK if wh else WARN, f"Whisper {WHISPER}", "ready" if wh else "downloads on first use")
        cfg["voice"] = {"python": str(py), "models": str(models), "whisper": WHISPER}

    # 6. optional cloud keys (.env): never required, never sent anywhere by setup
    print("\n== 6/6 Optional: OpenRouter (paid image / video / voice generation)")
    env, example = rk.ROOT / ".env", rk.ROOT / ".env.example"
    if not env.exists() and example.exists() and not a.check:
        shutil.copy(example, env)
        os.chmod(env, 0o600)
        print("  created .env from .env.example (empty keys; it is gitignored)")
    keys = {}
    if env.exists():
        for ln in env.read_text(encoding="utf-8").splitlines():
            if "=" in ln and not ln.lstrip().startswith("#"):
                k, v = ln.split("=", 1)
                keys[k.strip()] = v.strip().strip("\"'")
    if keys.get("OPENROUTER_API_KEY"):
        line(OK, "OpenRouter key", "in .env" + (", with management key" if keys.get("OPENROUTER_MANAGEMENT_KEY") else "")
             + "; check credit: python3 tools/openrouter/openrouter.py status")
    else:
        line(WARN, "OpenRouter (optional)", "no key; to generate images/clips/voices add OPENROUTER_API_KEY to .env (see .env.example)")

    if not a.check:
        rk.save_config(cfg)
    rk.PROJECTS.mkdir(parents=True, exist_ok=True)
    print("\nSummary\n" + "\n".join(report))
    if any(f"[{NO}]" in r for r in report):
        sys.exit(1)
    print("\nreelkit is ready. Next: the video-script skill (skills/video-script)")


if __name__ == "__main__":
    main()
