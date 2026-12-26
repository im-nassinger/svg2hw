# Handoff

## TL;DR
- **Next: the redesign mockup.** 5 layouts are on a Design canvas, waiting for the user's pick:
  https://claude.ai/artifact/VUDv9nq5HffGBvtYJK5pDv (slug `e68cec9e-1fc7-4636-a688-c531fb38ae29`).
  The user said the current UI "looks a little bit convoluted" and wants it to look like their portfolio
  (nassinger.com, source in `~/projects/portfolio`).
- The converter and preview work is done and committed (not pushed). Check: `cd app && npm test && npx tsc -b && npx oxlint`.
- Test SVGs: `test-svgs/` (gitignored, third-party files plus `clipboard-check.svg`, the user's lucide icon).

## The mockup
- Generator: `design/mockups/build.py` (writes `out/` with `canvas.json` and one `.dc.html` per
  layout; `art.txt`, `head.txt`, `tail.txt` are its fragments). Edit it, run `python build.py`, then
  update the canvas with `publish_files` (slug above, `mode: "patch"`, `as: "project/<file>"`; get the
  live version first with `get_artifact`). Send `canvas.json` only when the layout of the canvas changes.
- Layouts (1440x960 each), board titles on the canvas:
  1. Workbench (`Main.dc.html`): settings + file list sidebar, big viewer, stats row, Copy bar.
  2. Viewer first (`ViewerFirst.dc.html`): full-bleed drawing, floating file switcher, tabs and
     readout, settings panel on the right.
  3. Three steps (`Steps.dc.html`): one column, 01 Drop / 02 Check / 03 Paste.
  4. Three panes (`ThreePanes.dc.html`): files, viewer, settings + stats + XML preview.
  5. Side by side (`SideBySide.dc.html`): Source next to In game, settings bar on top, diff % bottom bar.
- Look, taken from the portfolio (`src/site/styles/tokens.css`, `docs/rules.md` there):
  bg `#0c0a0f`, panels `#15121a` / `#1e1a25` / `#29242f`, ink `#f1ecf6`, mute `#9a93a6`, accent
  lime `#c8ff4d` (portfolio also has orange `#ffb347`, pink `#ff6b9a`, violet `#9a86ff`, teal
  `#4de0c8`). Bricolage Grotesque headings and buttons, JetBrains Mono labels and numbers.
- Portfolio hard rules to keep: dark only; no borders, shadows, gradients, emojis, Unicode symbols
  as separators (no middle dots, no "x" between numbers), colored dots or slogans; separate things by
  background tone, spacing and type. In code, sizes in rem with `html{font-size:10px}`.
- How the user likes to pick (portfolio docs): about 5 clearly different options, they pick one, ask
  for variations of it, then mix ("2 but with the shape of 3"). Label every option with its number.
- Then: build the chosen design into `app/` (React, one component per folder, CSS scoped under the
  root class, see the react-component-structure skill). The current UI is light, in `app/src/App.tsx`,
  `components/LevelViewer`, `components/FileList`, `DropZone.tsx`, `App.css`/`index.css`.
- What the UI must keep: file list with per-file diff score and `[` `]`; Placement (Centered / Shared
  frame); Strokes (Full width / 1px line / Ignore) and Stroke precision; Scale, X, Y, ID offset, group,
  detect-from-existing-level; Game / Source / Diff with legend (red, blue, amber), Handles, zoom, Fit,
  keys G S D H F; stats (shapes, vertices, max per shape, size); warnings; LevelXML with Copy and Download.

## Done this session (all committed)
- Strokes outlined at full width (caps, joins, miter, dashes) with Bezier curves fitted back
  (`fitCurves.ts`: greedy count, then balanced split vertices and minimax handle lengths; strokes
  within 0.5% of their width). 1px line and Ignore modes.
- Game fill found to be libtess even-odd (not earcut); preview installs the same (`gameTriangulation.ts`).
- Game-accurate preview (pixi.js 6.5.10), Source and Diff views (shape and color judged apart),
  Handles view drawing the edit-mode path outline (Shared frame spikes show), several files.
- `currentColor` resolves to black, not the page's text color.
- Details: `docs/game-rendering.md`, `docs/svg-mapping-plan.md`, `app/README.md`.

## Open
- Conversion got slower with the balanced fit (strokes.svg ~0.4 s, city.svg ~0.7 s); could densify
  less or run in a worker.
- Merge same-color paths into one shape (safe under even-odd when they don't overlap).
- Clipper squares miters past the limit where SVG bevels them.

## Headless checks
`npx @puppeteer/browsers install chrome-headless-shell@stable`, then drive the dev server
(`cd app && npx vite --port 5199`) with puppeteer-core (installed in
`~/projects/random/hw/hw-replays-arch/replay-sim/server/node_modules`, load it with `createRequire`),
flag `--use-angle=swiftshader`. The viewer's readout is `.viewer-toolbar .readout`.
