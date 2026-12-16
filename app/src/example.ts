/** Small built-in drawing that exercises curves, a hole (two subpaths), arcs, a transform and opacity. */
export const EXAMPLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200" viewBox="0 0 320 200">
  <rect width="320" height="200" rx="18" fill="#bfe3ff"/>
  <circle cx="250" cy="52" r="28" fill="#ffc43d"/>
  <path fill="#5fb85a" d="M0 150 C60 105 120 110 170 140 S270 170 320 128 V200 H0 Z"/>
  <path fill="#3e8e41" fill-rule="evenodd"
        d="M40 170 a38 38 0 1 0 76 0 a38 38 0 1 0 -76 0 Z M62 170 a16 16 0 1 0 32 0 a16 16 0 1 0 -32 0 Z"/>
  <g transform="translate(120 40) rotate(-8)" opacity="0.9">
    <path fill="#ffffff" d="M10 30 C10 18 26 14 32 22 C36 8 58 8 62 22 C74 18 84 28 78 38 H14 C8 38 6 34 10 30 Z"/>
  </g>
  <polygon points="200,150 220,110 240,150" fill="#ff5a36"/>
</svg>`
