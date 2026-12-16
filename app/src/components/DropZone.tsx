import { useEffect, useRef, useState } from 'react'

/** File picker. Dropping an SVG anywhere on the page also loads it. */
export function DropZone(props: { fileName: string | null; onFile: (name: string, text: string) => void; onExample: () => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  const onFile = useRef(props.onFile)
  useEffect(() => {
    onFile.current = props.onFile
  })

  useEffect(() => {
    let depth = 0
    const hasFiles = (e: DragEvent) => e.dataTransfer?.types.includes('Files') ?? false
    const enter = (e: DragEvent) => {
      if (!hasFiles(e)) return
      depth++
      setOver(true)
    }
    const leave = () => {
      depth = Math.max(0, depth - 1)
      if (depth === 0) setOver(false)
    }
    const overFn = (e: DragEvent) => {
      if (hasFiles(e)) e.preventDefault()
    }
    const drop = (e: DragEvent) => {
      if (!hasFiles(e)) return
      e.preventDefault()
      depth = 0
      setOver(false)
      const file = e.dataTransfer?.files[0]
      if (file) file.text().then((t) => onFile.current(file.name, t))
    }
    window.addEventListener('dragenter', enter)
    window.addEventListener('dragleave', leave)
    window.addEventListener('dragover', overFn)
    window.addEventListener('drop', drop)
    return () => {
      window.removeEventListener('dragenter', enter)
      window.removeEventListener('dragleave', leave)
      window.removeEventListener('dragover', overFn)
      window.removeEventListener('drop', drop)
    }
  }, [])

  return (
    <div className="drop">
      <button type="button" className={over ? 'drop-main over' : 'drop-main'} onClick={() => input.current?.click()}>
        <span className="drop-name">{props.fileName ?? 'Choose an SVG file'}</span>
        <span className="drop-sub">
          {over ? 'Release to load' : props.fileName ? 'Click or drop another to replace' : 'or drop it anywhere on the page'}
        </span>
      </button>
      {!props.fileName && (
        <button type="button" className="link" onClick={props.onExample}>
          Load the example
        </button>
      )}
      <input
        ref={input}
        type="file"
        accept=".svg,image/svg+xml"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) file.text().then((t) => props.onFile(file.name, t))
          e.target.value = ''
        }}
      />
    </div>
  )
}
