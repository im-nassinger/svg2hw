import type { StrokeMode } from '../../../lib/levelxml'

type StrokePreviewProps = {
  mode: StrokeMode
}

const OUTLINE_WIDTHS: Record<StrokeMode, number> = {
  shape: 4,
  thin: 1.2,
  ignore: 0,
}

/** A rounded square with the outline each stroke mode gives: full width, a 1 px line, or none. */
export function StrokePreview({ mode }: StrokePreviewProps) {
  const outlineWidth = OUTLINE_WIDTHS[mode]

  return (
    <svg className="stroke-preview" viewBox="0 0 28 28" aria-hidden="true">
      <rect x="6" y="7" width="16" height="14" rx="3" fill="currentColor" fillOpacity="0.2" />
      {outlineWidth > 0 && (
        <rect x="6" y="7" width="16" height="14" rx="3" fill="none" stroke="currentColor" strokeWidth={outlineWidth} />
      )}
    </svg>
  )
}
