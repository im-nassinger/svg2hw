import './ViewTools.css'

type ViewToolsProps = {
  /** Screen pixels per stage pixel, or null before the first fit. */
  zoom: number | null
  showHandles: boolean
  onShowHandles: (show: boolean) => void
  onFit: () => void
}

function formatZoom(zoom: number | null) {
  if (zoom === null) return ''
  const percent = zoom * 100
  if (percent >= 10) return `${Math.round(percent)}%`
  return `${percent.toPrecision(2)}%`
}

function HandlesIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="M3 15C6 5 14 5 17 15" />
      <path d="M4 6H16" strokeWidth="1.2" />
      <rect x="8" y="3.5" width="4" height="4" fill="currentColor" />
      <circle cx="4" cy="6" r="1.6" fill="currentColor" stroke="none" />
      <circle cx="16" cy="6" r="1.6" fill="currentColor" stroke="none" />
    </svg>
  )
}

function FitIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="M3 7V3H7M13 3H17V7M17 13V17H13M7 17H3V13" />
    </svg>
  )
}

/** The zoom level, the Handles toggle and Fit, at the drawing's top right. */
export function ViewTools({ zoom, showHandles, onShowHandles, onFit }: ViewToolsProps) {
  const zoomText = formatZoom(zoom)

  return (
    <div className="view-tools" onPointerDown={(event) => event.stopPropagation()} onDoubleClick={(event) => event.stopPropagation()}>
      <span className="zoom">{zoomText}</span>
      <button
        type="button"
        aria-pressed={showHandles}
        aria-label="Handles"
        title="Show vertices and handles (H)"
        onClick={() => onShowHandles(!showHandles)}
      >
        <HandlesIcon />
      </button>
      <button type="button" aria-label="Fit" title="Fit the drawing (F)" onClick={onFit}>
        <FitIcon />
      </button>
    </div>
  )
}
