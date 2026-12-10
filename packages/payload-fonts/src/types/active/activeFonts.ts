import type { FontFamily } from '../families/families'

export type RawFace = ActiveFace & { italCapable?: boolean }

/** One active family: the typeface selected for it in `fontSet` and its served faces. */
export interface ActiveTypeface {
  /** The family key, e.g. `'sans'`. */
  family: FontFamily
  /** Id of the selected `font` doc. */
  id: string | number
  faces: ActiveFace[]
}

/** One served WOFF2 face. An italic-capable variable file appears twice: upright and italic. */
export interface ActiveFace {
  /** Filename in the `fontOptimized` collection. */
  filename: string
  /** CSS `font-weight`: a single weight (`'400'`) or a variable range (`'100 900'`). */
  weight: string
  style: 'normal' | 'italic'
  /** Set on an italic synthesized from a `slnt` axis; emitted as `font-style: oblique <n>deg`. */
  obliqueAngle?: number
}

/** Options for `getActiveFontFaces`. */
export interface GetActiveFontFacesOptions {
  /** Slug of the selection global. Default `'fontSet'`. */
  fontSetSlug?: string
  /** Slug of the served-WOFF2 collection. Default `'fontOptimized'`. */
  optimizedSlug?: string
  /** Family keys to resolve. Default: every slot on the `fontSet` global. */
  families?: FontFamily[]
}

/** Options for `buildFontFaceCss`. */
export interface BuildFontFaceCssOptions {
  /** Prefix for the family variables; must match the download's `PAYLOAD_FONTS_CSS_VAR_PREFIX`. Default `'--font-set'`. */
  cssVarPrefix?: string
  /** Slug of the served-WOFF2 collection, used to build the face URLs. Default `'fontOptimized'`. */
  optimizedSlug?: string
  /** CSS fallback stack per family key. Default: the built-in stacks for the four default families, else a generic sans stack. */
  fallbacks?: Record<string, string>
}
