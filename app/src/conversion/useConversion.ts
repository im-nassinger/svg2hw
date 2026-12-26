import { useEffect, useRef, useState } from 'react'
import type { BuildOptions, BuildResult } from '../lib/levelxml'
import type { Extracted } from '../lib/svgExtract'
import type { ConversionReply, ConversionRequest } from './conversionMessages'

type Finished = {
  extracted: Extracted
  options: BuildOptions
  result: BuildResult | null
  error: string | null
}

export type Conversion = {
  /** The latest finished result for this file; it may be for older settings while `converting`. */
  result: BuildResult | null
  error: string | null
  converting: boolean
}

function startWorker() {
  return new Worker(new URL('./conversion.worker.ts', import.meta.url), { type: 'module' })
}

/**
 * Runs buildLevelXml in a worker whenever the file or the settings change.
 * A change while a conversion runs stops that worker and starts a fresh one,
 * so typing a number digit by digit never queues up slow conversions.
 */
export function useConversion(extracted: Extracted | undefined, options: BuildOptions): Conversion {
  const [finished, setFinished] = useState<Finished | null>(null)
  const worker = useRef<Worker | null>(null)
  const busy = useRef(false)
  const latestId = useRef(0)

  useEffect(() => {
    if (!extracted) return
    if (busy.current && worker.current) {
      worker.current.terminate()
      worker.current = null
    }
    if (!worker.current) worker.current = startWorker()

    latestId.current++
    const id = latestId.current
    const current = worker.current
    current.onmessage = (event: MessageEvent<ConversionReply>) => {
      const reply = event.data
      if (reply.id !== latestId.current) return
      busy.current = false
      if ('error' in reply) {
        setFinished({ extracted, options, result: null, error: reply.error })
        return
      }
      setFinished({ extracted, options, result: reply.result, error: null })
    }
    const request: ConversionRequest = { id, items: extracted.items, options }
    busy.current = true
    current.postMessage(request)
  }, [extracted, options])

  useEffect(() => {
    return () => {
      worker.current?.terminate()
      worker.current = null
      busy.current = false
    }
  }, [])

  if (!extracted || !finished || finished.extracted !== extracted) {
    return { result: null, error: null, converting: extracted !== undefined }
  }
  const upToDate = finished.options === options
  return { result: finished.result, error: finished.error, converting: !upToDate }
}
