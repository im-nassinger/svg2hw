# Handoff

## TL;DR
- **Next session: improve the first screen** (what shows before an SVG is loaded). The user doesn't
  like how it looks and gave no details yet. Ask what bothers them, then follow their usual process:
  about 5 clearly different numbered options on a local page, they pick, then variations.
- The redesign (concept 1, "Show, don't name", from mockup round 11) is built in `app/` and committed
  (`3fa98bb`). The user hasn't tried the loaded-file screen in a real browser yet: ask them to load
  `design/mockups/woman.svg`, `test-svgs/city.svg` and `design/mockups/vase.svg`.
- Check: `cd app && npm test && npx tsc -b && npx oxlint src` (113 tests pass), plus `npm run build`.
- Keep committing each finished change right away, without asking (hard rule in the working-with-me
  skill). Push only when asked.
- **Never use Claude artifacts** for previews or mockups: serve a local page and open the localhost
  URL in the default browser (`Start-Process "http://localhost:<port>/"`).
- Repo is public: `woman.svg` and `vase.svg` are third-party art, gitignored, never commit them.

## The first screen (next)
- Code: `app/src/components/FirstScreen/` (`FirstScreen.tsx`, `FirstScreen.css`). `App.tsx` shows
  it while no file is loaded; props `onChooseFile` (opens the file picker) and `onExample` (loads
  `src/example.ts` as `example.svg`). Dropping a file anywhere works on this screen too (`DropHint`
  covers the page while dragging).
- What it looks like now: wordmark "svg2hw" top left; centered big headline "Drop an SVG" with
  "anywhere." in the faint color under it; one line "It becomes shapes you paste straight into the
  Happy Wheels level editor." (wraps at 1440 px, leaving "editor." alone on the second line); a lime
  "Choose a file" pill; a small "Try an example" link. Everything else is the empty page background.
  It came from mockup round 7's "First screen" board, which the user never commented on directly.
- Things worth trying as options (my ideas, not asked for): show what the tool does (a drawing, or the
  before/after line on the example) instead of an empty page; make the example the main path; keep
  the same layout as the loaded screen (drawing area left, column right) so loading a file doesn't
  jump; less text.
- Mockups: `design/mockups/build.py` writes `out/index.html` (`python build.py`, then
  `python -m http.server 5180` in `out/`, open http://localhost:5180/). Rewrite it for first-screen
  options. A server on 5180 may still be running from last session.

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
- New selectors: `.first-screen .choose`, `.file-name`, `.view-switch .amount` (the diff %),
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
