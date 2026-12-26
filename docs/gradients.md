# Gradients and masks

Art shapes have one flat color and one opacity, so a gradient fill becomes several shapes. The
**Gradients** setting picks how:
- **Bands** (default): flat-colored bands cut across the gradient.
- **Average color**: one shape in the plain average of the gradient's stops (the old behaviour).

Masks that hold one shape are handled in both modes (see below).

## Bands
Code: `app/src/lib/gradient.ts` (model, color at a parameter), `svgGradient.ts` (reading the SVG),
`gradientBands.ts` (planning, no geometry), `gradientFill.ts` and `halfPlaneClip.ts` (geometry).

- **Where to cut**: the gradient parameter range over the shape is cut where the color has moved
  **Color step** (0 to 255 on any channel, alpha included). So a band's flat color is never more
  than step / 2 off the gradient. Stop offsets are cut points, so hard stops stay sharp. Bands are
  at least 0.1 stage px wide (it was 2, then 0.5: both left short gradients like the windmill SVG's
  3 to 5 px reed shading with jumps of 10 to 30 levels at step 2; at 0.1 no band there jumps more than
  3, for about 160 more shapes at step 2 and 3 more at step 12), with at most 64 per gradient (the step grows when more would be needed).
- **Opaque bands** each reach halfway under the next band, which is drawn on top. If bands only
  touched, the background would show through the antialiased pixels along every cut.
- **Fades** (opacity changing along the gradient) become stacked layers, starting from the
  transparent end. Each layer covers everything from its band to the opaque end. Each layer's
  opacity and color are solved so the stack matches every band over any background, then
  rounded the way the game stores them (whole percent, 8-bit color) before the next layer is solved.
  Fades are split where opacity stops rising or falling. Runs of nearly even opacity (range under
  0.15) simply touch: the leak along a cut is at most alpha² / 4.
- **Linear gradients, and any fill with a convex mask** (a rectangle, any convex polygon of straight
  edges): the shape's own Bezier outline is cut exactly along the band lines and the mask's edges
  (`halfPlaneClip.ts`, `clipLoopToConvexPolygon`). Parts outside the band become straight runs along the line. This
  keeps the even-odd fill right, because the runs overlap in pairs like the bridges `fillShapes.ts`
  already uses. No flattening and no refitting, so it is fast and adds few vertices.
- **Radial gradients and other masks**: the filled area is flattened, cut with Clipper (rings
  for radial gradients, from circles centered at `focal + t * (center - focal)` with radius
  `t * r`), and curves are fitted back (`fitCurves.ts`). This is slower.
- Supported: `gradientUnits` (both), `gradientTransform`, `spreadMethod` (pad, reflect, repeat),
  `href` chains (attributes and stops inherited), `fx`/`fy`. Colors interpolate without
  premultiplying alpha, the way browsers do (red to `transparent` drifts toward dark).
- Not supported: `fr` (taken as 0); a focal point outside the circle is moved just inside it.
  Gradient strokes use their average color in both modes.

## Masks
A `mask` (attribute or CSS) whose content is exactly one filled shape (through `<g>` and transforms
is fine) is applied as:
- a clip: the fill is cut to the mask shape (exactly by straight cuts when the shape is a convex
  polygon, otherwise with Clipper and curve fitting);
- an opacity: the mask shape's luminance times alpha. A gradient in the mask becomes an opacity
  gradient on the masked fill (banded like any fade), or its average in **Average color** mode.

When the masked element has its own gradient, its opacity is multiplied by the mask's average
value (two gradients can't be banded at once). Strokes of masked elements get the mask's average
opacity but are not clipped. Other masks (several shapes, `maskContentUnits="objectBoundingBox"`)
are ignored with a warning; the element is then drawn without the mask.

## Measured
`andsproject-girl-10137688.svg` (12 linear gradients, 2 gradient masks), at scale 1:

| Mode | Shapes | Vertices | Build | Diff at fit zoom |
|---|---|---|---|---|
| Average color | 426 | 5,797 | 0.18 s | 0.6% |
| Bands, step 24 | 454 | 5,956 | 0.20 s | under 0.1% |
| Bands, step 12 | 490 | 6,170 | 0.25 s | under 0.1% |
| Bands, step 6 | 547 | 6,444 | 0.38 s | under 0.1% |

Most of the extra time was the two masked shapes (Clipper and curve fitting). Their masks are
rectangles, so since 2026-12-26 they are cut exactly and the whole build takes about 25 ms. At step 12 the bands
are faintly visible when zoomed in; a smaller step hides them. A test file with a radial gradient
(off-center focal point), repeat and reflect spreads, a rotated gradient and a color-to-transparent
fade went from 72.4% (average) to 0.1% (step 12) differing.
