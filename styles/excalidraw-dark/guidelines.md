# Excalidraw Dark

A whiteboard sketch in Excalidraw's dark mode: flat near-black canvas, hand-drawn wobbly shapes, hatch-filled boxes, a handwritten font. Friendly, informal, "someone is drawing this for you".

## Look
- Flat `#121212` canvas, no grain, no gradients. Content is light grey (`C.text`).
- Every shape is **drawn by roughjs** (the library Excalidraw uses): wobbly outlines, hachure fills, double strokes. The engine components do this for you, so use `Card`, `Chip`, `IconBadge`, `DB`, `Flow`, `Meter`, `Ring`, `Arrow`, `Circled`, `Underline` and never plain CSS borders or `border-radius` boxes.
- **Accent (soft red) is the pen colour for emphasis:** one word in a `Title` (`accent={[...]}`), a `Circled` number, an `Arrow`, the one important `Card` (`glow`). One accent focus per beat.
- Cards are dark with a light sketchy outline. Give the focus card `glow` (red outline + red hatch). For a calmer filled card pass `hatch={...}`; blue-ish hatch for neutral things is available as the theme's `rough.neutralHatch`.
- Shapes are deterministic (fixed seed per shape), so they never jitter between frames.

## Type
- **Display (Kalam, bold handwriting)** for anything that *explains*: `Title`, `<Text display>`, recap lines. Key phrases use it automatically.
- **UI (Patrick Hand)** for labels: `Chip`, `DB` labels, default `<Text>`, numbers. It is a light handwriting, so keep sizes generous.
- Titles 90–130, display body 52–70, chips >= 30. Nothing small: people watch on phones.

## Motion
- Draw-on feels natural: `Arrow`, `Circled` and `Underline` draw themselves in (`t`, `a`). Prefer them over fading.
- Unhurried: `ease(t, a, 0.5–0.8)`, word-by-word `Title` reveals, `pop` for arriving cards.
- One idea on screen at a time. Fade the previous group out (`win`) before the next lands.
- `Flow` packets for data moving along a sketchy dashed line; write flows in `C.accent`, read flows in `C.sub`.

## Composition
- One focal object per beat, centred on `CX`. Supporting labels sit next to it with an `Arrow`.
- Leave generous dark space; the canvas is empty on purpose.
- Diagrams read top to bottom on portrait formats. Circle the number that matters (`Circled`) and underline key words (`Underline`).
- Icons from `lucide-react` are clean line icons; put them inside `IconBadge` so they sit in a sketchy frame.
- **Technology logos** use `<TechIcon name="redis" label="Redis" />`: the real logo, exactly as the brand drew it (real shape, real colour). They are the one thing that is *not* hand-drawn; the sketchy `Card`, `Arrow` and `Circled` around them carry the style. Show 1–4 logos per beat, 150–200 px, each with a `label`, and connect them with `Arrow` or `Flow`.
