import { describe, expect, it } from 'vitest'
import { buildLevelXml, buildOpenLine, DEFAULT_OPTIONS, highestArtId } from './levelxml'
import { IDENTITY } from './geom'
import { parsePath } from './pathParser'
import type { ArtSource, StrokeStyle } from './svgExtract'

const art = (d: string, rgb = 0xff0000): ArtSource => ({
  subpaths: parsePath(d).subpaths,
  fill: { rgb, alpha: 1 },
  fillGradient: null,
  clip: null,
  stroke: null,
  opacity: 1,
  tag: 'path',
})

const strokeOf = (d: string, overrides: Partial<StrokeStyle> = {}): StrokeStyle => ({
  paint: { rgb: 255, alpha: 1 },
  width: 1,
  cap: 'butt',
  join: 'miter',
  miterLimit: 4,
  dashes: [],
  dashOffset: 0,
  localSubpaths: parsePath(d).subpaths,
  transform: IDENTITY,
  ...overrides,
})

const vAttrs = (xml: string) => [...xml.matchAll(/ v(\d+)="([^"]+)"/g)].map((m) => m[2])

describe('buildOpenLine', () => {
  const points = (d: string) => buildOpenLine(parsePath(d).subpaths[0]).map((x) => `${x.p.x},${x.p.y}`)

  it('keeps an open path as is', () => {
    expect(points('M0 0 L10 0 L10 10')).toEqual(['0,0', '10,0', '10,10'])
  })

  it('repeats the start vertex for a closed path, since open art draws no closing edge', () => {
    expect(points('M0 0 L10 0 L10 10 Z')).toEqual(['0,0', '10,0', '10,10', '0,0'])
  })
})

describe('buildLevelXml', () => {
  const opts = { ...DEFAULT_OPTIONS, x: 400, y: 5200, mergeColors: false }

  it('centered: p0/p1 = shape bbox center, vertices around 0', () => {
    const { xml } = buildLevelXml([art('M0 0 H10 V20 H0 Z'), art('M100 100 H110 V110 H100 Z')], opts)
    const sh = xml.split('\n').filter((l) => l.startsWith('<sh'))
    expect(sh[0]).toContain('p0="405" p1="5210" p2="10" p3="20"')
    expect(vAttrs(sh[0])).toEqual(['-5_-10', '5_-10', '5_10', '-5_10'])
    expect(sh[1]).toContain('p0="505" p1="5305" p2="10" p3="10"')
    expect(sh[0]).toContain('p8="16711680" p9="-1" p10="100" p11="1"')
    expect(sh[0]).toMatch(/<v f="t" id="1" n="4"/)
    expect(sh[1]).toMatch(/id="2"/)
  })

  it('shared: every shape uses the frame center and frame size, with padding spikes', () => {
    const { xml } = buildLevelXml([art('M0 0 H10 V20 H0 Z'), art('M100 100 H110 V110 H100 Z')], { ...opts, placement: 'shared' })
    const sh = xml.split('\n').filter((l) => l.startsWith('<sh'))
    for (const l of sh) expect(l).toContain('p0="455" p1="5255" p2="110" p3="110"')
    const v = vAttrs(sh[0])
    expect(v.slice(-4)).toEqual(['-55_-55', '55_55', '-55_-55', '-55_-55'])
    expect(sh[0]).toMatch(/n="8"/)
  })

  it('n always equals the number of vertices written', () => {
    const { xml } = buildLevelXml([art('M0 0 C0 -5 10 -5 10 0 C10 5 0 5 0 0 Z M2 0 H4 V1 Z')], opts)
    const line = xml.split('\n').find((l) => l.startsWith('<sh'))!
    const n = Number(/n="(\d+)"/.exec(line)![1])
    expect(vAttrs(line)).toHaveLength(n)
    expect(vAttrs(line).map((_, i) => i)).toEqual([...Array(n).keys()])
  })

  it('scale, id offset, group wrapper and decimals', () => {
    const { xml } = buildLevelXml([art('M0 0 H1.234 V1 H0 Z')], { ...opts, scale: 2, idOffset: 41, decimals: 1 })
    expect(xml).toContain('id="42"')
    expect(xml).toContain('p2="2.5"')
    expect(xml).toMatch(/^<levelXML>\n<info [^>]*e="1"\/>\n<groups>\n<g /)
    const loose = buildLevelXml([art('M0 0 H1 V1 Z')], { ...opts, group: false }).xml
    expect(loose).toContain('<shapes>')
    expect(loose).not.toContain('<g ')
  })

  it('ignores strokes when asked', () => {
    const line: ArtSource = { ...art('M0 0 L10 0 L10 10'), fill: null, stroke: strokeOf('M0 0 L10 0 L10 10') }
    expect(buildLevelXml([line], { ...opts, strokes: 'ignore' }).shapes).toBe(0)
  })

  it('thin strokes become open lines (f="f") drawn with the outline color', () => {
    const line: ArtSource = { ...art('M0 0 L10 0 L10 10'), fill: null, stroke: strokeOf('M0 0 L10 0 L10 10') }
    const res = buildLevelXml([line], { ...opts, strokes: 'thin' })
    expect(res.shapes).toBe(1)
    expect(res.xml).toContain('p8="-1" p9="255"')
    expect(res.xml).toContain('<v f="f"')
    expect(vAttrs(res.xml)).toHaveLength(3)
  })

  it('full-width strokes are drawn after the fill as filled art', () => {
    const shape: ArtSource = { ...art('M0 0 L10 0'), stroke: strokeOf('M0 0 L10 0', { width: 2 }) }
    const res = buildLevelXml([shape], { ...opts, strokes: 'shape' })
    // The fill (a degenerate line) is dropped, the stroke is a 10 x 2 box.
    expect(res.shapes).toBe(1)
    expect(res.xml).toContain('p2="10" p3="2"')
    expect(res.xml).toContain('p8="255" p9="-1"')
  })

  it('opacity combines element opacity and paint alpha', () => {
    const a = { ...art('M0 0 H1 V1 Z'), opacity: 0.5, fill: { rgb: 0, alpha: 0.5 } }
    expect(buildLevelXml([a], opts).xml).toContain('p10="25"')
  })
})

describe('highestArtId', () => {
  it('finds the highest id', () => {
    expect(highestArtId('<v f="t" id="7" n="3"/><v f="t" id="102" n="3"/>')).toBe(102)
  })
})
