# Clean Light

Bright, premium product-explainer motion, modelled frame by frame on the reference in `reference/` (read its `README.md` and open the images). A flat light-grey page. Real logos sit in white bubbles and tiles that float on soft shadows. **The whole voice-over appears as kinetic text, word by word, exactly as it is spoken.** Everything is in constant, gentle motion: something new arrives every half second to second and a half, and nothing sits still for long.

The motion is part of the style. Build scenes with the **motion kit** (`@rk/motion`): it implements the reference's animation behaviour, so use it rather than hand-rolling the same effects.

```tsx
import {C, CX, CY, SA, W, H} from '@rk/theme';
import {At, cue, useT, Sfx} from '@rk/lib';
import {KineticText, Bubble, Connector, Tile, ImageCard, Bullet, LocalGrid, BlurOut, U, overshoot} from '@rk/motion';
```

**Tool library.** This style relies on the `lib` and `motion` kits and the `icons`, `images`, `sfx` and `music` tools. Anything else in the library (`python3 tools/tools.py search <words>`) may be used too when it fits the look, for example a `PenArrow` from the archive kit.

## Canvas and colour
- Flat `#f2f2f2` page (`C.bg`): no gradient, no grain, no global grid. A faint square grid (`LocalGrid`) appears only *behind one hero object* (name tiles, the outro logo) and fades out at its edges.
- Text and lines are charcoal (`C.text`, `C.sub`). There is **no accent colour**: colour comes only from real logos, screenshots and photos.
- **No outlines anywhere.** Depth comes from one soft drop shadow (`SHADOW`, `SHADOW_BIG` for images). Every floating object casts the same shadow, so they all sit at one height above the page.
- White is for objects (bubbles, tiles, cards). Near-black (`Bubble dark`) is only for the one central product or hub. Dark charcoal tiles (`Tile dark`) are only for a product's own UI or model cards.

## Type
- Display: Inter Tight, tight tracking (-0.02em). UI labels: Inter 600.
- **Weight is the only emphasis.** Normal words are regular 400 charcoal. Key words are 800 and about 10 % larger. In `KineticText`, mark them `*like this*`. Give 1-3 key words per sentence: the nouns and verbs that carry the meaning, and numbers and prices.
- **Every word ends dark.** Grey is only the in-between state of a word that is arriving or a sentence that is leaving. Never leave text grey.
- Sizes (px at 1080 wide, the kit scales with `U`): sentences 72-96 (80 default); a short punchline alone on screen 96-120; captions under a busy visual 64-72; list items 64-72; tile labels 56-64. Nothing under 40.
- Centre-aligned blocks, 1-4 lines, line-height ~1.15, block width ≤ 90 % of `SA.w`.

## The objects (all in `@rk/motion`)
| Object | Use for | Look |
|---|---|---|
| `KineticText` | every spoken sentence | see Animation |
| `Bubble name="…"` | a tool, model or brand | white circle 150-190 px, real logo at 50 %, soft shadow |
| `Bubble dark` (with children) | the central product/hub | near-black circle 220-300 px, its own logo or mark inside |
| `Connector` | relations between bubbles | thin 3.5 px charcoal line; straight or one right-angle elbow (`hv`/`vh`); drawn *under* the bubbles |
| `Tile` | name tags (logo + name), model cards | white rounded rect, radius 18, shadow; `dark` for UI/model cards |
| `ImageCard` | screenshots, product UI, photos | rounded 26, big shadow, slow push-in; photos may letterbox on black (`fit="contain"`) |
| `Bullet` | short lists of 2-4 items | four-point star + semibold text |
| `LocalGrid` | behind a hero object | faint grid fading to nothing |
| Illustration (`<Img>`) | a mascot or character for a concept | flat, bold, centred, same shadow |

Logos are always real (`TechIcon` through `Bubble name`/`Tile name`; find names with `icons.py`), never recoloured. Screenshots and photos follow the Images rules in the video-scenes skill.

## Layout patterns (match the closest reference frame)
1. **Visual + caption** (most scenes): the visual group centred in the upper part (centre at about 30-35 % of `SA.h`), the sentence below it (centre at about 62-70 %). See reference 02, 05, 07.
2. **Text alone**: a sentence centred at about 35-45 % of `SA.h`, larger (88-110). Use it for hooks, turns and punchlines. See reference 06.
3. **Hub**: one `Bubble dark` in the middle, 3-6 satellite bubbles around it (ring, triangle or two rows), joined by `Connector`s. See 02, 05, 07.
4. **Stack/grid**: 3-6 `Tile`s in a column (name tags) or a 3+3 brick grid (model cards, second row offset by half a tile). See 01, 03.
5. **Screens**: one `ImageCard` at 80-90 % of `SA.w`, or two overlapping at a slight offset, the front one larger. See 04, 08, 09.
6. **List**: a heading sentence, then `Bullet`s left-aligned in a column, then the follow-up sentence. See 06.
7. **Outro**: `LocalGrid` + big centred logo with shadow, a small call-to-action line above it built word by word, and the brand name bold and big. See 10.

One layout per sentence. Keep the group centred on `CX`, inside `SA`, with generous empty page around it.

