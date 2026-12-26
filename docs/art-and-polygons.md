# Art & polygons: the vertex format

This is the part of LevelXML that an SVG converter actually produces. **Art (`t="4"`) is the target**:
it supports Bézier curves, has no clockwise/convexity rules, and is always non-interactive.

## Shape types that use vertices

| | Polygon `t="3"` | Art `t="4"` |
|---|---|---|
| Interactive | yes by default; `i="f"` makes it non-interactive | never (`i="f"` always) |
| Curves | no (straight edges only) | yes, cubic Bézier handles per vertex |
| Editor vertex limit | interactive: **10**, must be **clockwise**, edges ≥ 5 px; non-interactive: 50 | 100 |
| Via XML | more is accepted, but interactive polygons glitch if counter-clockwise, self-overlapping or concave | `n` can go **beyond 10,000** |
| Minimum `n` | 3 | 3 without curves, **2** with curves |
| Counts toward | shape limit (900) if interactive | art limit (10,000) |

Notes:
- Turning concave art into an interactive polygon gives wrong collision on the concave parts (Box2D
  only does convex collision).
- Toggling `i="f"` on a polygon in XML is possible, but a non-clockwise or self-intersecting polygon
  then glitches (random non-collidable sides, jitter, acting fixed).
- The browser editor's Art Tool can make open lines (press Enter instead of clicking the first vertex)
  as well as filled shapes.

## The `<v>` tag

```xml
<sh t="4" i="f" p0="400" p1="5200" p2="207" p3="222" p4="0" p5="f" p6="f" p7="1"
    p8="16711422" p9="-1" p10="100" p11="1">
  <v f="t" id="101" n="4" v0="0_0" v1="100_0" v2="100_50_0_0_10_20" v3="0_50"/>
</sh>
```

| attr | meaning |
|---|---|
| `f` | `t` = closed and filled (`completeFill`). `f` = an **open line**: no fill and no closing edge, drawn with the outline color, or black when `p9` is -1. Confirmed in the game code (SaverLoader, ArtShape.getFlatSprite). |
| `id` | creation index of the polygon/art. **Shapes with the same `id` get the vertices of the first shape with that id.** Ids must be unique per level, including against art already in the level the XML is pasted into. Valid range is int32. The id changes when vertices are edited in the editor. |
| `n` | vertex count. Must match the `v#` attributes (see below). |
| `v0` … `v{n-1}` | vertices, **in ascending order, starting at 0** |

### Rules for `v#` (from the wiki)
- **Out of order → the whole level fails to import.**
- If fewer `v#` than `n` are present, the missing ones become `0_NaN`, which is broken, so **always write exactly `n`**.
- If more than `n` are present, the extras are ignored.
- Any decimal precision is allowed, with no known range limit. The original converters round to 2 decimals.
- Old game versions used `.` as the separator (`x.y`). Current versions use `_`. Always write `_`.

### Coordinate frames (confirmed by the user, 2026-12-16)
- **Vertex `x`, `y` are offsets from the shape's center**, which is the shape position `p0`, `p1`.
  So the vertex at `0_0` sits exactly at (`p0`, `p1`). User recollection, still to be checked
  in-game. It agrees with the wiki ("distance from the center to that vertex") and with
  `Custom_Fonts_in_HW.py`, whose glyphs are drawn centered on 0 (−50…50).
- **Curve handles are offsets from their own vertex** (the "point center"), not from the shape center.
  Confirmed by the user, and it matches what converter 5 writes.

Absolute position of a vertex: `(p0 + x·sx, p1 + y·sy)`. Absolute position of a handle:
`vertex + (dx·sx, dy·sy)`. Here `sx`/`sy` are the scale factors (see Scaling; 1 when `p2`/`p3` equal the
vertex extent). Rotation `p4` turns everything around (`p0`, `p1`).

### Corner vertex: `x_y`
`x`, `y` = the vertex offset from the shape center, "at original scale" (see Scaling).

