import type { Payload } from 'payload'
import type { FontFamilyConfig } from '../families/families'

/** Props for `<PreviewFonts>` — the live-selection escape hatch. No `definition`: unlike the old
 * dev component it never stands down for a baked module, because you mount it *instead of* the baked
 * `extractFonts()` className, in the isolated context where you're previewing. */
export interface PreviewFontsProps {
  /** The Payload instance or its promise, e.g. `getPayload({ config })`. */
  payload: Payload | Promise<Payload>
  /** Prefix for the CSS family variables; keep it equal to the download's
   * `PAYLOAD_FONTS_CSS_VAR_PREFIX`. Default `'--font-set'`. */
  cssVarPrefix?: string
  /** Slug of the selection global. Default: read from the plugin marker, else `'fontSet'`. */
  fontSetSlug?: string
  /** Slug of the served-WOFF2 collection. Default: read from the plugin marker, else `'fontOptimized'`. */
  optimizedSlug?: string
  /** Only needed to match custom per-family `fallback` stacks; the slots themselves are
   * auto-discovered from the `fontSet` global. */
  families?: FontFamilyConfig[]
}

/** The shape of the generated `definition` module (`payload fonts:download` output) that
 * `extractFonts` reads the `next/font/local` variable classes from. */
export type FontDefinitions = Record<string, { variable?: string } | undefined>
