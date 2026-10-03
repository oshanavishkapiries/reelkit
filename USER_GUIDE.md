# reelkit user guide

This guide covers setting up a machine, connecting Google Colab, configuring a video and running the pipeline from start to finish.
For the internals and the scene-writing rules, see [PLAYBOOK.md](PLAYBOOK.md).

---

## 1. How it works

```
 Your machine (VPS / laptop)                       Google Colab VM (rented, temporary)
 ───────────────────────────                       ─────────────────────────────────────
 reelkit repo                                      /content/rk/
   rk  ── colab CLI (HTTPS, your Google login) ──►   tools/      (uploaded helper scripts)
   projects/<slug>/script.json                        work/<slug>/ (voice, remotion project)
   projects/<slug>/scenes/*.tsx                       nm/<hash>/node_modules (npm cache)
   projects/<slug>/voice/  ◄──── downloads ─────      logs/<job>.log
   projects/<slug>/build/out/<slug>.mp4 ◄───────      (Kokoro TTS, Whisper, Node, Chrome, Remotion)
```

- **Your machine only edits files and runs `./rk`.** It needs no GPU, no Node and no Python ML libraries.
- **Colab does the heavy work:**
  - text-to-speech (Kokoro)
  - word timestamps (faster-whisper)
  - `npm install`
  - Remotion stills and video rendering
- A Colab VM is temporary. `rk down`, or Colab itself, deletes it along with everything on it. `rk` downloads every result you need into the repo first.

---

## 2. One-time setup

### 2.1 Requirements on your machine

| Need | Check | Notes |
|---|---|---|
| Linux or macOS | | The Colab CLI does not support Windows. Use WSL there. |
| Python 3.10+ | `python3 --version` | Only the standard library is used. |
| git | `git --version` | |
| uv (recommended) | `uv --version` | Install with `curl -LsSf https://astral.sh/uv/install.sh \| sh` |
| A Google account | | Colab runs on it. The free tier works, and Colab Pro gives more compute and faster GPUs. |

### 2.2 Get the repo

```bash
git clone <your-repo-url> reelkit     # or copy the folder
cd reelkit
chmod +x rk
./rk --help
```

### 2.3 Install the Colab CLI

```bash
uv tool install google-colab-cli      # or: pip install --user google-colab-cli
colab version                         # this repo was built and tested with 0.7.4
```

`uv` puts the `colab` command in `~/.local/bin`. Make sure that folder is on your `PATH`.
To upgrade later, run `colab update --install`.

### 2.4 Authenticate the Colab CLI

The CLI needs permission to rent Colab VMs on your Google account. There are two ways. **Use one of them.**

#### Option A: OAuth login (what this VPS uses)

This is the default on CLI 0.7.4 (`--auth oauth2`).

1. Run any command that talks to Colab:
   ```bash
   colab sessions
   ```
2. The first time, the CLI starts a Google sign-in (consent) flow. Open the link it prints in a browser, sign in with the Google account that should own the Colab VMs, and approve the requested access. On a headless server, follow the prompts the CLI prints; you may need to open the link on your laptop.
3. The token is saved to `~/.config/colab-cli/token.json` and refreshed automatically. You do not need to log in again unless the token is revoked.

Requested scopes: `email`, `userinfo.email`, `colaboratory`, `cloud-platform` and `drive.file`.

The CLI ships with a built-in public OAuth client, so no client file is needed. If you want your own OAuth client, put its JSON at `~/.colab-cli-oauth-config.json`, or pass `colab -c /path/to/client.json ...`.

> **Moving to a new server?** You can copy `~/.config/colab-cli/token.json` from a machine that is already logged in, instead of repeating the browser step.
> Treat that file like a password: never commit it or share it.

#### Option B: Application Default Credentials (gcloud)

This option suits fully headless or CI machines.

```bash
gcloud auth application-default login --scopes=openid,https://www.googleapis.com/auth/cloud-platform,https://www.googleapis.com/auth/userinfo.email,https://www.googleapis.com/auth/colaboratory
colab --auth=adc sessions
```

All four scopes are required: without `userinfo.email` the Colab backend returns 401.
To make `rk` use ADC, set `export RK_COLAB_AUTH=adc` (for example in `~/.bashrc`). `rk` then passes `--auth adc` to every colab call.

#### Verify the login

```bash
colab whoami      # prints auth provider, account email, scopes and token expiry
colab sessions    # read-only; "No active sessions found on server." means auth works
./rk status       # the same check through reelkit
```

> `colab auth` is **not** CLI login. It gives a running VM access to GCP services such as BigQuery. reelkit never needs it.

#### Where the CLI keeps its files

| File | What |
|---|---|
| `~/.config/colab-cli/token.json` | OAuth token. **This is a secret.** |
| `~/.config/colab-cli/sessions.json` | Local list of your sessions |
| `~/.config/colab-cli/settings.json` | Update-check settings |
| `~/.config/colab-cli/colab.log` | CLI debug log, useful when something fails |

### 2.5 Claude Code integration (optional)

If you drive the pipeline with Claude Code, link the skill so any new session knows the workflow:

