import './FirstScreen.css'

type FirstScreenProps = {
  onChooseFile: () => void
  onExample: () => void
}

/** Before a file is loaded, the page only asks for one. Dropping anywhere works too. */
export function FirstScreen({ onChooseFile, onExample }: FirstScreenProps) {
  return (
    <main className="first-screen">
      <span className="wordmark">svg2hw</span>
      <div className="ask">
        <h1>
          Drop an SVG
          <br />
          <span className="faint">anywhere.</span>
        </h1>
        <p>It becomes shapes you paste straight into the Happy Wheels level editor.</p>
        <button type="button" className="choose" onClick={onChooseFile}>
          Choose a file
        </button>
        <button type="button" className="example" onClick={onExample}>
          Try an example
        </button>
      </div>
    </main>
  )
}
