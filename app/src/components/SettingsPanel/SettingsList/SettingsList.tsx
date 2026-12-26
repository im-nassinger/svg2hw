import { highestArtId, type BuildOptions, type GradientMode, type Placement, type StrokeMode } from '../../../lib/levelxml'
import { GradientPreview } from '../GradientPreview'
import { NumberInput } from '../NumberInput'
import { OnOffInput } from '../OnOffInput'
import { SelectInput, type SelectOption } from '../SelectInput'
import { SettingRow } from '../SettingRow'
import { StrokePreview } from '../StrokePreview'
import './SettingsList.css'

export type DrawingSize = {
  width: number
  height: number
}

type SettingsListProps = {
  options: BuildOptions
  onChange: (changes: Partial<BuildOptions>) => void
  /** The drawing's size on stage at scale 1, or null before the first conversion. */
  naturalSize: DrawingSize | null
}

const STROKE_OPTIONS: SelectOption<StrokeMode>[] = [
  { value: 'shape', label: 'Full width', preview: <StrokePreview mode="shape" /> },
  { value: 'thin', label: '1 px line', preview: <StrokePreview mode="thin" /> },
  { value: 'ignore', label: 'None', preview: <StrokePreview mode="ignore" /> },
]

const GRADIENT_OPTIONS: SelectOption<GradientMode>[] = [
  { value: 'bands', label: 'Bands', preview: <GradientPreview mode="bands" /> },
  { value: 'average', label: 'One color', preview: <GradientPreview mode="average" /> },
]

const PLACEMENT_OPTIONS: SelectOption<Placement>[] = [
  { value: 'centered', label: 'Centered' },
  { value: 'shared', label: 'Shared frame' },
]

const TIPS = {
  strokes:
    'How outlines are drawn. Full width turns each stroke into filled art at its real width, with its caps, joins and dashes. 1 px line uses the game\'s own thin outline. None leaves strokes out.',
  strokePrecision:
    'How closely stroke outlines follow the true curve, in pixels. Smaller is closer and uses more vertices. Only used with full-width strokes.',
  gradients: 'Bands cuts each gradient into stripes of its colors. One color fills it with the average of its colors.',
  colorStep:
    'How much the color changes from one band to the next, 2 to 128. Smaller looks smoother and uses more shapes. Only used with bands.',
  width: 'Width of the drawing in the level, in pixels. The height follows to keep its proportions.',
  height: 'Height of the drawing in the level, in pixels. The width follows to keep its proportions.',
  placement:
    'Centered centers each shape on its own bounds, for clean selection boxes. Shared frame gives every shape one frame, like the original converter, so they scale together in the editor.',
  x: 'Left edge of the drawing on the 20000 by 10000 stage. The default spawn point is at 300, 5100.',
  y: 'Top edge of the drawing on the 20000 by 10000 stage. The default spawn point is at 300, 5100.',
  idOffset: 'The first art id is this plus one. Paste a level\'s XML here to start right after its highest art id.',
  group: 'Wraps everything in one group, so the drawing moves as one object in the editor.',
  mergeColors:
    'Joins shapes of the same color where that draws the same picture. Fewer shapes. Off keeps every path its own shape.',
  decimals: 'Decimal places in the coordinates. Fewer makes the LevelXML shorter.',
}

const MAX_COLOR_STEP = 128
const MAX_DECIMALS = 6

function roundSize(size: number) {
  return Math.round(size * 10) / 10
}

/** Reads a pasted level and returns its highest art id, or null for anything else. */
function readLevelPaste(text: string) {
  const looksLikeXml = text.includes('<')
  if (!looksLikeXml) return null
  return highestArtId(text)
}

/** Every setting, one per row, in one even list. */
export function SettingsList({ options, onChange, naturalSize }: SettingsListProps) {
  let width: number | null = null
  let height: number | null = null
  if (naturalSize) {
    width = roundSize(naturalSize.width * options.scale)
    height = roundSize(naturalSize.height * options.scale)
  }

  const setWidth = (newWidth: number) => {
    if (!naturalSize || newWidth <= 0) return
    onChange({ scale: newWidth / naturalSize.width })
  }
  const setHeight = (newHeight: number) => {
    if (!naturalSize || newHeight <= 0) return
    onChange({ scale: newHeight / naturalSize.height })
  }

  const usesStrokeWidth = options.strokes === 'shape'
  const usesBands = options.gradients === 'bands'

  return (
    <div className="settings-list">
      <SettingRow label="Strokes" tip={TIPS.strokes}>
        <SelectInput label="Strokes" value={options.strokes} options={STROKE_OPTIONS} onChange={(strokes) => onChange({ strokes })} />
      </SettingRow>
      <SettingRow label="Stroke precision" tip={TIPS.strokePrecision} inactive={!usesStrokeWidth}>
        <NumberInput label="Stroke precision" value={options.strokeTolerance} min={0.01} unit="px" onChange={(strokeTolerance) => onChange({ strokeTolerance })} />
      </SettingRow>
      <SettingRow label="Gradients" tip={TIPS.gradients}>
        <SelectInput label="Gradients" value={options.gradients} options={GRADIENT_OPTIONS} onChange={(gradients) => onChange({ gradients })} />
      </SettingRow>
      <SettingRow label="Color step" tip={TIPS.colorStep} inactive={!usesBands}>
        <NumberInput label="Color step" value={options.gradientStep} min={2} max={MAX_COLOR_STEP} integer onChange={(gradientStep) => onChange({ gradientStep })} />
      </SettingRow>
      <SettingRow label="Width" tip={TIPS.width}>
        <NumberInput label="Width" value={width} min={0.1} unit="px" onChange={setWidth} />
      </SettingRow>
      <SettingRow label="Height" tip={TIPS.height}>
        <NumberInput label="Height" value={height} min={0.1} unit="px" onChange={setHeight} />
      </SettingRow>
      <SettingRow label="Placement" tip={TIPS.placement}>
        <SelectInput label="Placement" value={options.placement} options={PLACEMENT_OPTIONS} onChange={(placement) => onChange({ placement })} />
      </SettingRow>
      <SettingRow label="X" tip={TIPS.x}>
        <NumberInput label="X" value={options.x} onChange={(x) => onChange({ x })} />
      </SettingRow>
      <SettingRow label="Y" tip={TIPS.y}>
        <NumberInput label="Y" value={options.y} onChange={(y) => onChange({ y })} />
      </SettingRow>
      <SettingRow label="ID offset" tip={TIPS.idOffset}>
        <NumberInput label="ID offset" value={options.idOffset} min={0} integer readPaste={readLevelPaste} onChange={(idOffset) => onChange({ idOffset })} />
      </SettingRow>
      <SettingRow label="Group" tip={TIPS.group}>
        <OnOffInput label="Group" checked={options.group} onChange={(group) => onChange({ group })} />
      </SettingRow>
      <SettingRow label="Merge colors" tip={TIPS.mergeColors}>
        <OnOffInput label="Merge colors" checked={options.mergeColors} onChange={(mergeColors) => onChange({ mergeColors })} />
      </SettingRow>
      <SettingRow label="Decimals" tip={TIPS.decimals}>
        <NumberInput label="Decimals" value={options.decimals} min={0} max={MAX_DECIMALS} integer onChange={(decimals) => onChange({ decimals })} />
      </SettingRow>
    </div>
  )
}
