# BeetleCode

An engineered brand film: calm, precise and confident, like a well-written function. The look comes from the BeetleCode website and brand spec: a white canvas with a faint dot grid, full-ink scenes for statements, monochrome greys plus **one** signal red, Roboto only, matte isometric **voxel cubes** that snap onto a grid, big titles in **5x7 dot-matrix lettering** that boots up dot by dot, clip-wipe reveals from the bottom, tracked `//001` index tags and count-up stats. The story is told the way the brand builds: one block at a time. It is **motion-graphic heavy**: something moves in every frame (blocks raining in, ripples, orbits, kinetic words, tickers, rolling numbers, block-wave transitions), always with the same calm ease-out curve.

Build scenes with the **voxel kit** (`@rk/voxel`): it implements this look, so don't hand-roll it.

```tsx
import {Img, staticFile} from 'remotion';
import {C, CX, CY, DISPLAY, SA, SCENE_STARTS, TOTAL, W, H} from '@rk/theme';
import {Sfx, cue, ease, lerp, useT} from '@rk/lib';
import {Backdrop, ClipReveal, CountUp, Cube, CubeSvg, Drift, DotMatrixText, Hairline, Headline, IndexTag, KineticLine, RollNumber, SOFT, Ticker, U, VoxelGrid, isoXY, matrixDots, platform, rng, wordTimes} from '@rk/voxel';
```

**Tool library.** This style relies on the `lib` and `voxel` kits and the `sfx`, `music` and `icons` tools. Anything else in the library (`python3 tools/tools.py search <words>`) may be used when it fits, for example `TechIcon` for a technology logo (real logos keep their colours; place them on white or a `C.surface` card).

