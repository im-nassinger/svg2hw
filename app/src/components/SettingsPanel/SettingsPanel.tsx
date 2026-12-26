import type { BuildOptions } from '../../lib/levelxml'
import { CopyBar } from './CopyBar'
import { FileActions } from './FileActions'
import { SettingsList, type DrawingSize } from './SettingsList'
import './SettingsPanel.css'
import logoUrl from './svg2hw-logo.svg'

type SettingsPanelProps = {
  /** null before a file is loaded: the settings show faint and Copy's place asks for a file. */
  fileName: string | null
  onOpenFile: () => void
  onExample: () => void
  options: BuildOptions
  onChange: (changes: Partial<BuildOptions>) => void
  naturalSize: DrawingSize | null
  xml: string | null
  warnings: string[]
}

/** The column beside the drawing: which file, every setting, and Copy. */
export function SettingsPanel(props: SettingsPanelProps) {
  const { fileName, onOpenFile, onExample, options, onChange, naturalSize, xml, warnings } = props

  if (fileName === null) {
    return (
      <aside className="settings-panel">
        <img className="logo" src={logoUrl} alt="svg2hw" width={36} height={36} />
        <div className="content">
          <span className="file-name none">No file yet</span>
          <div className="idle" inert>
            <SettingsList options={options} onChange={onChange} naturalSize={naturalSize} />
          </div>
          <FileActions onChooseFile={onOpenFile} onExample={onExample} />
        </div>
      </aside>
    )
  }

  return (
    <aside className="settings-panel">
      <img className="logo" src={logoUrl} alt="svg2hw" width={36} height={36} />
      <div className="content">
        <button type="button" className="file-name" onClick={onOpenFile} title="Open another SVG">
          {fileName}
        </button>
        <SettingsList options={options} onChange={onChange} naturalSize={naturalSize} />
        {warnings.length > 0 && (
          <ul className="warnings">
            {warnings.map((warning) => <li key={warning}>{warning}</li>)}
          </ul>
        )}
        <CopyBar xml={xml} fileName={fileName} />
      </div>
    </aside>
  )
}
