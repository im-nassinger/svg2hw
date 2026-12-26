// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { extractSvg as extract } from './svgExtract'

// happy-dom's getComputedStyle ignores SVG presentation attributes (fill="…"),
// so tests use the manual resolver; browsers use the computed cascade.
const extractSvg = (text: string) => extract(text, { computedStyles: false })

const svg = (body: string, attrs = '') => `<svg xmlns="http://www.w3.org/2000/svg" ${attrs}>${body}</svg>`

describe('extractSvg', () => {
  it('bakes nested transforms into coordinates', () => {
    const { items } = extractSvg(
      svg('<g transform="translate(10 20)"><rect x="0" y="0" width="5" height="5" transform="scale(2)" fill="#00ff00"/></g>'),
    )
    expect(items).toHaveLength(1)
    const segs = items[0].subpaths[0].segs
    expect(segs[0].p0).toEqual({ x: 10, y: 20 })
    expect(segs[1].p0).toEqual({ x: 20, y: 20 })
    expect(items[0].fill).toEqual({ rgb: 0x00ff00, alpha: 1 })
  })

  it('inherits fill from groups (traced SVG style) and multiplies opacity', () => {
    const { items } = extractSvg(
      svg('<g fill="#070807" opacity="0.5"><path d="M0 0H1V1Z" fill-opacity="0.5"/><path d="M2 2H3V3Z" style="fill:#fff"/></g>'),
    )
    expect(items.map((i) => i.fill?.rgb)).toEqual([0x070807, 0xffffff])
    expect(items[0].fill?.alpha).toBe(0.5)
    expect(items[0].opacity).toBe(0.5)
  })

  it('skips fill="none", hidden elements and defs', () => {
    const { items } = extractSvg(
      svg('<defs><path id="p" d="M0 0H1V1Z"/></defs><path d="M0 0H1V1Z" fill="none"/><path d="M0 0H1V1Z" display="none"/>'),
    )
    expect(items).toHaveLength(0)
  })

  it('resolves <use> with x/y offset', () => {
    const { items } = extractSvg(
      svg('<defs><rect id="r" width="2" height="2"/></defs><use href="#r" x="5" y="6" fill="red"/>'),
    )
    expect(items).toHaveLength(1)
    expect(items[0].subpaths[0].segs[0].p0).toEqual({ x: 5, y: 6 })
    expect(items[0].fill?.rgb).toBe(0xff0000)
  })

  it('keeps a gradient fill and its stop average', () => {
    const { items } = extractSvg(
      svg('<defs><linearGradient id="g"><stop offset="0" stop-color="#000000"/><stop offset="1" stop-color="#ffffff"/></linearGradient></defs><rect width="4" height="4" fill="url(#g)"/>'),
    )
    expect(items[0].fill?.rgb).toBe(0x808080)
    const gradient = items[0].fillGradient
    expect(gradient?.geometry).toEqual({ kind: 'linear', start: { x: 0, y: 0 }, end: { x: 1, y: 0 } })
    // objectBoundingBox units: gradient space (0..1) maps onto the 4 x 4 rect.
    expect(gradient?.transform).toEqual([4, 0, 0, 4, 0, 0])
  })

  it('inherits gradient attributes and stops through href', () => {
    const { items } = extractSvg(
      svg(
        '<defs><linearGradient id="a" x2="0" y2="1"><stop offset="0" stop-color="red"/><stop offset="1" stop-color="blue" stop-opacity="0.5"/></linearGradient>' +
          '<linearGradient id="b" href="#a" gradientUnits="userSpaceOnUse" x1="10"/></defs>' +
          '<rect width="4" height="4" fill="url(#b)" fill-opacity="0.5" transform="translate(1 2)"/>',
      ),
    )
    const gradient = items[0].fillGradient
    expect(gradient?.geometry).toEqual({ kind: 'linear', start: { x: 10, y: 0 }, end: { x: 0, y: 1 } })
    expect(gradient?.transform).toEqual([1, 0, 0, 1, 1, 2])
    expect(gradient?.stops.map((stop) => stop.color.alpha)).toEqual([0.5, 0.25])
  })

  it('turns a one-shape gradient mask into a clip and an opacity gradient', () => {
    const { items } = extractSvg(
      svg(
        '<mask id="m"><linearGradient id="g" x1="0" x2="10" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>' +
          '<rect x="0" y="0" width="10" height="5" fill="url(#g)"/></mask>' +
          '<path d="M0 0H20V20H0Z" fill="#ff0000" mask="url(#m)"/>',
      ),
    )
    expect(items).toHaveLength(1)
    expect(items[0].clip?.subpaths).toHaveLength(1)
    const stops = items[0].fillGradient?.stops ?? []
    expect(stops.map((stop) => stop.color.rgb)).toEqual([0xff0000, 0xff0000])
    expect(stops.map((stop) => stop.color.alpha)).toEqual([1, 0])
    expect(items[0].fill?.alpha).toBe(0.5)
  })

  it('converts basic shapes and reports unsupported ones', () => {
    const { items, warnings } = extractSvg(
      svg('<circle cx="5" cy="5" r="5"/><ellipse cx="0" cy="0" rx="2" ry="1"/><polygon points="0,0 4,0 2,3"/><text>hi</text>'),
    )
    expect(items).toHaveLength(3)
    expect(items[0].subpaths[0].segs).toHaveLength(4)
    expect(warnings.join(' ')).toMatch(/text/)
  })

  it('reads root size and viewBox', () => {
    const r = extractSvg(svg('<path d="M0 0H1V1Z"/>', 'width="446px" height="457px" viewBox="0 0 4460 4570"'))
    expect(r.declaredSize).toEqual({ width: 446, height: 457 })
    expect(r.viewBox).toEqual({ x: 0, y: 0, width: 4460, height: 4570 })
  })

  it('rejects non-SVG input', () => {
    expect(() => extractSvg('<html></html>')).toThrow()
  })
})

describe('extractSvg warnings', () => {
  it('reports embedded images even though they are removed before the walk', () => {
    const { warnings } = extractSvg(svg('<image href="data:image/png;base64,AAAA" width="5" height="5"/><path d="M0 0H1V1Z"/>'))
    expect(warnings).toContain('Ignored embedded images')
  })

  it('reads fill-rule and stroke style', () => {
    const { items } = extractSvg(
      svg('<path d="M0 0H10" fill-rule="evenodd" stroke="#f00" stroke-width="4" stroke-linecap="round" stroke-linejoin="bevel" stroke-dasharray="1 2 3"/>'),
    )
    expect(items[0].fillRule).toBe('evenodd')
    expect(items[0].stroke).toMatchObject({ width: 4, cap: 'round', join: 'bevel', dashes: [1, 2, 3, 1, 2, 3] })
  })
})