## Canvas and colour
- The engine draws white paper with a faint grey dot grid (`"bg": {"kind": "paper"}`). Light scenes draw nothing behind their content.
- **Ink scenes:** put `<Backdrop at={sceneStart - 0.3} out={sceneEnd - 0.75} />` first in the scene (a ~0.65 s fade from white to `C.text` and back). Clear the content (`out`) about 0.85 s before the cut so the ink returns to white cleanly; text on ink is `C.bg` (white) or `C.dim`.
- **Monochrome plus one red.** White `C.bg`, surface `C.surface`, graphite `C.dim`, muted `C.muted`/`C.sub`, ink `C.text`. Red `C.accent` is the only signal colour: the hero cube, the last word of the tagline, an active item, a suffix. Keep it to about 10-15 % of any frame. No other hues, no gradients between colours, no neon or glow halos.
- `SOFT` (#94A3B8) is the colour of inactive list items and index numbers.

## Type
- **Roboto only** (display and UI). Headlines and numbers use the theme `title.weight` (500; Roboto 600 is not in the local font pack), tracking `-0.02em`.
- Labels and indices: Roboto 500, UPPERCASE, `0.12em` tracking, tabular figures (`IndexTag`, e.g. `//001  PROOF`).
- Big titles (service names, the wordmark): `DotMatrixText`, a 5x7 dot font. Most dots ink, a few random red ones (`redRatio` ~0.06), faint `C.dim` "off" dots.
- Sizes at 1080 (the kit scales with `U`): `Headline` 100-130, `CountUp` 96-120, body lines 48-60, `IndexTag` 30-34, `DotMatrixText` pitch 6-8 for lists and 14-16 for a wordmark. Nothing under 30.
- **At most ~6 words on screen at once** outside a list. Hold readable text at least 1.5 s.

## The objects
| Object | Use for | Look |
|---|---|---|
| `VoxelGrid` | the building blocks of every idea: platforms, fields, illustrations, charts | matte isometric cubes, soft top-left light, small gaps, contact shadow; rain in (`drop` 1.5-2.5) one by one; then keep living: `wave` ripple, `toneAt` red signal sweeps, `lift`; leave with `exit` rise/fall/scatter; `hold` + `first` for a hero cube |
| `KineticLine` | every spoken sentence on screen | words wipe up out of their own clip boxes exactly when spoken; `*word*` red; `out` lifts them away |
| `Ticker` | a running strip of services or proof | dot-matrix text scrolling sideways forever |
| `RollNumber` | stats | odometer wheels rolling up to the value, red suffix |
| `Cube` | a single hero cube | the red cube, scaling or snapping in |
| `DotMatrixText` | titles, lists, the wordmark | dots boot up in random order over ~12 frames; switch off in random order (`out`) |
| `matrixDots` | custom dot animation | positions of every dot, e.g. blocks flying in and locking into a wordmark, red dots converging |
| `Headline` | the tagline or a statement | stacked lines wiping up from the bottom, 8 frames apart, per-line colour |
| `ClipReveal` | cards, images, lines of text | clip-path wipe from the bottom with a 1.12 -> 1 scale |
| `IndexTag` | section labels and indices | `//001  LABEL`, tracked, muted; `accent` = red index |
| `CountUp` | stats | counts up from 00, tabular figures, red suffix |
| `Hairline` | columns and dividers | `C.line` rule that draws in |
| `Backdrop` | ink scenes | full-frame ink panel with an optional faint dot grid |
| `Drift` | every scene with cubes | slow constant scale/pan; never more than ~0.15 change per scene |

**Cards.** A `C.surface` rectangle with no border radius and no shadow, a muted index in its top-left corner (`02 — 06`), content centred. Reveal it with `ClipReveal`.

**Brand assets.** The real logo goes in through `assets/` (`<Img src={staticFile('logo-full-dark.png')} />`), revealed with `ClipReveal`. Never recolour it.

## Layout patterns
Keep text inside the centre 75 % of the frame (`CX ± SA.w * 0.375`), even with the safe area off, because website embeds crop the edges. The left text edge is `L = CX - SA.w * 0.36`.
1. **Origin** (See 01): one red cube at `(CX, CY)`, a 5x5 platform building round it; `IndexTag` top-left at `SA.y + 12 %`; one line bottom-left at `SA.y + 80 %`.
2. **Statement on ink** (See 02): `Backdrop`, headline left at `L` (vertically centred), a voxel field on the right third under a slow pull-back `Drift`, a changing `IndexTag` bottom-left.
3. **List + card** (See 03, 04): dot-matrix list `01`-`06` on the left (rows ~104 px apart), the active row red over a dotted `C.surface` highlight bar; a 16:9 `C.surface` card on the right (`CX + SA.w * 0.235`) showing a small voxel illustration per item.
4. **Stats** (See 05): four columns across the centre 75 % separated by vertical hairlines; index, number, two-line label.
5. **Wordmark** (See 06): logo above, dot-matrix wordmark at `CY`, tagline below, sign-off line at `CY + SA.h * 0.3`.
6. **Loop-out** (See 07): dots switch off, red dots converge, the frame-0 cube returns.

## Animation (follow this exactly)
- Easing is the engine's `ease` (bezier 0.22, 1, 0.36, 1, ease-out expo). No bounce: at most a 2 % overshoot.
- Entrances: text and cards clip-wipe from the bottom (`ClipReveal`, `Headline`); cubes snap in on a grid 2-3 frames apart; dot titles boot in ~12 frames; numbers count up and finish within ~1.1 s.
- Camera: `Drift` (0.1-0.3 scale per scene, constant speed), plus pans. No whip pans, shakes, glitches, RGB splits, light leaks or grain.
- Transitions: the engine plays a **block wave** at every cut (`"transition": {"kind": "voxel", "d": 0.9}`, `CubeWipe`) with a `swipe` sound. Ink scenes still fade their own `Backdrop`.
- **Never a static frame.** Every scene has at least one continuous motion after its entrances: a `wave` on its voxels, a `Ticker`, an orbit, a rolling number or a `Drift` of at least 0.1 scale. Sentences are `KineticLine`s on the voice; items roll in and out of slots; exits are animated (`exit`, `out`) rather than cut.
- **Seamless loops:** the theme sets `"transition": {"fade_in": false}`, so frame 0 is drawn at full opacity. End the last scene on exactly what frame 0 shows (share the cells in a `scenes/hero.ts` file and render the same `VoxelGrid` with `hold` larger than the video), then check the first and last frames are identical.
- One idea per beat. Everything is timed with `cue('spoken words')`; scene bounds come from `SCENE_STARTS`.

## Sound
- Music: `sound.py music <slug> --mood tech` (minimal plucks and pulse), volume ~0.16.
- Automatic `swipe` under every block-wave transition (`"sfx": {"scene": "swipe", "scene_lead": 0.4}`), no key pop. Place the rest yourself.
- `tick` when cubes land or an item activates (volume 0.3-0.5), `blip` when dot-matrix text boots, `swipe`/`whoosh` when things fly or roll, `whoomp` on an ink pull-back and the wordmark lock-in.

## Don't
- Don't add colours outside the palette, gradients, glows, or more than one red focal point.
- Don't use any font but Roboto, rounded cards or drop shadows on cards.
- Don't use photos of people, stock footage or real UI screenshots.
- Don't put more than ~6 words on screen outside a list, or invent numbers.
- Don't use bouncy springs (`pop`) for main elements; use `ease`.
- Don't leave a frame still: if nothing enters for 1.5 s, something must already be moving.

## Example
```tsx
import React from 'react';
import {C, CX, CY, DISPLAY, SA, SCENE_STARTS} from '@rk/theme';
import {Sfx, cue} from '@rk/lib';
import {ClipReveal, Drift, IndexTag, U, VoxelGrid, platform} from '@rk/voxel';

const L = CX - SA.w * 0.36;

export const S1: React.FC = () => {
  const a = SCENE_STARTS[0];
  const b = SCENE_STARTS[1];
  const build = cue('one block');
  const cells = platform(5).map(([i, j]) => [i, j, 0, i === 2 && j === 2 ? 'accent' : 'light'] as [number, number, number, 'accent' | 'light']);
  return (
    <>
      <Drift a={a} b={b} s1={1.05}>
        <div style={{position: 'absolute', left: CX, top: CY, transform: 'translate(-50%, -50%)'}}>
          <VoxelGrid cells={cells} at={build} size={100} stagger={0.08} order="center" />
        </div>
      </Drift>
      <div style={{position: 'absolute', left: L, top: SA.y + SA.h * 0.12}}>
        <IndexTag at={a + 0.2} index="//000" text="Origin" />
      </div>
      <div style={{position: 'absolute', left: L, top: SA.y + SA.h * 0.8}}>
        <ClipReveal at={build}>
          <div style={{font: `500 ${56 * U}px ${DISPLAY}`, color: C.text}}>One block at a time.</div>
        </ClipReveal>
      </div>
      <Sfx name="tick" at={build} volume={0.5} />
    </>
  );
};
```
