import type { Format } from './format'

export interface TransformConstraints {
  /** Largest width/height the endpoint will render (default `4096`). Anything bigger is rejected. */
  maxDimension: number
  /** Accepted `q=` range, as `[min, max]` (default `[40, 95]`); requests clamp into it. */
  qualityRange: [number, number]
  /** Quality used when a read doesn't ask for one (default `90`). */
  defaultQuality: number
  /** Formats the endpoint may serve (default: all of them). */
  formats: Format[]
  /** Format used when `fmt` is absent or `auto` can't decide (default `'auto'`). */
  defaultFormat: Format
  /** Let `fmt=auto` pick AVIF over WebP when the browser accepts it (default `false` — AVIF encodes
   * far slower, so the cold path stays fast). */
  preferAvif: boolean
  /** Requested widths snap to this step, so a ladder can't mint unbounded variants. */
  dimensionStep: number
  /** Explicit allowed widths, instead of snapping by `dimensionStep`. */
  widthLadder?: number[]
  /** Decode guard: reject a source whose pixel count exceeds this (default `100_000_000`). */
  maxInputPixels: number
}
