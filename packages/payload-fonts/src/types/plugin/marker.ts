import type { FontsPluginOptions } from './options'

/** What `fontsPlugin` leaves on `config.custom.payloadFonts`: the resolved slugs and family keys.
 * Read it with `readFontsMarker`. */
export interface PayloadFontsMarker {
  /** The options exactly as passed to `fontsPlugin` (unresolved). */
  options: FontsPluginOptions
  /** Slug of the visible typeface collection (default `'font'`). */
  fontSlug: string
  /** Slug of the hidden originals upload collection (default `'fontOriginal'`). */
  fontOriginalSlug: string
  /** Slug of the hidden served-WOFF2 upload collection (default `'fontOptimized'`). */
  fontOptimizedSlug: string
  /** Slug of the selection global (default `'fontSet'`); `null` when `globals.fontSet` is `false`. */
  fontSetSlug: string | null
  /** The configured family keys, in order (default `sans`, `serif`, `mono`, `display`). */
  familyKeys: string[]
  /** Path of the export endpoint, relative to the API route (`'/fonts/export'`). */
  exportPath: string
}
