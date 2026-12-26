/**
 * Plans how a gradient is drawn as flat-colored layers, without geometry.
 *
 * Bands: the gradient parameter range over the shape is cut where the color
 * has moved `step` (0..255 on any channel, alpha included), so each band's
 * flat color is within step / 2 of the gradient everywhere in it. Bands are
 * never thinner than `minWidth`.
 *
 * Layers: what is drawn for the bands, in drawing order, each covering a
 * range of the parameter:
 *  - opaque bands each reach halfway under the next one, which is drawn on
 *    top: touching edges would let the background show through their
 *    antialiased pixels as thin lines;
 *  - a fade (opacity changing along the gradient) is drawn as stacked layers,
 *    from the transparent end, each covering everything from its band to the
 *    opaque end. Their colors and opacities are solved so the stack matches
 *    every band over any background, and there are no edges between layers
 *    to leak through;
 *  - transparent bands of nearly even opacity simply touch, where the leak
 *    (at most alpha squared / 4) can't be seen.
 */
import type { Rgba } from './color'
import { fromChannels, type Channels } from './gradient'

export type Band = {
  start: number
  end: number
  color: Channels
}

/** start = -Infinity or end = Infinity: the layer has no edge on that side. */
export type Layer = {
  start: number
  end: number
  /** Alpha is the shape's opacity. */
  color: Rgba
}

export type BandRequest = {
  colorAt: (parameter: number) => Channels
  /** Parameter range over the shape. */
  from: number
  to: number
  /** Parameters where the color may jump (stop offsets), so a band edge can sit exactly there. */
  breakpoints: number[]
  step: number
  minWidth: number
  maxBands: number
}

const UNIFORM_SAMPLES = 256
const OPAQUE = 0.995
const SAME_ALPHA = 0.005
/** A run whose opacity changes less than this is drawn as touching bands, not stacked. */
const FADE_RANGE = 0.15
const OPACITY_STEPS = 100

type Sample = {
  parameter: number
  color: Channels
}

type Range = {
  low: Channels
  high: Channels
}

const CHANNELS = ['red', 'green', 'blue', 'alpha'] as const

function rangeOf(color: Channels): Range {
  return { low: { ...color }, high: { ...color } }
}

function widen(range: Range, color: Channels): Range {
  const low = { ...range.low }
  const high = { ...range.high }
  for (const channel of CHANNELS) {
    low[channel] = Math.min(low[channel], color[channel])
    high[channel] = Math.max(high[channel], color[channel])
  }
  return { low, high }
}

function joinRanges(first: Range, second: Range): Range {
  const withLow = widen(first, second.low)
  return widen(withLow, second.high)
}

function widestChannel(range: Range) {
  let widest = 0
  for (const channel of CHANNELS) widest = Math.max(widest, range.high[channel] - range.low[channel])
  return widest * 255
}

function middleOf(range: Range): Channels {
  return {
    red: (range.low.red + range.high.red) / 2,
    green: (range.low.green + range.high.green) / 2,
    blue: (range.low.blue + range.high.blue) / 2,
    alpha: (range.low.alpha + range.high.alpha) / 2,
  }
}

function samplesOf(request: BandRequest): Sample[] {
  const span = request.to - request.from
  const parameters: number[] = []
  for (let index = 0; index <= UNIFORM_SAMPLES; index++) {
    parameters.push(request.from + (span * index) / UNIFORM_SAMPLES)
  }
  const nudge = span * 1e-6
  for (const breakpoint of request.breakpoints) {
    const inside = breakpoint > request.from && breakpoint < request.to
    if (!inside) continue
    parameters.push(breakpoint - nudge, breakpoint + nudge)
  }
  parameters.sort((a, b) => a - b)
  return parameters.map((parameter) => ({ parameter, color: request.colorAt(parameter) }))
}

type RangedBand = {
  start: number
  end: number
  range: Range
}

