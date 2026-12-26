import type { BuildOptions } from '../../lib/levelxml'
import { CopyBar } from './CopyBar'
import { SettingsList, type DrawingSize } from './SettingsList'
import './SettingsPanel.css'

type SettingsPanelProps = {
  fileName: string
  onOpenFile: () => void
  options: BuildOptions
  onChange: (changes: Partial<BuildOptions>) => void
  naturalSize: DrawingSize | null
  xml: string | null
  warnings: string[]
}

/** The column beside the drawing: which file, every setting, and Copy. */
export function SettingsPanel({ fileName, onOpenFile, options, onChange, naturalSize, xml, warnings }: SettingsPanelProps) {
  return (
    <aside className="settings-panel">
      <span className="wordmark">svg2hw</span>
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