```bash
mkdir -p ~/.claude/skills
ln -sfn "$(pwd)/skill" ~/.claude/skills/make-reel
```

After that, tell Claude "make a new reel about <topic>". It loads `make-reel`, which points it to PLAYBOOK.md.

---

## 3. Configuration reference

### 3.1 `rk` global options and environment

| Option | Env var | Default | Meaning |
|---|---|---|---|
| `--session NAME` | `RK_SESSION` | `reelkit` | Name of the Colab session that `rk` creates and reuses |
| | `RK_COLAB_AUTH` | CLI default (`oauth2` on 0.7.4) | `adc` or `oauth2`; passed as `colab --auth ...` (see §2.4) |
| `--gpu T4` | `RK_GPU` | none (CPU) | Accelerator, used **only when a new session is created**. Options are `T4`, `L4`, `G4`, `H100` and `A100`; availability depends on your Colab plan. CPU is recommended: the GPU did not speed up rendering. |

Example: `RK_SESSION=client2 ./rk stills my-video 3 10`.

### 3.2 Project: `projects/<slug>/script.json`

```jsonc
{
 "title": "Primary–Replica databases",
 "brand": "beetlecode",              // folder name in brands/
 "voice": {
  "name": "af_heart",                // Kokoro voice (see below)
  "speed": 1.0,                      // 0.8 slower … 1.2 faster
  "gap": 0.6,                        // seconds of silence between scenes
  "tail_pad": 1.5                    // silence after the last scene
 },
 "max_seconds": 180,                 // hard cut; Instagram Reels max is 3:00
 "outro": {"at": {"say": "At Beatle Code", "offset": -0.18}, "seconds": 3.0},
 "scenes": [
  {"text": "What the narrator says in scene 1.",
   "keys": ["words shown in handwriting when spoken"]}
 ]
}
```

| Field | Notes |
|---|---|
| `voice.name` | Kokoro voices: `af_heart` (default, female US), `af_bella`, `af_nicole`, `am_michael`, `am_adam` (male US), `bf_emma`, `bm_george` (UK) and more. The first letter picks the language (`a` US English, `b` UK English). |
| `outro` | When the centred logo replaces the scenes. Three forms: `{"at": {"say": "<spoken words>", "offset": s}}` starts it at a phrase; `{"at": 175.3}` uses a fixed time; with no `at`, it starts right after the speech ends. `seconds` sets how long the logo holds (default 3). |
| `scenes[].text` | One TTS chunk. Scene *n* is animated by `scenes/S<n>.tsx`. Changing text means re-running `rk voice` and `rk words`. |
| `scenes[].keys` | Handwritten key phrases; there are no subtitles. Each is either a string that must match the spoken words, `{"show": "display text", "say": "exact spoken words"}`, or `{"show": "...", "at": 12.3}`. Check spellings against `voice/word_timings.txt`. Whisper writes "BeetleCode" as "Beatle Code". |

About 430–470 words of script fill 3:00 at speed 1.0.

### 3.3 Brand: `brands/<name>/brand.json`

```jsonc
{
 "name": "BeetleCode", "url": "beetlecode.com",
 "logo": "logo.svg",                    // file in the same folder; shown at the end
 "colors": {"bg": "#0c0c0c", "accent": "#fa0913", "white": "#f5f5f5",
            "grey": "#8a8a8a", "muted": "#8f8f8f", "dim": "#3f3f46"},
 "fonts": {
  "hand": {"family": "Caveat", "weights": ["500","600","700"], "scale": 1.3},  // explaining text
  "ui":   {"family": "Roboto", "weights": ["400","500","700"], "scale": 0.8}   // technical / UI text
 },
 "style": {"logo_width": 640, "keywords": {"y": 1400, "size": 64, "hold": 2.6}}
}
```

- **Fonts** can be any Google Fonts family name, for example "Inter" or "JetBrains Mono". They are loaded through `@remotion/google-fonts`.
- `scale` evens out how big each font looks.
- `keywords.y` sets the vertical position of the key phrase. `hold` sets the longest time a phrase stays on screen.

To add a brand, copy `brands/beetlecode` to `brands/<new>`, edit `brand.json`, replace `logo.svg`, and set `"brand": "<new>"` in the script.

### 3.4 Engine constants (rarely changed): `template/src/brand.ts`

| Constant | Value | Why |
|---|---|---|
| `W × H`, `FPS` | 1080 × 1920, 30 | 9:16, the format for TikTok, Reels, Shorts and LinkedIn |
| `SAFE` | top 250, bottom 420, left 64, right 140 | Keeps clear of the platform's own buttons and captions |
| `CX` | 502 | Horizontal centre of the safe area |
| `FS` | 1.3 | Global "readable on a phone" text scale |

Pinned versions (`template/package.json`): Remotion 4.0.250, React 18.3.1, lucide-react 0.400.0 and TypeScript 5.6.3.
If you change any of them, the first run on each Colab VM re-installs `node_modules`.

---

## 4. Running the pipeline