function greedyBands(samples: Sample[], request: BandRequest, step: number): RangedBand[] {
  const bands: RangedBand[] = []
  let first = 0
  let start = request.from
  while (first < samples.length) {
    let range = rangeOf(samples[first].color)
    let last = first
    while (last + 1 < samples.length) {
      const widened = widen(range, samples[last + 1].color)
      if (widestChannel(widened) > step) break
      range = widened
      last++
    }
    const next = samples[last + 1]
    let end = request.to
    if (next) end = (samples[last].parameter + next.parameter) / 2
    bands.push({ start, end, range })
    start = end
    first = last + 1
  }
  return bands
}

/** Merges each band thinner than minWidth into its thinner neighbour. */
function mergeThinBands(bands: RangedBand[], minWidth: number) {
  const merged = [...bands]
  for (;;) {
    let thinnest = -1
    for (let index = 0; index < merged.length; index++) {
      const width = merged[index].end - merged[index].start
      if (width >= minWidth) continue
      if (thinnest < 0 || width < merged[thinnest].end - merged[thinnest].start) thinnest = index
    }
    if (thinnest < 0 || merged.length < 2) return merged

    const before = merged[thinnest - 1]
    const after = merged[thinnest + 1]
    let neighbour = thinnest + 1
    if (!after) neighbour = thinnest - 1
    else if (before && before.end - before.start < after.end - after.start) neighbour = thinnest - 1

    const low = Math.min(thinnest, neighbour)
    const lowBand = merged[low]
    const highBand = merged[low + 1]
    const joined = {
      start: lowBand.start,
      end: highBand.end,
      range: joinRanges(lowBand.range, highBand.range),
    }
    merged.splice(low, 2, joined)
  }
}

export function planBands(request: BandRequest): Band[] {
  const span = request.to - request.from
  const samples = samplesOf(request)
  if (!(span > 0)) {
    return [{ start: request.from, end: request.to, color: samples[0].color }]
  }

  let step = Math.max(1, request.step)
  for (;;) {
    const greedy = greedyBands(samples, request, step)
    const bands = mergeThinBands(greedy, request.minWidth)
    if (bands.length <= request.maxBands) {
      return bands.map((band) => ({ start: band.start, end: band.end, color: middleOf(band.range) }))
    }
    step *= 1.5
  }
}

type RunKind = 'opaque' | 'fade' | 'even'

type Run = {
  bands: Band[]
  kind: RunKind
}

function alphaOf(band: Band, opacity: number) {
  return band.color.alpha * opacity
}

/** Splits the bands where their opacity stops rising or falling. */
function monotoneRuns(bands: Band[], opacity: number): Band[][] {
  const runs: Band[][] = [[bands[0]]]
  let direction = 0
  for (let index = 1; index < bands.length; index++) {
    const change = alphaOf(bands[index], opacity) - alphaOf(bands[index - 1], opacity)
    const current = runs[runs.length - 1]
    if (Math.abs(change) <= SAME_ALPHA) {
      current.push(bands[index])
      continue
    }
    const sign = Math.sign(change)
    if (direction === 0 || sign === direction) {
      direction = sign
      current.push(bands[index])
      continue
    }
    runs.push([bands[index]])
    direction = 0
  }
  return runs
}

function classify(bands: Band[], opacity: number): RunKind {
  const alphas = bands.map((band) => alphaOf(band, opacity))
  const allOpaque = alphas.every((alpha) => alpha >= OPAQUE)
  if (allOpaque) return 'opaque'
  const lowest = Math.min(...alphas)
  const highest = Math.max(...alphas)
  if (highest - lowest >= FADE_RANGE) return 'fade'
  return 'even'
}

function withAlpha(color: Channels, alpha: number): Rgba {
  return fromChannels({ ...color, alpha })
}

