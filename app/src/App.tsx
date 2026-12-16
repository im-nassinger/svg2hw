import { useMemo, useState } from 'react'
import { NumberField, Section, Segmented, Toggle } from './components/controls'
import { DropZone } from './components/DropZone'
import { Logo } from './components/Logo'
import { LevelPreview, SourcePreview } from './components/Previews'
import { EXAMPLE_SVG } from './example'
import { buildLevelXml, DEFAULT_OPTIONS, highestArtId, type BuildOptions } from './lib/levelxml'
import { extractSvg, type Extracted } from './lib/svgExtract'

const fmtSize = (n: number) => (Math.round(n * 10) / 10).toLocaleString()

export default function App() {
  const [file, setFile] = useState<{ name: string; text: string } | null>(null)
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

  const result = useMemo(() => (extracted.data ? buildLevelXml(extracted.data.items, opts) : null), [extracted, opts])

  const data = extracted.data
  // Traced SVGs (potrace etc.) often use a viewBox much larger than their declared size.
  const svgUnitScale =
    data?.viewBox && data.declaredSize ? data.declaredSize.width / data.viewBox.width : null
  const showUnitScale = svgUnitScale !== null && Math.abs(svgUnitScale - 1) > 1e-3

  const loadFile = (name: string, text: string) => {
    setFile({ name, text })
    setCopied(false)
  }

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
          <DropZone fileName={file?.name ?? null} onFile={loadFile} onExample={() => loadFile('example.svg', EXAMPLE_SVG)} />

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
                { value: 'ignore', label: 'Ignore' },
                { value: 'outline', label: 'Thin outline' },
              ]}
            />
            {opts.strokes === 'outline' && (
              <p className="hint">
                Art outlines are always 1px. Stroke-only paths become unfilled outlines. Bridges between subpaths
                {opts.placement === 'shared' ? ' and the frame spikes' : ''} may show as thin lines.
              </p>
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
                and gradients (averaged to one color) are handled.
              </p>
              <p>To use the result, open the level editor, choose Load Level, and paste it into the import box.</p>
            </div>
          )}

          {file && data && result && (
            <>
              <div className="previews">
                <figure className="tile">
                  <figcaption>Source</figcaption>
                  <div className="tile-body">
                    <SourcePreview svgText={file.text} />
                  </div>
                </figure>
                <figure className="tile">
                  <figcaption>Level preview</figcaption>
                  <div className="tile-body">
                    <LevelPreview xml={result.xml} />
                  </div>
                </figure>
              </div>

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