### Curved vertex: `x_y_dx0_dy0_dx1_dy1`
- `dx0, dy0` = the **first handle** (the incoming one, controlling the curve that *arrives* at this vertex)
- `dx1, dy1` = the **second handle** (the outgoing one, controlling the curve that *leaves* this vertex)
- `0_0` for a handle means "no handle on this side", so that side is a straight line or corner.
- Handles are **offsets from their own vertex** (`control − vertex`). This is confirmed. The
  wiki's "with respect to the center" means the vertex's own center (the point), not the shape's center.
  Example: `v0="5.68_218.25_0_0_-5.28_-3.57"`.

### Mapping an SVG cubic segment onto vertices
A cubic segment `P0 → P3` with controls `C1`, `C2` becomes:
- vertex for P0: outgoing handle `(C1 − P0)`
- vertex for P3: incoming handle `(C2 − P3)`

So a vertex's full string is `Px_Py_(prevC2−P)_(nextC1−P)`, using `0_0` for any side whose
neighbouring segment is a straight line.

A quadratic `P0 → P2` with control `Q` is first converted to a cubic (exact):
`C1 = P0 + 2/3·(Q − P0)`, `C2 = P2 + 2/3·(Q − P2)`.

Arcs (SVG `A`) have no native form. Convert them to cubics first (standard arc → cubic approximation,
≤ 90° per piece).

## Scaling (`p2`/`p3` vs vertex coordinates)
- The vertex coordinates define the shape at its "original scale". `p2`/`p3` are the displayed
  width/height. The editor allows scaling between **0.1× and 10×** the original size ("Reset Scale"
  returns to the original).
- **(observed)** In `Custom_Fonts_in_HW.py`, each glyph's vertices are drawn in a −50…50 box (extent 100),
  and `p2`/`p3` are set to the font size. So display size = `p2`/`p3`, and the vertices are stretched
  to fit, which means the vertex extent is the "original scale".
- To avoid surprises, make `p2` = vertex bbox width and `p3` = vertex bbox height (scale 1). That's
  what converter 5 does.

### Consequence for the converter
Because vertices are relative to (`p0`, `p1`), there are two valid ways to place a path:
1. **Centered (cleaner)**: for each path, compute its bbox center `c` and write `p0,p1 = origin + c`,
   with vertices = `point − c` (roughly −w/2…w/2) and `p2,p3` = that path's own bbox size.
2. **Shared frame (the original's way)**: every shape uses the same `p0,p1`, with vertices in
   0…W × 0…H, plus the padding vertices (W,H) and (0,0) so each shape's extent, and therefore its
   scale, is identical. Then all shapes scale and move together if edited.

Option 1 gives correct per-shape selection boxes and no spike vertices. Option 2 is proven to work.
Whether the *center* used for scaling is (`p0`,`p1`) or the bbox middle matters only when
`p2`/`p3` ≠ the vertex extent, so with scale 1 both options give identical results.

## Closing, holes, multiple subpaths
- An art shape is a single vertex loop. With `f="t"` it closes last → first and is filled; with `f="f"`
  it stays open.
- There is no native hole/compound-path support. The fill is **earcut** (pixi.js 6), not even-odd or
  non-zero. A hole only comes out empty when it runs the **opposite way** to the outer ring and is
  joined by a zero-width bridge that **crosses nothing**. A same-direction hole, or a bridge across
  another ring, makes earcut fill over the hole. Details and what the converter does:
  [game-rendering.md](game-rendering.md).
- Converter 5 chains every subpath into one loop with bridges back to the first point and never fixes
  the direction, so many of its holes are filled in game.

## Editor-side trivia that matters
- Art with only 2 vertices that loops back to the first one is invisible.
- Art can be scaled to 0×0 in the editor, so don't rely on the size clamps for degenerate shapes.
- A level that mixes non-interactive *polygons* with *art* can crash when tested (known bug), so
  prefer art for everything decorative.
