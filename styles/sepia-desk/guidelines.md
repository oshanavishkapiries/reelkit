# Sepia Desk

Warm vintage storytelling, seen from above a desk under one lamp. The story ("how it started", an inventor, a forgotten event, a case) is told with props laid on the surface: torn and burnt paper labels, a black enamel plaque, big red years, sepia polaroids with paper clips, clippings pinned with red pins and joined by red string, a ticket stub, a wax-sealed envelope, an open book. Each scene sits on dark wood, aged parchment, an old plaster wall or green felt. A spotlight vignette, a warm tint and film grain lie over everything. Typewriter lines carry the running words, with one red word. Scenes blur into each other. It is modelled on a short-form invention-history reel (see `reference/README.md`).

Build scenes with the **desk kit** (`@rk/desk`) and the text and photo pieces of the **archive kit** (`@rk/archive`). Don't hand-roll paper, pins or plaques.

```tsx
import {C, CX, CY, SA, W, H} from '@rk/theme';
import {At, cue, useT, Sfx} from '@rk/lib';
import {TypeText, CutoutPhoto, TapedPhoto, Montage, GhostWord, PenCircle, PenArrow} from '@rk/archive';
import {Surface, Sheet, PaperStrip, NameTag, Plaque, Year, Ribbon, Polaroid, PinBoard, Ticket, Envelope, Book, U} from '@rk/desk';
```

**Tool library.** This style relies on the `lib`, `archive` and `desk` kits and on the `images`, `cutout`, `sfx` and `music` tools. Anything else in the library (`python3 tools/tools.py search <words>`) may be used too when it fits the look, for example `TechIcon` for a modern brand at the end of a story.

## Canvas and colour
- The engine draws the default surface, dark **wood** planks (`"bg": {"kind": "desk", "surface": "wood"}`), pushing in slowly. Over every scene it also draws the lamp: a bright oval centred a little above the middle, dark corners, a warm tint and moving grain. Keep the important things inside the lit oval (about 15-80 % of `SA.h`).
- **Change the surface per scene** with `<Surface kind="paper" | "wall" | "felt" at={scene start} />` as the first element. Alternate surfaces so consecutive scenes don't look the same: wood is the desk, paper is a document page, wall is a place, felt is the study table.
- Palette: browns, tan and cream. `C.text` is dark ink brown, `C.sub` softer brown, and **`C.accent` oxblood red is the one highlight**. Use it on a year, one key word per line, pins and string, the wax seal and pen circles. Never use other colours.
- Photos get a warm sepia tone automatically (`"photo": {"mono": false, "filter": "sepia(...)"}`). Pass `color` only for one deliberate full-colour moment.
- Depth comes from soft, warm shadows under every prop (built in). Props overlap a little and sit at small angles (-6° to 6°), like things dropped on a desk.

## Type
- **Typewriter** (display font, Special Elite) for the running line: `TypeText` with `weight={400}`. Key words red with `accent={['word']}`. A second line is often indented and holds the red word ("Another inventor / *improved* it.").
- **Bold old-style serif** (UI font, DM Serif Display) for labels, tags, plaques, tickets and years. Years use its italic, in red (`Year`).
- Emphasis = red, plus size for the year. Never use bold weights (both fonts have one weight).
- Sizes at 1080 wide (the kits scale with `U`): `TypeText` 50-72, `PaperStrip` 46-64, `NameTag` 44-56, `Plaque` title 70-96, `Year` 160-300 (130-160 for a word), `Ribbon` 56-80. Nothing under 40.
- Few words: one label or one typed line per spoken phrase, 2-6 words each. Never a whole sentence.

## The objects
| Object | Use for | Look |
|---|---|---|
| `Surface` | the scene's ground | wood / parchment / plaster wall / green felt, full frame |
| `PaperStrip` | the main caption of a phrase ("a rubber boot company called") | torn, burnt-edged paper strip, serif words appearing as spoken, red `accent` words |
| `TypeText` (archive) | running typed lines, quotes, "years later" | typewriter letters with a cursor, red `accent` words |
| `Year` | the date that anchors the story | huge red italic serif; `paper` puts it on a torn label (dark ink then); `circle` adds a red pen loop |
| `Ticket` | a date or number written on | ticket stub with notches and serial; the text writes itself on |
| `Plaque` | a company, brand, place or institution | black enamel shape with a double gold rim, cream serif title and sub line |
| `NameTag` | a name or word next to a person or object | small cream card, pops in |
| `Ribbon` | a verdict over the subject ("then ignored it") | curved cream banner unrolling from the middle |
| `Polaroid` | a portrait of a person | sepia print with cream border, typed caption, paper clip |
| `CutoutPhoto frame="none"` (archive) | the hero object or person standing in the scene | background-removed photo with a deep shadow |
| `PinBoard` | adverts, patents, newspaper clippings, evidence | deckled clippings pinned with red pins, red string drawn pin to pin |
| `Sheet` | a document page carrying a polaroid and typed lines | large torn parchment sheet; children placed inside |
| `Book` | a jump in time, a chapter, a conclusion | open book on the desk, cover swings open, text or a year on the pages |
| `Envelope` | decor: letters, patents, secrets | wax-sealed envelope half off a frame corner |
| `GhostWord` (archive) | a big turn ("WAR", "1914") | giant faded word behind an object |

