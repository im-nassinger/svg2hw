import { useId, useState, type ReactNode } from 'react'

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="section">
      <h2 className="section-title">{title}</h2>
      {children}
    </section>
  )
}

export interface SegmentOption<T extends string> {
  value: T
  label: ReactNode
}

export function Segmented<T extends string>(props: {
  label: string
  value: T
  options: SegmentOption<T>[]
  onChange: (v: T) => void
}) {
  return (
    <div className="segmented" role="radiogroup" aria-label={props.label}>
      {props.options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={props.value === o.value}
          className={props.value === o.value ? 'seg active' : 'seg'}
          onClick={() => props.onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** Number input that lets you type freely ("0.", "-") and commits valid numbers. */
export function NumberField(props: {
  label: string
  value: number
  onChange: (v: number) => void
  step?: number
  min?: number
  integer?: boolean
  suffix?: ReactNode
}) {
  const id = useId()
  const [text, setText] = useState(String(props.value))
  // Follow outside changes (e.g. "use declared size") without clobbering partial input like "0.".
  const [seen, setSeen] = useState(props.value)
  if (props.value !== seen) {
    setSeen(props.value)
    if (Number(text) !== props.value) setText(String(props.value))
  }
  return (
    <label className="field" htmlFor={id}>
      <span className="field-label">{props.label}</span>
      <span className="field-input">
        <input
          id={id}
          inputMode="decimal"
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            const n = Number(e.target.value)
            if (e.target.value.trim() !== '' && Number.isFinite(n) && (props.min === undefined || n >= props.min)) {
              props.onChange(props.integer ? Math.trunc(n) : n)
            }
          }}
          onBlur={() => setText(String(props.value))}
        />
        {props.suffix && <span className="field-suffix">{props.suffix}</span>}
      </span>
    </label>
  )
}

export function Toggle(props: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="check">
      <input type="checkbox" checked={props.checked} onChange={(e) => props.onChange(e.target.checked)} />
      <span>
        <span className="check-label">{props.label}</span>
        {props.hint && <span className="hint">{props.hint}</span>}
      </span>
    </label>
  )
}
