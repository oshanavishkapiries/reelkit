# Dossier

A cold-war documentary told from a desk full of files. The machine, the country or the event is explained with **printed spec sheets** (pale-blue panels, bold names, big years, blue data bars that grow), **photos turned into technical line drawings** with **red marker callouts** and red-tinted parts, **painted atlas maps** with thick chevron arrows, **archival footage** framed on black with a small flag caption, **secret typed documents** in a manila folder, **pink record tables** with red underlines, **newspaper clipping piles** and a bold **caps title card** over a hero photo. The camera is never still: it drifts, pushes and pans across the sheet as the voice moves on. Modelled on long-form aviation-history documentaries (see `reference/README.md`).

Build scenes with the **dossier kit** (`@rk/dossier`). Maps come from the **maps tool** (`tools/maps/maps.py`). Don't hand-roll sheets, bars, callouts or maps.

```tsx
import {C, CX, CY, SA, W, H} from '@rk/theme';
import {At, cue, Sfx} from '@rk/lib';
import {Camera, SpecSheet, Divider, NameBlock, SheetYear, StatBar, LineArt, Tint, Callout, Measure, Checklist, Flag, Caption,
  ArchiveScreen, Footage, FullPhoto, TitleBoxes, DocPage, Print, RecordTable, Clipping, OldTV, TypedFill,
  MapView, MapArrow, MapPin, MapLabel, U} from '@rk/dossier';
import EUROPE from '@project/assets/maps/europe.json';   // a map made with tools/maps/maps.py
```

**Tool library.** This style relies on the `lib`, `archive` (helpers) and `dossier` kits, and on the `images`, `cutout`, `maps`, `sfx` and `music` tools. Anything else in the library (`python3 tools/tools.py search <words>`) may be used when it fits the look, for example `TechIcon` for a modern brand or `Surface` from `@rk/desk` for another desk surface.

## Canvas and colour
- The engine draws a navy **blueprint drafting table** (`"bg": {"kind": "desk", "surface": "blueprint"}`: deep blue paper with a faint engineering grid) with a light vignette and fine grain. Sheets, documents, tables, clippings and the TV lie on it. (Until December 2026 it was an oak desk, `"surface": "wood"`; the reference frames still show the wood.)
- Four kinds of scene, so the video keeps changing ground: **desk** (a sheet or file on the table), **map** (`MapView`, full frame), **archive** (`ArchiveScreen`, black), **hero photo** (`FullPhoto`, full bleed). Never run more than two desk scenes in a row.
- Palette: paper white, **pale blue panels** and **mid-blue bars** (`STYLE.dossier`), navy-black ink (`C.text`), and **one red** (`C.accent`) for callouts, tints, ticks, underlines, the hot end of a record bar and the subject country on maps. Map colours: red subject, slate-green others, pale sea, dark-blue arrows (`dossier.map`, `dossier.arrow`). No other colours.
- Photos keep their colour on full-bleed shots. Archive material gets a tone: `sepia` (1940s-50s), `mono`, `faded` (60s-70s colour film).

## Type
- **Nunito Sans** for everything printed: names 800, sub lines 300, bar values 400, big years and the title card 900.
- **Red handwritten caps** (Kalam, built into `Callout` and `Measure`) for annotations only.
- **Typewriter** (Special Elite) for documents and record tables. **Old bold serif / heavy grotesk** for clipping headlines (built into `Clipping`).
- Emphasis = red marker, a red tint, or a red-burning bar. Never coloured words in sheet text.
- Sizes at 1080 wide: `TitleBoxes` 100-130, sheet title 50-58, `NameBlock` 40-48, `SheetYear` 80-110, bar values 34-40, checklist 36-42, `Callout` 38-48, captions 34-40, clipping headlines 60-80. Nothing under 34, except decorative `TypedFill` texture and the small classification line, which are not meant to be read.
- Few words: a sheet holds names, numbers and 2-4 word labels, never a sentence.

