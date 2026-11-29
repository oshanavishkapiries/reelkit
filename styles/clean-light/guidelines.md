# Clean Light

A polished product explainer: warm paper, crisp cards, one confident blue.

## Look
- Warm off-white paper with a faint dot grid (drawn by the engine). Text is near-black.
- Cards are **white with a soft shadow** (`Card` does this). Group information into cards.
- Blue accent for the key word in a title, the primary button/chip (`Chip solid color={C.accent}`), progress (`Meter`) and connectors that matter. Everything else stays neutral (`C.sub`, `C.line`).
- Key phrases appear as a blue marker highlight (automatic).

## Type
- **Display (Poppins, extra bold)** for titles and headline statements. Short: 2–6 words.
- **UI (Inter)** for labels, chips, numbers, UI mock-ups and body lines.
- Titles 72–90, body 34–44, chips ≥ 30.

## Motion
- Clean and functional: slide-up + fade (`Title`, `ease`), cards stagger in 0.12–0.2 s apart.
- Prefer `ease` over `pop`; use `pop` only for small icons or a success check.
- No shake, no rings except to confirm a result.

## Composition
- Layouts on a grid: stacked cards, 2-column comparisons, step lists (1-2-3).
- Align things to the same left edge inside a card; centre whole groups on `CX`.
- Use lucide icons inside `IconBadge` to label each card.
