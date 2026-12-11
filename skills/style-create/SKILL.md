---
name: style-create
description: Add a new visual style (video template) to reelkit, usually modelled on a reference video, screenshots or a description. Covers analysing the reference, reusing the shared tool library, adding missing components or theme features, writing theme.json and guidelines.md, building and reviewing a demo, reference frames, registration and checks. Use when the user asks for the reelkit style-create step (/reelkit:style-create in Claude Code), wants a new style, look or template, wants to copy the style of a video, or wants to change how an existing style works at its core.
argument-hint: "<reference video, images or description> [style id]"
---

# reelkit: style-create

A **style** is a look that every video can switch to: colours, fonts, background, the kinds of objects on screen, how they move, transitions and sound. This guide is the complete procedure; you do not need any earlier conversation to follow it.
The reelkit root is two folders up from this skill's directory. Run every command from there.

## 0. How styles work (read first)

```
styles/index.json            registry: id, name, summary, best_for, "kits", "tools"
styles/<id>/theme.json       the values the engine reads (colours, fonts, bg, transition, sound, ...)
styles/<id>/guidelines.md    the rules an agent follows when writing scenes in this style
styles/<id>/reference/       example frames (our own, committed) + README.md
styles/<id>/reference/private/  frames from third-party videos (gitignored, local study only)

tools/                       the TOOL LIBRARY, shared by every style (never put tools in a style folder)
  index.json                 registry of every tool, component kit and theme feature
  tools.py                   search / show / list / check
engine/src/lib.tsx           base components + timing helpers + backgrounds (Bg)       -> '@rk/lib'
engine/src/motion.tsx        motion kit (made for clean-light)                          -> '@rk/motion'
engine/src/archive.tsx       archive kit (made for archive-mono)                        -> '@rk/archive'
engine/src/archive-bg.tsx    example of a background in its own file
engine/src/Main.tsx          draws background, scenes, transitions, outro, music, automatic sounds
engine/src/KeyWords.tsx      key-phrase captions (theme "keywords")
core/rk.py                   sync: writes projects/<slug>/build/gen/*.ts from script + style + voice
```

The engine reads the style only through `theme.json` (as `STYLE`, `C.*` colours, fonts). Scenes are React components in `projects/<slug>/scenes/S<n>.tsx` that import from the kits. Everything in the tool library works in every style. A style's `"kits"`/`"tools"` only say what it relies on.

Existing styles to learn from (read their `theme.json` and `guidelines.md` before writing yours):
- `clean-light`: bright product explainer, motion kit
- `archive-mono`: black-and-white history reel, archive kit

## 1. Get the reference

Ask the user what the style should look like if it isn't clear. Ask for a video file, screenshots, a link they downloaded, or a description. Also ask what kinds of videos it is for. Then study it.

**A video file:** extract frames into the scratch/temp folder (never into the repo yet):
```bash
ffprobe -v error -show_entries format=duration:stream=width,height,r_frame_rate -of compact <video>
ffmpeg -v error -i <video> -vf "fps=2,scale=360:-1,tile=6x3" -frames:v 4 <tmp>/sheet_%d.png   # contact sheets
ffmpeg -v error -i <video> -vf fps=1 <tmp>/f_%02d.png                                          # full frames
```
Look at every contact sheet and at several full-size frames as images. For fast motion, extract a short stretch at a higher rate (`-ss 4 -t 2 -vf fps=12`).

**Write down what you see**, in these groups. It becomes the guidelines.
1. **Canvas:** background colour, texture, gradient, vignette, grain. Does it move?
2. **Colour:** palette, whether there is an accent, and whether photos are in colour.
3. **Type:** fonts (find the closest Google Font), weights, sizes, case, how emphasis is shown (weight, size, colour, box), alignment, how many words are on screen.
4. **Objects:** photos, frames, cards, icons, logos, shapes, annotations (circles, arrows, underlines), tape, shadows and depth.
5. **Layouts:** the 5-8 recurring compositions, and where things sit (as % of the frame).
6. **Motion:** how each object type enters, stays (push-in, drift) and leaves, the rhythm (how often something new appears), and how text is timed to the voice.
7. **Transitions** between ideas.
8. **Sound:** music mood, effects on transitions and on objects.

Show the user this analysis in short form. Then agree on the **style id** (kebab-case, for example `neon-tech`) and name.

## 2. Map it to the tool library

Before building anything, search the library for every element you listed:
```bash
python3 tools/tools.py list                       # everything (tools, components, helpers, theme features)
python3 tools/tools.py search photo frame         # per element: photo, text, arrow, circle, transition, background, ...
python3 tools/tools.py show <id>
```
Make three lists: **reuse as is**, **reuse with a theme value** (for example a bg kind or transition kind that exists), and **missing**. Only build what is missing. If an existing component is close, add an optional prop to it rather than a near-copy.

