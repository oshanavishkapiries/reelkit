```text
██████╗ ███████╗███████╗██╗     ██╗  ██╗██╗████████╗
██╔══██╗██╔════╝██╔════╝██║     ██║ ██╔╝██║╚══██╔══╝
██████╔╝█████╗  █████╗  ██║     █████╔╝ ██║   ██║
██╔══██╗██╔══╝  ██╔══╝  ██║     ██╔═██╗ ██║   ██║
██║  ██║███████╗███████╗███████╗██║  ██╗██║   ██║
╚═╝  ╚═╝╚══════╝╚══════╝╚══════╝╚═╝  ╚═╝╚═╝   ╚═╝
```

<p align="center"><b>Idea in. Explainer video out.</b><br>
A Claude Code plugin: AI voice-over &middot; word-level timing &middot; Remotion motion graphics &middot; everything runs on your machine</p>

<p align="center">
<img alt="formats" src="https://img.shields.io/badge/formats-9%3A16%20%C2%B7%2016%3A9%20%C2%B7%204%3A5%20%C2%B7%201%3A1-111?style=flat-square">
<img alt="remotion" src="https://img.shields.io/badge/Remotion-4.0.250-fa0913?style=flat-square">
<img alt="tts" src="https://img.shields.io/badge/TTS-Kokoro%20(local)-333?style=flat-square">
<img alt="whisper" src="https://img.shields.io/badge/timing-faster--whisper%20(local)-333?style=flat-square">
<img alt="runs on" src="https://img.shields.io/badge/runs%20on-your%20machine-2563eb?style=flat-square">
</p>

---

## What is this?

reelkit is a set of **Claude Code skills** that make short explainer videos with you, step by step. You describe the video. Claude:

