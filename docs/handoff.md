# Handoff

## TL;DR
- 2026-12-26: added stroke outlining, fixed holes the game was filling, and replaced the preview with
  a game-accurate one (Game / Source / Diff views, editor handles, several files). All committed, not
  pushed.
- Check: `cd app && npm test && npx tsc -b && npx oxlint`. `npm run dev`, load SVGs, press D for the diff.
- The regression samples come from the original pack, copied locally to `original/` (gitignored) from
  `D:\2025_backup\code\projects\random\HappyWheelsImageConverter_v2.3`.

## What was asked
Make SVG imports quick to check so converter bugs can be found; outline strokes at real width (with
caps) since the game's outline is 1px; a preview that matches the game, taken from its TS source; and a
toggle for the editor's Bezier handles.

## Done
- Strokes: Full width (default), 1px line (open art `f="f"`), Ignore. Details: svg-mapping-plan.md.
- Fills: fill-rule honoured, one shape per outer ring, holes reversed and bridged earcut-style, crossing
  paths → Clipper outline. Why: game-rendering.md.
- Preview: pixi.js 6.5.10 with the game's draw calls, Diff with a "% differs" readout, Handles, zoom and
  pan, file list with `[` / `]`.
- Checked against the samples in a headless Chrome: city.svg went from 3.9% to 0.1% differing,
  jim_wizard from 0.5% to under 0.1%. tseries' 1.5% comes from an embedded JPEG (now warned about).

## Not done / next ideas
- Not verified in the real game yet: paste one converted level (for example the example drawing or
  city.svg) into the editor and compare it with the Game view.
- More shapes than before: one per outer ring (city.svg: 16 → 1203). A "merge" option could bridge
  same-color rings together where the bridges cross nothing.
- Stroke outlines are flattened (many straight vertices). Curve fitting would cut vertex counts.
- Clipper squares miters past the limit where SVG bevels them.
- Diff scores are only measured for files you open.

## How to look at it headless
A Chrome headless shell and a puppeteer screenshot script were used from the session scratchpad
(not kept). To redo: `npx @puppeteer/browsers install chrome-headless-shell@stable`, then drive
`http://localhost:5173` with puppeteer-core (it is installed in
`~/projects/random/hw/hw-replays-arch/replay-sim/server/node_modules`). Use `--use-angle=swiftshader`.
