import type { PointerEvent as ReactPointerEvent } from 'react'
import type { ScreenRect } from '../../../lib/viewTransform'
import './CompareLine.css'

type CompareLineProps = {
  /** The drawing's visible box in the viewer. */
  rect: ScreenRect
  /** x of the line in viewer pixels. */
  lineX: number
  /** Called with the new x, in viewer pixels, while the handle is dragged. */
  onMove: (lineX: number) => void
}

/** The line between the source (left) and the game render (right), with a handle to drag it. */
export function CompareLine({ rect, lineX, onMove }: CompareLineProps) {
  const onPointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return
    // The viewer pans on drag; the handle moves the line instead.
    event.stopPropagation()
    const handle = event.currentTarget
    const frame = handle.parentElement?.parentElement
    if (!frame) return

    handle.setPointerCapture(event.pointerId)
    const frameLeft = frame.getBoundingClientRect().left
    const onPointerMove = (moveEvent: PointerEvent) => {
      onMove(moveEvent.clientX - frameLeft)
    }
    const onPointerUp = () => {
      handle.removeEventListener('pointermove', onPointerMove)
      handle.removeEventListener('pointerup', onPointerUp)
      handle.removeEventListener('pointercancel', onPointerUp)
    }
    handle.addEventListener('pointermove', onPointerMove)
    handle.addEventListener('pointerup', onPointerUp)
    handle.addEventListener('pointercancel', onPointerUp)
  }

  const style = {
    left: lineX,
    top: rect.top,
    height: rect.bottom - rect.top,
  }

  return (
    <div className="compare-line" style={style}>
      <span className="line" />
      <button type="button" className="handle" aria-label="Drag to compare" onPointerDown={onPointerDown}>
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <path d="M7.5 6L3.5 10l4 4M12.5 6l4 4-4 4" />
        </svg>
      </button>
    </div>
  )
}