function opaqueLayers(bands: Band[], opacity: number): Layer[] {
  return bands.map((band, index) => {
    const next = bands[index + 1]
    let overlap = 0
    if (next) overlap = (next.end - next.start) / 2
    return { start: band.start, end: band.end + overlap, color: withAlpha(band.color, alphaOf(band, opacity)) }
  })
}

function evenLayers(bands: Band[], opacity: number): Layer[] {
  return bands.map((band) => ({ start: band.start, end: band.end, color: withAlpha(band.color, alphaOf(band, opacity)) }))
}

/**
 * Stacked layers for a fade. Each layer's opacity and color are rounded the
 * way the game stores them (whole percent, 8-bit channels) before the next
 * layer is solved, so rounding errors don't add up.
 */
function fadeLayers(bands: Band[], opacity: number): Layer[] {
  const firstAlpha = alphaOf(bands[0], opacity)
  const lastAlpha = alphaOf(bands[bands.length - 1], opacity)
  const rising = lastAlpha >= firstAlpha
  const runStart = bands[0].start
  const runEnd = bands[bands.length - 1].end
  let ordered = bands
  if (!rising) ordered = [...bands].reverse()

  const layers: Layer[] = []
  let stackAlpha = 0
  let stackPremultiplied = { red: 0, green: 0, blue: 0 }
  for (const band of ordered) {
    const targetAlpha = alphaOf(band, opacity)
    let layerAlpha = 1
    if (stackAlpha < OPAQUE) layerAlpha = (targetAlpha - stackAlpha) / (1 - stackAlpha)
    layerAlpha = Math.max(0, Math.min(1, layerAlpha))
    layerAlpha = Math.round(layerAlpha * OPACITY_STEPS) / OPACITY_STEPS
    if (layerAlpha <= 0) continue

    const keep = 1 - layerAlpha
    const solve = (target: number, below: number) => (target * targetAlpha - keep * below) / layerAlpha
    const solved = {
      red: solve(band.color.red, stackPremultiplied.red),
      green: solve(band.color.green, stackPremultiplied.green),
      blue: solve(band.color.blue, stackPremultiplied.blue),
      alpha: layerAlpha,
    }
    const color = fromChannels(solved)

    const drawn = {
      red: ((color.rgb >> 16) & 255) / 255,
      green: ((color.rgb >> 8) & 255) / 255,
      blue: (color.rgb & 255) / 255,
    }
    stackPremultiplied = {
      red: layerAlpha * drawn.red + keep * stackPremultiplied.red,
      green: layerAlpha * drawn.green + keep * stackPremultiplied.green,
      blue: layerAlpha * drawn.blue + keep * stackPremultiplied.blue,
    }
    stackAlpha = layerAlpha + keep * stackAlpha

    if (rising) layers.push({ start: band.start, end: runEnd, color })
    else layers.push({ start: runStart, end: band.end, color })
  }
  return layers
}

function openEnds(layer: Layer, from: number, to: number): Layer {
  let start = layer.start
  let end = layer.end
  if (start <= from) start = -Infinity
  if (end >= to) end = Infinity
  return { ...layer, start, end }
}

/** Bands -> layers in drawing order. `opacity` is the element's own opacity. */
export function layersFromBands(bands: Band[], opacity: number): Layer[] {
  if (!bands.length) return []
  const from = bands[0].start
  const to = bands[bands.length - 1].end

  const runs: Run[] = monotoneRuns(bands, opacity).map((run) => ({ bands: run, kind: classify(run, opacity) }))
  const layers: Layer[] = []
  for (const run of runs) {
    if (run.kind === 'opaque') layers.push(...opaqueLayers(run.bands, opacity))
    else if (run.kind === 'fade') layers.push(...fadeLayers(run.bands, opacity))
    else layers.push(...evenLayers(run.bands, opacity))
  }
  const visible = layers.filter((layer) => layer.color.alpha >= 0.005)
  return visible.map((layer) => openEnds(layer, from, to))
}
