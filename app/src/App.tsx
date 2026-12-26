import { useMemo, useState } from 'react'
import { DropHint } from './components/DropHint'
import { FirstScreen } from './components/FirstScreen'
import { SettingsPanel } from './components/SettingsPanel'
import { ViewerArea } from './components/ViewerArea'
import { useConversion } from './conversion/useConversion'
import { EXAMPLE_SVG } from './example'
import { pickSvgFile, useSvgDrop, type LoadedFile } from './files/svgFiles'
import { DEFAULT_OPTIONS, type BuildOptions } from './lib/levelxml'
import { extractSvg, type Extracted } from './lib/svgExtract'
import './App.css'

type Extraction = {
  data?: Extracted
  error?: string
}

function extract(file: LoadedFile | null): Extraction {
  if (!file) return {}
  try {
    return { data: extractSvg(file.text) }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    return { error: message }
  }
}

/** One SVG at a time: drop or choose it, check it against the game render, copy the LevelXML. */
export function App() {
  const [file, setFile] = useState<LoadedFile | null>(null)
  const [options, setOptions] = useState<BuildOptions>(DEFAULT_OPTIONS)
  const dragging = useSvgDrop(setFile)

  const extraction = useMemo(() => extract(file), [file])
  const conversion = useConversion(extraction.data, options)
  const result = conversion.result

  const changeOptions = (changes: Partial<BuildOptions>) => {
    setOptions((current) => ({ ...current, ...changes }))
  }
  const openFile = () => pickSvgFile(setFile)
  const openExample = () => setFile({ name: 'example.svg', text: EXAMPLE_SVG })

  const dropHint = dragging && <DropHint />

  if (!file) {
    return (
      <>
        <FirstScreen onChooseFile={openFile} onExample={openExample} />
        {dropHint}
      </>
    )
  }

  // The result's own scale, not the latest option, so the size matches the numbers it came with.
  let naturalSize = null
  if (result) {
    const resultScale = result.stageTransform.scale
    naturalSize = { width: result.bounds.width / resultScale, height: result.bounds.height / resultScale }
  }

  const warnings = [...(extraction.data?.warnings ?? []), ...(result?.warnings ?? [])]
  const error = extraction.error ?? conversion.error ?? null

  return (
    <div className="app">
      <ViewerArea file={file} result={result} converting={conversion.converting} error={error} />
      <SettingsPanel
        fileName={file.name}
        onOpenFile={openFile}
        options={options}
        onChange={changeOptions}
        naturalSize={naturalSize}
        xml={result?.xml ?? null}
        warnings={warnings}
      />
      {dropHint}
    </div>
  )
}
