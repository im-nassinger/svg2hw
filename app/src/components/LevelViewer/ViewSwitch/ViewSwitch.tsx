import type { CSSProperties } from 'react'
import type { ViewerMode } from '../useViewerScene'
import './ViewSwitch.css'

type ViewSwitchProps = {
  mode: ViewerMode
  onMode: (mode: ViewerMode) => void
  /** 0..1, or null before the first comparison */
  mismatch: number | null
  /** Where it sits: bottom center of the drawing. */
  style: CSSProperties
}

const MODES: { value: ViewerMode; label: string }[] = [
  { value: 'compare', label: 'Compare' },
  { value: 'game', label: 'Game' },
  { value: 'diff', label: 'Diff' },
]

function formatMismatch(mismatch: number | null) {
  if (mismatch === null) return ''
  const percent = mismatch * 100
  if (percent < 0.1) return '< 0.1%'
  return `${percent.toFixed(1)}%`
}

/** Compare, Game or Diff. The Diff tab says how much of the drawing differs. */
export function ViewSwitch({ mode, onMode, mismatch, style }: ViewSwitchProps) {
  const mismatchText = formatMismatch(mismatch)

  return (
    <div className="view-switch" role="radiogroup" aria-label="View" style={style}>
      {MODES.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={mode === option.value}
          onClick={() => onMode(option.value)}
          onPointerDown={(event) => event.stopPropagation()}
        >
          {option.label}
          {option.value === 'diff' && <span className="amount">{mismatchText}</span>}
        </button>
      ))}
    </div>
  )
}