## The objects
| Object | Use for | Look |
|---|---|---|
| `Camera` | wraps every desk scene | slow drift; key moves pan down the sheet or push in on the detail being named |
| `SpecSheet` | comparisons, specs, a timeline of models | white paper at a slight angle, bold title with a rule, pale-blue panel |
| `NameBlock` + `LineArt` + `StatBar` + `SheetYear` + `Divider` | one row of a sheet | bold maker / light model, the machine as a line drawing, bars with values, big year, white divider |
| `LineArt` | the machine itself on any sheet | a cut-out photo turned into ink outline + pale fill; `look="ink"` for a grey print tone; `flip` to face right |
| `Tint` + `Callout` | what a part is or is made of | soft red glow over the part, red handwritten caps label with a curved arrow to it |
| `Measure` | a dimension | red double-headed line with the value written along it |
| `Checklist` + `Flag` | requirements, a brief, pros and cons | boxes with red ticks drawn as each is confirmed; flag above the name |
| `TitleBoxes` | the name of the subject, chapter titles | white heavy caps, each line on a grey translucent box, over a `FullPhoto` |
| `FullPhoto` | the hero shot, a place | full bleed, slow push and pan, vignette |
| `ArchiveScreen` / `Footage` + `Caption` | real archive photos and film stills | black frame, 1-2 toned frames, small caps caption with a flag chip |
| `MapView` + `MapArrow` + `MapPin` + `MapLabel` | where, routes, threats, borders | painted atlas, group in red with one spaced-caps name, thick translucent arrows with chevrons |
| `DocPage` + `Print` | intelligence files, reports, a photo as evidence | typed page in a manila folder, a photo print laid on it, often with a `Measure` |
| `RecordTable` | records, dates, lists of events | pink typed table, rows typing on, red pen underline under the key value |
| `Clipping` | how the press reacted | 2-4 newspaper clippings sliding in and piling up on the desk |
| `OldTV` | broadcast, "the world watched" | old television set with a scanlined photo |

**Pictures.** Find real photos with `python3 tools/images/images.py search <slug> "<subject>" --source wikimedia,openverse` (military and NASA photos on Wikimedia are mostly public domain). For `LineArt`, pick a **side or 3/4 view on a plain sky** and cut it out (`images.py cutout`); look at the cutout. Flags: a public-domain SVG from Wikimedia Commons (`Flag_of_<country>.svg`), logged in `assets/SOURCES.txt`, or `stripes` for simple flags. If a real photo of the real subject can't be found, ask the user.

**Maps.** `python3 tools/maps/maps.py find <country>` gives codes; `presets` lists groups (`ussr`, `warsaw-pact`, `nato-1949`, `eu`, ...). Render one map per region: `python3 tools/maps/maps.py render <slug> europe --bbox W,S,E,N --group "ussr;accent;UNION OF SOVIET SOCIALIST REPUBLICS;48,62" --group "GBR;ally"`. Make the bbox wider than the shot (the camera moves inside it). Import the `.json` in the scene.

## Layout patterns (see `reference/`)
1. **Title over hero**: `FullPhoto` of the machine, `TitleBoxes` in the top-left of `SA` (3 short lines), `Caption` with a flag and the year at the bottom-left. See 01.
2. **Comparison sheet**: `SpecSheet` titled with the measure ("Top Speed") centred on `CX, CY`, two rows (name top-left, line art centre, bar under it), a `Divider` between them; the subject's bar `hot`. `Camera` pans down to the second row as it is named. For 3+ rows, make the sheet taller than the frame and pan through it. See 02.
3. **Spec card**: `SpecSheet` without title, the 3/4 line art in the top 45 %, a white rule, `Flag`, `NameBlock swap` (role above, name below) and a `Checklist` with red ticks. See 03.
4. **Annotated drawing**: `SpecSheet` titled with the machine's name, one big `LineArt` filling the panel, `Tint`s on the parts, `Callout`s below or beside it with arrows reaching into the drawing; `Camera` pushes toward the part being named. See 04.
5. **Map move**: `MapView` with 2-3 camera keys (start near the origin, travel with the arrow), a `MapPin` at the origin, a `MapArrow` along the route, a `MapLabel` for a sea or region. Group labels may run off the frame edge, as on a real atlas. See 05.
6. **Archive screen**: `ArchiveScreen` with two frames (stacked on tall video), the second arriving on its words, caption with a flag. See 06.
7. **File on the desk**: `DocPage` slightly turned, a `Print` on it with a `Measure`; `Camera` pushes into the print on the number. See 07.
8. **Press pile**: `OldTV` at the top, 2-3 `Clipping`s sliding in from different sides and overlapping in the lower 60 %, the last one biggest. See 08.
9. **Record table**: `RecordTable` centred, rows typing on, a red underline under the record and a `Callout` pointing at it. See 09.