## 3. Build what is missing (in the library, not in the style)

**Theme features** (engine level, chosen by `theme.json`):
- **Background kind:** add a branch in `Bg` (`engine/src/lib.tsx`). If it is bigger than a few lines, put it in its own file like `engine/src/archive-bg.tsx` and import it. Read its settings from `STYLE.bg`. Load any extra Google Font only when the kind is active (`const F = ON ? loadFont(...).fontFamily : 'serif'`). Generate textures in code (SVG, CSS, original text): never copy a texture or image from the reference.
- **Transition kind:** add it in `Main.tsx` next to `wipe`, `arc` and `blur`. It runs at each `SCENE_STARTS[i]` (the cut). The transition component itself goes in a kit, so scenes can reuse it.
- **Scene sound:** the automatic transition sound is `"sfx": {"scene": <name>, "scene_lead": <s before the cut>}`. A new sound goes into `tools/sound/sound.py` (`SFX` dict), then rebuild with `python3 tools/sound/sound.py sfx`.
- **Other style values:** read them as `STYLE.<group>?.<field> ?? default` so older styles keep working (example: `STYLE.photo?.mono`).

**Components:**
- Put them in an existing kit if they fit, or in a new kit file `engine/src/<kit>.tsx`. Add the new kit to `"kits"` in `tools/index.json` (its import is `@rk/<kit>`, served by the `@rk` alias).
- Follow the kit conventions (see `archive.tsx` and `motion.tsx`):
  - colours only from `C.*` (or a `STYLE.<group>` value)
  - sizes in px at a 1080 short side, multiplied by `U = Math.min(W, H) / 1080`
  - every timed object takes `at` (an absolute time from `cue()`) and, where it can leave, `out`
  - time comes from `useT()`; curves from `ease`, `pop`, `overshoot`, `clamp01`
  - words are timed to the voice through `WORDS` (see `timeWords` in `archive.tsx`, `timedWords` in `motion.tsx`), never fixed seconds
  - return `null` before the object appears and after it has left
  - images through `staticFile(src)` (files in `projects/<slug>/assets/`)
  - a comment above each export saying what it is for and what its props do
- Register every new component, tool or theme feature in `tools/index.json`: `id`, `kind` (`tool`, `component`, `helper` or `theme`), `name`, `summary`, `tags` (the words someone would search), `use`, plus `kit` or `path`, and `made_for` (your style id) for components.
- **A new tool** (script) goes in `tools/<name>/` with `--help`. It imports the core with `sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "core"))` and stays local-first. Logging sources and licences is required for anything downloaded.
- Run `python3 tools/tools.py check` until it says OK.

## 4. Write the style files

**`styles/<id>/theme.json`.** Every field the engine reads:

| Field | Meaning |
|---|---|
| `id` | the style id |
| `colors.bg, text, sub, muted, dim, accent, onAccent, surface, line` | the semantic colours scenes use as `C.*`. `muted`/`dim` are also the in-between colours of arriving and leaving words, so keep them light versions of `text` |
| `fonts.display` / `fonts.ui` | `{"family": "Open Sans", "weights": ["400","800"], "scale": 1.0}`. Must be a Google Font that exists in `engine/node_modules/@remotion/google-fonts/dist/esm/<FamilyWithoutSpaces>.mjs` (check with `ls`). `scale` corrects fonts that run small |
| `bg` | `{"kind": "plain" \| "grain" \| "paper" \| "gradient" \| "archive" \| <yours>, ...settings}` |
| `title` | `{"uppercase": false, "glow": false, "weight": 700}` for `Title` |
| `keywords` | engine key-phrase captions: `{"kind": "none" \| "underline" \| "scribble" \| "highlight" \| "glow", "y": 0.62, "size": 72, "hold": 2.2}`. Use `none` when scenes draw their own text |
| `transition` | `{"kind": "wipe" \| "arc" \| "blur" \| <yours>, "color": "#..."}`; leave the kind out for a plain cross-fade |
| `card` | `{"shadow": "...", "shadowBig": "..."}` CSS box-shadows used by cards, tiles and image cards |
| `db` | `{"edge","mid","top","stroke"}` colours of the `DB` cylinder |
| `motion` | `{"speed": 1.0}`: global tempo of `ease`/`pop` (>1 snappier) |
| `logo_width` | outro logo width in px |
| `logo_card` | optional: `"paper"` puts the outro logo on a torn parchment card (for dark backgrounds) |
| `sfx` | `{"scene": "swell", "scene_lead": 0.78, "key": null}` automatic sounds (names from `sound.py sfx --list`) |
| `photo` | optional: `{"mono": true, "contrast": 1.08, "frameTop", "frameBottom"}` (archive kit) |
| `rough` | optional: hand-drawn look for lib components (`roughness`, `hachureGap`, …). Omit for clean shapes |
| your own groups | any new `STYLE.<group>` your components read. Document them in the guidelines |

