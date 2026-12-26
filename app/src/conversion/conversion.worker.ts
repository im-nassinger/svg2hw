/**
 * Builds the LevelXML off the page's main thread, so a slow conversion never
 * freezes the page. Reading the SVG stays on the page: it needs the DOM.
 */
import { buildLevelXml } from '../lib/levelxml'
import type { ConversionReply, ConversionRequest } from './conversionMessages'

function convert(request: ConversionRequest): ConversionReply {
  try {
    const result = buildLevelXml(request.items, request.options)
    return { id: request.id, result }
  } catch (error) {
    let message = String(error)
    if (error instanceof Error) message = error.message
    return { id: request.id, error: message }
  }
}

self.addEventListener('message', (event: MessageEvent<ConversionRequest>) => {
  const reply = convert(event.data)
  self.postMessage(reply)
})
