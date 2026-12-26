import './FileActions.css'

type FileActionsProps = {
  onChooseFile: () => void
  onExample: () => void
}

/** Where Copy sits once a file is loaded: choose one, or try the example. */
export function FileActions({ onChooseFile, onExample }: FileActionsProps) {
  return (
    <div className="file-actions">
      <button type="button" className="choose" onClick={onChooseFile}>
        Choose a file
      </button>
      <button type="button" className="example" onClick={onExample}>
        Try an example
      </button>
    </div>
  )
}
