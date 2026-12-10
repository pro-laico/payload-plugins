import type { BuildUrlOptions } from './buildUrlOptions'

/** Options for `buildSrcset`. */
export interface BuildSrcsetOptions extends BuildUrlOptions {
  /** A step size or an explicit width ladder (default `[640, 750, 828, 1080, 1200, 1920, 2048, 3840]`). */
  pixelStep?: number | number[]
  /** Widest entry when the source width is unknown, and a cap on any ladder (default `4096`). */
  maxWidth?: number
  /** Width of the returned `src` (default: the widest entry, capped at `1280`). */
  defaultWidth?: number
}

/** What `buildSrcset` returns. */
export interface BuildSrcsetResult {
  /** The `srcset` string, one `<url> <w>w` entry per width. */
  srcset: string
  /** A single URL at `defaultWidth`, for the `<img src>` fallback. */
  src: string
}
