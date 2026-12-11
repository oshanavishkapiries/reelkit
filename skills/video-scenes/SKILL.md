---
name: video-scenes
description: Create and iterate on a reelkit video's animated scenes with Remotion, in a chosen visual style, previewed live in Remotion Studio (dev mode, never a final render). Use when the user asks for the reelkit video-scenes step (/reelkit:video-scenes in Claude Code), wants to build, change or restyle scenes, change the look, or preview the video.
argument-hint: "<slug> [style]"
---

# reelkit: video-scenes

This is where most of the work happens. You write `projects/<slug>/scenes/S<n>.tsx`, one React component per script scene, and the user watches it live in Remotion Studio.

**Dev mode only.** This skill never renders a video file. The final MP4 is the **video-render** skill.

The reelkit root is two folders up from this skill's directory. Run scripts from there.

## 0. Ask about the safe area (before anything else)

Read `format.safe_area` in `projects/<slug>/script.json`.
- **Missing:** stop and ask the user before building anything (question tool if your agent has one, otherwise in chat): "Keep all elements inside the platform's safe area (nothing under the top bar, bottom captions or right-hand buttons), or use the full frame?" Recommend **on** for Reels, TikTok and Shorts; **off** suits videos that won't sit under a platform's UI. Save the answer with `scaffold.py <slug> --safe-area on|off`. `scaffold.py` refuses to run until this is decided.
- **`true`:** use the platform's margins, as in the layout rules below.
- **`false`:** full frame with only a 40 px edge margin (`SA` is that area). The safe-area rules below then mean "stay inside `SA`" and nothing more: you may use the whole frame, but keep text clear of the edges and don't centre on `W/2` by habit, since `CX` is still the correct centre. The review loop checks against `SA` the same way.

The user can change the answer later with the same command; re-check every scene afterwards.

## 1. Choose the style

1. Read `styles/index.json`.
2. If `script.json` has no `"style"` and the user did not name one, ask the user (question tool if your agent has one, otherwise in chat). Offer each style's name, summary and best-for, and mark the one that fits the brief as recommended.
3. Set it, and create stub scenes for any scene that has no file yet:
   `python3 skills/video-scenes/scripts/scaffold.py <slug> --style <id>`
4. Read `styles/<id>/guidelines.md` and follow it for every scene you write. **If it has an Animation section, that motion is part of the style: reproduce it exactly** (timing, entrances, exits, rhythm), using the components it names. Don't swap in other effects.
5. **Open the tool library.** `scaffold.py` prints the kits and tools the style relies on (`styles/index.json` `"kits"`, `"tools"`). Every tool and component in the library works in every style, so when a scene needs something (a photo, a cut-out, a logo, a sound, a photo montage, a pen arrow, …), search for it before building it by hand:
   `python3 tools/tools.py search <words>` (for example `search photo person`, `search arrow`, `search transition`), then `python3 tools/tools.py show <id>` for usage. The library is `tools/` (see `tools/README.md`).
6. **Look at the reference frames.** If `styles/<id>/reference/` exists, read its `README.md` and open every image in it, including `reference/private/` if present (look at them as images, not just file names). They show what the style really looks like: shadow softness, spacing, type contrast, how empty the canvas is. Pick the reference frame closest to each scene's layout and match it. Reference frames are for the *look*; never copy their text, logos or pictures into the video. If you can't view images, rely on the guidelines and say so.

You can switch styles at any time with the same command. Scenes that only use the semantic colours (`C.*`) and the library components restyle automatically.

## 2. Start dev mode

It keeps running, so start it as a background process if your agent supports that. Otherwise ask the user to run it in a separate terminal:

```
python3 skills/video-scenes/scripts/dev.py <slug> [--port 3000] [--no-open]
```

Tell the user to open `http://localhost:3000`.
- The `Reel` composition is the video. `ReelSafe` adds the platform safe-area outline.
- Scene edits hot-reload.
- `dev.py` re-syncs by itself when `script.json`, `voice/` or `assets/` change.
- Without a voice-over the video runs on **draft timing** (estimated from the text, silent). That's fine for layout work; record the voice before final timing polish.