Keep text in `SA`, centred on `CX`. Paper edges, map labels and photos may run off the frame.

## Animation (follow this exactly)
- **Everything is timed with `cue()`.** A row, bar, tick, tint or callout lands on the words that name it; a bar grows while its number is spoken; a map arrow draws while the route is described; a title line wipes in on its first word.
- **The camera never stops.** Wrap desk scenes in `<Camera>` (built-in drift) and add one key move per step: pan down to the next row (`y: -60`), push in on a detail (`s: 1.06-1.15`), a little roll on clippings. `MapView`, `FullPhoto` and `Footage` move on their own.
- Entrances: sheets, documents and tables slide up and settle; prints drop in; clippings slide in from a side; names fade up; line drawings draw on left to right; bars grow from the left; callouts write on, then their arrow draws; ticks and underlines are drawn by pen.
- No bounces, spins or shakes. Leaving is a blur (`out`), used only inside a scene; between scenes the engine cross-fades with a soft whoosh (`"transition": {}`, `"sfx": {"scene": "whoosh"}`).
- Rhythm: something new every 0.8-1.5 s; build each scene in 2-4 steps that follow the sentence.

## Sound
- Music: `python3 tools/sound/sound.py music <slug> --mood cinematic` (tense, slow, no drums), low.
- Automatic: a soft `whoosh` before each cut.
- Effects: `paper` when a sheet, document, print or clipping lands (0.5-0.7); `tick` on a checklist tick; `typewriter` when table rows type on; `swipe` (0.4) when the record bar burns red; `whoosh` (0.5) as a map arrow starts; `impact` (0.35) on the title card. One or two per phrase.

## Don't
- No clean UI pieces (bubbles, chips, tiles, kinetic captions) and no colours outside the palette.
- Don't draw a fake technical drawing by hand: use `LineArt` on a real cutout. Don't use a photo of the wrong model for a named machine.
- Don't imitate a real newspaper's masthead or a real agency's letterhead or seal. Headlines on `Clipping` are illustrations; keep them generic and true to what was reported.
- Don't put sentences on sheets, text over a face, or more than two `Callout`s at once.
- Don't freeze the frame: a desk scene without `Camera` looks dead.
- Don't run every scene on the desk: alternate with maps, archive screens and hero photos.

## Example
```tsx
export const S2: React.FC = () => {
  const a = cue('best fighters');
  const b = cue('The Blackbird cruised');
  return (
    <Camera keys={[{at: a - 0.5, s: 1.0, y: 40}, {at: b - 0.3, y: -40, s: 1.04}]}>
      <At x={CX} y={CY}>
        <SpecSheet at={a - 0.5} w={940} h={1180} title="Top Speed">
          <div style={{position: 'absolute', left: 36, top: 30}}><NameBlock name="McDonnell Douglas" sub="F-4 Phantom II" at={a} /></div>
          <div style={{position: 'absolute', left: 150, top: 150}}><LineArt src="f4-cut.png" at={a + 0.2} w={660} h={200} /></div>
          <div style={{position: 'absolute', left: 36, top: 390}}><StatBar at={cue('Mach two')} v={2.2 / 3.5} w={780} text="Mach 2.2" /></div>
          <Divider at={b - 0.2} y={500} w={852} />
          <div style={{position: 'absolute', left: 36, top: 540}}><NameBlock name="Lockheed" sub="SR-71 Blackbird" at={b} /></div>
          <div style={{position: 'absolute', left: 90, top: 670}}><LineArt src="sr71-profile-cut.png" at={b + 0.2} w={740} h={180} flip /></div>
          <div style={{position: 'absolute', left: 36, top: 900}}><StatBar at={cue('Mach three')} v={3.3 / 3.5} w={780} text="Mach 3.3" hot /></div>
        </SpecSheet>
      </At>
      <Sfx name="paper" at={a - 0.5} volume={0.6} />
      <Sfx name="swipe" at={cue('Mach three')} volume={0.4} />
    </Camera>
  );
};
```
Positions inside a `SpecSheet` panel, `DocPage` or `Print` are px from its top-left corner at 1080 wide (the kit scales them with `U`). `Callout`, `Measure` and `Tint` coordinates are in the same space as their parent.
