import './OnOffInput.css'

type OnOffInputProps = {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
}

/** A switch shown as the word On or Off. */
export function OnOffInput({ label, checked, onChange }: OnOffInputProps) {
  const word = checked ? 'On' : 'Off'

  return (
    <button
      type="button"
      role="switch"
      aria-label={label}
      aria-checked={checked}
      className="on-off-input"
      onClick={() => onChange(!checked)}
    >
      {word}
    </button>
  )
}
