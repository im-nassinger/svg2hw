# Handoff

## TL;DR
- **Next: the logo.** Mockup round 25 (square grids, equal-width letters, near-monospaced fonts) is
  waiting for the user's verdict. See "The logo so far" below for every rule and rejection.
- The first screen is done (`a810239`): round 12 option 1, "Same layout, waiting". Before a file
  is loaded the normal layout shows: `ViewerArea` with `file === null` says "Drop an SVG here",
  `SettingsPanel` with `fileName === null` shows "No file yet", the settings faint and `inert`,
  and `FileActions` (Choose a file, Try an example) in Copy's place. `FirstScreen` is gone.
- The user still hasn't tried the loaded-file screen in a real browser: ask them to load
  `design/mockups/woman.svg`, `test-svgs/city.svg` and `design/mockups/vase.svg`.
- Check: `cd app && npm test && npx tsc -b && npx oxlint src` (113 tests pass), plus `npm run build`.
- Keep committing each finished change right away, without asking. Push only when asked.
- **Never use Claude artifacts** for previews or mockups: serve a local page and open the localhost
  URL in the default browser (`Start-Process "http://localhost:<port>/"`).
- Repo is public: `woman.svg` and `vase.svg` are third-party art, gitignored, never commit them.
- Mockups: `python design/mockups/build.py` writes `out/index.html`; each round rewrites the
  script (older rounds are in git history).

## The logo so far (rounds 13 to 23)
- Settled: the words "SVG" over "2HW", capitals, one real typeface, lime 2 (rest ink), solid
  fills, no small details, readable at 16 px. The whole block is a square, the letters line up in
  columns (V over H), and every gap (between letters and between the lines) is the same.
- Rejected, don't repeat: abstract marks (half-smooth disc, wheels, curves), shape sets, outlines
  or unfilled letters, anchor points, cars and wheels, dot grids, editor selection boxes, bands,
  self-drawn letters (grid cells or a monoline typeface: "strange, like nothing I've seen"),
  condensed fonts set edge to edge (columns broke, looked strange).
- Liked along the way: Martian Mono expanded (round 17, #14) was the favorite font; stacked
  monospaced capitals (rounds 15 to 17) were "promising".
- Round 23 now: monospaced fonts, each letter scaled horizontally to one column width so all gaps
  are exact; m = (2h - g) / 3 with g = 0.14 h. Only five fonts stay within 80 to 115% per letter:
  Martian Mono (wdth 75), Inconsolata (wdth 80 and 85), Ubuntu Mono, Kode Mono. Earlier versions of
  round 23 clipped W (columns sized by H) and then had uneven gaps (letters narrower than columns).
- The tension: an exact square with equal gaps needs letters about 0.6 of their height wide, and
  equal gaps with aligned columns need equal letter widths. Most fonts can't do both unchanged.
  Offer relaxing the square (slightly wider) if the user wants fonts untouched.
- Tools: `fonts.json` (outlines of the fonts, from `fonts.py` in the session scratchpad, a
  fontTools script that downloads Google Fonts TTFs with an old user agent; not in the repo) and
  `glyphs.json` (Martian Mono outlines, round 18 and 19). Screenshots need puppeteer with
  `waitUntil: networkidle0` and `document.fonts.ready`; a plain headless screenshot runs before
  web fonts load. Save each screenshot under a new file name: re-reading a file name can show an
  old copy.
- Round 23 was rejected (all those fonts ugly, slight clipping of round tops). Agreed then to drop
  the exact square, aligned columns and equal gaps: they force distorted letters. Round 24 uses
  each font exactly as designed (own widths and spacing), lines centered, the line gap equal to
  the average letter gap, 49 fonts in 7 vibe groups. The user wants many varied fonts.
- Round 24 rejected: letters must all be the same width, and blocks must be squares (2HW was
  wider than SVG). So the strict rules are back for good. Round 25: only fonts whose letters are
  near-equal (monospaced, casual mono, pixel); each letter set to the column width; left out if
  a letter drops under 70% or letters differ by over 20%. Narrow width-axis cuts (Martian 75,
  Inconsolata, Noto Sans Mono 62.5 and 75) need the least change. 19 logos pass.
- After the pick: put the logo in the app (the corner wordmark and the favicon).

## Design rules the user set (keep them)
- Portfolio look (nassinger.com, source `~/projects/portfolio`, tokens in
  `src/site/styles/tokens.css`): dark only, bg `#0c0a0f`, ink `#f1ecf6`, mute `#9a93a6`, faint
  `#5f5969`, raised `#1e1a25`. Lime `#c8ff4d` only for the primary action (Copy, Choose a file).
  Bricolage Grotesque (`@fontsource-variable/bricolage-grotesque`). Tokens in `app/src/index.css`.
- No borders, shadows, gradients, emojis, Unicode separators (no middle dots, no "x" between
  numbers). One page background; only things sitting on the drawing get a backing
  (`--on-art`, translucent with blur).
- Clean, professional, premium. Minimal text; every element needs a reason to be where it is. No
  labels where a picture or value says it. No empty gaps in the column.
- One file at a time: never show a list of files. Drop anywhere replaces; clicking the file name
  opens another.
- How the user picks: about 5 clearly different numbered options, then variations, then mixes.
  Show them with several drawing shapes (square, wide, tall), not only a square one.

## What the redesign built (done, `3fa98bb`)
- `App.tsx` (named export): one `file` state, options state, `useSvgDrop`, `useConversion`.
  No file: `FirstScreen`. Else a grid: `ViewerArea` (sticky, full height) and `SettingsPanel`
  (480 px). Under 900 px wide they stack.
- `files/svgFiles.ts`: `LoadedFile`, `pickSvgFile`, `useSvgDrop` (window drag with a depth counter).
- `ViewerArea`: an error, a "Converting" placeholder on first load, or `LevelViewer`.
- `LevelViewer`: modes compare (default), game, source, diff; keys C G S D, H handles, F fit; wheel
  zoom, drag pan, double click fits. Compare shows the source left of a draggable line
  (`CompareLine`, overlay canvas clipped with `clip-path`), the game right. `ViewSwitch` (Compare /
  Game / Diff with the mismatch %) sits on the drawing's bottom edge; the drawing's screen rect comes
  from `visibleRect` in `lib/viewTransform.ts`. Viewer background and the diff heatmap's "same"
  color are the page background.
- `SettingsPanel`: wordmark, file name (button, opens another SVG), `SettingsList`, warnings,
  `CopyBar` ("Copy LevelXML" and a download icon). Rows: Strokes (select), Stroke precision,
  Gradients (two icons), Color step, Width, Height, Placement (select), X, Y, ID offset, Group, Merge
  colors, Decimals. Each row shows a tooltip on hover or focus (`SettingRow`, left of the column).
- Width and Height replace Scale: linked, `scale = width / naturalWidth`, natural size =
  `result.bounds / result.stageTransform.scale`. `BuildOptions.scale` is unchanged underneath.
- Pasting level XML into ID offset sets it to that level's highest art id (replaces the old
  "detect from an existing level" box).
