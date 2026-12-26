import type { LoadedFile } from '../../files/svgFiles'
import type { BuildResult } from '../../lib/levelxml'
import { LevelViewer } from '../LevelViewer'
import './ViewerArea.css'

type ViewerAreaProps = {
  /** null before a file is loaded: the area asks for one. */
  file: LoadedFile | null
  result: BuildResult | null
  converting: boolean
  error: string | null
  warnings: string[]
}

/** The drawing, or what stands in for it: a request for a file, an error, or the first conversion running. */
export function ViewerArea({ file, result, converting, error, warnings }: ViewerAreaProps) {
  if (!file) {
    return (
      <section className="viewer-area">
        <p className="drop-ask">
          Drop an SVG
          <br />
          here
        </p>
      </section>
    )
  }

  if (error) {
    return (
      <section className="viewer-area">
        <p className="message error">{error}</p>
      </section>
    )
  }

  if (!result) {
    const waitingText = converting ? 'Converting' : ''
    return (
      <section className="viewer-area">
        <p className="message waiting" role="status">
          {waitingText}
        </p>
      </section>
    )
  }

  return (
    <section className="viewer-area with-drawing">
      <div className="stage">
        <LevelViewer
          xml={result.xml}
          svgText={file.text}
          stageTransform={result.stageTransform}
          documentKey={file.name + file.text.length}
          shapeCount={result.shapes}
          vertexCount={result.vertices}
          converting={converting}
        />
      </div>
      {warnings.length > 0 && (
        <ul className="warnings">
          {warnings.map((warning) => <li key={warning}>{warning}</li>)}
        </ul>
      )}
    </section>
  )
}
