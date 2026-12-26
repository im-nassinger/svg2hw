# svg2hw: SVG to Happy Wheels LevelXML (web)

Vite + React + TypeScript port of `happyWheelsConverter5.py`. Everything runs in the browser, with no server.

## Run

```sh
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests + regression check against the original pack's outputs
npm run build      # static site in dist/
```

> In this container Node lives in `~/.local/node` and needs its bundled libatomic:
> `export PATH=~/.local/node/bin:$PATH LD_LIBRARY_PATH=~/.local/node/lib`

## Code map (`src/lib`)

| file | job |
|---|---|
| `pathParser.ts` | Own `d` parser (ported from svgpathtools' tokenizer/parser) that **keeps subpaths separate**. Handles implicit commands, relative `m` after `z`, S/T reflection, compact arc flags. Q/T → cubic (exact), A → cubic (≤ 90° pieces). Bad data: keeps everything before the error, like browsers. |
| `geom.ts` | Points, affine matrices, arc → cubic, quad → cubic. |
| `transform.ts` | `transform` attribute → matrix (same semantics as svgpathtools). |
| `svgExtract.ts` | Walks the SVG: bakes nested transforms, `<use>`, basic shapes → paths, skips `defs`/hidden. Paint comes from `getComputedStyle` on a sanitised copy inside a closed shadow root (full CSS cascade, without leaking the SVG's `<style>` into the page). Gradients → average stop color. |
| `color.ts` | CSS color → `0xRRGGBB` + alpha (falls back to the browser's parser). |
| `levelxml.ts` | Shapes → art shapes → XML. Placement **Centered** / **Shared frame**; strokes **Full width** / **1px line** / **Ignore**. |
| `fillShapes.ts` | A fill (any subpaths, nonzero/evenodd) → one loop the game's even-odd fill draws right: drops redundant nonzero rings, crossing nonzero paths → Clipper. |
| `bridgeHoles.ts` | Joins rings into one loop with short bridges that cross nothing (ray to the left, splitting curves exactly). |
| `gameTriangulation.ts` | The game's fill: libtess2 (tess2-wasm), even-odd, installed into Pixi. |
| `fitCurves.ts` | Dense polygon → a few Bezier curves within the tolerance (Schneider), corners and straight sides kept. Used on stroke outlines and the Clipper fallback. |
| `segmentMath.ts` | Evaluate, split and solve one line or cubic segment. |
| `strokeOutline.ts`, `flatten.ts`, `dash.ts` | Stroke → filled polygons: flatten, dash, offset with caps/joins (Clipper), in local space. |
| `clipperPolygons.ts`, `hwVertex.ts` | Small shared helpers (Clipper paths and trees, the art vertex type). |
| `levelModel.ts` | Reads LevelXML art like the game's loader (ids, `f`, scale rules, groups). |
| `GameScene.ts` | Draws the level with pixi.js 6.5.10 and the game's draw calls, plus the editor's handles. |
| `sourceRaster.ts`, `pixelDiff.ts`, `viewTransform.ts` | Source SVG in the same frame, pixel diff, zoom and pan math. |
| `gameFill.testutil.ts` | Test helper: which points the game fills (Pixi flattening + libtess, no GPU). |

UI: `components/LevelViewer` (Game / Source / Diff, Handles, zoom and pan) and `components/FileList`
(several SVGs, `[` and `]`). See `../docs/game-rendering.md`.

## Vertex loop rules
- Each segment's start point is a vertex. The outgoing handle is the segment's `c1 − p0`, and the incoming handle is the previous segment's `c2 − p0` (handles are offsets from their own vertex).
- A closed subpath's closing curve goes on v0's incoming handle. A filled open subpath is closed with a straight edge.
- One art shape per outer ring; its holes run the other way and are bridged in (see `fillShapes.ts`). Open lines (`f="f"`) repeat the start vertex when the subpath was closed.
- **1 Centered**: `p0,p1` = the shape's bbox center, vertices = point − center, `p2,p3` = the shape's bbox size.
- **2 Shared frame**: every shape uses the drawing's center and size, padded with zero-area spikes to the frame corners.
