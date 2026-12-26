import { Segmented, Toggle } from '../../controls'
import type { ViewerMode } from '../useViewerScene'
import './ViewerToolbar.css'

type ViewerToolbarProps = {
  mode: ViewerMode
  onMode: (mode: ViewerMode) => void
  showHandles: boolean
  onShowHandles: (show: boolean) => void
  onFit: () => void
  /** 0..1, or null before the first comparison */
  mismatch: number | null
  zoom: number | null
}

const MODES: { value: ViewerMode; label: string }[] = [
  { value: 'game', label: 'Game' },
  { value: 'source', label: 'Source' },
  { value: 'diff', label: 'Diff' },
]

function formatMismatch(mismatch: number | null) {
  if (mismatch === null) return '...'
  const percent = mismatch * 100
  if (percent < 0.1) return '< 0.1% differs'
  return `${percent.toFixed(1)}% differs`
}

function formatZoom(zoom: number | null) {
  if (zoom === null) return ''
  const percent = zoom * 100
  if (percent >= 10) return `${Math.round(percent)}%`
  return `${percent.toPrecision(2)}%`
}

export function ViewerToolbar(props: ViewerToolbarProps) {
  const mismatchText = formatMismatch(props.mismatch)
  const zoomText = formatZoom(props.zoom)
  const legend = props.mode === 'diff' ? 'red: only in game, blue: missing in game, amber: other color' : null

  return (
    <div className="viewer-toolbar">
      <div className="modes">
        <Segmented label="View" value={props.mode} options={MODES} onChange={props.onMode} />
      </div>
      <Toggle label="Handles" checked={props.showHandles} onChange={props.onShowHandles} />
      <button type="button" className="link small" onClick={props.onFit}>
        Fit
      </button>
      <span className="readout">
        {zoomText} · {mismatchText}
      </span>
      {legend && <span className="legend">{legend}</span>}
    </div>
  )
}
