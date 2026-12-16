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
| `levelxml.ts` | Shapes → art vertex loops → XML. Placement option **1 Centered** / **2 Shared frame**. |
| `preview.ts` | Parses the generated XML back and draws it on a canvas (round-trip check). |

## Vertex loop rules
- Each segment's start point is a vertex. The outgoing handle is the segment's `c1 − p0`, and the incoming handle is the previous segment's `c2 − p0` (handles are offsets from their own vertex).
- A closed subpath's closing curve goes on v0's incoming handle. An open subpath keeps its end point, and the game closes it with a straight line.
- Several subpaths become one loop. Each subpath ends with an explicit return to its start, then a bridge back to the first point P0, the same as the original converter.
- **1 Centered**: `p0,p1` = the shape's bbox center, vertices = point − center, `p2,p3` = the shape's bbox size.
- **2 Shared frame**: every shape uses the drawing's center and size, padded with zero-area spikes to the frame corners.
