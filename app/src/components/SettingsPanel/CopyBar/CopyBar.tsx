import { useEffect, useState } from 'react'
import './CopyBar.css'

type CopyBarProps = {
  /** null while there is nothing to copy yet. */
  xml: string | null
  fileName: string
}

const COPIED_MS = 1600

function downloadText(text: string, fileName: string) {
  const blob = new Blob([text], { type: 'text/plain' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = fileName
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

/** Copy LevelXML, the one primary action, and Download as an icon beside it. */
export function CopyBar({ xml, fileName }: CopyBarProps) {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), COPIED_MS)
    return () => clearTimeout(timer)
  }, [copied])

  const copy = async () => {
    if (xml === null) return
    await navigator.clipboard.writeText(xml)
    setCopied(true)
  }

  const download = () => {
    if (xml === null) return
    const textName = fileName.replace(/\.svg$/i, '') + '.txt'
    downloadText(xml, textName)
  }

  const copyLabel = copied ? 'Copied' : 'Copy LevelXML'
  const unavailable = xml === null

  return (
    <div className="copy-bar">
      <button type="button" className="copy" disabled={unavailable} onClick={copy}>
        {copyLabel}
      </button>
      <button type="button" className="download" disabled={unavailable} onClick={download} aria-label="Download as a text file" title="Download as a text file">
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <path d="M10 3.5V13M6 9l4 4 4-4M4 12.5V16h12v-3.5" />
        </svg>
      </button>
    </div>
  )
}
