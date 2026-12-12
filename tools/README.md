# reelkit tool library

Everything a scene or a style can use, in one place: command-line tools (find photos, cut them out, look up logos, make sound and music), engine components (`@rk/lib`, `@rk/motion`, `@rk/archive`, `@rk/voxel`, `@rk/desk`, `@rk/dossier`) and theme features (backgrounds, transitions, captions, automatic sounds).

**Everything here works in every style.** A component's `made_for` only says which style it was first designed for; a new style may use any of them.

## Find a tool

```bash
python3 tools/tools.py search photo person       # best matches, tools first
python3 tools/tools.py show cutout               # usage, example, output, needs
python3 tools/tools.py list --kind tool          # or --kind component|helper|theme, --kit lib|motion|archive
python3 tools/tools.py check                     # verify the registry against the files
```

## What's in it

| Tool | Command | For |
|---|---|---|
| `images` | `tools/images/images.py search / pick / sources` | free photos from Wikimedia Commons, Openverse, The Met, Pixabay, Unsplash, with credits in `assets/SOURCES.txt` |
| `video` | `tools/video/video.py search / scan / cut / still / probe` | free footage from Wikimedia Commons (NASA and other archives) and your own recordings: time-stamped contact sheets, short clips cut and fitted to the frame (crop, letterbox or blurred fill), speed change, stills; credits in `assets/SOURCES.txt` |
| `cutout` | `tools/images/images.py cutout` | remove a photo's background (local IS-Net model, CPU) |
| `openrouter` | `tools/openrouter/openrouter.py status / models / add / estimate / approve / run` | paid, opt-in: generate images, video clips, speech or the voice-over with cloud models; priced plan, user approval and budget before anything runs (key in `.env`) |
| `lambda` | `tools/lambda/lambda_render.py status / setup / policy / cleanup` | opt-in: render the final video on AWS Lambda (`render.py --on lambda`), download it locally and delete everything from S3 (AWS keys in `.env`) |
| `maps` | `tools/maps/maps.py find / presets / render` | political atlas maps drawn locally from Natural Earth (public domain): country groups in one colour with one label, for `<MapView>` |
| `icons` | `tools/icons/icons.py` | find tech and brand logo names for `<TechIcon>` (Simple Icons, offline) |
| `sfx` | `tools/sound/sound.py sfx` | the generated sound-effect library (`<Sfx>`, automatic scene and key sounds) |
| `music` | `tools/sound/sound.py music` | a generated background-music loop in a mood |

Kits (import in scenes):

| Kit | Import | Has |
|---|---|---|
| `lib` | `@rk/lib` | `At`, `cue`/`ease`/`pop`/`win`, `Sfx`, `Title`, `Text`, `Chip`, `Card`, `IconBadge`, `TechIcon`, `DB`, `Flow`, `Meter`, `Arrow`, `Circled`, `Phone`, … |
| `motion` | `@rk/motion` | `KineticText`, `Bubble`, `Connector`, `Tile`, `ImageCard`, `Bullet`, `LocalGrid`, `BlurOut`, … |
| `archive` | `@rk/archive` | `CutoutPhoto`, `TapedPhoto`, `Montage`, `WordStack`, `TypeText`, `GhostWord`, `PenArrow`, `PenCircle`, `LineSweep` |
| `voxel` | `@rk/voxel` | `VoxelGrid`, `Cube`, `CubeSvg`, `DotMatrixText`, `matrixDots`, `Headline`, `ClipReveal`, `IndexTag`, `CountUp`, `Hairline`, `Backdrop`, `Drift` |
| `desk` | `@rk/desk` | `Surface`, `Sheet`, `PaperPatch`, `PaperCard`, `PaperStrip`, `NameTag`, `Plaque`, `Year`, `Ribbon`, `Polaroid`, `PinBoard`, `Ticket`, `Envelope`, `Book` |
| `dossier` | `@rk/dossier` | `Camera`, `SpecSheet`, `Divider`, `NameBlock`, `SheetYear`, `StatBar`, `LineArt`, `Tint`, `Callout`, `Measure`, `Checklist`, `Flag`, `Caption`, `Footage`, `ArchiveScreen`, `FullPhoto`, `TitleBoxes`, `TypedFill`, `DocPage`, `Print`, `RecordTable`, `Clipping`, `OldTV`, `MapView`, `MapArrow`, `MapPin`, `MapLabel` |

The full list with descriptions is `tools/index.json` (`tools.py list`).

## Using it from a style

A style says which tools and kits it relies on in `styles/index.json` (`"tools"`, `"kits"`), and its `guidelines.md` says how to use them in that look. `scaffold.py` prints a style's tools when you pick it. The video-scenes skill searches the library before building anything by hand.

## Adding to the library

1. **A new tool:** make a folder `tools/<name>/` with the script. Import the shared core with `sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "core"))` and run it from the repo root. Give it `--help`, keep it local-first, and if it downloads anything, log the source and licence like `images.py` does.
2. **A new component:** add it to a kit (`engine/src/*.tsx`), or to a new kit file plus its entry in `"kits"`. Use only the semantic colours `C.*` and sizes scaled by `U`, so it works in every style. Put a comment above the export that explains the props.
3. Add an entry to `tools/index.json`: `id`, `kind`, `name`, `summary`, `tags` (the words people will search), `use`, and `path` or `kit`.
4. Run `python3 tools/tools.py check`. It fails when a path is missing, an export doesn't exist, or a kit component isn't registered.