**Photos.** Find them with `python3 tools/images/images.py search <slug> "<subject>" --source wikimedia,openverse,met`. Wikimedia has patents, old adverts and portraits. For a hero object or person standing in the scene, cut it out (`images.py cutout`) and look at the cutout. Use real photos of the real subject. If they can't be found, ask the user.

## Layout patterns (see `reference/`)
1. **Document page**: an `Envelope` in a top corner, a `Ticket` with the year near the top, a `Sheet` in the lower 60 % carrying two typed lines and a `Polaroid`, a `PaperStrip` across the bottom edge of the sheet. See 01.
2. **Hero + tags**: `Surface kind="wall"`, a `Plaque` in the top 15 %, the cut-out hero object or person at 55-70 %, `NameTag`s beside it at 35-50 % (never on a face), a `Ribbon` across it for the verdict. See 02.
3. **Evidence board**: a `PaperStrip` at the top, 2-4 clippings in a `PinBoard` (two side by side, one below), red string drawn after the last one lands, a circled `Year` or word at the bottom. See 03.
4. **Open book**: `Surface kind="felt"`, a `Book` at 40 % with a red `Year` on the left page and a typed line on the right, a `PaperStrip` below it. See 04.
5. **Stacked labels over a hero**: `Surface kind="wall"`, a small `PaperStrip`, a `Plaque`, a second `PaperStrip` and a `Year paper circle` stacked in the top 45 %, the cut-out object filling the bottom.
6. **Big year**: `Surface kind="paper"`, a `Polaroid` lower left and a huge `Year` beside it, with a typed line above. This is the reference's "1893" page.
7. **Ghost word**: wood, a `GhostWord` (the era) behind a cut-out object laid across it.

Keep content in `SA`, centred on `CX`. One layout per sentence. Decor (envelope, a corner of a book) may run off the frame edge.

## Animation (follow this exactly)
- **Everything is timed with `cue()`.** A label or tag lands on the words it names. `PaperStrip` and `TypeText` reveal word by word as they are spoken. Never show a word before it is spoken.
- Entrances are calm settles: paper and photos drop in with a small rotation settle (built in), tags pop, the plaque blurs in from above, the year stamps in (scales down from 1.25 and unblurs), the ticket text writes on, the ribbon unrolls, the book opens, the pin string draws after the clippings land.
- Holds: slow push-in on surfaces and props (built in). No bounces, spins or shakes.
- **Leaving is a blur**: give a finished group `out={cue(next phrase) - 0.3}`. Give a `PenCircle` the same `out` as what it circles.
- **Between scenes** the engine blurs the old scene out and the new one in (`"transition": {"kind": "blur", "line": false}`), with a whoosh. Scenes need no exit of their own at the very end.
- Rhythm: a new prop or label every 0.6-1.5 s. Build each scene in 2-4 steps that follow the sentence.

## Sound
- Music: `python3 tools/sound/sound.py music <slug> --mood cinematic` (slow, minor, no drums), low.
- Automatic: a `whoosh` 0.3 s before each blur cut.
- Effects: `paper` when a sheet, strip, clipping or photo lands (0.5-0.6 volume); `typewriter` under a `TypeText`; `tap` for a name tag; `impact` (about 0.35 volume) on a big year or the circled word. At most one or two effects per phrase.

## Don't
- No colours outside the brown palette and the one red. No clean UI cards, chips, bubbles or tech-style motion (`Bubble`, `Tile`, `KineticText`).
- No full sentences on screen, no text in the dark corners, no labels over a face.
- Don't stack every scene on wood: change the `Surface`.
- Don't fake a logo or a document of a real company: use real photos or a `Plaque` with the name.
- Don't use an unrelated person's photo for a real person.

## Example
```tsx
export const S1: React.FC = () => {
  const y = cue('1868');
  const p = cue('printer');
  const b = cue('built');
  return (
    <>
      <At x={SA.x + 40} y={SA.y - 40}><Envelope at={0} w={440} rotate={-12} /></At>
      <At x={CX + 120} y={SA.y + SA.h * 0.13}><Ticket text="1868" at={y} w={540} /></At>
      <At x={CX} y={SA.y + SA.h * 0.6}>
        <Sheet at={p - 0.35} w={820} h={800}>
          <div style={{position: 'absolute', left: 60, top: 70}}>
            <TypeText text="a printer named" at={p} size={52} weight={400} cursor={false} />
          </div>
          <div style={{position: 'absolute', left: 130, top: 140}}>
            <TypeText text="Christopher Sholes" at={cue('Christopher')} size={58} weight={400} accent={['Christopher', 'Sholes']} />
          </div>
          <div style={{position: 'absolute', left: 300, top: 260}}>
            <Polaroid src="sholes.jpg" at={cue('Sholes') + 0.1} w={360} h={420} caption="C. L. Sholes" rotate={4} />
          </div>
        </Sheet>
      </At>
      <At x={CX} y={SA.y + SA.h * 0.95}><PaperStrip text="built a strange machine" at={b} size={56} accent={['strange']} /></At>
      <Sfx name="paper" at={y - 0.3} volume={0.6} />
      <Sfx name="typewriter" at={p} volume={0.5} />
      <Sfx name="paper" at={b - 0.2} volume={0.6} />
    </>
  );
};
```
Positions inside a `Sheet` are plain px from its top-left corner (multiply by `U` for a video that is not 1080 px on its short side).
