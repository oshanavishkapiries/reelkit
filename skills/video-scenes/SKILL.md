---
name: video-scenes
description: Create and iterate on a reelkit video's animated scenes with Remotion, in a chosen visual style, previewed live in Remotion Studio (dev mode, never a final render). Use when the user asks for the reelkit video-scenes step (/reelkit:video-scenes in Claude Code), wants to build, change or restyle scenes, change the look, or preview the video.
argument-hint: "<slug> [style]"
---

# reelkit: video-scenes

This is where most of the work happens. You write `projects/<slug>/scenes/S<n>.tsx`, one React component per script scene, and the user watches it live in Remotion Studio.

**Dev mode only.** This skill never renders a video file. The final MP4 is the **video-render** skill.

The reelkit root is two folders up from this skill's directory. Run scripts from there.

## 1. Choose the style

1. Read `styles/index.json`.
2. If `script.json` has no `"style"` and the user did not name one, ask the user (question tool if your agent has one, otherwise in chat). Offer each style's name, summary and best-for, and mark the one that fits the brief as recommended.
3. Set it, and create stub scenes for any scene that has no file yet:
   `python3 skills/video-scenes/scripts/scaffold.py <slug> --style <id>`
4. Read `styles/<id>/guidelines.md` and follow it for every scene you write.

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
- `engine/src/lib.tsx` (the component library)
- the technologies the script mentions: look each one up with `icons.py` (see Icons)

```tsx
import React from 'react';
import {Database} from 'lucide-react';
import {C, CX, CY, SA, W, H} from '@rk/theme';
import {At, Title, Text, Chip, Card, IconBadge, DB, Flow, Mover, Meter, Ring, Phone, Arrow, Circled, Underline, TechIcon, cue, ease, pop, win, useT} from '@rk/lib';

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

**Layout**
- `<At x y o s r>` centres its children on (x, y).
- Stay inside the safe area: `SA.x..SA.x+SA.w`, `SA.y..SA.y+SA.h`.
- Centre on `CX` and `CY`, never on `W/2`: the right rail and the bottom captions are covered on short-form platforms.
- Use `W` and `H` rather than 1080×1920, because aspect ratios differ.
- Keep the bottom ~10 % of the safe area free for key phrases.

**Colours and fonts**
- Use only `C.text`, `C.sub`, `C.muted`, `C.dim`, `C.accent`, `C.onAccent`, `C.surface`, `C.line` and `C.bg`. Never raw hex, so that styles keep working.
- `Title` and `<Text display>` use the display font (explanations). `Chip` and plain `<Text>` use the UI font (technical).

**Hand-drawn annotations** (`Arrow`, `Circled`, `Underline`): they draw themselves in from time `a`.
- `<Arrow t={t} a={a} x1 y1 x2 y2 />`, `<Circled t={t} a={a}>…number…</Circled>`, `<Underline t={t} a={a} w={300} />`.
- In the default style `Card`, `Chip`, `IconBadge`, `DB`, `Flow`, `Meter` and `Ring` are sketched by roughjs automatically. Never draw plain CSS borders or `border-radius` boxes yourself.

**Sizes**
- Phones are small. Nothing under 30 px.

**Icons**
- **Technologies and brands (React, Redis, Docker, PostgreSQL, …): use `<TechIcon>`**, never a text chip or a hand-made shape. It draws the real logo from the local Simple Icons pack (3000+ logos, installed by setup, works offline, no API).
  1. Find the exact name first: `python3 skills/video-scenes/scripts/icons.py redis postgres "node.js"`. It prints the slug (`nodedotjs`), the title and the brand colour. `--exact` exits with 1 if a name has no icon.
  2. Use it: `<TechIcon name="redis" label="Redis" size={170} />`. `name` is the slug or the title.
  3. **Logos keep their real shape and brand colour in every style. Never restyle, recolour or "sketch" them.** Props: `size` (px, default 140), `label` (caption under the logo). Very dark logos (Next.js, GitHub, …) get a light plate behind them on a dark canvas, so they stay visible with their colour unchanged. `color` and `look="sketch"` exist but are not for normal use.
  4. If a technology has no icon, fall back to a Lucide icon in an `IconBadge`, or a `Chip` with its name. Don't invent logos.
  Logos are trademarks of their owners: use them to refer to the product, never to suggest endorsement. Put the logo of the video's own brand in `brands/` (the outro), not here.
- Generic concepts (database, server, user, cloud, lock, …): Lucide icons from `lucide-react` (0.400) inside `IconBadge`. Don't use emoji or ✓-style Unicode symbols; use icons.
- Photos and clip art: put them in `projects/<slug>/assets/` (see Assets).

**What the engine already draws**
- The background, audio, key phrases and the logo outro. Don't add subtitles, headers or logos.

**Assets**
- Put images in `projects/<slug>/assets/` and use them with `staticFile('name.png')`.

## 4. Check your work

Look at single frames yourself before asking the user. This renders snapshots, not a video:

```
python3 skills/video-scenes/scripts/snapshot.py <slug> 1.5 4.2 9.8 --safe
```

1. Look at the PNGs (open them as images; if your model can't see images, skip to step 4 and ask the user) in `projects/<slug>/build/snapshots/`.
2. Pick times that cover every scene plus the busiest moments.
3. Fix overlaps, clipping, safe-area violations and text that is too small.
4. Then ask the user to review in Studio.

## 5. Iterate

- Apply the user's feedback to the scene files. Studio reloads.
- **Script text changes:** edit `script.json`, then re-record with the **video-voice** skill.
- **Restyle:** `scaffold.py <slug> --style <id>`.
- **A new style:** copy `styles/<id>/`, edit `theme.json` and `guidelines.md`, and add the entry to `styles/index.json`.

When the user is happy, stop Studio and go to the **video-render** skill.
