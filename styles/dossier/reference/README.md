# Dossier: reference frames

Pictures of what this style looks like. Read them with the guidelines (`../guidelines.md`); copy the *feel*, not the content.

Two folders:
- `reference/` (committed): our own frames, snapshots of a 9-scene demo reel built in this style (the SR-71 Blackbird; public-domain USAF / NASA / DoD photos from Wikimedia Commons, the public-domain US flag SVG, a map drawn by `tools/maps/maps.py` from Natural Earth data; sheets, documents, tables and surfaces generated in code).
- `reference/private/` (gitignored): frames from the third-party long-form aviation documentary (16:9) the style was modelled on. Local study only; never commit or ship them.

| File | Layout | Look at |
|---|---|---|
| 01-title-over-hero | title over hero | full-bleed hero photo pushing in, three heavy white caps lines each on its own grey box top-left, small flag caption with the year bottom-left |
| 02-comparison-sheet | comparison sheet | white sheet at a slight angle on the oak desk, bold title with a rule, pale-blue panel, two rows (bold maker / light model, line drawing, blue bar with value), white divider, the subject's bar burning into red |
| 03-spec-card-checklist | spec card | 3/4 line drawing on top, white rule, flag, role over name, checklist with red pen ticks |
| 04-annotated-drawing | annotated drawing | one big line drawing filling the panel, soft red tints on engines and skin, red handwritten caps callouts with curved arrows reaching into the drawing |
| 05-map-arrow | map move | painted atlas (pale sea with light shallows, slate-green land, the USSR as one red block with its spaced-caps name running off the edge), thick dark-blue translucent arrow with white chevrons |
| 06-archive-screen | archive screen | black frame, two toned archive photos stacked, small white caps caption with a flag chip |
| 07-file-on-desk | file on the desk | typed page in a manila folder with a struck-through classification line, a b/w photo print laid on it, red measurement line with the value written along it |
| 08-press-pile | press pile | old TV set with a scanlined photo, three newspaper clippings (old serif and heavy grotesk headlines) sliding in and overlapping |
| 09-record-table | record table | pink typed table with dashed rules, red pen underline under the record, red callout pointing at it |

What the private frames add: the real documentary is 16:9 and leans on 3D renders of the aircraft (hangar, runway, flight) between the paper scenes, and its line drawings are hand-made cutaways. We use real photos (`FullPhoto`, `ArchiveScreen`) and `LineArt` (a cutout photo drawn as ink in code) instead. It also uses a retro amber computer terminal and maps on tan vintage paper; these are optional extras, not part of the core look.

Always true: a navy blueprint drafting table (the frames here still show the older oak desk) with paper seen at a slight angle; pale blue, mid blue, navy ink and one red; Nunito Sans for printed text, red handwritten caps only for annotations; the camera always drifting or moving; every row, bar, tick, tint and arrow landing on the words that name it; scenes alternating between desk, map, archive and hero photo.
