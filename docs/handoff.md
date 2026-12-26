# Handoff

## TL;DR
- **Next session: the redesign mockups** ("The redesign mockup" below). Round 11 is
  waiting for the user's pick: serve them, open them in the browser, ask which one (or which mix),
  then iterate on variations before building anything into `app/`.
- Last session (2026-12-26): performance work, done and verified headless (see "Performance
  (done)"). The user hasn't tried it in a real browser yet: ask them to load the woman SVG
  (`design/mockups/woman.svg`) and check it feels right.
- Everything is committed (`f2be53d` mockups, `cade5f7` gradients and performance). Keep committing
  each finished change right away, without asking (hard rule in the working-with-me skill).
- After the mockups: smoother blending between gradient bands ("Smoother blending" below).
- Check: `cd app && npm test && npx tsc -b && npx oxlint src` (111 tests pass).
- **Never use Claude artifacts** for previews or mockups: serve a local page and open the localhost
  URL in the default browser (`Start-Process "http://localhost:<port>/"`).

## Earlier session (2026-12-26), windmill SVG fixes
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

## Performance (done 2026-12-26)
Test file `design/mockups/woman.svg`: 297 items, viewBox 29994 units for 300 mm,
so ~30,000 px on stage at scale 1. Upload used to freeze the page for 38 s (Bands step 12), over
3 min at step 2. Now upload to finished Diff is ~1.3 s and the page never blocks on the conversion.
1. **Convex masks are cut exactly** (`halfPlaneClip.ts`: `convexPolygonOf`, `clipLoopToConvexPolygon`;
   `gradientFill.ts`: `exactShapes`). Its 3 rectangle-masked shapes took 99% of the time in
   Clipper + curve fitting (cost grows with size on stage / tolerance). Now ~ms, and closer to the
   source (0.1% wrong pixels at edges vs 2 to 3% before). Linear gradients and solid fills use it;
   radial gradients and non-convex masks still go through Clipper.
2. **Faster fitting, byte-identical output** (checked by hashing the XML of 11 SVGs x 3 settings):
   fitted pieces cached by their end indices across balancing rounds and curve counts
   (`fitCurves.ts`), allocation-free `maxError`/`reparameterize`, allocation-free `mayHit` in
   `bridgeHoles.ts`. Radial test 1.6 s -> 0.38 s, strokes.svg 390 -> 83 ms, city.svg 700 -> 300 ms.
3. **Web Worker** (`src/conversion/`): `buildLevelXml` runs off the main thread, the last result
   stays with a "Converting" badge, a change mid-run restarts the worker. First load shows a
   "Converting" placeholder. Production build emits the worker chunk.
4. **Merge same-color shapes** (`ShapeMerger.ts`, Output toggle, on by default): woman 341 -> 124
   shapes, girl 493 -> 183, windmill 422 -> 212; vertices +10 to 15% (bridges). A shape joins the
   latest same-color group only if its filled area doesn't overlap (over 0.25 px²) that group or
   anything drawn after the group; outlined shapes and open lines block by box. Checked with the app's
   own renderer: only single anti-aliased edge pixels change (about 0.05%), where touching
   shapes swap order. Costs ~0.3 s on the woman at scale 1 (in the worker).
- Not done: defaulting the scale to the declared size (behaviour change, user's call); the viewer's
  own main-thread work (Pixi geometry ~0.3 s in `contentBounds`, tessellation ~0.3 s, diff 150 ms at
  this size); SVGO-style cleanup (parse + extract is only 30 to 50 ms).
- Scripts in `scripts/headless/`: `profile.ts <svg> <mode> <step>` (CPU profile), `peritem.ts <svg>
  <mode> <step> <scale>` (slowest items), `ui.ts <svg> <scale>` (real upload, long tasks, profile),
  `busy.ts <svg> <scale> <png>` (responsiveness during a slow change), `hashes.ts <svg>...` (XML
  hash per setting, to prove a speed-up changes nothing), `clipcheck.ts <svg> <scale>` (masked items
  vs source), `mergecheck.ts <width> <svg>...` and `mergeui.ts <svg> [scale] [prefix]` (merged vs
  separate; `ZOOM=x,y,steps`), `pngdiff.ts a b out`, plus `geo.ts`, `one.ts`, `bands.ts` from the
  windmill session.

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

## Smoother blending between bands (after the mockups)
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

## The redesign mockup (next)
- Status: round 11 built, the user hasn't picked yet. `design/mockups/build.py` writes
  `out/index.html` (copies `woman.svg`, gitignored third-party art, as the drawing). Mockups only,
  nothing in `app/` changed yet.
- What the user rejected, and why (keep it in mind):
  - Round 1: too many background tones and panels. They want clean, professional, premium, no
    borders and as few backgrounds as possible.
  - Round 2 (one background, grouped by space): Desk was "most promising".
  - Round 3 (5 Desk variations): "lazy", too close to round 2. Too much text spread over the screen,
    so the UX looked like it had no intent and things had no reason to be where they are. The
    windmill example drawing was also rejected; they chose the woman SVG.
- Round 4 principles: the drawing is the subject; everything else in as few places as possible
  (look, change, take); only Strokes, Gradients and Scale visible, the rest under More settings or a
  popover; the result said once as a sentence; Copy the only accent; no monospace. Each board has a
  "why" note. Concepts: 1 Look, change, take; 2 One column; 3 Before and after (drag compare);
  4 Nothing until you ask (Adjust popover); 5 Settings as a sentence.
- Round 4 feedback: liked the floating UI of 4, the before and after line of 3, the one column of 2.
- Round 5 mixes them (all with the compare line and a floating Compare / Game / Diff switch):
  1 Column and compare; 2 Floating column (the column as one inset sheet); 3 Quiet column with an
  Adjust sheet holding every setting; 4 Floating everything (file chip, view switch, compact column);
  5 Column with folded sections (Shape open, Position and Output show their values).
- Round 5 feedback: "just merged all 3 into one". 3 and 1 left a lot of empty space in the column;
  1 had an unnecessary background (floating bits over plain page).
- Round 6 rules: the drawing bleeds (full board height, no frame); only what sits on the drawing gets
  a background; the column holds content that earns its height. Concepts: 1 Edge to edge (file
  thumbnails, settings, result and Copy); 2 Mirror (left of the line: your SVG and files; right: in
  game, settings, Copy); 3 Result first (big 0.4%, files as a strip floating on the drawing);
  4 Show, don't name (settings as small pictures of each choice).
- Round 6 feedback: **never show a list of files.** Most people upload one SVG, copy and close the
  page. So the redesign handles one file: its name, "Open another SVG", drop anywhere to replace.
  (The current app's file list with per-file diff and `[` `]` goes away in the redesign.)
- Round 7: 0 First screen (big "Drop an SVG anywhere", Choose a file); 1 Buy box (column is one
  centered block ending in Copy); 2 Mirror (input left of the line, output right); 3 Result first;
  4 Show, don't name. Every column is one centered block, no gaps.
- Round 7 feedback: they only look good because the example is square; make sure other SVGs work.
- Round 8: each concept shown with woman.svg (1:1), test-svgs/city.svg (2:1) and
  design/mockups/vase.svg (2:3, gitignored, copied from ~/Downloads/22376639_6615654.svg), at half
  size. The drawing is fitted into its area; tags and the view switch are pinned to the drawing's
  edges. Finding: wide drawings leave empty bands above and below beside a column. Proposed rule:
  when the drawing is wider than the space beside the column, the controls move to a band below
  (shown for Buy box only).
- Then: the concepts with a More settings link (1, 2, 4, and 1's wide band) also show it open. The
  rest of the settings open in place, grouped Shape / Position / Output, with "Fewer settings";
  nothing covers the drawing. In the band, the groups open on a second line and the drawing shrinks
  (viewer 720 -> 560 px tall).
- Round 8 feedback: all look good, especially Show, don't name, but too much unnecessary text.
- Round 9 (less text): no labels on the drawing; the file name (with an upload icon) is the button
  that opens another SVG; Copy says "Copy 124 shapes"; the Diff tab shows the difference ("Diff
  0.4%"); Download is an icon beside Copy; "More" / "Less"; one-word picture captions (Full, Thin,
  None; Bands, Flat). Show, don't name is listed first.
- Round 9 feedback: the labels seem unnecessary; "Copy 124 shapes" is convoluted (it is not what
  the user copies).
- Round 10: no captions under the setting pictures (names only as tooltips), no group headings when
  More is open (space separates the groups), the button is "Copy LevelXML", the shape count is
  gone. The difference stays on the Diff tab. Row labels (Color step, Scale...) stay, since the
  values alone would be ambiguous.
- Round 10 feedback: remove the spacing left where the group labels were; drop every board with a
  More button and show only all options; improve the strokes and gradients pictures.
- Round 11: all 11 settings always visible as one even list (Strokes, Stroke precision, Gradients,
  Color step, Scale, Placement, X, Y, ID offset, Group, Merge colors). In Show, don't name, Strokes
  and Gradients are rows with small one-color icons (disc with thick / thin / no ring; banded /
  flat square), chosen one in ink. Buy box also shows the wide band with the settings in three
  columns.
- 5 layouts on one local page: `cd design/mockups && python build.py`, serve `out/`
  (`python -m http.server 5180`), open http://localhost:5180/. The user said the current UI "looks a
  little bit convoluted" and wants it to look like their portfolio (nassinger.com, source in
  `~/projects/portfolio`).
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
  the react-component-structure skill). What the UI must keep (the file list is dropped, see round 6 feedback): Placement; Strokes and Stroke precision; **Gradients and Color step**; Scale, X, Y, ID
  offset, group, detect-from-level; **Merge same-color shapes** (new, Output); Game / Source / Diff
  with legend, Handles, zoom, Fit, keys G S D H F; stats; warnings; LevelXML with Copy and Download.
- New since the mockups were drawn, so the chosen layout needs places for them: the **Merge
  same-color shapes** toggle, and the **Converting** state (a badge over the viewer while a newer
  result is coming, a placeholder on first load; `src/conversion/useConversion.ts` gives
  `converting`). Conversion errors from the worker show as an error notice.
- The current UI is light (`app/src/index.css` tokens); the redesign switches to the portfolio's dark
  look. The viewer's background and the diff heatmap colors may need checking against dark panels.

## Open
- Gradients: radial gradients and non-convex masks go through Clipper and curve fitting; exact cuts
  by circles would avoid it for radial ones. Gradient strokes still use the average color. Masks
  with several shapes are ignored.
- Pre-existing: faint dotted specks near the girl's eye in game renders (in both gradient modes).
- Viewer work still on the main thread after each conversion (~0.6 s on big drawings: Pixi geometry
  in `contentBounds`, tessellation, diff).
- Maybe: default the scale to the SVG's declared size when the viewBox is far off (behaviour change,
  ask the user).
- Clipper squares miters past the limit where SVG bevels them.
