import { useEffect, useRef, useState } from 'react'

export interface LoadedFile {
  name: string
  text: string
}

async function readSvgFiles(list: FileList | null | undefined): Promise<LoadedFile[]> {
  const files = Array.from(list ?? []).filter((f) => f.name.toLowerCase().endsWith('.svg') || f.type === 'image/svg+xml')
  return Promise.all(files.map(async (f) => ({ name: f.name, text: await f.text() })))
}

/** File picker for one or more SVGs. Dropping files anywhere on the page also loads them. */
export function DropZone(props: { fileName: string | null; onFiles: (files: LoadedFile[]) => void; onExample: () => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  const onFiles = useRef(props.onFiles)
  useEffect(() => {
    onFiles.current = props.onFiles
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
      readSvgFiles(e.dataTransfer?.files).then((files) => {
        if (files.length) onFiles.current(files)
      })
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
        <span className="drop-name">{props.fileName ?? 'Choose SVG files'}</span>
        <span className="drop-sub">
          {over ? 'Release to load' : props.fileName ? 'Click or drop more to add' : 'or drop them anywhere on the page'}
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
        multiple
        hidden
        onChange={(e) => {
          readSvgFiles(e.target.files).then((files) => {
            if (files.length) props.onFiles(files)
          })
          e.target.value = ''
        }}
      />
    </div>
  )
}
