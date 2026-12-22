import type { Fit, Format } from '../transform/format'
import type { AspectRatio } from '../plugin/renderIntent'

/** The render a transform URL asks for — shared by `getImageUrl` and `buildSrcset`. */
export interface BuildUrlOptions {
  /** Default `'cover'`. */
  fit?: Fit
  /** Omit for the configured `transform.defaultQuality` (`90` unless changed). */
  quality?: number
  /** Omit for the configured `transform.defaultFormat` (`'auto'` unless changed). */
  format?: Format
  /** Crop to this ratio; the height is derived from each width. */
  aspectRatio?: AspectRatio
  /** Prefix for the URL, e.g. `https://example.com`. */
  baseUrl?: string
  /** The transform endpoint path (default `'/api/img'`). Change it only if your API route isn't `/api`. */
  path?: string
  /** Cache-busting token (`v=`). Derived from a populated doc automatically. */
  version?: string
  /** Serve a named preset (`?preset=<name>`) instead; the other render options are ignored. */
  preset?: string
}
