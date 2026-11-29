# Noir Chalk

A teacher at a chalkboard in a dark room. Calm, confident, a little hand-made.

## Look
- Matte black background with grain (drawn by the engine). Content is white and grey.
- **Accent red only as an accent:** single words in a `Title` (`accent={[...]}`), thin lines, small chips, a `Ring` burst. Never use it for big filled shapes or whole cards.
- Cards are dark translucent (`C.surface`) with thin `C.line` borders. No shadows.

## Type
- **Display (Caveat, handwritten)** for anything that *explains*: `Title`, `<Text display>`, recap lines. Key phrases use it automatically.
- **UI (Roboto)** for anything *technical*: `Chip`, `DB` labels, default `<Text>`, queries, logs, phone-screen UI, numbers on charts.
- Titles 72–96, display body 48–64, chips ≥ 30. Nothing small: people watch on phones.

## Motion
- Unhurried: `ease(t, a, 0.5–0.8)`, word-by-word `Title` reveals, `pop` for icons arriving.
- One idea on screen at a time. Fade the previous group out (`win`) before the next lands.
- `Flow` packets for data moving; write flows in `C.accent`, read flows in `C.sub`.

## Composition
- One focal object per beat, centred on `CX`. Supporting chips orbit it.
- Leave generous black space; the grain is part of the look.
