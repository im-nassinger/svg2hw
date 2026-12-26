import type { BuildOptions, BuildResult } from '../lib/levelxml'
import type { ArtSource } from '../lib/svgExtract'

export type ConversionRequest = {
  id: number
  items: ArtSource[]
  options: BuildOptions
}

export type ConversionReply =
  | { id: number; result: BuildResult }
  | { id: number; error: string }
