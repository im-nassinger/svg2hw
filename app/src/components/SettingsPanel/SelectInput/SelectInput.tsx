import './SelectInput.css'

export type SelectOption<T extends string> = {
  value: T
  label: string
}

type SelectInputProps<T extends string> = {
  label: string
  value: T
  options: SelectOption<T>[]
  onChange: (value: T) => void
}

/** A native select drawn as plain text with a chevron, so it reads like the other values. */
export function SelectInput<T extends string>({ label, value, options, onChange }: SelectInputProps<T>) {
  const choose = (chosen: string) => {
    const option = options.find((candidate) => candidate.value === chosen)
    if (option) onChange(option.value)
  }

  return (
    <span className="select-input">
      <select aria-label={label} value={value} onChange={(event) => choose(event.target.value)}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <svg viewBox="0 0 10 10" aria-hidden="true">
        <path d="M2 3.5l3 3 3-3" />
      </svg>
    </span>
  )
}