- Dropped on purpose: the file list and `[` `]`, the stats row, the XML text box, the toolbar, the
  Diff color legend (Handles is only on the H key). The "controls in a band below wide drawings"
  idea from round 8 was not built. Mention these if the user asks where something went.
- Stage-size warning now says "Make Width and Height smaller". The woman SVG opens at about 30,000
  px wide (its viewBox), so it always shows that warning. Defaulting the size to the SVG's declared
  size is still the user's call (see Open).

## Headless checks
- Headless Chrome: `C:/Users/nassinger/projects/arch-viz/.browsers/chrome-headless-shell/win64-159.0.8154.59/chrome-headless-shell-win64/chrome-headless-shell.exe`,
  flag `--use-angle=swiftshader`. puppeteer-core is in
  `~/projects/random/hw/hw-replays-arch/replay-sim/server/node_modules` (load it with `createRequire`).
- Dev server: http://localhost:5199/ (`cd app && npx vite --port 5199 --strictPort`; may already be
  running).
- Scripts in `scripts/headless/` (gitignored, local paths inside), run with `node <script>.ts`:
  - `shots.ts <out dir> <svg>...`: first screen, each SVG loaded through the file chooser (prints
    file, diff, width, height, warnings), a tooltip, and a Width edit.
  - `drag.ts <out dir> <svg>`: drags the compare handle, then opens Diff.
  - Older scripts (`check.ts`, `zoom.ts`, `ui.ts`, `busy.ts`, `mergeui.ts`) still use the old UI's
    selectors (`.viewer-toolbar .readout`, `input[type=file]`, `.stat`) and need updating before use.
    `build.ts`, `inspect.ts`, `profile.ts`, `peritem.ts`, `hashes.ts` don't touch the UI.
- New selectors: `.file-actions .choose`, `.file-name`, `.view-switch .amount` (the diff %),
  `input[aria-label="Width"]` (each number field has its row label as aria-label),
  `.compare-line .handle`, `.warnings li`. Number fields select their text on focus.

## How gradients work
Full write-up with measurements: `docs/gradients.md`. Settings: Gradients Bands / Average color
(flat icon), and Color step (default 12). `gradientBands.ts` plans bands, `gradientFill.ts` cuts
linear gradients exactly (`halfPlaneClip.ts`); radial gradients and masks go through Clipper and
`fitCurves.ts`. Conversion runs in a Web Worker (`src/conversion/`); same-color shapes merge
(`ShapeMerger.ts`, "Merge colors", on by default).

## Smoother blending between bands (after the first screen)
What the user said: dithering would look good but adds too many vertices; find something similar
that blends colors with few vertices. Show about 5 clearly different options side by side
(numbered) on a local page and let them pick. Ideas, none tried: steps even in OKLab lightness;
wavy or zigzag cut edges ("comb" dithering, needs Clipper or a new curve cut); irregular organic
edges; translucent overlap feather (two half-steps); finer step where a gradient is big on stage;
the game's 1 px outline in a between color. Judge with a banding measure (blurred game vs source,
or largest neighbouring color jump inside gradients) and by eye at 140 to 220% zoom (nose and iris
on `~/Downloads/andsproject-girl-10137688.svg`; also `test-svgs/gradients-test.svg`).

## Open
- Radial gradients and non-convex masks go through Clipper and curve fitting; exact circle cuts
  would avoid it. Gradient strokes use the average color. Masks with several shapes are ignored.
- Faint dotted specks near the girl's eye in game renders (both gradient modes).
- Viewer work still on the main thread after each conversion (~0.6 s on big drawings).
- Maybe: default the size to the SVG's declared size when the viewBox is far off (behaviour change,
  ask the user).
- Clipper squares miters past the limit where SVG bevels them.
