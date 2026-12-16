import { useEffect, useMemo, useRef } from 'react'
import { drawShapes, parseLevelShapes } from '../lib/preview'

/** Shows the user's SVG through <img>, so any script in it never runs. */
export function SourcePreview({ svgText }: { svgText: string }) {
  const url = useMemo(() => URL.createObjectURL(new Blob([svgText], { type: 'image/svg+xml' })), [svgText])
  useEffect(() => () => URL.revokeObjectURL(url), [url])
  return <img className="preview-img" src={url} alt="Source SVG" />
}

/** Draws the generated LevelXML back, as the game should interpret it. */
export function LevelPreview({ xml }: { xml: string }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const shapes = useMemo(() => parseLevelShapes(xml), [xml])

  useEffect(() => {
    const el = canvas.current
    if (!el) return
    const bg = getComputedStyle(el).getPropertyValue('--preview-bg').trim() || '#eef1f5'
    const draw = () => drawShapes(el, shapes, bg)
    draw()
    const ro = new ResizeObserver(draw)
    ro.observe(el)
    return () => ro.disconnect()
  }, [shapes])

  return <canvas ref={canvas} className="preview-canvas" aria-label="Level preview" />
}
