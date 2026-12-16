# Other LevelXML objects (reference only)

Not needed for SVG → art, but kept for later features. Condensed from the wiki's LevelXML page; see
`wiki-source/levelxml.wiki` for the full text, including NaN glitch notes.

## Joints `<j>`
| attr | meaning |
|---|---|
| `t` | 0 pin, 1 sliding (other values = not imported) |
| `x`, `y` | position |
| `b1`, `b2` | attached objects by layer id: `-1` = background, shapes use positive integers (up to the number of shapes), specials use their own ids starting at `s0`. Attaching to art or a fixed shape crashes when testing. The background usually goes in `b2` |
| `a` | sliding axis angle [-180, 180] |
| `l` | limit enabled. Pin: `ua` [0,180] / `la` [-180,0]. Sliding: `ul` [0,8000] / `ll` [-8000,0] |
| `m` | motor enabled. Pin: `tq` torque (≤100000), `sp` speed [-20,20]. Sliding: `fo` force, `sp` [-50,50] |
| `c` | collide connected |

## Special items `<sp t="…">`
`p0`/`p1` = position, then type-specific params. Type ids:
0 van, 1 dinner table, 2 landmine, 3 I-beam, 4 log, 5 spring platform, 6 spike set, 7 wrecking ball,
8 fan, 9 finish line, 10 soccer ball, 11 meteor, 12 boost, 13 brick building, 14 modern building,
15 harpoon gun, 16 **text**, 17 NPC, 18 glass panel, 19 chair, 20 bottle, 21 TV, 22 boombox, 23 sign,
24 toilet, 25 homing mine, 26 trash can, 27 rail, 28 jet, 29 arrow gun, 30 chain, 31 token,
32 food item, 33 cannon, 34 blade weapon, 35 paddle platform.

Most have `p2` = rotation, plus sleeping/interactive/fixed flags. Some examples:
- I-beam (3): `p2` w [200,1600], `p3` h [32,64], `p4` rot, `p5` fixed, `p6` sleeping
- Rail (27): `p2` w [100,2000], height is fixed at 18, `p4` rot
- NPC (17): `p2` rot, `p3` character type [1,16], `p4` sleeping, `p5` reversed, `p6` hold pose,
  `p7` interactive, `p8`–`p16` neck/arm/elbow/leg/knee angles, `p17` release joints on death
- Glass (18): `p2` w [5,50], `p3` h [50,500], `p4` rot, `p5` sleep, `p6` strength [1,10], `p7` stab

### Text (`sp t="16"`)
`p2` rotation, `p3` color, `p4` font, `p5` size, `p6` alignment, `p8` opacity,
`<p7><![CDATA[text]]></p7>` = content, always written last. Newlines are not preserved.

## Triggers `<t>`
`x`, `y`, `w`/`h` [5,5000], `a` rotation, `b` activated-by (1–6), `t` action (1–3), `r` repeat type (1–4),
`sd` starts disabled, `i` repeat interval [0.1,30], `d` delay [0,30].
Sound triggers: `s` sound id (0–325), `l` 1 global / 2 local, `p` pan [-1,1], `v` volume [0,1].
Targets are child elements referencing layer ids (`sh`, `j`, …) with `a` = action index and `p0…` params
(change opacity, apply impulse, change collision, motor speed, limits, slide text).
A trigger can target itself, or form loops, which can only be done through XML.
