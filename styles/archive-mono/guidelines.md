# Archive Mono

A vintage documentary reel: the life of a real person told in black and white. It is modelled on a short-form history reel (see `reference/README.md`). Old photos sit on a page of faded typed letters. The subject is cut out of the photo and stands in a grey frame with their head and shoulders **breaking out of it**. A few spoken words land beside the photo in very different sizes, and pen marks circle and point. Scenes blur into each other while a thin line sweeps across the frame.

Build scenes with the **archive kit** (`@rk/archive`): it implements this look, so don't hand-roll it.

```tsx
import {C, CX, CY, SA, W, H} from '@rk/theme';
import {At, cue, useT, Sfx} from '@rk/lib';
import {CutoutPhoto, TapedPhoto, Montage, WordStack, TypeText, GhostWord, PenArrow, PenCircle, LineSweep, U} from '@rk/archive';
```

**Tool library.** This style relies on the `lib` and `archive` kits and the `images`, `cutout`, `sfx` and `music` tools. Anything else in the library (`python3 tools/tools.py search <words>`) may be used too when it fits the look, for example `TechIcon` for a product a historic figure made.

## Canvas and colour
- The engine draws the page (`"bg": {"kind": "archive"}`): light grey paper, a faded typed letter, faint handwriting, film grain, darker at the top and bottom. Each scene shows another part of the letter, and the page drifts slowly. Scenes draw nothing behind their content.
- **Black and white only.** Photos turn greyscale automatically (`"photo": {"mono": true}`). Pass `color` to a photo only for one deliberate colour moment, at most once per video, for example a painting in the final montage.
- Text is charcoal (`C.text`), small words grey (`C.sub`). No accent colour, no coloured shapes.
- Depth comes from deep, soft shadows under frames and photos (built in).

## Type
- Display: Open Sans. Condensed second voice: Oswald (the `_cond_` words). Typewriter and handwriting fonts belong to the background and the signatures only.
- **Contrast of size is the emphasis.** In a `WordStack`, mix small light words with one or two big heavy ones, for example `[a genius] / *wasn't* / at **first**`. The heaviest, biggest word is the one the sentence turns on.
- Sizes at 1080 wide (the kit scales with `U`): `WordStack size` 90-130 (the bold size; plain words are about half of that, `**huge**` about 1.5x). `TypeText` 64-92. Nothing under 40.
- Words never cover a face. They may overlap the top of the frame or a shoulder, like the reference.

## The objects
| Object | Use for | Look |
|---|---|---|
| `CutoutPhoto` | the hero shot of the person in most scenes | grey gradient frame (`frame="rect"` or `"circle"`), background-removed subject standing in it, head and shoulders above the frame, deep shadow |
| `TapedPhoto` | a document, a younger photo, an object | normal photo with two dark tape strips on the top corners, optional handwritten `sign` across the bottom |
| `Montage` | a fast run of photos on a list or a climax | one taped frame, a hard cut to the next photo on each cue; text laid over it as `children` (dark gradient behind it) |
| `WordStack` | the spoken key phrase of each sentence | stacked words of very different sizes; `[box]` small words on a grey label |
| `TypeText` | a quote, "but he said", a name card | typed letter by letter with a cursor; `thin` for a light name title |
| `GhostWord` | a turn in the story ("BUT", "THEN", a year) | giant faded word behind everything, drifting |
| `PenCircle` | circling the key verb or fact | thin pen oval with a flick |
| `PenArrow` | linking a phrase to the photo | thin curved pen arrow |

**Photos.** Find them with `python3 tools/images/images.py search <slug> "<person> portrait" --source wikimedia,openverse,met --orientation portrait`. Wikimedia is the best source for history. Pick 4-8 photos of the real person, across their life. For each hero shot, cut out the subject with `python3 tools/images/images.py cutout <slug> <file>` and use the `-cut.png` file in `CutoutPhoto`. **Look at every cutout:** a dark suit against a dark backdrop can come out half transparent. Prefer photos with a plain, lighter background for cutouts, and use `TapedPhoto` for the rest. Never put a different person in place of the subject. If the real person's photos are missing, ask the user.