```bash
./rk new my-topic --title "My topic"        # 1. scaffold (brand defaults to beetlecode)
$EDITOR projects/my-topic/script.json        # 2. write the script + key phrases
./rk voice my-topic                          # 3. voice-over        → voice/vo.wav
./rk words my-topic                          # 4. word timestamps   → voice/word_timings.txt
#    5. write projects/my-topic/scenes/S1.tsx … Sn.tsx (one per scene, see PLAYBOOK.md)
./rk sync my-topic                           # 6. local check: key phrases found? scene count ok?
./rk stills my-topic 2 9 20 35 --safe        # 7. preview frames  → build/review/sheet0.jpg
./rk render my-topic                         # 8. final video     → build/out/my-topic.mp4
./rk down                                    # 9. delete the Colab VM
```

The first command of a run creates the Colab session and installs what that step needs, so the first run is slower:

| Step | First run | Later runs |
|---|---|---|
| `voice` (installs Kokoro) | ~2–5 min | ~1–3 min for 3:00 of speech |
| `words` (installs faster-whisper) | ~2–3 min | ~1–2 min |
| `stills` (installs Node deps and Chrome) | ~2–4 min | ~30–90 s |
| `render` | ~1.2 s per frame | 3:00 at 30 fps ≈ **1 h 50 min**; 12 s ≈ 8 min |

### Long jobs and reconnecting

- `voice`, `words`, `stills` and `render` run **detached on Colab**. Your terminal only polls the log.
- If your terminal closes or the network drops, the job keeps running. Run the same command again: `rk` attaches to the running job instead of starting a duplicate.
- For long renders:
  ```bash
  ./rk render my-topic --detach           # start and return
  ./rk log render-my-topic                # check progress any time
  ./rk render my-topic --download-only    # fetch the MP4 when the log shows RK_EXIT=0
  ```
- Useful extra options:
  - `rk stills ... --pngs` also downloads each still as its own PNG.
  - `--scale 1` renders stills at full size.
  - `rk render ... --crf 18 --concurrency 2` controls quality and parallelism.

### Housekeeping

```bash
./rk status          # active sessions + jobs
./rk jobs            # job list on the VM
./rk jobs --kill     # stop every running job (the session stays)
./rk log <job>       # job names: setup-node|tts|whisper, voice-<slug>, words-<slug>, stills-<slug>, render-<slug>
./rk down            # stop the reelkit session (VM deleted)
./rk down --all      # stop every Colab session on the account
colab usage          # compute-unit balance (paid plans)
```

---

## 5. What is saved where

| Path | In git? | Content |
|---|---|---|
| `projects/<slug>/script.json`, `scenes/`, `assets/` | yes | The source of the video |
| `projects/<slug>/voice/` | yes | The voice-over take and its timings. Keep it: TTS is not perfectly repeatable, and scenes are timed to this take. |
| `projects/<slug>/build/` | no | Regenerable: the assembled Remotion project, review stills and the final MP4 |
| `.rk-cache/` | no | Records what was already uploaded to the current VM |

Copy the final MP4 from `build/out/` somewhere safe, or attach it to a release. It is not in git.

---

## 6. Troubleshooting

| Symptom | Cause / fix |
|---|---|
| `401` / `403` from any colab command | The login expired or lacks scopes. Run `colab whoami`, then re-login with §2.4 (delete `~/.config/colab-cli/token.json` to force a fresh OAuth login). |
| `colab: command not found` | Add `~/.local/bin` to `PATH`, or reinstall with `uv tool install google-colab-cli`. |
| `[rk] ERROR: colab upload failed: Network is unreachable` | The link to Colab dropped. `rk` already retried 4 times; run the same command again. |
| `could not create session` / no GPU available | The Colab quota or plan limit was hit. Use CPU (no `--gpu`), wait, or check `colab usage`. |
| `key phrases not found in the spoken words` | The `say` text differs from what Whisper heard. Copy the exact words from `voice/word_timings.txt`. |
| `N scene files but M script scenes` | Add or remove `scenes/S<n>.tsx` so there is exactly one file per script scene. |
| `job 'stills-x' failed` with TypeScript errors | Read `./rk log stills-x`. The error names the file and line in `src/scenes/...`. Fix it in `projects/x/scenes/`. |
| Render is slow | This is expected: about 1.2 s per frame on the 2-CPU Colab VM. Reduce blur, drop-shadow and grain effects, or shorten the video. A GPU does not help. |
| Session vanished mid-job | Colab reclaims idle or very long VMs. Run the command again. It creates a new session and re-installs. Files already downloaded to the repo are safe. |
| Need to inspect the VM by hand | `colab exec -s reelkit -f some_script.py`, or `colab ls -s reelkit /content/rk/logs`. |

**Do not** run `pkill -f <pattern>` or `pgrep -f <pattern>` from a shell whose own command line contains that pattern. It matches and kills the shell itself. Use `./rk jobs --kill`.

---

## 7. Security notes

- `~/.config/colab-cli/token.json` (and any ADC file) gives access to your Google account's Colab. Never commit it. `.gitignore` covers only repo paths, so keep these files outside the repo.
- Colab VMs belong to your Google account. Anything you upload, such as scripts, voice-overs and logos, lives on Google's VM until `rk down`.
- The repo stores no secrets.
