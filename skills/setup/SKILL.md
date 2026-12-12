---
name: setup
description: Install and check everything reelkit needs to make videos locally (Node, Remotion, the hand-drawn shapes library and the tech-logo icon pack, a Chrome browser, Kokoro TTS, Whisper). Use when the user asks for the reelkit setup step (/reelkit:setup in Claude Code), sets reelkit up on a new machine, or when another reelkit skill reports missing dependencies.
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
   It takes a few minutes the first time: npm install (~190 packages, including the icon pack), Python packages, and about 800 MB of voice models. Run it as a background process if your agent supports that, and report progress.
3. Show the user the final summary.

## What it installs

| Part | Where | Notes |
|---|---|---|
| Node.js ≥ 18, npm | system | Not installed by the script. If missing, tell the user to install the LTS from nodejs.org. |
| Remotion 4 + React | `engine/node_modules` | `npm install` |
| roughjs (hand-drawn shapes) | `engine/node_modules` | same `npm install` |
| Icon pack: Simple Icons | `engine/node_modules/simple-icons` | same `npm install`. 3000+ tech brand logos (CC0), used by `<TechIcon>`. Offline, no API. Search it with `tools/icons/icons.py`. |
| Browser | system Chrome, else Remotion's Chrome Headless Shell | Uses an existing Google Chrome or Chromium first. `--chrome <path>` forces one. |
| Chrome system libraries (Linux) | apt | Checked with `ldd`. Installs via apt when it can, otherwise prints the command. |
| Kokoro TTS (kokoro-onnx), faster-whisper | `.reelkit/venv` | Uses `uv` if present. Works on Pythons without ensurepip. |
| Voice models | `.reelkit/models` | Kokoro v1.0 (~330 MB), Whisper small.en (~480 MB) |

Settings go to `.reelkit/config.json`. The whole `.reelkit/` folder is local and gitignored. Optional API keys go to `.env` (also gitignored).

## Optional: OpenRouter (cloud images, video clips, voices)

Not needed for anything above; it lets agents generate media that free libraries don't have, and it costs the user money.
1. Setup creates `.env` from `.env.example` in the reelkit folder (gitignored; never commit it).
2. The user creates a key at https://openrouter.ai/settings/keys and pastes it as `OPENROUTER_API_KEY=` in `.env`. Suggest giving the key a **credit limit** there: it caps what reelkit can spend, and the tool shows what is left of it.
3. Optional: `OPENROUTER_MANAGEMENT_KEY=` (https://openrouter.ai/settings/management-keys) shows the whole account balance; it is only used to read it.
4. Check: `python3 tools/openrouter/openrouter.py status` shows the key, the credit left and the limit. `setup.py --check` reports whether a key is set (offline).
Never ask the user to paste a key into the chat; they edit `.env` themselves. Never print or log a key.

## Optional: AWS Lambda render (render in the cloud)

Not needed: videos render locally by default. With it, the render step can render on Remotion Lambda (a 3 min video in about a minute instead of many), download the file and delete what it put in S3. AWS bills per use; small renders usually fit the Lambda free tier.
1. `python3 tools/lambda/lambda_render.py status` prints the one-time AWS console steps: a policy and the role `remotion-lambda-role` (`policy role`), an IAM user with the user policy (`policy user`) and its access key.
2. The user puts `REMOTION_AWS_ACCESS_KEY_ID`, `REMOTION_AWS_SECRET_ACCESS_KEY` and `REMOTION_AWS_REGION` in `.env` themselves.
3. `python3 tools/lambda/lambda_render.py setup` creates the function and the bucket; `status` then says READY and shows the account concurrency limit (new accounts are often limited to 10 parallel functions: slower, still works; AWS Service Quotas can raise it).

## Flags

- `--skip-voice`: no TTS or Whisper. Scenes and render still work, but with draft timing and no audio.
- `--skip-browser`: don't look for or download a browser.
- `--chrome <path>`: use this Chrome or Chromium binary.

## When something fails

- **Node missing or too old:** the user installs Node.js LTS, then re-run.
- **apt needs a password:** give the user the printed `sudo apt-get install ...` line and ask them to run it in their terminal (in Claude Code: type it with the `!` prefix).
- **pip or venv failure on Debian/Ubuntu:** `sudo apt install python3-venv`, or install `uv`, then re-run.
- **The icon pack is `[MISS]`:** the `npm install` in `engine/` did not finish. Re-run setup (an older install that lacks the pack gets it added automatically).
- **A model download fails:** re-run. Partial downloads resume from scratch, and finished files are kept.

Next step: the **video-script** skill.