## 3. Write the scenes

Context to read first:
- `projects/<slug>/script.json`
- `voice/word_timings.txt` (if it exists)
- `projects/<slug>/brief.json`
- the style guidelines
- `engine/src/lib.tsx` (the base components), plus the kits the style uses (`tools/tools.py list --kit <kit>`)
- the technologies the script mentions: look each one up with `tools/icons/icons.py` (see Icons)

```tsx
import React from 'react';
import {Database} from 'lucide-react';
import {C, CX, CY, SA, W, H} from '@rk/theme';
import {At, Title, Text, Chip, Card, IconBadge, DB, Flow, Mover, Meter, Ring, Phone, Arrow, Circled, Underline, TechIcon, Sfx, cue, ease, pop, win, useT} from '@rk/lib';
// motion kit (kinetic text, bubbles, connectors, tiles, image cards, transitions):
// import {KineticText, Bubble, Connector, Tile, ImageCard, Bullet, LocalGrid, BlurOut, U} from '@rk/motion';
// archive kit (cut-out and taped photos, montages, word stacks, typewriter, pen marks), for archive-mono:
// import {CutoutPhoto, TapedPhoto, Montage, WordStack, TypeText, GhostWord, PenArrow, PenCircle, LineSweep, U} from '@rk/archive';
// voxel kit (isometric cubes, dot-matrix lettering, clip-wipe reveals, index tags, count-ups), for beetlecode:
// import {VoxelGrid, Cube, DotMatrixText, Headline, ClipReveal, IndexTag, CountUp, Hairline, Backdrop, Drift, U} from '@rk/voxel';
// desk kit (vintage desk props: surfaces, torn paper labels, plaque, red years, polaroids, pin board, book), for sepia-desk:
// import {Surface, Sheet, PaperStrip, NameTag, Plaque, Year, Ribbon, Polaroid, PinBoard, Ticket, Envelope, Book, U} from '@rk/desk';
// dossier kit (spec sheets, line art, red callouts, maps, archive screens, documents, clippings), for dossier:
// import {Camera, SpecSheet, NameBlock, StatBar, LineArt, Tint, Callout, Checklist, ArchiveScreen, FullPhoto, TitleBoxes, DocPage, Print, RecordTable, Clipping, MapView, MapArrow, MapPin, U} from '@rk/dossier';

export const S2: React.FC = () => {
  const t = useT();                 // absolute time in seconds
  const a = cue('a cache keeps');   // when these words are spoken
  return (
    <>
      <At x={CX} y={SA.y + 180}><Title t={t} a={a} text="Cache it" accent={['Cache']} /></At>
      <At x={CX} y={CY} s={pop(t, cue('in memory'))}><DB label="CACHE" /></At>
    </>
  );
};
```

**Timing**
- Use `cue('spoken words')` instead of seconds. For a later repeat, use `cue(phrase, after)`.
- `ease(t, a, d)` eases from 0 to 1, `pop(t, a)` is a spring, and `win(t, a, b)` fades in at `a` and out at `b`.
- Scene `n` starts at the start of its voice chunk. The engine cross-fades scenes.
- **No narration** (`"narration": false`): there are no spoken words, so `cue()` has nothing to find. Time on the music instead: `beat(n, SCENE_STARTS[i])` (`BEAT` = seconds per beat, from script.json `tempo.bpm`), and let the sound effects carry the rhythm.

