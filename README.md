# svg2hw: SVG to Happy Wheels LevelXML

Live: https://nassinger.com/projects/svg2hw/

A browser tool that converts SVG files into Happy Wheels **LevelXML** art shapes, ready to paste into
the level editor's import box. It's a web port of the SVG converter (`happyWheelsConverter5.py`) from the
"Happy Wheels Image Converter" pack by Wesley Daugherty (bobisdacool1). That pack isn't included here.

Strokes are converted at their real width (with caps, joins and dashes), holes are cut so the game's
fill keeps them empty, and the preview draws the result with the game's own renderer, next to the source
and a pixel diff, with the editor's Bezier handles on demand.

- `app/`: the Vite + React + TypeScript web app (`npm install && npm run dev`). See `app/README.md`.
- `docs/`: LevelXML format notes (from the community Happy Wheels Wiki), an analysis of the original
  converter, and the SVG mapping plan with open questions.
