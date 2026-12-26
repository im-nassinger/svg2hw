import type { GradientMode } from '../../../lib/levelxml'
import './GradientChoice.css'

type GradientChoiceProps = {
  value: GradientMode
  onChange: (value: GradientMode) => void
}

const BAND_COUNT = 5
const BAND_INDEXES = Array.from({ length: BAND_COUNT }, (_, index) => index)

function BandsIcon() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true">
      <clipPath id="gradient-choice-clip">
        <rect x="4" y="5" width="20" height="18" rx="4" />
      </clipPath>
      <g clipPath="url(#gradient-choice-clip)">
        {BAND_INDEXES.map((index) => (
          <rect key={index} x={4 + index * 4} y="5" width="4" height="18" fill="currentColor" fillOpacity={0.12 + index * 0.17} />
        ))}
      </g>
    </svg>
  )
}

function FlatIcon() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true">
      <rect x="4" y="5" width="20" height="18" rx="4" fill="currentColor" fillOpacity="0.5" />
    </svg>
  )
}

/** Bands or one flat color, shown as two small icons. */
export function GradientChoice({ value, onChange }: GradientChoiceProps) {
  return (
    <div className="gradient-choice" role="radiogroup" aria-label="Gradients">
      <button type="button" role="radio" aria-checked={value === 'bands'} aria-label="Bands" onClick={() => onChange('bands')}>
        <BandsIcon />
      </button>
      <button type="button" role="radio" aria-checked={value === 'average'} aria-label="One color" onClick={() => onChange('average')}>
        <FlatIcon />
      </button>
    </div>
  )
}
