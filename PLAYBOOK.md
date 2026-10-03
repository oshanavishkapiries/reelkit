# reelkit playbook

Make a short-form explainer reel: a 9:16 motion-graphics video with an AI voice-over. The steps are script, voice, word timings, scenes, review stills, approval and render.
This file is the full context for a person or an AI agent picking the work up cold.

> **Rule 1: all heavy work runs on Google Colab** through the `colab` CLI: TTS, Whisper, npm and Remotion.
> The VPS is too weak for it, so it only edits files and runs `rk`, which drives Colab.

## Layout

```
reelkit/
  rk                        CLI (wrapper for tools/reelkit.py)
  PLAYBOOK.md               this file
  tools/reelkit.py          orchestrator: Colab sessions, jobs, uploads, code generation
  tools/remote/*.py         scripts that run ON Colab (job runner, TTS, Whisper, contact sheets)
  template/                 the Remotion engine, shared by every project
    src/lib.tsx             component library: At, Title, Text, Chip, Card, IconBadge, DB, Flow,
                            Mover, Meter, Ring, Phone, Bg + timing helpers (ease, pop, win, cue...)
    src/brand.ts            theme: colors, fonts, frame size, safe area (fed by brand.json + timing)
    src/Main.tsx            background, voice-over, scene windows, key phrases, logo outro
    src/KeyWords.tsx        handwritten key-phrase overlay (no subtitles)
    example-scenes/         starter S1/S2 copied by `rk new`
  brands/<brand>/           brand.json (colors, fonts, style), logo.svg, reference material
  projects/<slug>/
    script.json             the source of truth: voice settings + scene texts + key phrases
    scenes/S1.tsx ... Sn.tsx  one React component per script scene (plus any helper files)
    assets/                 extra files served from public/ (images etc.)
    voice/                  committed: vo.wav, voice_timing.json, words.json, word_timings.txt
                            (TTS is not perfectly repeatable, and scenes are timed to this take)
    build/                  generated, gitignored: remotion/ (assembled project), review/, out/
```

## Pipeline

| Step | Command | Output | Time |
|---|---|---|---|
| 1. Scaffold | `rk new <slug> [--brand beetlecode] [--title "..."]` | `projects/<slug>/` | instant |
| 2. Script | edit `script.json` | | |
| 3. Voice | `rk voice <slug>` | `voice/vo.wav`, `voice/voice_timing.json` | ~5 min first time (installs), then 1–3 min |
| 4. Word timings | `rk words <slug>` | `voice/words.json`, `voice/word_timings.txt` | ~3 min |
| 5. Scenes | write `scenes/S<n>.tsx` using `word_timings.txt` | | |
| 6. Generate | `rk sync <slug>` (local, also run by stills/render) | `build/remotion/` | instant |
| 7. Review | `rk stills <slug> 4 13.9 45.5 ... [--safe] [--pngs]` | `build/review/sheet*.jpg` | ~4 min first time, then 2–3 min |
| 8. Approval | send stills to the user and **wait for an explicit OK** | | |
| 9. Render | `rk render <slug>` (run it in the background) | `build/out/<slug>.mp4` | ~1.2 s per frame: about 1 h 50 min for 3:00 |
| 10. Cleanup | `rk down` (or `rk down --all`) | Colab VM deleted | |

Other commands:
- `rk status`: lists sessions and jobs.
- `rk jobs [--kill]`: lists or kills jobs.
- `rk log <job>`: shows a job's log tail. Jobs are named `voice-<slug>`, `words-<slug>`, `stills-<slug>`, `render-<slug>` and `setup-node|tts|whisper`.
- `rk render <slug> --detach`, then later `rk render <slug> --download-only`.

The session name defaults to `reelkit`. Change it with `--session` or `$RK_SESSION`. `--gpu T4` applies only when a new session is created. CPU is the default because the GPU did not speed rendering up.

## script.json

```jsonc
{
 "title": "Primary–Replica databases",
 "brand": "beetlecode",                       // brands/<name>/brand.json
 "voice": {"name": "af_heart", "speed": 1.0,  // Kokoro voice; af_* US female, am_* US male, bf_/bm_ UK
           "gap": 0.6, "tail_pad": 1.5},      // silence between scenes / after the last one
 "max_seconds": 180,                          // Instagram Reels cap is 3:00; the video is cut here
 "outro": {"at": {"say": "At Beatle Code", "offset": -0.18}},  // logo from that phrase; or {"at": 175.3};
                                              // default: right after the speech. "seconds": logo hold (3)
 "scenes": [
  {"text": "Imagine your app goes viral overnight. Thousands of users...",
   "keys": [
     "thousands of users",                                // shown when exactly these words are spoken
     {"show": "1,000 look · 1 buys", "say": "a thousand people"},  // different display text
     {"show": "promoted", "at": 137.4}                    // fixed time
   ]}
 ]
}
```

- Each scene becomes one TTS chunk. Scene `n` maps to `scenes/S<n>.tsx` and starts at `SCENE_STARTS[n-1]`.
- `say` must match what Whisper heard, word for word, ignoring punctuation and case. Check `voice/word_timings.txt`. Whisper spells brand names its own way: "BeetleCode" came out as "Beatle Code". `rk sync` fails and lists any phrase it cannot find.
- Each key phrase shows for up to `style.keywords.hold` seconds (2.6), or until the next key starts.

