# Handoff

## TL;DR
- **Next: a performance problem the user found** (2026-12-26). They haven't described it yet: ask
  what is slow (conversion after upload or a setting change, zooming or panning, the Diff view) and
  on which SVG and settings, then measure before changing anything. Leads are under "Performance
  leads" below.
- After that: smoother blending between gradient bands ("Next task" below), then the redesign
  mockup (waiting for the user's pick).
- Gradient work is **still not committed** (new files in `app/src/lib`, `docs/gradients.md`, edits to
  `svgExtract.ts`, `levelxml.ts`, `App.tsx`, docs; also `design/mockups`). The user was asked three
  times whether to commit it and hasn't answered yet: ask again. Changes that touched only files
  already in git were committed (see "Last session").
- Check: `cd app && npm test && npx tsc -b && npx oxlint src` (98 tests pass).
- **Never use Claude artifacts** for previews or mockups: serve a local page and open the localhost
  URL in the default browser (`Start-Process "http://localhost:<port>/"`).

## Last session (2026-12-26), windmill SVG fixes
Test file: `~/Downloads/mohamed_hassan-windmill-10392174.svg` (24 short linear gradients on reeds,
5 self-crossing paths). All verified headless and by the user.
- **Diff view is a heatmap** (`263ca13`, user picked it from 5 options): every pixel's OKLab
  difference, black (same) through purple, red, yellow to white (0.15). Each pixel shows the smallest
  difference of itself and its 4 neighbours (edge filtering, the user asked for it), so
  antialiasing lines drop out. Legend is a color bar. "x% differs" is unchanged, except colors count as
  different past OKLab 0.02 instead of 24 levels on a channel (`091dc19`).
- **Self-crossing fills keep their shape** (`2c40e91`): the Clipper fallback's curve fit tolerance is
  capped at 5% of the shape's thickness (2 x area / perimeter), and it is flattened finer to match.
  With 0.25 px, reed leaves about 1 px wide were up to 10% of their area off. Costs ~50 ms on the
  windmill (36 to ~90 ms build). Test in `fillShapes.test.ts` uses a real leaf.
- **Minimum band width 2 -> 0.1 stage px** (`gradientFill.ts`, uncommitted): short gradients (3 to
  5 px) got 2 or 3 bands with 10 to 30-level jumps at step 2. Now no band jumps over 3 levels at
  step 2. Windmill step 2: 658 -> 819 shapes; step 12: +3.
- Warning text "cross themselves ... straight edges" reworded (`levelxml.ts`, uncommitted).
- Scratch scripts (may be gone after a reboot) in `D:/Temp/claude/s/545033684620/scratchpad`:
  `geo.ts <svg> <step> <tol>` ranks items by how far each converted shape's coverage is from its
  source path (rasterized at 20x); `bands.ts <svg>` prints each gradient's pieces and largest color
  jump between bands; `one.ts <svg> <i,j> <prefix>` draws an item's source next to its output with
  vertices. Worth moving into `scripts/headless/` if needed again.

## Performance leads
Numbers from `scripts/headless/build.ts` (now runs steps 2, 6, 12, 24), headless Chrome:
- Windmill: ~90 ms at step 12, ~150 ms at step 2. Girl: ~240 ms at step 12, ~450 ms at step 2.
  city.svg ~0.5 s, strokes.svg ~0.3 s (balanced curve fit, see Open).
- Each conversion reruns on every setting change (step typed digit by digit, for example).
- The Diff/Source overlay recomputes when the view settles: source raster plus `diffImages` (OKLab
  for every pixel, `Math.cbrt` x 6 per pixel) at full viewer size. Could cache per color or go to a
  worker.
- Radial and masked gradients go through Clipper and curve fitting per band (~0.1 s per masked
  shape); lower min band width means more bands there too.
- Game render: more shapes at low steps (Pixi draws each as its own Graphics).

## How gradients work now
Full write-up with measurements: `docs/gradients.md`. In short:
- Settings: Gradients **Bands** / **Average color**, and **Color step** (default 12, 0 to 255 on any
  channel). Average color = the old behaviour (stops' plain average).
- `gradientBands.ts` plans the bands (no geometry): cut where the color moved one step, at least
  0.1 stage px wide, at most 64. Opaque bands reach halfway under the next one (no seams); fades are
  stacked layers solved to match over any background; even transparent runs just touch.
- `gradientFill.ts`: linear gradients are cut **exactly on the original curves** by straight lines
  (`halfPlaneClip.ts`, fast, ~4 vertices per band). Radial gradients and masked shapes are flattened,
  cut with Clipper and refitted (`fitCurves.ts`, slower).
- `svgGradient.ts` reads gradients (href chains, both units, transforms, spread). `svgExtract.ts`
  keeps `fillGradient` on each item and turns a one-shape `mask` into a clip plus an opacity
  gradient.
- The girl SVG: 426 shapes / 0.6% diff averaged, 490 shapes / 6,170 vertices / under 0.1% at step 12.

## Next task (after performance): smoother blending between bands
What the user said: dithering would look good but adds too many vertices; find something similar
that improves how colors merge while using few vertices. Plan before building: show the user
about 5 clearly different options side by side (numbered), on a local page, and let them pick.

Why bands show: each cut is a long straight edge with a fixed color step, which the eye picks up
strongly (Mach bands). The diff now compares colors in OKLab (distance 0.02) and flags gradient errors, but bands
next to a smooth gradient differ by zero at each band's middle, so it shows them as stripes at best.

Ideas to prototype and compare (my estimates, none tried yet):
1. **Steps even in perceived lightness.** Measure the step in OKLab (or CIELAB ΔE) instead of the
   largest RGB channel difference, so dark and light ends get the same visible step. Almost free,
   and the step setting becomes meaningful. Probably worth doing whatever else is picked.
2. **Wavy or zigzag cut edges ("comb" dithering).** Replace each straight cut by a wave or zigzag
   whose teeth interleave the two neighbouring colors. Up close, the teeth blend into a soft
   transition, like dithering confined to the edge. A wave is about 2 curved vertices per period, so
   a 300 px edge with a 20 px period adds ~30 vertices per band. Only the top band's edge needs it,
   since opaque bands already overlap (the overlap must be bigger than the wave's amplitude).
   `halfPlaneClip.ts` only cuts along straight lines, so wavy edges need Clipper plus refitting
   (slow) or a new exact curve-against-curve cut.
3. **Irregular, organic edges.** Same as 2 but with a low-amplitude random curve. It doesn't blend,
   but it breaks up the straight line the eye locks onto, at a handful of vertices.
4. **Translucent overlap feather.** Each band draws a strip at 50% opacity over its neighbour, so
   every cut becomes two half-steps. That's the same as halving the step, but check whether layered
   transparency looks smoother than plain bands.
5. **Smaller step where the band is wide on screen.** Pick each gradient's step from its size on
   stage (big gradients get finer steps). Bands are cheap in the linear path (step 6 vs 12 is about
   60 shapes on the girl), so for linear gradients the simplest fix may be finer defaults.
6. **The game's own 1px outline (p9)** on band shapes, in a color between the two neighbours, for a
   one-pixel blend line at no vertex cost. It also outlines the shape's outer edge, so probably a
   small effect. Worth checking only if cheap.

Judging it: add a measure of banding, for example compare blurred game and source renders, or the
largest color jump between neighbouring pixels inside a gradient area, and report it next to
shapes and vertices. Look at zoomed renders by eye too (the nose shading and the iris on the girl
SVG show banding clearly at about 140 to 220% zoom).

Test files: `~/Downloads/andsproject-girl-10137688.svg` (12 linear gradients, 2 gradient masks) and
`test-svgs/gradients-test.svg` (radial with an off-center focal point, repeat, reflect with rotation,
color-to-transparent fade).

## Headless checks
- Headless Chrome: `C:/Users/nassinger/projects/arch-viz/.browsers/chrome-headless-shell/win64-159.0.8154.59/chrome-headless-shell-win64/chrome-headless-shell.exe`,
  flag `--use-angle=swiftshader`. puppeteer-core is in
  `~/projects/random/hw/hw-replays-arch/replay-sim/server/node_modules` (load it with `createRequire`).
- Dev server: http://localhost:5199/ (a Vite server for this project was already running; `npx vite
  --port 5199` refuses to start a second one).
- Scripts in `scripts/headless/` (gitignored, local paths inside), run with `node <script>.ts`:
  - `check.ts <svg> <step> <shot prefix>`: uploads the SVG, sets the step, prints readout, stats and
    warnings for Bands then Average color, and saves screenshots of the Game and Source views.
  - `zoom.ts <svg> <step> <prefix> <x 0..1> <y 0..1> <wheel steps>`: same, zoomed at a point, plus
    the Diff view.
  - `build.ts <svg>`: shapes, vertices and build time per mode and step (runs `buildLevelXml` in the
    page through Vite's module URLs).
  - `inspect.ts <svg>`: per gradient item, the stops and the pieces made (color, opacity, vertices).
- The viewer's readout is `.viewer-toolbar .readout`; the viewer element is `.level-viewer .frame`.
  Number fields: select the text before typing (`element.select()`), or the value gets appended.

## The redesign mockup (after the gradient work)
- 5 layouts on one local page: `cd design/mockups && python build.py`, serve `out/`
  (`python -m http.server 5180`), open http://localhost:5180/. The user said the current UI "looks a
  little bit convoluted" and wants it to look like their portfolio (nassinger.com, source in
  `~/projects/portfolio`).
- Layouts (1440x960 each): 1 Workbench (sidebar with settings and files, big viewer, stats row, Copy
  bar); 2 Viewer first (full-bleed drawing, floating file switcher, settings panel on the right);
  3 Three steps (01 Drop / 02 Check / 03 Paste); 4 Three panes (files, viewer, settings + stats + XML);
  5 Side by side (Source next to In game, settings bar on top, diff % bar at the bottom).
- Look from the portfolio (`src/site/styles/tokens.css`, `docs/rules.md` there): bg `#0c0a0f`, panels
  `#15121a` / `#1e1a25` / `#29242f`, ink `#f1ecf6`, mute `#9a93a6`, accent lime `#c8ff4d` (also orange
  `#ffb347`, pink `#ff6b9a`, violet `#9a86ff`, teal `#4de0c8`). Bricolage Grotesque headings and
  buttons, JetBrains Mono labels and numbers.
- Portfolio hard rules: dark only; no borders, shadows, gradients, emojis, Unicode symbols as
  separators (no middle dots, no "x" between numbers), colored dots or slogans; separate things by
  background tone, spacing and type. Sizes in rem with `html{font-size:10px}`.
- How the user picks: about 5 clearly different options, they pick one, ask for variations, then mix
  ("2 but with the shape of 3"). Label every option with its number.
- Then build it into `app/` (React, one component per folder, CSS scoped under the root class; see
  the react-component-structure skill). What the UI must keep: file list with per-file diff and
  `[` `]`; Placement; Strokes and Stroke precision; **Gradients and Color step**; Scale, X, Y, ID
  offset, group, detect-from-level; Game / Source / Diff with legend, Handles, zoom, Fit, keys
  G S D H F; stats; warnings; LevelXML with Copy and Download.

## Open
- Gradients: radial and masked shapes go through Clipper and curve fitting (~0.1 s per masked
  shape); exact cuts by circles would avoid it. Gradient strokes still use the average color. Masks
  with several shapes are ignored.
- Pre-existing: faint dotted specks near the girl's eye in game renders (in both gradient modes).
- Conversion got slower with the balanced fit (strokes.svg ~0.4 s, city.svg ~0.7 s); could densify
  less or run in a worker.
- Merge same-color paths into one shape (safe under even-odd when they don't overlap).
- Clipper squares miters past the limit where SVG bevels them.
