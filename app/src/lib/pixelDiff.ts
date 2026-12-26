/**
 * Compares the game render with the source render.
 *
 * The image is a heatmap of every pixel's color difference, nothing hidden:
 * black where the two renders match, then purple, red, yellow and white as
 * they differ more (white at HEAT_FULL). Colors are compared in OKLab, where
 * equal distances look equally different. Antialiased edges differ a little
 * between Pixi and the browser's SVG renderer, which would draw every outline
 * as a thin line, so each pixel shows the smallest difference of itself and
 * its four neighbours: lines up to 2px wide drop out and areas stay.
 *
 * The mismatch ratio judges shape and color apart, so a color difference over
 * the whole drawing can't hide a shape error:
 *  - a pixel inked in only one image is a shape difference;
 *  - a pixel inked in both whose colors are more than COLOR_THRESHOLD apart is
 *    a color difference.
 * "Inked" means off the backdrop by more than INK_THRESHOLD in some channel.
 * A differing pixel only counts when its four neighbours differ the same way,
 * which leaves out the antialiasing lines up to 2px wide and keeps real areas.
 * The ratio is taken over the pixels either image draws on.
 */

export type DiffResult = {
  image: ImageData
  /** 0..1, shape and color differences together */
  mismatchRatio: number
}

const INK_THRESHOLD = 24
/** OKLab distance two colors side by side start to look different at. */
const COLOR_THRESHOLD = 0.02
/** OKLab distance drawn white in the heatmap. */
const HEAT_FULL = 0.15
/**
 * The heatmap's colors from no difference to HEAT_FULL, evenly spaced. It starts at the
 * page's background, so matching areas blend into the page.
 */
export const HEAT_STOPS: [number, number, number][] = [
  [12, 10, 15],
  [90, 20, 120],
  [220, 40, 40],
  [250, 200, 40],
  [255, 255, 255],
]
const HEAT_LEVELS = 256
const SAME = 0
const ONLY_GAME = 1
const ONLY_SOURCE = 2
const OTHER_COLOR = 3

function heatTable() {
  const table = new Uint8Array(HEAT_LEVELS * 3)
  const spans = HEAT_STOPS.length - 1
  for (let level = 0; level < HEAT_LEVELS; level++) {
    const position = (level / (HEAT_LEVELS - 1)) * spans
    const index = Math.min(Math.floor(position), spans - 1)
    const amount = position - index
    for (let channel = 0; channel < 3; channel++) {
      const from = HEAT_STOPS[index][channel]
      const to = HEAT_STOPS[index + 1][channel]
      table[level * 3 + channel] = Math.round(from + (to - from) * amount)
    }
  }
  return table
}

const HEAT = heatTable()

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
  const distances = new Float32Array(width * height)
  let covered = 0
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const gameIndex = (y * game.width + x) * 4
      const sourceIndex = (y * source.width + x) * 4
      const gameInked = channelDistance(game.data, gameIndex, background, 0) > INK_THRESHOLD
      const sourceInked = channelDistance(source.data, sourceIndex, background, 0) > INK_THRESHOLD
      if (gameInked || sourceInked) covered++

      const distance = colorDistance(game.data, gameIndex, source.data, sourceIndex)
      let kind = SAME
      if (gameInked && !sourceInked) kind = ONLY_GAME
      else if (sourceInked && !gameInked) kind = ONLY_SOURCE
      else if (distance > COLOR_THRESHOLD) kind = OTHER_COLOR
      kinds[y * width + x] = kind
      distances[y * width + x] = distance
    }
  }
  return { kinds, distances, covered }
}

/** The smallest difference of the pixel and its four neighbours: drops antialiasing lines up to 2px wide. */
function edgeFiltered(distances: Float32Array, width: number, height: number, x: number, y: number) {
  const pixel = y * width + x
  let smallest = distances[pixel]
  if (x > 0) smallest = Math.min(smallest, distances[pixel - 1])
  if (x < width - 1) smallest = Math.min(smallest, distances[pixel + 1])
  if (y > 0) smallest = Math.min(smallest, distances[pixel - width])
  if (y < height - 1) smallest = Math.min(smallest, distances[pixel + width])
  return smallest
}

function isSolid(kinds: Uint8Array, width: number, height: number, x: number, y: number) {
  if (x === 0 || y === 0 || x === width - 1 || y === height - 1) return false
  const index = y * width + x
  const kind = kinds[index]
  return kinds[index - 1] === kind && kinds[index + 1] === kind && kinds[index - width] === kind && kinds[index + width] === kind
}

export function diffImages(game: ImageData, source: ImageData, background: [number, number, number]): DiffResult {
  const width = Math.min(game.width, source.width)
  const height = Math.min(game.height, source.height)
  const { kinds, distances, covered } = classifyPixels(game, source, background, width, height)
  const output = new ImageData(width, height)
  const out = output.data
  let different = 0

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const pixel = y * width + x
      if (kinds[pixel] !== SAME && isSolid(kinds, width, height, x, y)) different++

      const distance = edgeFiltered(distances, width, height, x, y)
      const level = Math.min(HEAT_LEVELS - 1, Math.round((distance / HEAT_FULL) * (HEAT_LEVELS - 1)))
      const outIndex = pixel * 4
      out[outIndex] = HEAT[level * 3]
      out[outIndex + 1] = HEAT[level * 3 + 1]
      out[outIndex + 2] = HEAT[level * 3 + 2]
      out[outIndex + 3] = 255
    }
  }

  const mismatchRatio = covered ? different / covered : 0
  return { image: output, mismatchRatio }
}
