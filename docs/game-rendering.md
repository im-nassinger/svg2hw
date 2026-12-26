# How the game draws art, and the preview

## TL;DR
- Read from the game's TypeScript source (`~/projects/random/hw/happy-wheels-ts`), not guessed.
- Art is drawn with **pixi.js 6.5.10**: cubic curves flattened adaptively, fills triangulated by
  **earcut**, outlines as 1px native lines, opacity on the sprite.
- Earcut is why holes need care: a hole is empty only if it runs **opposite** to its outer ring and its
  bridge **crosses nothing**. The converter now makes sure of both.
- The app's preview uses the same library and the same calls, so it shows what the game shows. A Diff
  view compares it with the source SVG pixel by pixel.

## Where it is in the game code

All paths are under `happy-wheels-ts/src/com/totaljerkface/game/`, except the shim.

| What | File |
|---|---|
| Loading `<sh t="4">` and `<v>` | `editor/SaverLoader.ts` (around lines 1120 and 1330) |
| Drawing in play mode | `editor/ArtShape.ts` `getFlatSprite`, `addBezierCommands` |
| Drawing in the editor | `editor/ArtShape.ts` `drawShape` (same result) |
| Default size, `p2`/`p3` → scale | `editor/EdgeShape.ts` `setDefaultDimensions`, `shapeWidth` |
| Scale clamp (0.1x to 10x), opacity clamp | `editor/ArtShape.ts`, `editor/RefShape.ts` |
| Groups (`x`, `y`, `r`, `ox`, `oy`) | `editor/RefGroup.ts`, `SaverLoader.ts` |
| Flash `Graphics` → Pixi | `src/flash/display/Graphics.ts` |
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
- **Fill.** Pixi flattens each curve into `ceil(length / 10)` pieces (8 to 2048), fixes the ring's
  orientation, then calls earcut on the single ring. There is no even-odd or non-zero rule: earcut
  needs a simple or weakly simple polygon. A hole joined by a back-and-forth bridge is fine if the hole
  runs the other way and the bridge crosses nothing. Otherwise earcut makes overlapping triangles and
  the hole comes out filled. Checked on real Pixi in a browser (the example donut was filled before
  the fix).

## What the converter does about it
- `fillShapes.ts` sorts a path's subpaths into outer rings, holes and redundant rings using the SVG
  `fill-rule`, then makes one art shape per outer ring.
- `bridgeHoles.ts` bridges holes the way earcut does internally: left to right, each hole joins the
  first edge hit by a ray going left from its leftmost point. Curves are split exactly where a bridge
  lands, so nothing changes visually.
- When subpaths cross each other or themselves, no such structure exists. The exact filled area is then
  computed with Clipper and written with straight edges, and a warning is shown.
- Tests: `gameFill.test.ts` checks holes with Pixi's own flattening and earcut, without a GPU.

## The preview (`app/src/lib/GameScene.ts`, `components/LevelViewer`)
- `levelModel.ts` reads the XML with the loader rules above.
- `GameScene` draws each art shape with the same calls as `getFlatSprite`, on pixi.js 6.5.10 with
  antialias on (as on desktop).
- **Views**: Game, Source (the SVG drawn by the browser in the same frame) and Diff. The Diff view marks
  in red what only the game draws and in blue what the game is missing. A differing pixel counts only
  when its 4 neighbours differ too, so antialiasing seams don't count. "x% differs" is measured over
  the pixels either image draws on.
- **Handles**: the editor's markers at screen size. Each vertex is a 5x5 half-black square; each non-zero
  handle is a hairline arm with a half-white circle (radius 3). The editor shows them only for the
  selected vertex; the preview shows all of them.
- Keys: G, S and D switch views, H toggles handles, F fits, and `[` / `]` switch files. The wheel zooms,
  dragging pans and a double click fits.
- Known noise: embedded images and text in the source are not converted, so they show as blue. 1px
  lines differ from SVG strokes by design.