- interviews you about it
- writes the script
- records an AI voice-over
- builds animated scenes in [Remotion](https://remotion.dev) while you watch them live
- renders the final MP4 into the folder you choose, plus a thumbnail with the same size and style

Everything runs locally:
- the voice is [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M), via kokoro-onnx on CPU
- word timings come from [faster-whisper](https://github.com/SYSTRAN/faster-whisper) on CPU
- rendering uses your existing Chrome, or Remotion's own headless Chrome

No cloud GPU and no API keys needed. Optionally, an [OpenRouter](https://openrouter.ai) key in `.env` lets the agent generate missing images, short clips or a different voice; it always shows the price and the credit left and asks before spending.

## The skill workflow

```
 ┌──────────────────┐   ┌────────────────────────┐   ┌──────────────────────┐   ┌────────────────────────┐   ┌──────────────────────┐
 │ /reelkit:setup   │──►│ /reelkit:video-script  │──►│ /reelkit:video-voice │──►│ /reelkit:video-scenes  │──►│ /reelkit:video-render│
 │                  │   │                        │   │                      │   │                        │   │                      │
 │ Node, Remotion,  │   │ interview: goal,       │   │ Kokoro TTS  → vo.wav │   │ pick a style           │   │ ask: output folder,  │
 │ Chrome, Kokoro,  │   │ platform, aspect,      │   │ Whisper → word       │   │ write scenes (React)   │   │ name, quality, codec │
 │ Whisper, models  │   │ duration, audience,    │   │ timings              │   │ live in Remotion Studio│   │ render → MP4         │
 │ (once per        │   │ tone, voice            │   │                      │   │ (dev mode, no render)  │   │                      │
 │  machine)        │   │ → brief.json           │   │ ~30-60 s per minute  │   │      ▲         │       │   │ the only step that   │
 │                  │   │ → script.json          │   │ of speech            │   │      └─ iterate┘       │   │ renders video        │
 └──────────────────┘   └────────────────────────┘   └──────────────────────┘   └────────────────────────┘   └──────────────────────┘
                                   ▲                            │                            │
                                   └────── script changes ──────┴──── re-record voice ◄──────┘
```

| Skill | What it does | You get asked |
|---|---|---|
| `/reelkit:setup` | Checks and installs every dependency. Safe to re-run. `--check` only reports. | nothing |
| `/reelkit:video-script` | Interviews you, creates `projects/<slug>/`, writes and checks the script. | platform, duration, aspect, goal, audience, tone, points, voice |
| `/reelkit:video-voice` | Local TTS voice-over and word-level timings. | (voice, if you want to change it) |
| `/reelkit:video-scenes` | Picks a style, writes `scenes/S<n>.tsx`, runs Remotion Studio with live reload, checks snapshots. | style (if not chosen), then your feedback |
| `/reelkit:video-render` | Designs a thumbnail (same aspect ratio and style as the video), renders the final video and verifies its duration. | output folder, file name, quality, codec |

You can start `/reelkit:video-scenes` before recording the voice. Until a voice-over exists, the video runs on **draft timing**: estimated from the script text, and silent.

## Install

Requirements:
- [Claude Code](https://claude.com/claude-code)
- Node.js ≥ 18
- Python ≥ 3.9
- Google Chrome (optional; if it's missing, Remotion downloads its own)

```bash
git clone <this repo> reelkit
cd reelkit
claude --plugin-dir .          # load the skills for this session
```

or install it as a plugin from the local marketplace:

```
/plugin marketplace add ./
/plugin install reelkit@reelkit
```

Then, inside Claude Code:

```
/reelkit:setup
/reelkit:video-script how database caching works
```

Setup downloads about 1 GB once: npm packages (Remotion, roughjs and the Simple Icons logo pack) plus the voice models (Kokoro ~330 MB, Whisper ~480 MB).

### Other AI tools (Codex, Cursor, Copilot, Gemini CLI, …)

The skills are plain markdown plus Python/Node scripts, so any coding agent that can run shell commands can use them.

1. Open the repo in your tool. [`AGENTS.md`](AGENTS.md) is read automatically by most agents. It maps each step to its `skills/<step>/SKILL.md` and lists the rules.
2. Ask in plain words, for example "set up reelkit" or "make a 60-second Reel about database caching". The agent reads the matching `SKILL.md` and runs its scripts.
3. If your tool supports Agent Skills folders (`SKILL.md` + `scripts/`), point it at `skills/`, or copy or symlink the folders into the location your tool expects. Symlinks are not committed, because they break on Windows checkouts.

Without any AI at all, the scripts work by hand. Each one has `--help`, and the order is setup → `new_project.py` → `voice.py` → `scaffold.py` / `dev.py` → `render.py`.

## Style

reelkit ships two styles:

| Style | Look |
|---|---|
| `clean-light` (default) | flat light-grey page, real logos in white bubbles and tiles on soft shadows, hubs with drawn connectors, screenshot cards, and the whole voice-over as word-by-word kinetic text with bold key words (built with the `@rk/motion` kit) |
| `archive-mono` | vintage documentary reel for history and biography: black-and-white photos on a faded typed-letter page, the subject cut out and breaking out of a grey frame, taped photos and fast montages, a few spoken words stacked in very different sizes, typewriter lines, pen circles and arrows, blur cuts (built with the `@rk/archive` kit) |
| `beetlecode` | motion-graphic-heavy engineered brand film: white canvas with a faint dot grid and full-ink scenes, monochrome plus one signal red, Roboto only, matte isometric voxel cubes snapping onto a grid, 5x7 dot-matrix lettering that boots up, word-by-word kinetic text, tickers, odometer stats, block-wave transitions; supports seamless loops (built with the `@rk/voxel` kit) |
| `sepia-desk` | warm vintage storytelling from above a desk under one lamp: dark wood, aged parchment, plaster and felt surfaces, spotlight vignette and grain, torn and burnt paper labels in a bold serif, an enamel plaque, big red italic years, sepia polaroids, clippings pinned with red string, tickets, an opening book, typewriter lines with one red word, blur cuts (built with the `@rk/desk` kit) |
| `dossier` | cold-war documentary file on a warm oak desk: blueprint spec sheets with growing blue data bars, photos drawn as technical line art with red marker callouts and red-tinted parts, painted atlas maps with thick chevron arrows (drawn locally from Natural Earth by `tools/maps`), archival footage framed on black with flag captions, secret typed documents, pink record tables, newspaper clipping piles, caps title boxes, a camera that never stands still (built with the `@rk/dossier` kit) |

Scenes only use semantic colours (`C.text`, `C.accent`, `C.surface`, …) and the shared components, so scenes keep working if you add another style later.

**Add a style.** Ask your agent to run `/reelkit:style-create` (or read `skills/style-create/SKILL.md`) with a reference video, screenshots or a description. It analyses the reference, reuses the tool library, builds what is missing, writes the style and reviews a demo. By hand: copy `styles/clean-light/`, then edit:
- `theme.json`: colours, Google Fonts, background kind (`plain`, `grain`, `paper`, `gradient`), key-phrase look (`none`, `scribble`, `underline`, `highlight`, `glow`), scene transition, motion speed. The optional `rough` block turns on a hand-drawn look via [roughjs](https://roughjs.com) (`roughness`, `hachureGap`, …). Leave it out for clean CSS shapes.
- `guidelines.md`: the design rules the agent follows when writing scenes
- `reference/` (optional): example frames the agent looks at before writing scenes

Then register it in `styles/index.json`.

## Tool library

Every helper a video can use lives in one library, `tools/`, shared by all styles: free photo search with credits, background removal, tech-logo lookup, atlas maps, sound effects and music, optional paid generation (OpenRouter), plus a searchable registry of every engine component and theme feature.

```bash
python3 tools/tools.py search photo person     # -> images, cutout, CutoutPhoto, TapedPhoto, ImageCard, ...
python3 tools/tools.py show cutout             # usage, example, output
```

A style lists the kits and tools it relies on in `styles/index.json`, but any style can use anything in the library. New tools and components go into the library, not into a style, so every later style gets them too. See [`tools/README.md`](tools/README.md).

## Thumbnails

Every render also makes a thumbnail: one image with the video's exact size (9:16, 16:9, 4:5 or 1:1) and its style, saved next to the video as `<name>-thumbnail.png`.

- **Automatic:** with no setup it is drawn from the video title in the style's fonts, colours and background.
- **Set the content** in `script.json`: `"thumbnail": {"title": "...", "accent": ["words"], "kicker": "...", "subtitle": "...", "image": "shot.png", "icons": ["redis"]}`.
- **Agent-designed:** `/reelkit:video-render` has the agent build `projects/<slug>/thumbnail/Thumbnail.tsx` from the thumbnail kit (`python3 skills/video-render/scripts/thumbnail.py <slug> --scaffold`), look at it with `--preview` and fix it, as it does for scenes.
- Skip it with `render.py --no-thumbnail`. `--thumbnail-format jpg` makes a smaller file (YouTube requires under 2 MB).

## Icons and logos

- **Tech logos** (React, Redis, Docker, PostgreSQL, …): `<TechIcon name="redis" />` draws the real logo from the local [Simple Icons](https://simpleicons.org) pack (3000+ logos, CC0, installed by setup, offline, no API). They keep their real shape and brand colour in every style (never restyled to the hand-drawn look). Find names with `python3 tools/icons/icons.py <name>`.
- **Generic icons** (database, server, user, …): Lucide, inside `IconBadge`.
- **Photos from free image libraries:** `python3 tools/images/images.py search <slug> "thomas edison portrait"` searches Wikimedia Commons, Openverse, The Met, Pixabay and Unsplash at once (free; only licences that allow commercial use), downloads candidates and makes a numbered contact sheet. `images.py pick <slug> <set> 3 --as edison.jpg` copies one into `assets/` and logs its credit in `assets/SOURCES.txt`. `images.py cutout <slug> edison.jpg` removes the background locally (IS-Net model on CPU, ~170 MB, downloaded once) for cut-out photos.
- **Generated images, clips and voices (optional, paid):** `python3 tools/openrouter/openrouter.py` plans items, prices them against your OpenRouter credit, and only generates after you approve (`status`, `models`, `add`, `estimate`, `approve`, `run`). Set `OPENROUTER_API_KEY` in `.env` (copy `.env.example`).
- **Your own images and clip art:** put them in `projects/<slug>/assets/` and use `staticFile('name.png')`.

Logos are trademarks of their owners: use them to refer to the product, not to imply endorsement.

## Platforms

Set during the script interview. Defined in `engine/platforms.json`.

| Platform | Size | Safe area kept clear of | Cap |
|---|---|---|---|
| Instagram Reels | 1080×1920 | top bar, captions, right action rail | 180 s |
| TikTok | 1080×1920 | same, larger bottom | 600 s |
| YouTube Shorts | 1080×1920 | same as Reels | 180 s |
| YouTube | 1920×1080 | small margin | 3600 s |
| LinkedIn | 1080×1350 (4:5) | small margin | 600 s |
| Square | 1080×1080 | small margin | 600 s |

## Repository layout

```
reelkit/
  .claude-plugin/          plugin.json + marketplace.json (makes this repo a Claude Code plugin)
  skills/
    setup/                 SKILL.md + scripts/setup.py
    video-script/          SKILL.md + scripts/new_project.py, check_script.py
    video-voice/           SKILL.md + scripts/voice.py (+ tts.py, words.py run in the venv)
    video-scenes/          SKILL.md + scripts/scaffold.py, dev.py (Studio), snapshot.py (frames)
  tools/                   tool library shared by every style: index.json (registry), tools.py (search),
                           images/ (free photos, credits, cutouts), icons/ (logo lookup), maps/ (atlas maps),
                           sound/ (effects, music), openrouter/ (paid, opt-in image/clip/voice generation)
    video-render/          SKILL.md + scripts/render.py, thumbnail.py
  core/rk.py               shared: paths, config, project loading, `sync` code generation
  engine/                  the Remotion project shared by every video
    src/lib.tsx            components: Title, Text, Chip, Card, IconBadge, DB, Flow, Mover, Meter, Ring, Phone,
                           Arrow, Circled, Underline (hand-drawn annotations),
                           TechIcon (tech brand logos from the Simple Icons pack)
                           + timing helpers: cue('spoken words'), ease, pop, win
    src/motion.tsx         motion kit (clean-light): KineticText, Bubble, Connector, Tile, ImageCard, …
    src/thumbnail.tsx      thumbnail kit: ThumbTitle, ThumbImage, ThumbIcons, ThumbLogo, DefaultThumbnail
    src/archive.tsx        archive kit (archive-mono): CutoutPhoto, TapedPhoto, Montage, WordStack, TypeText, …
    src/voxel.tsx          voxel kit (beetlecode): VoxelGrid, Cube, DotMatrixText, Headline, ClipReveal, CountUp, …
    src/desk.tsx           desk kit (sepia-desk): PaperStrip, Plaque, Year, Polaroid, PinBoard, Book, …
    src/desk-bg.tsx        sepia-desk surfaces (wood, parchment, plaster, felt) and the lamp overlay
    src/dossier.tsx        dossier kit (dossier): Camera, SpecSheet, StatBar, LineArt, Callout, MapView, MapArrow, ArchiveScreen, …
    src/theme.ts           colours, fonts, size, safe area (from the style, platform and voice)
    src/Main.tsx           background, voice-over, scene windows, key phrases, logo outro
    platforms.json         platform sizes, safe areas, length caps
  styles/                  index.json + one folder per style (theme.json, guidelines.md)
  brands/<name>/           optional outro logo (brand.json, logo.svg)

  projects/<slug>/         ── gitignored: everything a video produces ──
    brief.json             interview answers
    script.json            scenes, key phrases, format, style, voice
    scenes/S1.tsx …        one React component per script scene
    voice/                 vo.wav, voice_timing.json, words.json, word_timings.txt
    assets/                images etc. (served to scenes via staticFile)
    build/                 gen/ (generated TS), public/, snapshots/, out/
  .env.example             optional API keys (copy to .env, which is gitignored): OpenRouter
  .reelkit/                ── gitignored: venv, voice models, config.json ──
```

### How a video is assembled

```
 script.json ──┐
 styles/<id> ──┤    core/rk.py sync     ┌── build/gen/*.ts ──┐
 voice/*.json ─┼──────────────────────► │   build/public/    ├──► engine (RK_PROJECT=projects/<slug>)
 brands/<b> ───┘  key phrases → times,  └────────────────────┘      ├─ Studio  (dev, live reload)
                  scene starts, format                              ├─ snapshot.mjs (PNG frames)
 scenes/S*.tsx ─────────── imported directly as @project/scenes ────┘─ render  (final video)
```

There is one Remotion project, `engine/`, for every video. `RK_PROJECT` points it at a project folder, and webpack aliases (`@rk`, `@gen`, `@project`) wire the project's scenes and generated files in. Studio therefore hot-reloads the files you edit, with no copy step.

## Good to know

- **Rendering speed:** about 1–1.5 s per frame on a laptop CPU, so a 60 s video takes about 25–40 min. Heavy blur and drop-shadows are the costliest effects; hand-drawn (roughjs) shapes are cheap.
- **TTS takes:** TTS is not perfectly repeatable, so timing belongs to a take. Scenes that use `cue('phrase')` stay in sync when you re-record; hard-coded seconds don't.
- **Whisper spellings:** Whisper sometimes spells words differently, for example "BeetleCode" as "Beatle Code". Key phrases must match what it heard (`voice/word_timings.txt`). Sync tells you which ones don't.
- **Linux:** setup installs Chrome's missing system libraries through apt when it can, and otherwise prints the command.