## Animation (follow this exactly)
**Kinetic text** (`KineticText`, built in)
- One `KineticText` per sentence, with `at={cue('first words')}`. Each word appears **exactly when it is spoken**: it arrives light grey, slightly low (~0.2 em), fades in, darkens to charcoal and settles in ~0.3 s. Key words land bold and slightly bigger.
- The block is laid out for the full sentence from the start: words fill in their final places, left to right and line by line, and nothing reflows.
- When the next sentence starts, give the old one `out={cue(next) - 0.3}`: it fades to light grey and disappears (~0.3 s). Then the new one builds in the same spot (text alone) or under the new visual.
- **Swoosh**: once or twice per scene, on the most important phrase, pass `swoosh="keyword"`. A thin curved pen stroke draws under the phrase as it is spoken, reaches the key word as it lands, then retracts and vanishes. Not on every sentence.

**Objects arrive on the words that name them**
- `Bubble`: pops from nothing with a springy overshoot (~1.1x, settles in ~0.4 s) at `cue('its name')`. Several bubbles pop **one by one**, 0.15-0.4 s apart, following the voice, never all at once.
- Hub build order: the dark hub grows first, then each `Connector` draws out from the hub (~0.35 s), and the satellite bubble pops at the line's end as the line arrives (`Connector at={x - 0.3}`, `Bubble at={x}`).
- `Tile`: slides in with a small settle, from below in a stack and from the right in a grid row. It is staggered 0.1-0.25 s per tile, in reading order. Tiles reserve their space, so the group never jumps.
- `ImageCard`: scales in from ~86 % (or slides from a side), then **slowly pushes in** (1.0 to 1.05) for as long as it is on screen. A second card slides in offset from the first.
- `Bullet`: the star pops, the text slides in from the left, one bullet per spoken item.
- Mascot or illustration: pop in; small life while on screen (a blink, a 2-3° tilt, a 3 % breathing scale); exit by squashing or a quick scale-down.

**Leaving**
- Inside a scene, finished groups leave quickly (≤ 0.3 s): fade plus slight scale-down (`out` on Tile/Bubble/ImageCard), or `BlurOut` for a screen or photo handing over to the next idea (blur, fade, soft white bloom).
- Between scenes the engine plays the style's transition: a soft light-grey panel with feathered edges glides right to left across the frame and covers the cut (`"transition": {"kind": "wipe"}`; `"arc"` is the older ring sweep). Scenes don't need their own exit at the very end.

**Rhythm**
- Something new appears every 0.5-1.5 s: a word always, and an object on most key nouns. No layout stays unchanged for more than about 3 s. Add a bubble, a tile or a swoosh, or change the layout.
- All timing comes from `cue()`. No fixed seconds, except small offsets (±0.1-0.4 s).
- Motion is smooth and springy, never linear and never bouncy-cartoon: no rotation spins, no shaking, no flashing.

**Sound** (pair it with the motion; see the Sound section in the skill)
- `pop` on each bubble (`volume` 0.5-0.7), `swipe` on a tile row or a card sliding in, `click` or `typing` for UI and prompts, `ding` or `success` for a result, a rising `swell` comes automatically with the wipe transition (it ends on the cut). Automatic key-phrase pops are off in this style. Background music: `upbeat` or `tech`, low.

## Don't
- No outlines, borders or hand-drawn shapes; no coloured accents; no gradients on the page.
- No grey resting text; no subtitles beyond the kinetic sentence; no all-caps headings.
- Don't show more than one sentence at a time (a heading plus its bullets counts as one).
- Don't place everything at once and hold it; build it in step with the voice.
- No emoji. Never redraw a real logo.

## Example
```tsx
// plus: import {Img, staticFile} from 'remotion';
export const S3: React.FC = () => {
  const a = cue('ChatLLM already');
  const hx = CX, hy = SA.y + SA.h * 0.32, r = 280 * U;
  const sats = [
    {name: 'huggingface', x: hx + r, y: hy - r * 0.5, at: cue('all the major')},
    {name: 'claude', x: hx + r, y: hy + r * 0.5, at: cue('major') + 0.2},
    {name: 'googlegemini', x: hx - r, y: hy - r * 0.5, at: cue('models')},
    {name: 'x', x: hx - r, y: hy + r * 0.5, at: cue('models') + 0.25},
  ];
  return (
    <>
      {sats.map((s, i) => <Connector key={i} at={s.at - 0.3} x1={hx} y1={hy} x2={s.x} y2={s.y} />)}
      <At x={hx} y={hy}><Bubble dark at={a} size={260}><Img src={staticFile('product-mark.png')} style={{width: 140 * U}} /></Bubble></At>
      {sats.map((s, i) => <At key={i} x={s.x} y={s.y}><Bubble at={s.at} name={s.name} /></At>)}
      {sats.map((s, i) => <Sfx key={i} name="pop" at={s.at} volume={0.6} />)}
      <At x={CX} y={SA.y + SA.h * 0.66}>
        <KineticText at={a} text="*ChatLLM* already includes all the *major* *models* out of the *box*." swoosh="box" />
      </At>
    </>
  );
};
```
