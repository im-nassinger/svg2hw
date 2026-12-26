/**
 * Compares the game render with the source render.
 *
 * Shape and color are judged apart, so a color difference over the whole
 * drawing can't hide a shape error:
 *  - a pixel inked in only one image is a shape difference (red: only in game,
 *    blue: missing in game);
 *  - a pixel inked in both but in different colors is a color difference
 *    (amber). Colors are compared in OKLab, where equal distances look
 *    equally different, so a small shift in a dark or saturated area that the
 *    eye clearly sees still counts.
 * "Inked" means off the backdrop by more than INK_THRESHOLD in some channel.
 * Edges are antialiased differently by Pixi and by the browser's SVG
 * renderer, which gives thin lines of differing pixels along every edge; a
 * differing pixel only counts when its four neighbours differ the same way,
 * which removes lines up to 2px wide and keeps real areas. The ratio is
 * taken over the pixels either image draws on.
 */

export type DiffResult = {
  image: ImageData
  /** 0..1, shape and color differences together */
  mismatchRatio: number
}

const INK_THRESHOLD = 24
/** OKLab distance two colors side by side start to look different at. */
const COLOR_THRESHOLD = 0.02
const SAME = 0
const ONLY_GAME = 1
const ONLY_SOURCE = 2
const OTHER_COLOR = 3
const COLORS: Record<number, number[]> = {
  [ONLY_GAME]: [230, 40, 60],
  [ONLY_SOURCE]: [40, 110, 240],
  [OTHER_COLOR]: [245, 170, 20],
}

function channelDistance(a: ArrayLike<number>, aIndex: number, b: ArrayLike<number>, bIndex: number) {
  const red = Math.abs(a[aIndex] - b[bIndex])
  const green = Math.abs(a[aIndex + 1] - b[bIndex + 1])
  const blue = Math.abs(a[aIndex + 2] - b[bIndex + 2])
  return Math.max(red, green, blue)
}

const LINEAR = Array.from({ length: 256 }, (_, byte) => {
  const value = byte / 255
  if (value <= 0.04045) return value / 12.92
  return ((value + 0.055) / 1.055) ** 2.4
})

type Lab = [number, number, number]

function oklab(data: ArrayLike<number>, index: number): Lab {
  const red = LINEAR[data[index]]
  const green = LINEAR[data[index + 1]]
  const blue = LINEAR[data[index + 2]]
  const long = Math.cbrt(0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue)
  const medium = Math.cbrt(0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue)
  const short = Math.cbrt(0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue)
  return [
    0.2104542553 * long + 0.793617785 * medium - 0.0040720468 * short,
    1.9779984951 * long - 2.428592205 * medium + 0.4505937099 * short,
    0.0259040371 * long + 0.7827717662 * medium - 0.808675766 * short,
  ]
}

function colorDistance(a: ArrayLike<number>, aIndex: number, b: ArrayLike<number>, bIndex: number) {
  const first = oklab(a, aIndex)
  const second = oklab(b, bIndex)
  return Math.hypot(first[0] - second[0], first[1] - second[1], first[2] - second[2])
}

function classifyPixels(game: ImageData, source: ImageData, background: number[], width: number, height: number) {
  const kinds = new Uint8Array(width * height)
  let covered = 0
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const gameIndex = (y * game.width + x) * 4
      const sourceIndex = (y * source.width + x) * 4
      const gameInked = channelDistance(game.data, gameIndex, background, 0) > INK_THRESHOLD
      const sourceInked = channelDistance(source.data, sourceIndex, background, 0) > INK_THRESHOLD
      if (gameInked || sourceInked) covered++

      let kind = SAME
      if (gameInked && !sourceInked) kind = ONLY_GAME
      else if (sourceInked && !gameInked) kind = ONLY_SOURCE
      else if (colorDistance(game.data, gameIndex, source.data, sourceIndex) > COLOR_THRESHOLD) kind = OTHER_COLOR
      kinds[y * width + x] = kind
    }
  }
  return { kinds, covered }
}

function isSolid(kinds: Uint8Array, width: number, height: number, x: number, y: number) {
  if (x === 0 || y === 0 || x === width - 1 || y === height - 1) return false
  const index = y * width + x
  const kind = kinds[index]
  return kinds[index - 1] === kind && kinds[index + 1] === kind && kinds[index - width] === kind && kinds[index + width] === kind
}

function paint(out: Uint8ClampedArray, index: number, color: number[]) {
  out[index] = color[0]
  out[index + 1] = color[1]
  out[index + 2] = color[2]
  out[index + 3] = 255
}

export function diffImages(game: ImageData, source: ImageData, background: [number, number, number]): DiffResult {
  const width = Math.min(game.width, source.width)
  const height = Math.min(game.height, source.height)
  const { kinds, covered } = classifyPixels(game, source, background, width, height)
  const output = new ImageData(width, height)
  const out = output.data
  let different = 0

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const kind = kinds[y * width + x]
      const outIndex = (y * width + x) * 4
      if (kind !== SAME && isSolid(kinds, width, height, x, y)) {
        different++
        paint(out, outIndex, COLORS[kind])
        continue
      }

      // Everything else: a faded grey copy of the game render; edge noise slightly darker.
      const gameIndex = (y * game.width + x) * 4
      const luminance = 0.3 * game.data[gameIndex] + 0.59 * game.data[gameIndex + 1] + 0.11 * game.data[gameIndex + 2]
      const fade = kind !== SAME ? 0.55 : 0.3
      const grey = 255 - (255 - luminance) * fade
      paint(out, outIndex, [grey, grey, grey])
    }
  }

  const mismatchRatio = covered ? different / covered : 0
  return { image: output, mismatchRatio }
}
