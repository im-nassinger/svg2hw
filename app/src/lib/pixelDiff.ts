/**
 * Compares the game render with the source render.
 *
 * A pixel differs when any channel is off by more than THRESHOLD. Edges are
 * antialiased differently by Pixi and by the browser's SVG renderer, which
 * gives thin lines of differing pixels along every edge; a differing pixel
 * only counts when its four neighbours differ too, which removes lines up to
 * 2px wide and keeps real areas. The ratio is taken over the pixels either
 * image draws on, so a small drawing in a big empty view still gives a
 * meaningful number.
 */

export type DiffResult = {
  image: ImageData
  /** 0..1 */
  mismatchRatio: number
}

const THRESHOLD = 24
/** Only in the game render. */
const EXTRA_COLOR = [230, 40, 60]
/** Only in the source. */
const MISSING_COLOR = [40, 110, 240]

function channelDistance(a: Uint8ClampedArray, aIndex: number, b: ArrayLike<number>, bIndex: number) {
  const red = Math.abs(a[aIndex] - b[bIndex])
  const green = Math.abs(a[aIndex + 1] - b[bIndex + 1])
  const blue = Math.abs(a[aIndex + 2] - b[bIndex + 2])
  return Math.max(red, green, blue)
}

function differingPixels(game: ImageData, source: ImageData, width: number, height: number) {
  const differs = new Uint8Array(width * height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const gameIndex = (y * game.width + x) * 4
      const sourceIndex = (y * source.width + x) * 4
      const distance = channelDistance(game.data, gameIndex, source.data, sourceIndex)
      if (distance > THRESHOLD) differs[y * width + x] = 1
    }
  }
  return differs
}

function isSolidDifference(differs: Uint8Array, width: number, height: number, x: number, y: number) {
  if (x === 0 || y === 0 || x === width - 1 || y === height - 1) return false
  const index = y * width + x
  return differs[index - 1] === 1 && differs[index + 1] === 1 && differs[index - width] === 1 && differs[index + width] === 1
}

function paint(out: Uint8ClampedArray, index: number, color: number[], alpha = 255) {
  out[index] = color[0]
  out[index + 1] = color[1]
  out[index + 2] = color[2]
  out[index + 3] = alpha
}

export function diffImages(game: ImageData, source: ImageData, background: [number, number, number]): DiffResult {
  const width = Math.min(game.width, source.width)
  const height = Math.min(game.height, source.height)
  const differs = differingPixels(game, source, width, height)
  const output = new ImageData(width, height)
  const out = output.data
  let covered = 0
  let different = 0

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const gameIndex = (y * game.width + x) * 4
      const sourceIndex = (y * source.width + x) * 4
      const outIndex = (y * width + x) * 4
      const gameInk = channelDistance(game.data, gameIndex, background, 0)
      const sourceInk = channelDistance(source.data, sourceIndex, background, 0)
      if (gameInk > THRESHOLD || sourceInk > THRESHOLD) covered++

      const solid = differs[y * width + x] === 1 && isSolidDifference(differs, width, height, x, y)
      if (solid) {
        different++
        const color = gameInk >= sourceInk ? EXTRA_COLOR : MISSING_COLOR
        paint(out, outIndex, color)
        continue
      }

      // Everything else: a faded grey copy of the game render; edge noise slightly darker.
      const luminance = 0.3 * game.data[gameIndex] + 0.59 * game.data[gameIndex + 1] + 0.11 * game.data[gameIndex + 2]
      const fade = differs[y * width + x] === 1 ? 0.55 : 0.3
      const grey = 255 - (255 - luminance) * fade
      paint(out, outIndex, [grey, grey, grey])
    }
  }

  const mismatchRatio = covered ? different / covered : 0
  return { image: output, mismatchRatio }
}
