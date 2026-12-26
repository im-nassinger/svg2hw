# How the game draws art, and the preview

## TL;DR
- Read from the game's TypeScript source (`~/projects/random/hw/happy-wheels-ts`), not guessed.
- Art is drawn with **pixi.js 6.5.10**: cubic curves flattened adaptively, outlines as 1px native lines,
  opacity on the sprite. Fills are **not** Pixi's earcut: the game swaps in **libtess2** (WASM) with
  the **even-odd** rule.
- So one art loop can hold many subpaths joined by zero-width bridges: the bridges cancel out and holes
  are empty whichever way they run.
- The app's preview uses the same library, the same draw calls and the same triangulator, so it shows
  what the game shows. A Diff view compares it with the source SVG pixel by pixel.

## Where it is in the game code

All paths are under `happy-wheels-ts/src/com/totaljerkface/game/`, except the last two rows (from the repo root).

| What | File |
|---|---|
| Loading `<sh t="4">` and `<v>` | `editor/SaverLoader.ts` (around lines 1120 and 1330) |
| Drawing in play mode | `editor/ArtShape.ts` `getFlatSprite`, `addBezierCommands` |
| Drawing in the editor | `editor/ArtShape.ts` `drawShape` (same result) |
| Default size, `p2`/`p3` → scale | `editor/EdgeShape.ts` `setDefaultDimensions`, `shapeWidth` |
| Scale clamp (0.1x to 10x), opacity clamp | `editor/ArtShape.ts`, `editor/RefShape.ts` |
| Groups (`x`, `y`, `r`, `ox`, `oy`) | `editor/RefGroup.ts`, `SaverLoader.ts` |
| Flash `Graphics` → Pixi | `src/flash/display/Graphics.ts` |
| Fill triangulation (libtess2, even-odd) | `modules/23549.ts` installs `triangulatePolygon` from `modules/70726.part2.ts` |
| Editor vertex and handle markers | `editor/vertedit/BezierVert.ts`, `BezierHandle.ts` |

## Facts that matter for the converter
- **Loading.** Vertex strings split on `_` (on `.` before version 1.84); missing handle parts are 0.
  `n` decides how many `v#` are read, and a missing one throws, so the level fails to load. An art id
  seen before reuses the first shape's vertices. Fewer than 2 vertices: a dummy shape instead.
- **`f`.** `t` sets `completeFill`: the loop closes and fills. Anything else is an open line with no fill.
  When `p9` is -1 the open line is drawn black.
- **Edges.** An edge is a straight `lineTo` when both its handles are 0, otherwise `bezierCurveTo` with
  absolute controls (vertex + handle).
- **Scale.** The default size is the vertex extent measured from (0,0): the box always includes the
  origin. `scaleX = p2 / defaultWidth` (1 if either is 0), clamped to 0.1 to 10. The sprite sits at
  (`p0`, `p1`) and is rotated by `p4` degrees.
- **Outline.** `lineStyle(0, color)` in the shim is a 1px native (hairline) line, whatever the zoom.
- **Opacity.** `p10 / 100` on the sprite (or graphics). Fill and outline are both drawn at full alpha
  inside it.
- **Fill.** Pixi flattens each curve into `ceil(length / 10)` pieces (8 to 2048). The game replaces
  `graphicsUtils.buildPoly.triangulate` with libtess2 (the WASM build when available, which is every
  modern browser; tess2.js otherwise) using winding rule ODD. NaN coordinates become 0, and if
  tessellation throws, the shape draws no fill. A path's subpaths can share one loop: the
  back-and-forth bridges add nothing under even-odd.
- Found the hard way: the first version of the preview used Pixi's stock earcut, and city.svg looked
  wrong in it while the real game showed it right.

## What the converter does about it
- One art shape per SVG path (and one per stroke outline). `fillShapes.ts` builds its loop:
  - `fill-rule="evenodd"`: every subpath goes in as drawn.
  - nonzero: rings that change nothing (a same-direction ring inside a filled one) are left out, so
    even-odd gives the nonzero result. If subpaths cross, no such choice exists: the exact filled area
    is computed with Clipper, and a warning is shown. The test is exact: the kept rings filled
    even-odd are compared with Clipper against the source's nonzero fill (area of their XOR). An
    older total-area test missed small folds, such as a font outline doubling back over itself for a
    few pixels (the logo's S and V), which the game left as hollow slivers. A figure-eight fills the
    same either way, so it is kept as is.
- `bridgeHoles.ts` joins the rings with bridges going straight left from each ring's leftmost point to
  the first edge hit, so a bridge never crosses another ring. That only matters with an outline
  (`p9`), where bridges are drawn. Curves are split exactly where a bridge lands.
- Clipper output (stroke outlines, that fallback) is a polygon. It is computed 8 times finer than the
  stroke precision, then `fitCurves.ts` fits Bezier curves back onto it within the precision, keeping
  corners sharp and straight sides as lines. So curves stay curves: a stroked circle is two rings of
  about 4 curves, not hundreds of points. For strokes the tolerance is also capped at 0.5% of the
  stroke's width, so thin strokes (a 24px icon's 2px lines) keep their caps and joins exact; a round
  cap then gets two curves (one curve is always about 1.8% of the radius off a half circle).
  For the crossing-fill fallback the tolerance is capped at 5% of the shape's thickness (twice its
  area over its perimeter); with the plain 0.25px, thin leaves about 1px wide came out visibly reshaped
  (up to 10% of their area off, on the windmill SVG's reeds).
  Schneider's greedy split gives a first curve count; counts from half of it up are refitted with
  the split vertices moved until neighbouring curves have equal error, and handle lengths tuned for
  the smallest worst error (not least squares). The 2px lucide checkmark: worst error 0.037 → 0.008px. The fit
  is checked at points every 2 tolerances along every edge, so a curve can't bow out between them.
- Tests: `gameFill.test.ts` checks fills with Pixi's flattening and the same libtess build, no GPU.

## The preview (`app/src/lib/GameScene.ts`, `components/LevelViewer`)
- `levelModel.ts` reads the XML with the loader rules above.
- `GameScene` draws each art shape with the same calls as `getFlatSprite`, on pixi.js 6.5.10 with
  antialias on (as on desktop), after `gameTriangulation.ts` installed the game's libtess fill.
- **Views**: Game, Source (the SVG drawn by the browser in the same frame) and Diff. The Diff view is a
  heatmap of every pixel's color difference in OKLab: black where the renders match, then purple,
  red, yellow, white (white at a distance of 0.15). Each pixel shows the smallest difference of itself
  and its 4 neighbours, so antialiasing lines up to 2px wide along edges drop out and areas stay.
  "x% differs" judges shape and color apart (a pixel inked in only one image, or inked in both with
  colors more than 0.02 apart, with the same 4-neighbour rule), over the pixels either image draws on.
- **Handles**: what vertex edit mode (double click) shows: the path as a hairline (`drawEditMode`), so
  bridges and Shared frame spikes show, plus the editor's markers at screen size. Each vertex is a 5x5 half-black square; each non-zero
  handle is a hairline arm with a half-white circle (radius 3). The editor shows them only for the
  selected vertex; the preview shows all of them.
- Keys: G, S and D switch views, H toggles handles, F fits, and `[` / `]` switch files. The wheel zooms,
  dragging pans and a double click fits.
- Known noise: embedded images and text in the source are not converted, so they show as blue. 1px
  lines differ from SVG strokes by design.