## Writing scenes

- `export const S3: React.FC = () => { const t = useT(); ... }`. `t` is the absolute time in seconds.
- Time things to the voice:
  - `cue('checkouts time out')` returns the start of that spoken phrase. Use `cue(phrase, afterSeconds)` for a later repeat.
  - Prefer `cue` over hard-coded seconds so a new voice-over stays in sync. The primary-replica scenes still use numbers taken from `word_timings.txt`.
- Animation helpers:
  - `ease(t, a, d)`: a 0→1 ease over d seconds.
  - `pop(t, a)`: a spring.
  - `win(t, a, b)`: fades in at a and out at b.
  - `lerp` and `shake` are also available.
- Placement: `<At x y o s>` centres its children on (x, y) in the 1080×1920 frame.
- **Safe area** (TikTok/Reels/Shorts UI): x 64..940, y 250..1500.
  - Centre content on `CX` (502), not 540.
  - The bottom 420 px and the right 140 px are covered by captions and buttons.
  - Check with `rk stills <slug> ... --safe`.
- **Fonts** (a rule set by the user):
  - **Handwritten (Caveat)** for anything that explains: `Title`, `<Text hand>`, key phrases, recap lines.
  - **Roboto** for technical or UI things: `Chip`, `DB` labels, default `<Text>`, queries, logs, phone-screen UI, charts.
- **Mobile sizes:** nothing small. Chips ≥ 30 px, labels ≥ 30 px, DB cylinders get ×1.2 built in. Users watch on phones.
- **Colors:** matte black background with grain, white and grey content, and **brand red only as an accent**: words, thin lines, small chips. Never use red on big filled shapes.
- The primary DB looks like the replicas, only bigger (×1.2). Write flows use `C.hi` and read flows use `C.grey`.
- Lucide icons come from `lucide-react` 0.400.0. Don't use Unicode symbols such as ✓ in text; fonts may lack them, so use the `Check` icon.
- The engine already draws the background, audio, key phrases and the logo outro. Do not add a header bar, subtitles or a logo in scenes.

## Review and approval loop (how the user works)

1. Pick 6–8 times that cover every scene, plus the busiest moments: dense chips and the transitions.
2. Run `rk stills <slug> <times...>`, then open `build/review/sheet*.jpg` to check overlaps, clipping and safe-area violations.
3. Fix the scenes and re-run the stills until they are clean.
4. Send the sheet, or the `--pngs` crops, to the user. **Do not start the full render until the user approves the stills.** Renders take about 2 h, so a wrong render wastes the most time.
5. Render in the background, report progress when asked, download the result, check its duration, and send the MP4.
6. Afterwards, `rk down` the session if the user wants Colab cleaned up.

## Colab gotchas (all handled in tools/, listed so you don't undo them)

- Long jobs run detached through `remote/job.py`, which uses `start_new_session=True` and logs to `/content/rk/logs/<job>.log`, ending with `RK_EXIT=<code>`. A long foreground `colab exec` loses its websocket.
- `colab exec` defaults to a 30 s timeout. `rk` only uses short execs, to start a job or read a log tail.
- The VPS↔Colab link drops sometimes ("Network is unreachable"). Every colab call retries. Re-running a command is safe: a job that is still running is attached to, not started twice.
- A finished job stays a zombie process, because the kernel never reaps it. Liveness checks read `/proc/<pid>/stat`.
- Never run `pkill -f` with a pattern that also matches your own shell. Use `rk jobs --kill`.
- `colab download` takes 30–60 s per file. Stills download only the contact sheets by default.
- Whisper (faster-whisper `small.en`) runs on CPU int8. Colab's CUDA image lacks `libcublas.so.12` for ctranslate2, and PyAV decoding breaks, so audio is loaded with soundfile.
- `node_modules` are cached per `package.json` hash in `/content/rk/nm/` and symlinked into each project.
- Rendering uses `--gl=angle --concurrency=2`. A T4 with `--gl=angle-egl` measured no faster: Chrome screenshots and JPEG encoding are CPU-bound, and the free VM has 2 CPUs. To render faster, cut costly effects (blur, drop-shadow, the grain filter) or shorten the video.
- Stopping a session deletes everything on that VM. Download first. Final files live in `projects/<slug>/build/out/`.

## Platform specs

- TikTok, Instagram Reels, YouTube Shorts and LinkedIn all use 9:16 at 1080×1920 and 30 fps.
- Reels allow at most 3:00.
- The safe area keeps clear of the top bar, the bottom caption and buttons, and the right action rail.

## New brand

1. Copy `brands/beetlecode` to `brands/<name>`.
2. Edit `brand.json`:
   - colors
   - `fonts.hand` and `fonts.ui`, which can be any Google Font family name (`@remotion/google-fonts/<FamilyNoSpaces>`)
   - `scale`
   - `style`
3. Drop in `logo.svg`.
4. Set `"brand"` in `script.json`.