**Layout**
- `<At x y o s r>` centres its children on (x, y).
- Stay inside the safe area (`SA`, set by the user's safe-area choice in step 0): `SA.x..SA.x+SA.w`, `SA.y..SA.y+SA.h`.
- Centre on `CX` and `CY`, never on `W/2`: the right rail and the bottom captions are covered on short-form platforms.
- Use `W` and `H` rather than 1080×1920, because aspect ratios differ.
- Keep the bottom ~10 % of the safe area free for key phrases.

**Colours and fonts**
- Use only `C.text`, `C.sub`, `C.muted`, `C.dim`, `C.accent`, `C.onAccent`, `C.surface`, `C.line` and `C.bg`. Never raw hex, so that styles keep working.
- `Title` and `<Text display>` use the display font (explanations). `Chip` and plain `<Text>` use the UI font (technical).

**Kits** (all listed in the tool library; any style may mix them, the style's guidelines say which ones carry its look):

**Motion kit** (`@rk/motion`): ready-made animation behaviour, available in every style and required by styles that name it (Clean Light).
- `KineticText`: the sentence builds word by word on the voice's word timings; `*bold*` key words; `out` to leave; `swoosh="word"` pen-flick underline.
- `Bubble` (logo bubble, `dark` hub), `Connector` (line that draws, optional elbow), `Tile`, `ImageCard` (screenshot or photo with push-in), `Bullet`, `LocalGrid`, `BlurOut` (transition wrapper), `overshoot()` and `U` (size scale; kit sizes are px at 1080 wide).
- Read `engine/src/motion.tsx` for props. Objects take `at` (a `cue()`), so they arrive on the words that name them.

**Archive kit** (`@rk/archive`): the vintage documentary look, required by Archive Mono and usable anywhere (a `TapedPhoto` or `PenArrow` works in a clean-light video too).
- `CutoutPhoto` (background-removed subject standing in a grey rect or circle frame, head breaking out above it), `TapedPhoto` (taped corners, optional handwritten `sign`), `Montage` (hard cuts between photos on cues, text over them as children).
- `WordStack` (a few spoken words stacked in very different sizes: `"[small box] / *bold* / at **huge**"`, `_cond_`), `TypeText` (typewriter with cursor), `GhostWord` (giant faded word behind), `PenCircle`, `PenArrow`, `LineSweep`.
- Read `engine/src/archive.tsx` for props. Every object takes `at` (a `cue()`) and most take `out` (blurs away).

**Voxel kit** (`@rk/voxel`): the engineered brand-film look, required by BeetleCode and usable anywhere (a `VoxelGrid` chart or a `CountUp` works in any style).
- `VoxelGrid` (isometric cubes snapping onto a grid; `platform(n)`, `hold` + `first` for a hero cube), `Cube`, `CubeSvg`, `DotMatrixText` (5x7 dot lettering that boots up; `matrixDots()` for custom dot animation).
- `Headline` (stacked lines wiping up), `ClipReveal` (clip-path wipe from the bottom + 1.12 -> 1 scale), `IndexTag` (`//001 LABEL`), `CountUp`, `Hairline`, `Backdrop` (full-frame ink panel), `Drift` (slow camera).
- Read `engine/src/voxel.tsx` for props. Every object takes `at` (a `cue()`) and most take `out`.

**Desk kit** (`@rk/desk`): vintage props on a desk under a lamp, required by Sepia Desk and usable anywhere (a `PinBoard` or `Polaroid` works in any style).
- `Surface` (per-scene wood / parchment / plaster wall / green felt), `Sheet` (torn parchment page holding children), `Envelope` (wax-sealed decor), `Book` (opens, `left`/`right` page content).
- `PaperStrip` (torn, burnt paper caption, words appear as spoken, red `accent` words), `NameTag`, `Plaque` (black enamel, gold rim), `Year` (red italic serif; `paper`, `circle`), `Ticket` (year writes on), `Ribbon` (curved banner).
- `Polaroid` (sepia print, caption, paper clip), `PinBoard` (clippings with red pins and string). Pair with archive `TypeText accent={[...]}` and `CutoutPhoto frame="none"`.
- Read `engine/src/desk.tsx` for props. Every object takes `at` (a `cue()`) and most take `out`.

**Dossier kit** (`@rk/dossier`): documentary files on a desk, required by Dossier and usable anywhere (a `MapView`, `StatBar` or `ArchiveScreen` works in any style).
- `Camera` (eased pan/zoom keys + drift round a scene), `SpecSheet` (angled white sheet with title and blue panel), `NameBlock`, `SheetYear`, `StatBar` (growing data bar, `hot` = red end), `Divider`.
- `LineArt` (a cutout photo drawn as technical line art in code), `Tint` (red glow on a part), `Callout` (red handwritten caps + curved arrow), `Measure`, `Checklist` (red ticks), `Flag`.
- `FullPhoto`, `TitleBoxes` (caps lines on grey boxes), `ArchiveScreen` / `Footage` / `Caption` (toned archive frames on black with a flag caption), `OldTV`.
- `DocPage` + `Print` (typed file in a manila folder with a photo on it), `RecordTable` (pink typed table, red underlines), `Clipping` (newspaper clipping), `TypedFill`.
- `MapView` + `MapArrow` / `MapPin` / `MapLabel`: maps drawn by `python3 tools/maps/maps.py render <slug> <name> --bbox W,S,E,N --group "ussr;accent;LABEL"`, imported as `import M from '@project/assets/maps/<name>.json'`.
- Read `engine/src/dossier.tsx` for props. Every object takes `at` (a `cue()`) and most take `out`.

**Hand-drawn annotations** (`Arrow`, `Circled`, `Underline`): they draw themselves in from time `a`.
- `<Arrow t={t} a={a} x1 y1 x2 y2 />`, `<Circled t={t} a={a}>…number…</Circled>`, `<Underline t={t} a={a} w={300} />`.
- If a style's `theme.json` has a `rough` block, `Card`, `Chip`, `IconBadge`, `DB`, `Flow`, `Meter` and `Ring` are sketched by roughjs automatically. Never draw plain CSS borders or `border-radius` boxes yourself in such a style.

**Sizes**
- Phones are small. Nothing under 30 px.

**Icons**
- **Technologies and brands (React, Redis, Docker, PostgreSQL, …): use `<TechIcon>`**, never a text chip or a hand-made shape. It draws the real logo from the local Simple Icons pack (3000+ logos, installed by setup, works offline, no API).
  1. Find the exact name first: `python3 tools/icons/icons.py redis postgres "node.js"`. It prints the slug (`nodedotjs`), the title and the brand colour. `--exact` exits with 1 if a name has no icon.
  2. Use it: `<TechIcon name="redis" label="Redis" size={170} />`. `name` is the slug or the title.
  3. **Logos keep their real shape and brand colour in every style. Never restyle, recolour or "sketch" them.** Props: `size` (px, default 140), `label` (caption under the logo). Very dark logos (Next.js, GitHub, …) get a light plate behind them on a dark canvas, so they stay visible with their colour unchanged. `color` and `look="sketch"` exist but are not for normal use.
  4. If a technology has no icon, fall back to a Lucide icon in an `IconBadge`, or a `Chip` with its name. Don't invent logos.
  Logos are trademarks of their owners: use them to refer to the product, never to suggest endorsement. Put the logo of the video's own brand in `brands/` (the outro), not here.
- Generic concepts (database, server, user, cloud, lock, …): Lucide icons from `lucide-react` (0.400) inside `IconBadge`. Don't use emoji or ✓-style Unicode symbols; use icons.
- Photos and clip art: put them in `projects/<slug>/assets/` (see Assets).

**Sound: background music and sound effects**
Every video gets sound design, because silence under a voice-over feels flat. The engine mixes it with the voice-over; you only choose and place it.

- **Music.** Pick a mood that fits the brief and the style (`calm` explainers, `upbeat` product/social, `tech` developer topics, `cinematic` big-statement stories):
  `python3 tools/sound/sound.py music <slug> --mood tech`
  This writes `projects/<slug>/assets/music.wav`, a seamless loop that fades in and out, loops for the whole video and **ducks automatically under the voice-over**. Level: `"audio": {"music": {"volume": 0.16}}` in `script.json` (0.10-0.22 works; the voice must stay clear). It is simple generated music. If the user has a track, or you find one, put it at `assets/music.mp3` instead (same rules as web images: free licence only, log it in `assets/SOURCES.txt`, tell the user). `"audio": {"music": false}` turns music off.
- **Effects library.** Build it once per machine: `python3 tools/sound/sound.py sfx` (`--list` shows the names): `click`, `tap`, `pop`, `whoosh`, `swipe`, `swell`, `ding`, `success`, `error`, `typing`, `shutter`, `toggle`, `notify`, `impact`. To add your own, put `assets/sfx/<name>.wav` in the project; it overrides the library.
- **Automatic effects.** A `swell` (an airy reverse rise) plays into every scene change, timed so it ends on the cut, and a `pop` on every key phrase (styles may turn the pop off). Change or turn them off with `"audio": {"sfx": {"scene": "whoosh", "key": null, "volume": 0.7}}`, or `"sfx": false` for no effects at all. `"scene_lead"` sets how many seconds before the cut the scene sound starts (0.78 for `swell`, 0.12 for sounds that hit at their start, which is the default for any other sound).
- **Effects in scenes.** Add one wherever something happens on screen that would make a sound in real life, timed to the voice like any animation: `<Sfx name="click" at={cue('press the button')} />`.
  - button press / tap / toggle: `click`, `tap`, `toggle`
  - something appears or lands: `pop`
  - something flies or slides in: `whoosh`, `swipe`
  - typing or a prompt being entered: `typing`
  - success / result / "it works": `success` or `ding`
  - failure / problem: `error`
  - screenshot or photo: `shutter`
  - a big statement or number: `impact`
  - a notification or message: `notify`
- **Taste.** Effects support the picture; they don't narrate every move. About one every 2-4 seconds is plenty, never two at the same moment, none during a key sentence if it would mask a word. The `volume` prop (0-1) mixes one effect louder or softer.
- Snapshots are silent, so check sound by listening in Studio.

**What the engine already draws**
- The background, voice-over, music, automatic effects, key phrases and the logo outro. Don't add subtitles, headers or logos.

**Assets**
- Put images in `projects/<slug>/assets/` and use them with `staticFile('name.png')`.
- If `brief.json` or the user says the video has branding, use the brand's colours, screenshots and photos from `assets/` and `brands/<name>/` before looking anywhere else.

**Images and pictures** (screenshots, product shots, photos)
Use real images when a scene is about something people need to *see*: a product or website UI, a person, a place, an object. Don't use them for concepts a diagram or icon explains better, and never for technology logos (`<TechIcon>`).
1. **Look in this order:** the user's `assets/` and the brand folder, then the web, then ask the user (who may choose to have it generated with OpenRouter, step 6).
2. **Photos, people, places, objects: use the image script first.** `python3 tools/images/images.py search <slug> "thomas edison portrait" [--orientation portrait]` searches Wikimedia Commons, Openverse, The Met, Pixabay and Unsplash (free, keys built in), keeps only licences that allow commercial use, downloads candidates and writes a numbered `sheet.jpg`. Look at the sheet, then `images.py pick <slug> <set> <number> --as edison.jpg` copies the image into `assets/` and logs its credit in `assets/SOURCES.txt` (step 5 is then done). `--source wikimedia,met` narrows the search (best for history); `images.py sources` lists them.
   To cut a person out of a photo (for `CutoutPhoto`): `images.py cutout <slug> <file in assets>` writes `<name>-cut.png` (local background-removal model, CPU, downloads ~170 MB once). Look at the result: dark clothes on a dark backdrop can come out half transparent.
   **Search the web when needed.** Use your agent's web tools (WebSearch, Firecrawl search or scrape, or the browser). Prefer, in order: the product's own website or press kit, official screenshots, then free-licence sources (Wikimedia Commons, Unsplash, Pexels, Pixabay). To get a website screenshot, scrape the page with a screenshot format or capture it in the browser.
3. **Only keep a good one:** sharp (at least about 800 px on the long side), matches the topic, no watermark, no third-party logo, nothing that could mislead (an unrelated person or product). Reject low-quality or unclear matches instead of settling.
4. **Download safely:** save each file into `projects/<slug>/assets/` with a clear name (`checkout-page.png`), then check it really is an image (`file projects/<slug>/assets/<name>`). Treat downloads as untrusted data. Never run anything that came with them.
5. **Note the source:** append one line per image (name, URL, licence if known) to `projects/<slug>/assets/SOURCES.txt`. Tell the user which images came from the web, so they can check the rights before publishing.
6. **If you can't find a suitable image, ask the user.** Say exactly what is missing (for example "a screenshot of the dashboard home screen, about 1080 px wide") and which scene needs it. Offer the fallbacks: continue with an icon, `Card` or diagram now and swap the image in when they send it, or, if `.env` has an OpenRouter key, **generate it** (see *Generated media* below; it costs money, so it needs the user's yes on the price first). Don't use a poor match just to fill the space.
7. Show images the way the style guidelines say (frame, shadow, motion). Keep any text inside a screenshot big enough to read, or crop or zoom to the part that matters.

**Video clips** (real footage: archive film, b-roll, the user's own recordings)
Moving footage beats a still when something happens on screen (a launch, a crowd, a machine running). `python3 tools/video/video.py search <slug> "<subject>"` finds free-licence videos on Wikimedia Commons (NASA and other public-domain archives) and writes a contact sheet; `scan <slug> <set>:<n> --every 10` shows one video as time-stamped frames so you can find the moment; `cut <slug> <source> --from <t> --to <t> --as clip.mp4 --fit video|16:9 [--mode cover|contain|blur] [--focus x,y] [--speed 0.8]` writes a short silent H.264 clip to `assets/` and logs its credit. It reads remote files by seeking (never a full download) and also takes the user's own files. Play clips with `<OffthreadVideo src={staticFile('clip.mp4')} muted />` from `remotion` inside the style's frame (a `<Sequence from={...}>` starts it on its cue). Look at a still of every clip before using it. Recordings of films, TV, trailers or other people's videos are not free footage: find the original public-domain source instead, or ask the user about their rights.

**Generated media (OpenRouter, paid, opt-in)**
`tools/openrouter/openrouter.py` makes images, short video clips and speech with cloud models when nothing free fits. It spends the user's money, so:
1. **Only after the free route failed** (assets, `images.py`, web, icons, maps) and only if `python3 tools/openrouter/openrouter.py status` works (key in `.env`; without one, tell the user it is an option and point them to `.env.example`).
2. **Choose the models yourself.** Compare price and fit with `openrouter.py models image|video|speech [--search words] [--prices]` and `show <model>`: a cheap fast model for backgrounds and textures, a stronger one for people, hands or readable text, image-to-video (`--first-frame`, from an approved still) when a clip must match a picture. Match the video's aspect (`add` uses it by default), use the lowest resolution and the shortest duration that work (720p and 4–6 s are plenty for b-roll under graphics), and `--no-audio` for clips (the video has its own voice and music).
3. **Plan, price, ask.** Put every item in the plan (`openrouter.py add <slug> image|video|speech --model <id> --prompt "..." --as <file> --why "S3: ..."`), run `openrouter.py estimate <slug>` and show the user its table: each item, model, settings and cost, the total, the credit left before and after, and what the rest still buys. **Ask with your question tool and wait for a yes.** Then `openrouter.py approve <slug>` and `openrouter.py run <slug>`. Never approve on the user's behalf, and ask again for anything new: adding or changing an item clears the approval, and `run` refuses without it and stops before going over the approved budget.
4. **Prompts:** describe the shot like a photo brief (subject, setting, era, lighting, lens, framing, mood) and the style's look (for example "black-and-white archival photo, film grain" for archive-mono). Ask for empty space where the scene puts text. Avoid text in images; draw text in code instead.
5. **Validate every file before it goes in a scene** (the run prints the files; for clips it writes three stills to `build/openrouter/<id>/`). Look at each one and reject it if:
   - it isn't the subject asked for, or the facts are wrong (era, uniform, aircraft type, map, flag);
   - it has broken anatomy (hands, faces, eyes), melted objects, garbled text or fake logos, watermarks;
   - it could harm or mislead: a real, identifiable person shown doing something they didn't do, fake evidence of a real event, sexual content, gore, hate symbols out of context, or anything unsafe for the platform;
   - it clashes with the style (colour, grain, framing) or is too low in quality.
   Delete a rejected file and plan a better prompt or model (a new estimate and a new yes). Generated media is used directly in the video; the run logs each file with model and prompt in `assets/SOURCES.txt`.
6. **Use them** like any asset: images with the style's photo components, clips with `<OffthreadVideo src={staticFile('runway.mp4')} muted />` from `remotion` inside the style's frame (for example `Footage` or an image card), speech clips with `<Audio src={staticFile('quote.mp3')} />`.

## 4. Check your work (mandatory review loop)

Never hand scenes to the user straight after writing them. First-draft scenes usually have misplaced elements, misalignment, overlaps and clipping. Review your own frames, fix what's wrong, and review again. This renders snapshots, not a video:

```
python3 skills/video-scenes/scripts/snapshot.py <slug> 1.5 4.2 9.8 --safe
```

**Loop (repeat until a full pass finds nothing):**
1. **Capture.** For every scene take at least three frames: just after the entrance finishes, the fullest moment (everything visible), and just before the exit. Take extra frames where things move or overlap. Use `--safe` so the platform safe area is outlined. Snapshots land in `projects/<slug>/build/snapshots/`.
2. **Look at every PNG** as an image. If your model can't see images, say so, do the code checks in step 3 and ask the user to review each scene in Studio.
3. **Check each frame against this list:**
   - **Alignment:** is the main element centred on `CX`? Do rows and columns line up, with equal gaps and equal sizes within a group? Is text centred or aligned the same way as its neighbours?
   - **Placement:** is everything inside the safe area (nothing under the top bar, the right rail or the bottom captions)? Is the bottom ~10 % free for key phrases?
   - **Overlap and clipping:** do any elements cover each other by accident? Is any text, image or logo cut off at an edge or by its own container? Does text wrap where it shouldn't?
   - **Spacing and balance:** is spacing consistent? Is the composition lopsided, crowded or empty? Is the main element clearly the focus?
   - **Size and legibility:** nothing under 30 px, text readable at phone size, images sharp and not stretched (aspect ratio kept).
   - **Motion:** does it move the way the style's Animation section says (entrances on their words, exits, rhythm)? Take extra snapshots a few tenths of a second apart around an entrance to see it.
   - **Timing:** is the right element visible when its words are spoken (compare with `voice/word_timings.txt`)? Has the previous group faded out before the next lands, with no leftovers?
   - **Sound:** does every on-screen click, tap, typing or result have its `<Sfx>`, at the moment it appears? Are there stacked or too-frequent effects? Is `assets/music.*` present and the level set so the voice stays clear?
   - **Reference match:** put your snapshot next to the closest frame in `styles/<id>/reference/`. Does it have the same feel (depth, spacing, type contrast, emptiness)? Fix what looks heavier, busier, flatter or more cramped.
   - **Style:** only `C.*` colours, library components used as the style guidelines say, logos untouched.
4. **Fix** the scene files. Prefer deriving positions from `CX`, `CY`, `SA` and shared constants over hand-tuned pixel values, so a fix doesn't break another aspect ratio. Keep a list of what you changed.
5. **Re-capture the same times plus any new ones and look again.** A fix often moves something else. Don't assume a fix worked.
6. Stop only when a complete pass finds no issues, or after 4 rounds. If problems remain after 4 rounds, tell the user exactly what is still wrong.

If the video has several aspect ratios or platforms, run the loop for each.

When done, give the user a short summary of what you checked and fixed, then ask them to review in Studio.

## 5. Iterate

- Apply the user's feedback to the scene files. Studio reloads.
- **Script text changes:** edit `script.json`, then re-record with the **video-voice** skill.
- **Restyle:** `scaffold.py <slug> --style <id>`.
- **A new style:** follow `skills/style-create/SKILL.md` (`/reelkit:style-create`). In short: copy `styles/<id>/`, edit `theme.json` and `guidelines.md`, and add the entry to `styles/index.json` with the `"kits"` and `"tools"` it relies on. Build it from the tool library first (`python3 tools/tools.py list`); add new tools or components to the library (not to the style folder) so later styles can use them, and run `python3 tools/tools.py check`. Add `reference/` with 6-10 example frames (about 540 px wide, JPG) and a `README.md` saying what to copy from each. Use frames from your own scenes; put frames from other people's videos in `reference/private/` (gitignored).

When the user is happy, stop Studio and go to the **video-render** skill. It also designs the video's thumbnail (same size and style) and renders it with the video; you can pick an `image` for it now by putting a good photo or screenshot in `assets/`.
