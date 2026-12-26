import './ViewCounts.css'

type ViewCountsProps = {
  shapes: number
  vertices: number
}

function formatCount(count: number) {
  return count.toLocaleString('en-US')
}

/** How much art the level gets, at the drawing's top left. */
export function ViewCounts({ shapes, vertices }: ViewCountsProps) {
  const shapeWord = shapes === 1 ? 'shape' : 'shapes'
  const vertexWord = vertices === 1 ? 'vertex' : 'vertices'

  return (
    <p className="view-counts" onPointerDown={(event) => event.stopPropagation()}>
      <span>
        <b>{formatCount(shapes)}</b> {shapeWord}
      </span>
      <span>
        <b>{formatCount(vertices)}</b> {vertexWord}
      </span>
    </p>
  )
}
