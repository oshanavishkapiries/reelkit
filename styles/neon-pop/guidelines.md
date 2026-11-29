# Neon Pop

High energy: late-night dev stream meets arcade. Fast, loud, glowing.

## Look
- Deep violet gradient with a thin grid (drawn by the engine).
- **Cyan accent glows**: accented title words and key phrases get a neon glow automatically. Use `C.accent` for the one thing that matters per beat; use violet-greys (`C.sub`, `C.muted`) for the rest.
- Cards are dark glass (`C.surface`) with a violet glow shadow.

## Type
- **Display (Space Grotesk, uppercase)** for titles and punchlines. Very short: 1–4 words, big (90–120).
- **UI (JetBrains Mono)** for chips, code, numbers, terminal/log lines. Monospace sells the "dev" vibe.
- Chips ≥ 30, code lines ≥ 34.

## Motion
- Snappy: the style runs motion 1.35× faster. Use `pop` liberally, `Ring` bursts on impacts, `shake(t, 4–8)` for errors or "boom" moments.
- Cut between beats quickly: shorter `win` windows, more beats per scene.
- Counters and meters that race up (`Meter`, numbers driven by `ease`).

## Composition
- Big centred punch word + 2–3 orbiting chips.
- Diagonal energy is fine: slight rotations (`<At r={-4}>`) on chips and cards.
- Keep the bottom quarter of the safe area clear for the glowing key phrase.
