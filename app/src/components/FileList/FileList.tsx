import './FileList.css'

type FileListProps = {
  names: string[]
  selected: number
  /** Last measured difference per file name (0..1), for files already viewed. */
  mismatches: Record<string, number>
  onSelect: (index: number) => void
  onRemove: (index: number) => void
}

function formatMismatch(ratio: number | undefined) {
  if (ratio === undefined) return ''
  return `${(ratio * 100).toFixed(1)}%`
}

/** Loaded files, to flip between them quickly ([ and ] keys too). */
export function FileList({ names, selected, mismatches, onSelect, onRemove }: FileListProps) {
  return (
    <ol className="file-list">
      {names.map((name, index) => (
        <li key={name} className={index === selected ? 'active' : undefined}>
          <button type="button" className="name" onClick={() => onSelect(index)} title={name}>
            {name}
          </button>
          <span className="score">{formatMismatch(mismatches[name])}</span>
          <button type="button" className="remove" onClick={() => onRemove(index)} aria-label={`Remove ${name}`}>
            x
          </button>
        </li>
      ))}
    </ol>
  )
}
