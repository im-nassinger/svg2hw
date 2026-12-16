import { describe, expect, it } from 'vitest'
import { buildLevelXml, buildVertexLoop, DEFAULT_OPTIONS, highestArtId } from './levelxml'
import { parsePath } from './pathParser'
import type { ArtSource } from './svgExtract'

const art = (d: string, rgb = 0xff0000): ArtSource => ({
  subpaths: parsePath(d).subpaths,
  fill: { rgb, alpha: 1 },
  stroke: null,
  strokeWidth: 1,
  opacity: 1,
  tag: 'path',
})

const vAttrs = (xml: string) => [...xml.matchAll(/ v(\d+)="([^"]+)"/g)].map((m) => m[2])

describe('buildVertexLoop', () => {
  it('closed square: one vertex per corner, no duplicates', () => {
    const v = buildVertexLoop(parsePath('M0 0 H10 V10 H0 Z').subpaths, false)
    expect(v.map((x) => x.p)).toEqual([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }])
  })

  it('handles are relative to their vertex; closing curve goes on v0', () => {
    const v = buildVertexLoop(parsePath('M0 0 C0 -5 10 -5 10 0 C10 5 0 5 0 0 Z').subpaths, false)
    expect(v).toHaveLength(2)
    expect(v[0].hout).toEqual({ x: 0, y: -5 })
    expect(v[1].hin).toEqual({ x: 0, y: -5 })
    expect(v[1].hout).toEqual({ x: 0, y: 5 })
    expect(v[0].hin).toEqual({ x: 0, y: 5 })
  })

  it('two subpaths are joined through bridges back to the first point', () => {
    const v = buildVertexLoop(parsePath('M0 0 H10 V10 H0 Z M3 3 H6 V6 H3 Z').subpaths, false)
    expect(v.map((x) => `${x.p.x},${x.p.y}`)).toEqual([
      '0,0', '10,0', '10,10', '0,10', '0,0', // outer + explicit return to its start (= P0)
      '3,3', '6,3', '6,6', '3,6', '3,3', //   inner + return; auto-close bridges back to v0
    ])
  })

  it('open subpath keeps its end point', () => {
    const v = buildVertexLoop(parsePath('M0 0 L10 0 L10 10').subpaths, false)
    expect(v).toHaveLength(3)
  })

  it('retrace walks an open path forward and back', () => {
    const v = buildVertexLoop(parsePath('M0 0 L10 0 L10 10').subpaths, true)
    expect(v.map((x) => `${x.p.x},${x.p.y}`)).toEqual(['0,0', '10,0', '10,10', '10,0'])
  })
})

describe('buildLevelXml', () => {
  const opts = { ...DEFAULT_OPTIONS, x: 400, y: 5200 }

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

  it('skips unfilled shapes unless outlines are on', () => {
    const line: ArtSource = { ...art('M0 0 L10 0 L10 10'), fill: null, stroke: { rgb: 255, alpha: 1 } }
    expect(buildLevelXml([line], opts).shapes).toBe(0)
    const res = buildLevelXml([line], { ...opts, strokes: 'outline' })
    expect(res.shapes).toBe(1)
    expect(res.xml).toContain('p8="-1" p9="255"')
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
