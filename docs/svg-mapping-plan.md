# SVG → LevelXML mapping plan (web port)

> **Status 2026-12-16:** implemented in `app/` (Vite + React). Placement is a user option:
> **1 Centered** (default) or **2 Shared frame**. Strokes: ignore, or "thin outline" (`p9`, with open
> stroke-only paths retraced). Not done yet: stroke outlining with width, merging same-color paths,
> vertex simplification.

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
| gradients / patterns | fallback: average or first stop color (optional warning) |
| paint order | document order = draw order (later shapes on top) |
| multiple subpaths / holes | single loop with bridges (as in the original), unless verification shows a better approach |

In the browser, `SVGGeometryElement.getTotalLength()`/`getPointAtLength()` can sample shapes. But to keep
exact curves we should parse the `d` data ourselves (or use a small library), and use the DOM only for
`getCTM()`-style transforms and computed styles.

## Strokes (new feature, not in the original)
Art has no stroke width (`p9` outline is a fixed thin line), so strokes would need to be **outlined**:
offset the path both sides and join into a filled shape. Options:
- simple: polylines → quads per segment (many shapes),
- better: a stroke-to-path outliner (e.g. use paper.js / a Bezier offset lib).
Defer to v2. For v1, warn and use the outline color `p9` on the filled shape, or skip.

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

## Preview
Render the generated XML back to a canvas (parse our own output: vertices + handles → `bezierCurveTo`)
so the user can compare it against the source SVG before pasting into the game.

## Open questions (verify in-game / in the editor)
1. ~~Origin of vertex coords~~: **vertices are offsets from the shape center (`p0`, `p1`)**, per the user's
   recollection (2026-12-16), which agrees with the wiki. Still worth a quick in-game check: an art
   shape whose vertices are *not* centered on 0, to see whether the game re-centers it.
   This decides between "centered" and "shared frame" placement (art-and-polygons.md → Consequence).
2. ~~Handle frame~~: **resolved, handles are offsets from their own vertex** (confirmed by the user).
3. **Fill rule** for self-overlapping loops / bridged holes: even-odd or non-zero?
4. **Group `ox`/`oy` semantics**: with `ox = -x`, are children positioned absolutely?
5. Does a large `n` (thousands) import reliably, and what's a practical per-shape vertex cap for performance?
6. Does the trailing `(0,0)` padding vertex create a visible artefact with outlines (`p9` ≠ -1)?

Suggested test XMLs (small, hand-written): one square art with handles, two paths with different
bboxes, and a donut (outer + inner subpath).
