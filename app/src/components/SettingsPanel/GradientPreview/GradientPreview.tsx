import { useId } from 'react'
import type { GradientMode } from '../../../lib/levelxml'

type GradientPreviewProps = {
  mode: GradientMode
}

const BAND_COUNT = 5
const BAND_INDEXES = Array.from({ length: BAND_COUNT }, (_, index) => index)

/** A rounded square filled the way each gradient mode fills a gradient: stripes or one color. */
export function GradientPreview({ mode }: GradientPreviewProps) {
  const clipId = useId()

  if (mode === 'average') {
    return (
      <svg className="gradient-preview" viewBox="0 0 28 28" aria-hidden="true">
        <rect x="4" y="5" width="20" height="18" rx="4" fill="currentColor" fillOpacity="0.5" />
      </svg>
    )
  }

  return (
    <svg className="gradient-preview" viewBox="0 0 28 28" aria-hidden="true">
      <clipPath id={clipId}>
        <rect x="4" y="5" width="20" height="18" rx="4" />
      </clipPath>
      <g clipPath={`url(#${clipId})`}>
        {BAND_INDEXES.map((index) => (
          <rect key={index} x={4 + index * 4} y="5" width="4" height="18" fill="currentColor" fillOpacity={0.12 + index * 0.17} />
        ))}
      </g>
    </svg>
  )
}
