import type { ReactNode } from 'react'
import './SelectInputOption.css'

type SelectInputOptionProps = {
  id: string
  label: string
  preview?: ReactNode
  selected: boolean
  /** Highlighted by the pointer or the arrow keys. */
  active: boolean
  onHover: () => void
  onChoose: () => void
}

/** One choice in an open select: its preview, if any, and its label. */
export function SelectInputOption({ id, label, preview, selected, active, onHover, onChoose }: SelectInputOptionProps) {
  const className = active ? 'select-input-option active' : 'select-input-option'

  return (
    <li id={id} className={className} role="option" aria-selected={selected} onPointerMove={onHover} onClick={onChoose}>
      {preview && <span className="preview">{preview}</span>}
      {label}
    </li>
  )
}
