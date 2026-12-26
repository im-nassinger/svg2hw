# Reference: `happyWheelsConverter5.py` (the original SVG converter)

Source: `original/HappyWheelsImageConverter_v2.3/happyWheelsConverter5.py`. It's a Tkinter GUI that uses
`svgpathtools` + `svg.path` + `minidom`. This is the behaviour the web port has to match, and then improve on.

## Inputs
- SVG file. The readme suggests making one by tracing a bitmap with Inkscape, vectorizer.io or pngtosvg.com.
- **Scale factor** (`new_Pixel_Size`, default 1). Multiplies every coordinate.
- **ID offset**. The first art id is `offset + 1`. Set it above the highest `<v id>` already in the
  target level (`search_xml_id.py` finds that) to avoid id collisions; see art-and-polygons.md.
- Optional **override dimensions** (W, H). Otherwise W/H come from the path extents.

## Algorithm
1. **Extents**: scan every path segment's *start point*. `min` starts at 0, so only negative coordinates
   shift the drawing (`xo = -minX`, `yo = -minY`). `W = maxX + xo`, `H = maxY + yo`.
2. **Header**: writes `<levelXML>`, an `<info>` line (v 1.87, spawn 300/5100, c=11, bg 0, white bgc, e=1), then a single
   `<groups><g>` whose `x = 400 + W·s/2 − s/2`, `y = 5200 + H·s/2 − s/2`, `ox = −x`, `oy = −y`
   (`s` = scale).
3. **One art `<sh t="4">` per `<path>`**, in document order (so later paths draw on top):
   - `p0="400" p1="5200"` for every shape, `p2 = W·s`, `p3 = H·s`, `p4 = 0`, `p9 = -1` (no outline),
     `p10` = opacity × 100, `p11 = 1`.
   - `id` increments by 1 per path.
4. **Color** (`p8`):
   - If the SVG has any `<g>`, colors and opacities come from each group's `fill`/`opacity` attributes
     (one entry per path inside the group). Otherwise they come from the path's `style="fill:…;opacity:…"`
     or its `fill` / `fill-opacity` attributes.
   - Only `#rrggbb` is understood. Missing color, `none`, named colors and `rgb()` all become **black**.
   - Output is `R·65536 + G·256 + B`.
5. **Vertices**: each segment's start point gives one vertex, as `((x + xo)·s, (y + yo)·s)`, so all vertices
   lie in `0…W·s × 0…H·s`. Handles are encoded as in art-and-polygons.md (offsets from their own
   vertex; quadratics are converted with the 2/3 rule). The first vertex of each subpath gets no incoming
   handle. Instead, an extra closing vertex at the subpath start carries it.
6. **Multiple subpaths** (several `M` in one `d`): after a subpath ends, it emits
   `[subpath start (with incoming handle)] → [first point of the whole path]`, then continues with the next
   subpath. This makes everything one loop with zero-width bridges.
7. **Bounding-box padding trick**: the loop ends with
   `… → subpath start → firstPoint → (W, H) → firstPoint → (0, 0)`.
   Those degenerate spikes force **every art shape's vertex bbox to be exactly (0,0)–(W,H)**, so all
   shapes share the same frame and `p0`/`p1`/`p2`/`p3`. That's how separate paths line up with each other
   in-game. (The spikes have zero area, so they're invisible.)
8. `n = segments + 2·(extra subpaths) + 5`, matching the number of `v#` written.

## Example outputs (useful as test fixtures)
Each sample has an `X.svg` input and an `X.txt` output: `brofist`, `C1`, `city`, `gfuel`, `jim_clear`,
`jim_wizard`, `pewdsbg`, `pewdsfinger`, `tseries`. `HW_Image_Output.txt` is another output, and
`JimFinger.svg` has no matching txt. The web port can be checked against these files
(after normalising number formatting).

## Limitations / bugs to fix in the web port
- **No `transform` support** (on `<g>` or `<path>`). Traced SVGs often have `transform="translate(…)"`
  or a `matrix`, so shapes come out offset or mis-scaled.
- **Ignores `viewBox`**, `width`/`height` and units.
- **Only `<path>`**: `<rect>`, `<circle>`, `<ellipse>`, `<polygon>`, `<polyline>` and `<line>` are dropped.
  (svgpathtools can convert some of them, but the minidom color lookup assumes paths only.)
- **Arcs** (`A`) raise "Unrecognized curve type".
- **Extents ignore control points**, so curves that bulge outside the anchor points can exceed the bbox.
  The padding still forces the box, so they won't break anything, but the reported W/H is slightly off.
- **Color parsing**: 3-digit hex (`#fff`) is parsed wrong (each digit is read as 0–15). `rgb()`, named
  colors, `currentColor`, CSS classes/`<style>` and inherited fills are not supported. `fill="none"`
  becomes black instead of being skipped.
- **Strokes are ignored completely.** Stroke-only SVGs (line art) produce black filled blobs.
- **Gradients** (`url(#…)`) become black.
- The group color mapping assumes each `<g>` directly holds paths and that `<g>` order matches path
  order. Nested groups break it.
- `fill-opacity` inside `style` and `fill-rule` are ignored.
- Bridges for holes rely on the game's fill rule. The game uses earcut, which fills over holes that run
  the same way as the outer ring or whose bridge crosses another subpath, so many of its holes are
  filled in game (see game-rendering.md).
- Every path becomes one art object with no merging, so traced SVGs with thousands of paths can blow past
  the 10,000 art limit or lag badly.

## Other scripts in the pack (not SVG-related)
- `happyWheelsConverter1-4.py`, `kittensIC*.py`: bitmap → pixel/merged-pixel **polygons** (raster tracing
  done inside the script). They show the same XML wrapper and are possible later features.
- `Custom_Fonts_in_HW.py`: text → art glyphs. It hard-codes the vertices of a block font, with glyphs drawn in a
  −50…50 box and `p2`/`p3` = font size, which demonstrates vertex scaling.
- `search_xml_id.py`: finds the highest `<v id>` in an existing level XML.
- `cImage.py`: a third-party image helper.
