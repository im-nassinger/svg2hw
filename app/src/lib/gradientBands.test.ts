import { describe, expect, it } from 'vitest'
import { colorAtOffset, toChannels, type Channels, type GradientStop } from './gradient'
import { layersFromBands, planBands, type Band, type Layer } from './gradientBands'

const stops = (...colors: [number, number, number][]): GradientStop[] =>
  colors.map(([offset, rgb, alpha]) => ({ offset, color: { rgb, alpha } }))

function bandsFor(gradientStops: GradientStop[], step: number, minWidth = 0) {
  return planBands({
    colorAt: (parameter) => colorAtOffset(gradientStops, parameter),
    from: 0,
    to: 1,
    breakpoints: gradientStops.map((stop) => stop.offset),
    step,
    minWidth,
    maxBands: 64,
  })
}

/** Composites the layers that cover `parameter` over a background, the way the game draws them. */
function composite(layers: Layer[], parameter: number, background: Channels) {
  let result = { ...background }
  for (const layer of layers) {
    const covers = parameter >= layer.start && parameter <= layer.end
    if (!covers) continue
    const color = toChannels(layer.color)
    const keep = 1 - color.alpha
    result = {
      red: color.red * color.alpha + result.red * keep,
      green: color.green * color.alpha + result.green * keep,
      blue: color.blue * color.alpha + result.blue * keep,
      alpha: 1,
    }
  }
  return result
}

function expected(band: Band, background: Channels) {
  const alpha = band.color.alpha
  return {
    red: band.color.red * alpha + background.red * (1 - alpha),
    green: band.color.green * alpha + background.green * (1 - alpha),
    blue: band.color.blue * alpha + background.blue * (1 - alpha),
  }
}

const BLACK = { red: 0, green: 0, blue: 0, alpha: 1 }
const WHITE = { red: 1, green: 1, blue: 1, alpha: 1 }

describe('planBands', () => {
  it('cuts where the color has moved one step, and the bands tile the range', () => {
    const bands = bandsFor(stops([0, 0x000000, 1], [1, 0xffffff, 1]), 12)
    expect(bands.length).toBeGreaterThanOrEqual(20)
    expect(bands.length).toBeLessThanOrEqual(23)
    expect(bands[0].start).toBe(0)
    expect(bands[bands.length - 1].end).toBe(1)
    for (let index = 1; index < bands.length; index++) expect(bands[index].start).toBe(bands[index - 1].end)
  })

  it('puts a band edge exactly on a hard color stop', () => {
    const bands = bandsFor(stops([0, 0xff0000, 1], [0.3, 0xff0000, 1], [0.3, 0x0000ff, 1], [1, 0x0000ff, 1]), 12)
    expect(bands).toHaveLength(2)
    expect(bands[0].end).toBeCloseTo(0.3, 6)
  })

  it('never makes bands thinner than the minimum width', () => {
    const bands = bandsFor(stops([0, 0x000000, 1], [1, 0xffffff, 1]), 4, 0.25)
    for (const band of bands) expect(band.end - band.start).toBeGreaterThanOrEqual(0.25 - 1e-9)
  })
})

describe('layersFromBands', () => {
  it('lets opaque bands reach halfway under the next one', () => {
    const bands = bandsFor(stops([0, 0x000000, 1], [1, 0xffffff, 1]), 64)
    const layers = layersFromBands(bands, 1)
    expect(layers).toHaveLength(bands.length)
    expect(layers[0].start).toBe(-Infinity)
    expect(layers[layers.length - 1].end).toBe(Infinity)
    const nextWidth = bands[1].end - bands[1].start
    expect(layers[0].end).toBeCloseTo(bands[0].end + nextWidth / 2, 9)
  })

  it('stacks a fade so every band matches over any background', () => {
    const bands = bandsFor(stops([0, 0xff3300, 1], [1, 0x0033ff, 0]), 12)
    const layers = layersFromBands(bands, 1)
    // Stacked from the transparent end, each layer reaching to the opaque end.
    expect(layers[0].start).toBe(-Infinity)
    expect(layers.every((layer) => layer.start === -Infinity)).toBe(true)
    for (const band of bands) {
      const middle = (band.start + band.end) / 2
      for (const background of [BLACK, WHITE]) {
        const drawn = composite(layers, middle, background)
        const target = expected(band, background)
        expect(Math.abs(drawn.red - target.red) * 255).toBeLessThan(3)
        expect(Math.abs(drawn.green - target.green) * 255).toBeLessThan(3)
        expect(Math.abs(drawn.blue - target.blue) * 255).toBeLessThan(3)
      }
    }
  })

  it('lets transparent bands of even opacity touch', () => {
    const bands = bandsFor(stops([0, 0xff0000, 0.3], [1, 0x0000ff, 0.3]), 24)
    const layers = layersFromBands(bands, 1)
    expect(layers).toHaveLength(bands.length)
    for (let index = 1; index < layers.length; index++) expect(layers[index].start).toBe(bands[index].start)
  })

  it('folds the element opacity into the layers', () => {
    const bands = bandsFor(stops([0, 0x000000, 1], [1, 0x000000, 1]), 12)
    const layers = layersFromBands(bands, 0.5)
    expect(layers).toHaveLength(1)
    expect(layers[0].color.alpha).toBeCloseTo(0.5, 9)
  })
})
