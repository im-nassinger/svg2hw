# LevelXML format: structure, shapes, groups

## Document skeleton

Everything must be wrapped in `<levelXML>`; the importer rejects data without it. Invalid or truncated
data shows an "Invalid data" message and nothing is imported.

```xml
<levelXML>
  <info v="1.87" x="300" y="5100" c="11" f="f" h="f" bg="0" bgc="16777215" e="1"/>
  <shapes>   ... <sh/> ...  </shapes>
  <specials> ... <sp/> ...  </specials>
  <groups>   ... <g>...</g> </groups>
  <joints>   ... <j/> ...   </joints>
  <triggers> ... <t/> ...   </triggers>
</levelXML>
```

Each section is optional. The original converters output either `<shapes>` (loose shapes) or
`<groups><g>…</g></groups>` (everything in one group, which is easier to move around in the editor).

Booleans are always `t` / `f`.

## `<info>`: level / main character settings

| attr | meaning |
|---|---|
| `v` | game version the level was made in (converters use `1.87`) |
| `x`, `y` | main character start position (editor default `300`, `5100`) |
| `c` | main character id |
| `f` | character forced (`t`/`f`) |
| `h` | vehicle hidden (`t`/`f`) |
| `bg` | backdrop: 0 = blank, 1 = green hills, 2 = city |
| `bgc` | background color, decimal RGB; `-1` = default blue |
| `e` | anti-theft check. Must be `> 0` or the import fails. **Always write `e="1"`.** |

## Coordinate system
- The stage is **20,000 × 10,000**. y grows **downward** (same direction as SVG). Default spawn is (300, 5100),
  so converters place art around (400, 5200).
- Positions are truncated to 2 decimals on import (the JS version keeps more precision), and objects
  are pulled back inside the stage if they're out of range.

## `<sh>`: shapes

```xml
<sh t="0" p0="450" p1="5489" p2="900" p3="200" p4="0" p5="t" p6="f" p7="1" p8="0" p9="-1" p10="100" p11="1"/>
```

| attr | meaning / clamping |
|---|---|
| `t` | type: 0 rectangle, 1 circle, 2 triangle, **3 polygon, 4 art**. Out of range = not imported |
| `i` | interactive. Only written as `i="f"` (non-interactive, or art); omitted when interactive. **Art always has `i="f"`.** |
| `p0`, `p1` | x, y position (center) |
| `p2`, `p3` | width, height. Truncated to integers. Rect/circle range [5, 5000]; triangle w [5,1500], h [15,4500]; **polygon/art: [0.1×, 10×] of the original scale** (original scale = the vertex extent). NaN makes the shape vanish |
| `p4` | rotation in degrees, wrapped into [-180, 180] |
| `p5` | fixed |
| `p6` | sleeping |
| `p7` | density, clamped [0.1, 100] (NaN = "black hole" glitch) |
| `p8` | **fill color**, decimal RGB (see Colors) |
| `p9` | outline color, decimal RGB; **`-1` = no outline**; any negative = no outline |
| `p10` | opacity 0–100, rounded to an integer |
| `p11` | collision type 1–7 (see below) |
| `p12` | circle inner cutout 0–100 (circles only) |

Polygons and art have a child `<v …/>` tag holding the vertices; see [art-and-polygons.md](art-and-polygons.md).

### Colors
Decimal form of `0xRRGGBB`: `color = R*65536 + G*256 + B`. Black = `0`, white = `16777215`.
Values above `0xFFFFFF` wrap to the last 6 hex digits; a negative fill renders as "no color".

### Collision types (`p11`)
1. collides with everything
2. everything except characters and their vehicles
3. nothing (but can still be pin-jointed)
4. everything except other collision-4 shapes
5. only fixed shapes
6. only fixed shapes and other collision-6 shapes
7. only characters

Art is non-interactive, so collision doesn't matter for it. Converters write `p11="1"`.

### Defaults worth copying for non-interactive art
`p4="0" p5="f" p6="f" p7="1" p9="-1" p11="1"`, plus `p10` = opacity and `p8` = color.

## `<g>`: groups

```xml
<groups>
  <g x="503.0" y="5310.5" r="0" ox="-503.0" oy="-5310.5" s="f" f="f" o="100" im="f" fr="f">
    <sh .../> <sh .../>
  </g>
</groups>
```

| attr | meaning |
|---|---|
| `x`, `y` | group position / rotation pivot |
| `r` | rotation |
| `ox`, `oy` | origin of the group's local coordinates relative to its center. Children are positioned relative to this point |
| `s` | starts asleep |
| `f` | foreground |
| `o` | opacity |
| `im` | fixed ("immovable") |
| `fr` | fixed rotation |

Triggers (and other ungroupable objects) can't go inside groups. Fixed *shapes* can't be grouped in the
editor, but non-interactive shapes can.

**(observed)** The converters always set `ox = -x`, `oy = -y`, with x/y at the center of the artwork
(e.g. `x = 400 + W/2`), while every child art shape uses `p0="400" p1="5200"`. The exact effect on
child positions still needs to be **verified in-game**; see svg-mapping-plan.md.

## Editor limits (browser version)
- **Shape limit 900**: interactive shapes / polygons / special items.
- **Art limit 10,000**: non-interactive shapes and art count here. Each art `<sh>` costs 1+ toward this.
  Exactly how vertices count toward the limit isn't documented.
- Imported XML can go past what the editor UI allows (e.g. more vertices), but performance suffers and
  very large shapes may crash the game.
- The mobile/iOS editor differs: it's a 12800×6400 stage, coordinates are ÷40, booleans are 1/0, and it has
  no polygon or art tools. This project targets the **browser** version.

## Misc gotchas (from the wiki)
- Line breaks inside text content are not preserved.
- Rotation NaN → 0 and collision disappears. Opacity NaN → invisible.
- Polygons/art that share the same `id` all get the **first** one's vertices, so ids must be unique
  (see art-and-polygons.md).
