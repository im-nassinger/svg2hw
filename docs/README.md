# Docs — SVG → Happy Wheels LevelXML (web port)

Goal: a web app that converts SVG files into Happy Wheels **LevelXML** that can be pasted into the
level editor's "Load Level → import XML" box. It is a web port of `happyWheelsConverter5.py` from
`original/HappyWheelsImageConverter_v2.3/` (that pack is third-party and not included in this repo;
paths to it below refer to a local copy).

| File | What's in it |
|---|---|
| [levelxml-format.md](levelxml-format.md) | Overall document structure, `<info>`, shapes (`<sh>`), groups, colors, collision, editor limits |
| [art-and-polygons.md](art-and-polygons.md) | **The core of this project**: the `<v>` vertex tag, Bézier handle encoding, art vs polygon rules, vertex limits |
| [reference-converter.md](reference-converter.md) | How the original Python SVG converter (converter 5) maps SVG paths to art shapes, including its tricks and bugs |
| [svg-mapping-plan.md](svg-mapping-plan.md) | How SVG features map to LevelXML, plus open questions to verify in-game |
| [other-objects.md](other-objects.md) | Joints, special items, text, triggers (reference only, not needed for v1) |
| [game-rendering.md](game-rendering.md) | **How the game draws art** (from its TS source): even-odd libtess fills, holes, scaling, `f`; and the game-accurate preview with Diff and Handles |
| [gradients.md](gradients.md) | Gradients as bands of color (or averaged), fades to transparent, one-shape masks |
| [handoff.md](handoff.md) | Where the last session stopped and what to do next |
| `../app/README.md` | The web app: how to run it, code map, vertex-loop rules |
| `wiki-source/` | Raw wikitext snapshots of the fandom pages (fetched 2026-12-16) |

## Sources
- Happy Wheels Wiki (fandom, community-written, CC BY-SA):
  [LevelXML](https://happywheels.fandom.com/wiki/LevelXML),
  [Polygons](https://happywheels.fandom.com/wiki/Polygons),
  [Art Tool](https://happywheels.fandom.com/wiki/Art_Tool),
  [Shapes](https://happywheels.fandom.com/wiki/Shapes),
  [Level Editor](https://happywheels.fandom.com/wiki/Level_Editor).
  The page HTML is behind Cloudflare; the raw text is reachable through
  `https://happywheels.fandom.com/api.php?action=parse&page=<Page>&prop=wikitext&format=json`.
- The original Python pack (`original/HappyWheelsImageConverter_v2.3/`, by Wesley Daugherty / "bobisdacool1"),
  especially `happyWheelsConverter5.py` and the example outputs (`*.txt` next to each `*.svg`).

There is no official spec. Everything here is community reverse-engineering. Where a fact comes
only from reading the converter code (not from the wiki), it is marked **(observed)**.
