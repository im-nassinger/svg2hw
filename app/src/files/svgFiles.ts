import { useEffect, useRef, useState } from 'react'

export type LoadedFile = {
  name: string
  text: string
}

function isSvg(file: File) {
  const hasSvgName = file.name.toLowerCase().endsWith('.svg')
  return hasSvgName || file.type === 'image/svg+xml'
}

/** The first SVG in the list, read as text. */
export async function readFirstSvg(list: FileList | null | undefined): Promise<LoadedFile | null> {
  const files = Array.from(list ?? [])
  const svg = files.find(isSvg)
  if (!svg) return null

  const text = await svg.text()
  return { name: svg.name, text }
}

/** Opens the browser's file picker for one SVG. */
export function pickSvgFile(onFile: (file: LoadedFile) => void) {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = '.svg,image/svg+xml'
  input.addEventListener('change', async () => {
    const file = await readFirstSvg(input.files)
    if (file) onFile(file)
  })
  input.click()
}

function hasFiles(event: DragEvent) {
  return event.dataTransfer?.types.includes('Files') ?? false
}

/**
 * Dropping an SVG anywhere on the page loads it. Returns whether files are
 * being dragged over the page, to show that a drop will work.
 */
export function useSvgDrop(onFile: (file: LoadedFile) => void) {
  const [dragging, setDragging] = useState(false)
  const latestOnFile = useRef(onFile)

  useEffect(() => {
    latestOnFile.current = onFile
  })

  useEffect(() => {
    // dragenter and dragleave fire for every child element, so count them.
    let depth = 0

    const onEnter = (event: DragEvent) => {
      if (!hasFiles(event)) return
      depth++
      setDragging(true)
    }
    const onLeave = () => {
      depth = Math.max(0, depth - 1)
      if (depth === 0) setDragging(false)
    }
    const onOver = (event: DragEvent) => {
      if (hasFiles(event)) event.preventDefault()
    }
    const onDrop = async (event: DragEvent) => {
      if (!hasFiles(event)) return
      event.preventDefault()
      depth = 0
      setDragging(false)

      const file = await readFirstSvg(event.dataTransfer?.files)
      if (file) latestOnFile.current(file)
    }

    window.addEventListener('dragenter', onEnter)
    window.addEventListener('dragleave', onLeave)
    window.addEventListener('dragover', onOver)
    window.addEventListener('drop', onDrop)
    return () => {
      window.removeEventListener('dragenter', onEnter)
      window.removeEventListener('dragleave', onLeave)
      window.removeEventListener('dragover', onOver)
      window.removeEventListener('drop', onDrop)
    }
  }, [])

  return dragging
}
