import type { ReactNode } from 'react'
import './SettingRow.css'

type SettingRowProps = {
  label: string
  /** Shown while the row is hovered or focused. */
  tip: string
  /** The setting has no effect with the current choices. */
  inactive?: boolean
  children: ReactNode
}

/** One setting: its name on the left, its control on the right, and a tip on hover. */
export function SettingRow({ label, tip, inactive = false, children }: SettingRowProps) {
  const className = inactive ? 'setting-row inactive' : 'setting-row'

  return (
    <div className={className}>
      <span className="label">{label}</span>
      <div className="control">{children}</div>
      <p className="tip" role="tooltip">
        {tip}
      </p>
    </div>
  )
}
