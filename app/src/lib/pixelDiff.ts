/**
 * Compares the game render with the source render.
 *
 * Shape and color are judged apart, so a color difference over the whole
 * drawing can't hide a shape error:
 *  - a pixel inked in only one image is a shape difference (red: only in game,
 *    blue: missing in game);
 *  - a pixel inked in both but in different colors is a color difference
 *    (amber).
 * "Inked" means off the backdrop by more than THRESHOLD in some channel.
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

const THRESHOLD = 24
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

function classifyPixels(game: ImageData, source: ImageData, background: number[], width: number, height: number) {
  const kinds = new Uint8Array(width * height)
  let covered = 0
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const gameIndex = (y * game.width + x) * 4
      const sourceIndex = (y * source.width + x) * 4
      const gameInked = channelDistance(game.data, gameIndex, background, 0) > THRESHOLD
      const sourceInked = channelDistance(source.data, sourceIndex, background, 0) > THRESHOLD
      if (gameInked || sourceInked) covered++

      let kind = SAME
      if (gameInked && !sourceInked) kind = ONLY_GAME
      else if (sourceInked && !gameInked) kind = ONLY_SOURCE
      else if (channelDistance(game.data, gameIndex, source.data, sourceIndex) > THRESHOLD) kind = OTHER_COLOR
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