## Layout patterns (see `reference/`)
1. **Name card** (the first shot): `TypeText thin` name across the top, `CutoutPhoto` low in the frame (centre at about 66-72 % of `SA.h`). See 01.
2. **Stack + cutout** (most scenes): the cutout in the lower 60 %, the `WordStack` in the upper third, left- or right-aligned so it overlaps the frame's top corner, never the face. See 01, 02.
3. **Circle frame**: `CutoutPhoto frame="circle"` for a childhood or early-life shot, words stacked right-aligned beside the head. See 02.
4. **Taped photo + pen**: a `TapedPhoto` in the middle, one short `WordStack` above and one below, each with a `PenArrow` pointing at the photo. See 03.
5. **Circled fact**: a `PenCircle` round a short bold phrase at the top, the cutout below, a light `WordStack` (`light`) laid over the dark frame for the number. See 04.
6. **Turn**: a `GhostWord` behind, and a `TypeText` line typed in the middle of an otherwise empty page. Use it for "but", "then" and quotes. See 05.
7. **Montage** (the climax or a list): `Montage` with 3-6 photos cut on consecutive words, and the quote built over it as a light `WordStack`, with the handwritten `sign` of the person. See 06.

Keep content in `SA`, centred on `CX`. One layout per sentence.

## Animation (follow this exactly)
- **Words stamp in on the voice.** `WordStack` and `TypeText` time each word with `at={cue('first words')}`. Every word lands when it is spoken: it fades from pale, scales down from 1.12 and unblurs. Never show a word before it is spoken.
- **Photos arrive on the words that name them:** `CutoutPhoto` frame settles in, then the subject rises into it 0.12 s later. `TapedPhoto` drops in with a small rotation settle. Both push in slowly (~5 %) while they stay.
- **Leaving is a blur.** Inside a scene, give a finished group `out={cue(next phrase) - 0.3}`: it blurs and fades in ~0.4 s. Give a circled phrase's `PenCircle` the same `out` as its `WordStack`.
- **Between scenes** the engine blurs the old scene out and the new one in, while a thin line sweeps diagonally across the frame (`"transition": {"kind": "blur"}`). Scenes need no exit of their own at the very end.
- **Pen marks follow the words:** `PenCircle at={cue + 0.3}` (after the word lands), `PenArrow` 0.2-0.3 s after its phrase.
- **Montage cuts are hard cuts**, one per spoken beat (word or short phrase). Don't hold a montage photo more than about 1.2 s.
- Rhythm: a new word or photo every 0.5-1.5 s. The mood is calm and serious: no bounces, no spins, no shaking, no flashing.
- All timing comes from `cue()`. No fixed seconds except small offsets (±0.1-0.4 s).

**Sound**
- Music: `python3 tools/sound/sound.py music <slug> --mood cinematic` (slow, minor, no drums), low. A rising `swell` comes automatically with each blur cut (it ends on the cut). Add `typing` under `TypeText`, `shutter` or `impact` (low volume) on montage cuts, and nothing on word stamps.

## Don't
- No colour accents, no bright UI cards, no tech logos, no emoji.
- No full sentences on screen: only the 2-6 words that carry the line.
- Don't use cartoon motion (overshoot pops, bounces) or the clean-light motion-kit objects (`Bubble`, `Tile`).
- Don't let words cover a face. Don't use an unrelated person's photo.

## Example
```tsx
export const S1: React.FC = () => {
  const a = cue('Thomas Edison');
  const g = cue('A genius');
  return (
    <>
      <At x={CX} y={SA.y + SA.h * 0.71}><CutoutPhoto src="edison-bulb-cut.png" at={a + 0.1} w={580} h={640} tall={1.4} dx={30} /></At>
      <At x={CX} y={SA.y + SA.h * 0.1}><TypeText text="Thomas Edison" at={a} size={92} thin out={g - 0.3} /></At>
      <At x={SA.x + SA.w * 0.36} y={SA.y + SA.h * 0.13}>
        <WordStack markup="[a genius] / *wasn't* / at **first**" at={g} size={118} indent={[60, 0, 0]} />
      </At>
    </>
  );
};
```
