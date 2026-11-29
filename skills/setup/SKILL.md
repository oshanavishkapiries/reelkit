---
name: setup
description: Install and check everything reelkit needs to make videos locally (Node, Remotion, a Chrome browser, Kokoro TTS, Whisper). Use when the user asks for the reelkit setup step (/reelkit:setup in Claude Code), sets reelkit up on a new machine, or when another reelkit skill reports missing dependencies.
argument-hint: "[--check]"
---

# reelkit: setup

Gets this machine ready to make videos. Everything runs locally; nothing uses a cloud GPU.

The reelkit root is two folders up from this skill's directory (it holds `engine/`, `styles/`, `core/`).
Run scripts from there.

## Steps

1. Report the current state first:
   `python3 skills/setup/scripts/setup.py --check`
2. If anything is `[MISS]`, run the full install (safe to re-run; it skips what is already there):
   `python3 skills/setup/scripts/setup.py`
   It takes a few minutes the first time: npm install (~180 packages), Python packages, and about 800 MB of voice models. Run it as a background process if your agent supports that, and report progress.
3. Show the user the final summary.

## What it installs

| Part | Where | Notes |
|---|---|---|
| Node.js ≥ 18, npm | system | Not installed by the script. If missing, tell the user to install the LTS from nodejs.org. |
| Remotion 4 + React | `engine/node_modules` | `npm install` |
| Browser | system Chrome, else Remotion's Chrome Headless Shell | Uses an existing Google Chrome or Chromium first. `--chrome <path>` forces one. |
| Chrome system libraries (Linux) | apt | Checked with `ldd`. Installs via apt when it can, otherwise prints the command. |
| Kokoro TTS (kokoro-onnx), faster-whisper | `.reelkit/venv` | Uses `uv` if present. Works on Pythons without ensurepip. |
| Voice models | `.reelkit/models` | Kokoro v1.0 (~330 MB), Whisper small.en (~480 MB) |

Settings go to `.reelkit/config.json`. The whole `.reelkit/` folder is local and gitignored.

## Flags

- `--skip-voice`: no TTS or Whisper. Scenes and render still work, but with draft timing and no audio.
- `--skip-browser`: don't look for or download a browser.
- `--chrome <path>`: use this Chrome or Chromium binary.

## When something fails

- **Node missing or too old:** the user installs Node.js LTS, then re-run.
- **apt needs a password:** give the user the printed `sudo apt-get install ...` line and ask them to run it in their terminal (in Claude Code: type it with the `!` prefix).
- **pip or venv failure on Debian/Ubuntu:** `sudo apt install python3-venv`, or install `uv`, then re-run.
- **A model download fails:** re-run. Partial downloads resume from scratch, and finished files are kept.

Next step: the **video-script** skill.