Start by copying the closest existing `theme.json`, then change it.

**`styles/<id>/guidelines.md`.** Agents follow this when writing scenes, so make it exact and use these sections in this order:
1. **Title + one paragraph:** the look in plain words, and what it is modelled on.
2. **Imports:** the exact import lines for the kits the style uses.
3. **Tool library:** which kits and tools it relies on, and that anything else in the library may be used when it fits.
4. **Canvas and colour.**
5. **Type:** fonts, emphasis rule, size ranges in px at 1080 wide, nothing under 40.
6. **The objects:** a table with object, use for and look, naming the components.
7. **Layout patterns:** 5-8 numbered layouts with positions as % of `SA`, each pointing to a reference frame ("See 03").
8. **Animation (follow this exactly):** entrances, holds, exits, transitions, rhythm, and that all timing comes from `cue()`.
9. **Sound:** music mood, automatic scene sound, which effects go on which objects.
10. **Don't:** the mistakes that break the look.
11. **Example:** one complete scene (`export const S1`) that compiles.

**`styles/index.json`.** Add an entry:
```json
{"id": "<id>", "name": "<Name>", "path": "<id>", "summary": "<one sentence, the look>",
 "best_for": ["...", "..."], "kits": ["lib", "<kit>"], "tools": ["images", "sfx", "music"]}
```

## 5. Build a demo and review it

Prove the style with a short demo project (it lives in `projects/`, which is gitignored):
```bash
python3 skills/video-script/scripts/new_project.py "<title>" --slug <id>-demo --platform reels --safe-area on --duration 20 --style <id>
# write 3-4 short scenes into projects/<id>-demo/script.json ("scenes": [{"text": "..."}])
python3 tools/images/images.py search <id>-demo "<query>"     # if the style uses photos; pick, cutout as needed
# write projects/<id>-demo/scenes/S1.tsx ... S4.tsx using every new component and 4+ layouts
python3 core/rk.py sync <id>-demo
python3 skills/video-scenes/scripts/snapshot.py <id>-demo <t1> <t2> ... --safe
```
The demo runs on draft timing (estimated from the text, no voice). Pick snapshot times inside each scene, after its words have landed and before the next scene's blur or wipe. A frame just before a scene start shows the transition.

**Review loop (mandatory).** Look at every snapshot as an image, next to the closest reference frame:
- Does it match the reference in **depth, spacing, type contrast and emptiness**?
- Check for overlaps, clipping, text over faces, anything outside the safe area, and text under 40 px.
- Check that a leaving object leaves together with its partners (for example a pen circle and its text).
- Text over photos must be readable (add a scrim).

Fix the components or the theme (not only the demo), snapshot again, and repeat until it holds up. Then show the user the frames and the open questions.

## 6. Reference frames

- Our own frames: convert the best 6-8 demo snapshots to JPG, about 540 px wide and under 150 KB, named by layout (`01-stack-over-cutout.jpg`). Put them in `styles/<id>/reference/`.
- Third-party frames: copy a few representative ones into `styles/<id>/reference/private/`. They are gitignored; never commit or ship them.
- `styles/<id>/reference/README.md`: what each file shows and what to copy from it (layout and look), plus what is always true in the style. Copy the structure of `styles/archive-mono/reference/README.md`.

## 7. Checks before handing over

```bash
python3 tools/tools.py check                                        # library + styles/index.json consistent
python3 skills/video-scenes/scripts/scaffold.py --list-styles       # the new style is listed
python3 skills/video-scenes/scripts/scaffold.py <id>-demo --style clean-light && python3 skills/video-scenes/scripts/snapshot.py <id>-demo <t>
python3 skills/video-scenes/scripts/scaffold.py <id>-demo --style <id>   # back to the new style
```
The other-style snapshot proves the engine changes didn't break existing styles: it must render in that style's own background and fonts. Snapshot one frame of each existing style if you touched `Main.tsx`, `lib.tsx` or `Bg`.

## 8. Docs

- `README.md` "Style" table: add a row.
- `AGENTS.md` Map: mention a new kit file or background file.
- `skills/video-scenes/SKILL.md` "Kits": add a new kit with its components.
- `tools/README.md` kits table: add a new kit.

## 9. Finish

- Never commit `projects/` (the demo) or `reference/private/`.
- Summarise for the user: the look, the new components and features, the demo frames, and known limits. Ask before committing or pushing.

## Rules

- Never copy pictures, textures, text or logos from the reference into the style; recreate the look in code.
- Stay local-first: no paid APIs or cloud services.
- New tools and components go into the library (`tools/`, `engine/src/*.tsx` + `tools/index.json`), never into the style folder, so every later style can use them.
- Keep existing styles working: new `STYLE` fields are optional with defaults.
