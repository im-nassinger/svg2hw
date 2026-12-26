import { useState, type ClipboardEvent } from 'react'
import './NumberInput.css'

type NumberInputProps = {
  label: string
  /** null while the value is not known yet. */
  value: number | null
  onChange: (value: number) => void
  min?: number
  max?: number
  integer?: boolean
  unit?: string
  /** Turns pasted text into a value, for pastes that are not a plain number. */
  readPaste?: (text: string) => number | null
}

function formatValue(value: number | null) {
  if (value === null) return ''
  return String(value)
}

/** A borderless number field that lets you type freely ("0.", "-") and commits valid numbers. */
export function NumberInput({ label, value, onChange, min, max, integer = false, unit, readPaste }: NumberInputProps) {
  const [text, setText] = useState(formatValue(value))
  // Follow outside changes without clobbering partial input like "0.".
  const [seenValue, setSeenValue] = useState(value)
  if (value !== seenValue) {
    setSeenValue(value)
    if (Number(text) !== value) setText(formatValue(value))
  }

  const commit = (typed: string) => {
    setText(typed)
    const number = Number(typed)
    const isNumber = typed.trim() !== '' && Number.isFinite(number)
    if (!isNumber) return
    if (min !== undefined && number < min) return

    let clamped = number
    if (max !== undefined) clamped = Math.min(max, clamped)
    if (integer) clamped = Math.trunc(clamped)
    onChange(clamped)
  }

  const onPaste = (event: ClipboardEvent<HTMLInputElement>) => {
    if (!readPaste) return
    const pasted = event.clipboardData.getData('text')
    const read = readPaste(pasted)
    if (read === null) return

    event.preventDefault()
    setText(String(read))
    onChange(read)
  }

  return (
    <span className="number-input">
      <input
        aria-label={label}
        inputMode="decimal"
        value={text}
        placeholder="..."
        disabled={value === null}
        onChange={(event) => commit(event.target.value)}
        onPaste={onPaste}
        onFocus={(event) => event.target.select()}
        onBlur={() => setText(formatValue(value))}
      />
      {unit && <span className="unit">{unit}</span>}
    </span>
  )
}
