import { useCallback, useEffect, useMemo, useState } from 'react'
import { NumberField, Section, Segmented, Toggle } from './components/controls'
import { DropZone, type LoadedFile } from './components/DropZone'
import { FileList } from './components/FileList'
import { LevelViewer } from './components/LevelViewer'
import { Logo } from './components/Logo'
import { EXAMPLE_SVG } from './example'
import { useConversion } from './conversion/useConversion'
import { DEFAULT_OPTIONS, highestArtId, type BuildOptions } from './lib/levelxml'
import { extractSvg, type Extracted } from './lib/svgExtract'

const fmtSize = (n: number) => (Math.round(n * 10) / 10).toLocaleString()

export default function App() {
  const [files, setFiles] = useState<LoadedFile[]>([])
  const [selected, setSelected] = useState(0)
  const [mismatches, setMismatches] = useState<Record<string, number>>({})
  const file = files[selected] ?? null
  const [opts, setOpts] = useState<BuildOptions>(DEFAULT_OPTIONS)
  const [levelForIds, setLevelForIds] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const set = <K extends keyof BuildOptions>(k: K, v: BuildOptions[K]) => setOpts((o) => ({ ...o, [k]: v }))

  const extracted = useMemo<{ data?: Extracted; error?: string }>(() => {
    if (!file) return {}
    try {
      return { data: extractSvg(file.text) }
    } catch (e) {
      return { error: e instanceof Error ? e.message : String(e) }
    }
  }, [file])

  const conversion = useConversion(extracted.data, opts)
  const result = conversion.result

  const data = extracted.data
  // Traced SVGs (potrace etc.) often use a viewBox much larger than their declared size.
  const svgUnitScale =
    data?.viewBox && data.declaredSize ? data.declaredSize.width / data.viewBox.width : null
  const showUnitScale = svgUnitScale !== null && Math.abs(svgUnitScale - 1) > 1e-3

  const addFiles = (added: LoadedFile[]) => {
    setFiles((current) => {
      const addedNames = new Set(added.map((f) => f.name))
      const kept = current.filter((f) => !addedNames.has(f.name))
      const next = [...kept, ...added]
      setSelected(next.findIndex((f) => f.name === added[0].name))
      return next
    })
    setCopied(false)
  }

  const removeFile = (index: number) => {
    setFiles((current) => current.filter((_, i) => i !== index))
    setSelected((current) => Math.max(0, index < current ? current - 1 : Math.min(current, files.length - 2)))
  }

  const fileName = file?.name
  const recordMismatch = useCallback(
    (ratio: number | null) => {
      if (ratio === null || !fileName) return
      setMismatches((current) => (current[fileName] === ratio ? current : { ...current, [fileName]: ratio }))
    },
    [fileName],
  )

  // [ and ] step through the loaded files.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target?.closest('input, textarea')) return
      if (event.key === '[') setSelected((current) => Math.max(0, current - 1))
      if (event.key === ']') setSelected((current) => Math.min(files.length - 1, current + 1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [files.length])

  const copy = async () => {
    if (!result) return
    await navigator.clipboard.writeText(result.xml)
    setCopied(true)
    setTimeout(() => setCopied(false), 1600)
  }

  const download = () => {
    if (!result || !file) return
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([result.xml], { type: 'text/plain' }))
    a.download = file.name.replace(/\.svg$/i, '') + '.txt'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }

  const warnings = [...(data?.warnings ?? []), ...(result?.warnings ?? [])]

  return (
    <div className="app">
      <header className="top">
        <Logo />
        <h1>svg2hw</h1>
        <p>SVG files to Happy Wheels art shapes</p>
      </header>

      <main className="layout">
        <aside className="panel">
          <DropZone
            fileName={file?.name ?? null}
            onFiles={addFiles}
            onExample={() => addFiles([{ name: 'example.svg', text: EXAMPLE_SVG }])}
          />
          {files.length > 1 && (
            <FileList
              names={files.map((f) => f.name)}
              selected={selected}
              mismatches={mismatches}
              onSelect={setSelected}
              onRemove={removeFile}
            />
          )}

          <Section title="Placement">
            <Segmented
              label="Placement"
              value={opts.placement}
              onChange={(v) => set('placement', v)}
              options={[
                { value: 'centered', label: 'Centered' },
                { value: 'shared', label: 'Shared frame' },
              ]}
            />
            <p className="hint">
              {opts.placement === 'centered'
                ? 'Each shape is centered on its own bounds. Clean selection boxes, no extra vertices.'
                : 'All shapes share one frame, padded with invisible spikes, like the original converter. Everything scales together in the editor.'}
            </p>
          </Section>

          <Section title="Size and position">
            <NumberField
              label="Scale"
              value={opts.scale}
              step={0.1}
              min={0.000001}
              onChange={(v) => set('scale', v)}
              suffix={result ? `${fmtSize(result.bounds.width)} x ${fmtSize(result.bounds.height)}` : undefined}
            />
            {showUnitScale && (
              <button type="button" className="link small" onClick={() => set('scale', svgUnitScale!)}>
                Use the SVG's declared size ({fmtSize(svgUnitScale!)})
              </button>
            )}
            <div className="row">
              <NumberField label="X" value={opts.x} onChange={(v) => set('x', v)} />
              <NumberField label="Y" value={opts.y} onChange={(v) => set('y', v)} />
            </div>
            <p className="hint">Top-left corner on the 20000 x 10000 stage. The default spawn point is 300, 5100.</p>
          </Section>

          <Section title="Strokes">
            <Segmented
              label="Strokes"
              value={opts.strokes}
              onChange={(v) => set('strokes', v)}
              options={[
                { value: 'shape', label: 'Full width' },
                { value: 'thin', label: '1px line' },
                { value: 'ignore', label: 'Ignore' },
              ]}
            />
            {opts.strokes === 'shape' && (
              <>
                <p className="hint">
                  Each stroke becomes filled art at its real width, with its caps, joins and dashes.
                </p>
                <NumberField
                  label="Stroke precision (px)"
                  value={opts.strokeTolerance}
                  step={0.05}
                  min={0.01}
                  onChange={(v) => set('strokeTolerance', v)}
                />
              </>
            )}
            {opts.strokes === 'thin' && (
              <p className="hint">
                The game's own outline, always 1px. Stroke-only paths become open lines. On filled shapes, bridges
                between subpaths{opts.placement === 'shared' ? ' and the frame spikes' : ''} may show as thin lines.
              </p>
            )}
          </Section>

          <Section title="Gradients">
            <Segmented
              label="Gradients"
              value={opts.gradients}
              onChange={(v) => set('gradients', v)}
              options={[
                { value: 'bands', label: 'Bands' },
                { value: 'average', label: 'Average color' },
              ]}
            />
            {opts.gradients === 'bands' && (
              <>
                <p className="hint">
                  Each gradient becomes bands of its colors, cut across the gradient. Fades to transparent are stacked
                  so no seams show. A smaller step looks smoother and uses more shapes.
                </p>
                <NumberField
                  label="Color step (0 to 255)"
                  value={opts.gradientStep}
                  step={1}
                  min={2}
                  onChange={(v) => set('gradientStep', Math.min(128, v))}
                />
              </>
            )}
            {opts.gradients === 'average' && (
              <p className="hint">Each gradient fill becomes one shape in the average color of its stops.</p>
            )}
          </Section>

          <Section title="Output">
            <NumberField label="ID offset" value={opts.idOffset} integer min={0} onChange={(v) => set('idOffset', v)} />
            {levelForIds === null ? (
              <button type="button" className="link small" onClick={() => setLevelForIds('')}>
                Detect from an existing level
              </button>
            ) : (
              <div className="detect">
                <textarea
                  placeholder="Paste the level's XML to find its highest art id"
                  value={levelForIds}
                  onChange={(e) => {
                    setLevelForIds(e.target.value)
                    set('idOffset', highestArtId(e.target.value))
                  }}
                />
                <button type="button" className="link small" onClick={() => setLevelForIds(null)}>
                  Done
                </button>
              </div>
            )}
            <Toggle
              label="Merge same-color shapes"
              hint="Fewer shapes, same picture. Off keeps every path its own shape in the editor"
              checked={opts.mergeColors}
              onChange={(v) => set('mergeColors', v)}
            />
            <Toggle
              label="Wrap in a group"
              hint="One object to move around in the editor"
              checked={opts.group}
              onChange={(v) => set('group', v)}
            />
            <NumberField label="Decimals" value={opts.decimals} integer min={0} onChange={(v) => set('decimals', Math.min(6, v))} />
          </Section>
        </aside>

        <section className="work">
          {extracted.error && (
            <p className="notice error">
              <span className="notice-tag">error</span>
              {extracted.error}
            </p>
          )}

          {!file && (
            <div className="empty">
              <h2>No file loaded</h2>
              <p>
                Each filled path becomes an art shape with real Bezier curves. Holes, transforms, basic shapes, arcs
                and gradients (as bands of color, or averaged to one color) are handled.
              </p>
              <p>To use the result, open the level editor, choose Load Level, and paste it into the import box.</p>
            </div>
          )}

          {conversion.error && (
            <p className="notice error">
              <span className="notice-tag">error</span>
              {conversion.error}
            </p>
          )}

          {file && data && !result && conversion.converting && (
            <div className="empty" role="status">
              <h2 className="converting-title">Converting</h2>
              <p>The page stays usable while this runs. Large or masked drawings can take a few seconds.</p>
            </div>
          )}

          {file && data && result && (
            <>
              <LevelViewer
                xml={result.xml}
                svgText={file.text}
                stageTransform={result.stageTransform}
                documentKey={file.name}
                onMismatch={recordMismatch}
                converting={conversion.converting}
              />

              <dl className="stats">
                <Stat label="shapes" value={result.shapes.toLocaleString()} warn={result.shapes > 10000} />
                <Stat label="vertices" value={result.vertices.toLocaleString()} />
                <Stat label="max per shape" value={result.maxVertices.toLocaleString()} />
                <Stat label="size" value={`${fmtSize(result.bounds.width)} x ${fmtSize(result.bounds.height)}`} />
              </dl>

              {warnings.length > 0 && (
                <ul className="notice warn">
                  {warnings.map((w) => (
                    <li key={w}>
                      <span className="notice-tag">warning</span>
                      {w}
                    </li>
                  ))}
                </ul>
              )}

              <div className="output">
                <div className="output-head">
                  <h2 className="section-title">LevelXML</h2>
                  <div className="actions">
                    <button type="button" className="btn" onClick={download}>
                      Download .txt
                    </button>
                    <button type="button" className="btn primary" onClick={copy}>
                      {copied ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>
                <textarea className="xml" readOnly value={result.xml} spellCheck={false} />
              </div>
            </>
          )}
        </section>
      </main>
    </div>
  )
}

function Stat({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className={warn ? 'stat warn' : 'stat'}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  )
}
