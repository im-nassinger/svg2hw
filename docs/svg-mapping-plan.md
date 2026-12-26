# SVG → LevelXML mapping plan (web port)

> **Status 2026-12-26:** implemented in `app/` (Vite + React). Placement: **Centered** (default) or
> **Shared frame**. Strokes: **Full width** (outlined as filled art, default), **1px line** (the game's
> outline; stroke-only paths become open art, `f="f"`) or **Ignore**. Each path is one shape; fills
> honour `fill-rule` under the game's even-odd fill (see game-rendering.md). The preview uses the
> game's renderer and triangulator.
> Stroke outlines and the crossing-fill fallback get Bezier curves fitted back (fitCurves.ts), so
> they are not polygons. Not done yet: merging same-color paths.

Working notes for the converter design. The pipeline: parse SVG → flatten to absolute-coordinate
cubic paths with resolved fill → emit one art `<sh t="4">` per filled path.

## Proposed mapping

| SVG | LevelXML |
|---|---|
| `<path>`, `<rect>`, `<circle>`, `<ellipse>`, `<polygon>`, `<polyline>`, `<line>` | normalise every one to path segments (M/L/C/Z), then emit one art shape each |
| `M`/`L`/`H`/`V`/`Z` | corner vertices `x_y` |
| `C`/`S` | curved vertices with handles (`S` reflects the previous control point) |
| `Q`/`T` | promote to cubic with the 2/3 rule, then treat as `C` |
| `A` (arc) | split into ≤ 90° cubic pieces |
| `transform` (any nesting, all forms incl. `matrix`) | bake into the coordinates. Cubic Béziers are affine-invariant, so transforming points and controls is exact |
| `viewBox` + `width`/`height` | apply as the root transform, and let the user pick the output size/scale |
| `fill` color (hex 3/6/8, `rgb()`, named, `currentColor`, CSS `style`, `<style>` classes, inheritance) | `p8` decimal RGB. Use the browser's computed style (`getComputedStyle` on a hidden rendered copy) instead of writing a CSS engine |
| `fill="none"` | skip the fill. If it has a stroke, see Strokes |
| `opacity` × `fill-opacity` (multiplied down the tree) | `p10` (0–100) |
| gradients | bands of flat color across the gradient, or the stops' average color (see [gradients.md](gradients.md)) |
| patterns | black, with a warning |
| `mask` with one shape | clip plus opacity (a gradient mask becomes a fade), see [gradients.md](gradients.md) |
| paint order | document order = draw order (later shapes on top) |
| multiple subpaths / holes | single loop with bridges (as in the original), unless verification shows a better approach |

In the browser, `SVGGeometryElement.getTotalLength()`/`getPointAtLength()` can sample shapes. But to keep
exact curves we should parse the `d` data ourselves (or use a small library), and use the DOM only for
`getCTM()`-style transforms and computed styles.

## Strokes (done)
Art has no stroke width (`p9` is a 1px native line), so **Full width** outlines each stroke:
flatten (within the precision setting, in output px), apply `stroke-dasharray`/`-dashoffset`, then
offset with Clipper (`@countertype/clipper2-ts`) using the SVG cap, join and miter limit. This runs in
the element's local space and the result is transformed, so a scaled or skewed pen is exact. The
output is unioned into outer rings with holes, one art shape per ring, drawn after the fill.
Known differences: past the miter limit Clipper squares the corner where SVG bevels it;
`miter-clip`/`arcs` joins are drawn as miter; `vector-effect` is ignored.

## Positioning / output options
- Target position (default the original's `p0=400`, `p1=5200`) and scale factor.
- Wrap output in a `<g>` (default on, like the original) or emit loose `<shapes>`.
- **ID offset** input. Optionally accept the user's existing level XML and auto-detect max id
  (port of `search_xml_id.py`).
- Rounding: 2 decimals (matches the original; the importer truncates positions to 2 decimals anyway).

## Optimisations to consider
- Merge consecutive same-color paths into one art shape using bridges (cuts the art count).
- Drop paths that are fully transparent or have a near-zero area.
- Simplify near-collinear vertices / nearly-straight curves (vertex count = lag).
- Report the art count against the 10,000 limit and the vertex count per shape.

## Preview (done)
The generated XML is read back like the game's loader reads it and drawn with pixi.js 6.5.10 and the
game's own draw calls. A Diff view compares it with the source pixel by pixel. See game-rendering.md.

## Open questions (verify in-game / in the editor)
1. ~~Origin of vertex coords~~: **offsets from (`p0`, `p1`)**, confirmed in the game code: the art
   sprite sits at (`p0`, `p1`) and draws its vertices as they are (ArtShape.getFlatSprite).
2. ~~Handle frame~~: **offsets from their own vertex**, confirmed (ArtShape adds the vertex to each handle).
3. ~~Fill rule~~: **even-odd** (libtess2, replacing Pixi's earcut). See game-rendering.md.
4. ~~Group `ox`/`oy`~~: the group sits at (`x`, `y`), rotated by `r`, and its shapes are drawn shifted
   by (`ox`, `oy`) (RefGroup.offset). With `ox = -x` children are effectively absolute.
5. Does a large `n` (thousands) import reliably, and what's a practical per-shape vertex cap for performance?
6. Does the trailing `(0,0)` padding vertex create a visible artefact with outlines (`p9` ≠ -1)? (Yes:
   the outline is drawn along every edge, spikes included.)

Suggested test XMLs (small, hand-written): one square art with handles, two paths with different
bboxes, and a donut (outer + inner subpath).
