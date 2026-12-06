# Clean Light: reference frames

Pictures of what this style looks like. Read them with the guidelines (`../guidelines.md`); copy the *feel*, not the content.

Two folders:
- `reference/` (committed): our own frames, snapshots of scenes built in this style. Add the best ones here (`snapshot.py`, ~540 px wide, JPG, under 150 KB each).
- `reference/private/` (gitignored): frames from the third-party video the style was modelled on. Local study only; never commit or ship them.

What to take from each frame in `private/`:

| File | Layout | Look at |
|---|---|---|
| 01-label-tiles | stacked name tiles | white tiles, same size and shadow, logo + label, even gaps; caption below, key word bolder |
| 02-logo-hub | eye hub + logo bubbles | round white bubbles with soft shadow, thin connector lines, one dark focal circle |
| 03-tile-grid | grid of dark model tiles | tiles slide in staggered, same size, small centred caption |
| 04-ui-card | prompt bar / UI card | dark rounded UI floating on the light canvas, big shadow, text below |
| 05-logo-cluster | centre logo + satellites | satellites at different sizes, pop in one by one, bold line under it |
| 06-bullet-list | title + list | light/bold type mix, small star bullets, items appear one at a time |
| 07-workflow-hub | hub with three app logos | vertical/diagonal connectors, caption with bold word |
| 08-photo-cards | two stacked photos | rounded, shadowed, slight offset, front one larger |
| 09-price-card | product card + price line | card with corner marks, big bold price line below |
| 10-outro | logo + call to action | huge empty space, small line over a big black logo |

Always true across frames: flat `#f2f2f2` canvas, no outlines, soft shadows only, one font family where emphasis is weight (every word ends charcoal), lots of empty space, the spoken sentence always on screen (under the visual, or alone and centred).

Some frames were captured mid-animation: a light grey word is one that is *arriving* (it darkens in ~0.3 s), not a grey text colour. For the motion itself, follow the Animation section of `../guidelines.md`.
