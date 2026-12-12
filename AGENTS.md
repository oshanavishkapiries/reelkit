# AGENTS.md: reelkit

Instructions for AI coding agents (Claude Code, Codex, Cursor, GitHub Copilot, Gemini CLI, Aider, …).

reelkit makes short explainer videos locally:
1. Interview the user and write a script.
2. Record an AI voice-over (Kokoro TTS) and word timings (faster-whisper).
3. Build animated scenes in Remotion.
4. Render the final video and its thumbnail (same size and style as the video).

All work happens through Python/Node scripts in `skills/*/scripts/`. Each step's full instructions are in a `SKILL.md` file in the Agent Skills format.

## Workflow

When the user asks for one of these steps, **read that step's `SKILL.md` first and follow it**.

| Step | Read | Claude Code command | Typical trigger |
|---|---|---|---|
| 1. setup | `skills/setup/SKILL.md` | `/reelkit:setup` | first use on a machine, missing dependencies |
| 2. script | `skills/video-script/SKILL.md` | `/reelkit:video-script` | "make a video about X", new video, rewrite script |
| 3. voice | `skills/video-voice/SKILL.md` | `/reelkit:video-voice` | script approved or changed, other voice/speed |
| 4. scenes | `skills/video-scenes/SKILL.md` | `/reelkit:video-scenes` | build or change scenes, change style, preview |
| 5. render | `skills/video-render/SKILL.md` | `/reelkit:video-render` | video approved, export, final file, thumbnail |
| new style | `skills/style-create/SKILL.md` | `/reelkit:style-create` | "add a new style", "copy the look of this video", new template |

```
setup ─► video-script ─► video-voice ─► video-scenes (live preview, iterate) ─► video-render
```

Adding a style is separate from making a video: follow `skills/style-create/SKILL.md` (reference analysis, tool library, theme, guidelines, demo, review, registration).

Run every script from the repository root, for example:
`python3 skills/video-voice/scripts/voice.py <slug>`

The scripts print what to do next.

## Rules

- **Everything runs locally.** Don't add cloud GPUs, Colab or paid APIs unless the user asks. The one opt-in exception is OpenRouter generation (`tools/openrouter/`, key in `.env`): use it only when the free route has failed, only after showing the user the estimate (cost per item, total, credit left before and after) and getting their yes, and look at every generated file before it goes in a scene (`skills/video-scenes/SKILL.md`, *Generated media*). The other opt-in exception is rendering on AWS Lambda (`tools/lambda/`, AWS keys in `.env`): offer it in the render step only when `lambda_render.py status` says READY, and render there only when the user picks it; the file is downloaded locally and S3 is cleaned automatically. Keys live only in `.env` (gitignored): never print, commit or ask for them in chat.
- **Never commit project output.** `projects/` (scripts, voice, scenes, builds, videos) and `.reelkit/` (venv, models, config) are gitignored. Keep it that way.
- **The scenes step is preview only.** It runs Remotion Studio (`dev.py`) and may take single-frame PNG snapshots (`snapshot.py`) to check layout, but it never renders a video. Only the render step renders, and only once the user has approved the scenes.
- **Every render makes a thumbnail.** `render.py` renders it automatically (same size and style as the video). Before rendering, design it with `skills/video-render/scripts/thumbnail.py <slug> --scaffold` / `--preview` and review it like scenes (`skills/video-render/SKILL.md`, step 2).
- **Add sound to every video.** Background music (`sound.py music`) and sound effects (`<Sfx>`, plus the automatic scene swell and key pop) as described in `skills/video-scenes/SKILL.md`. Music and effects are generated locally; use only free-licence audio from the web and log its source.
- **Review your own scenes before showing them.** After writing scenes, snapshot frames, look at them, fix misplacement, misalignment, overlaps and clipping, and look again (loop in `skills/video-scenes/SKILL.md`, section 4).
- **Ask the user** at these points; don't guess:
  - the interview answers (platform, duration, …)
  - whether to add branding (brand, logo, handle), for every video
  - images you can't find on the web: ask the user for them (or, with a key set, offer to generate them with OpenRouter at a stated price), don't fill in with a poor match
  - any OpenRouter spend: show the estimate and wait for a yes before `approve`/`run`
  - whether to keep content inside the platform safe area (on/off), before building scenes: `scaffold.py` refuses to run until it is set
  - the visual style, if none is set
  - the output folder before rendering
  - local or AWS Lambda render, when Lambda is set up

  Use your agent's question tool if it has one, otherwise ask in chat.
- **Long-running commands** (setup, `dev.py`, `render.py`): start them as background processes if your agent supports that. Otherwise ask the user to run them in a separate terminal.
- **Use the tool library before building anything by hand.** `python3 tools/tools.py search <words>` finds tools (photos, cut-outs, logos, sound, music) and components from every kit; all of them work in every style. Add new tools and components to the library (`tools/README.md`), not to one style.
- **Scene code rules** are in `skills/video-scenes/SKILL.md` and `styles/<id>/guidelines.md`. In short:
  - time animations with `cue('spoken words')`
  - stay in the safe area, centred on `CX`
  - use only the semantic colours `C.*`
  - nothing under 30 px
  - technologies and brands: `<TechIcon>` (look the name up with `icons.py`), never a hand-made logo

## Map

- `core/rk.py`: shared Python (paths, config, project loading, `sync` code generation)
- `engine/`: the single Remotion project for all videos (`Reel`, `ReelSafe` and the one-frame `Thumbnail` composition; `src/thumbnail.tsx` = thumbnail kit). `src/lib.tsx` = component library, `src/motion.tsx` = motion kit (kinetic text, logo bubbles, connectors, tiles, image cards, transitions). `src/archive.tsx` = archive kit (cut-out and taped photos, montages, word stacks, typewriter text, pen marks) for the archive-mono style; `src/archive-bg.tsx` = its old-letter background. `src/voxel.tsx` = voxel kit (isometric voxel cubes, dot-matrix lettering, clip-wipe reveals, index tags, count-ups) for the beetlecode style. `src/desk.tsx` = desk kit (paper strips, plaque, red years, polaroids, pin board, tickets, book) for the sepia-desk style; `src/desk-bg.tsx` = its wood/parchment/plaster/felt surfaces and lamp overlay. `src/dossier.tsx` = dossier kit (camera moves, spec sheets with data bars, line-art photos, red callouts and tints, checklists, archive screens, title boxes, typed documents, record tables, clippings, atlas maps with arrows) for the dossier style; its maps come from `tools/maps/maps.py` (Natural Earth, drawn locally). `RK_PROJECT` selects the project. Tech logos come from the local Simple Icons pack: `<TechIcon>`, find names with `tools/icons/icons.py`.
- `tools/`: the **tool library**, shared by every style: `images/` (free photo search with credits, background removal), `icons/` (tech logo lookup), `maps/` (political atlas maps), `openrouter/` (paid, opt-in image/video/voice generation; key in `.env`), `lambda/` (opt-in AWS Lambda render with download and S3 cleanup; `engine/lambda.mjs` does the AWS work), `sound/` (sound effects, music), and `index.json`, the registry of every tool, component kit and theme feature. Search it with `python3 tools/tools.py search <words>`; `tools.py check` verifies it.
- `styles/`: `index.json` registry, plus `theme.json`, `guidelines.md` and optional `reference/` (example frames to look at) per style
- `brands/`: optional outro logos
- `README.md`: the human overview
