import type { Fit, Format } from '../transform/format'
import type { PlaceholderFormat, PlaceholderQuality } from '../../lib/placeholders/qualities'

/** A crop ratio: a number (width ÷ height, e.g. `1.5`) or a `'w:h'` string (e.g. `'16:9'`). */
export type AspectRatio = number | `${number}:${number}`

/** The image render a read declares under `context.image` — the virtual `src`/`srcset` are built for it. */
export interface ImageRenderIntent {
  /** Crop every URL to this ratio, centered on the focal point. Omit for the natural ratio. */
  aspectRatio?: AspectRatio
  /** Encode quality (default `90`). */
  quality?: number
  /** How the crop fills the box (default `'cover'`). */
  fit?: Fit
  /** Output format (default `'auto'`, negotiated from the browser's `Accept`). */
  format?: Format
}

/** The placeholder a read declares under `context.blur`. Without one, `placeholder` comes back `null`. */
export interface BlurRenderIntent {
  /** Placeholder tier: `xs`–`xl` are blurhash, `2xl`/`3xl` micro-webp (default `'sm'`). */
  quality?: PlaceholderQuality
  /** `'uri'` (default) for a paintable data URI, `'hash'` for the raw cropped blurhash string. */
  format?: PlaceholderFormat
}

/** The render a read declares on `findByID`'s `context` — `{ image, blur }`. */
export interface ImageRenderContext {
  image?: ImageRenderIntent
  blur?: BlurRenderIntent
}

/** The render-ready image doc a `RESPONSIVE_IMAGE_SELECT` read (or `imageFor(...).fetch()`) returns —
 * spread it into `<ResponsiveImage>`. */
export interface ResponsiveImageDoc {
  id: string | number
  alt?: string | null
  /** The ratio this doc was rendered for: what the read declared, else the image's natural one.
   * Spreading the doc into `<ResponsiveImage>` is what keeps its CSS box matching the crop. */
  aspectRatio?: number | null
  /** Transform URL at the default width, for the declared render. */
  src?: string | null
  /** Responsive `srcset` for the declared render. */
  srcset?: string | null
  /** Focal-cropped placeholder, or `null` unless the read declared a blur. */
  placeholder?: string | null
}

export interface ParsedRenderIntent {
  declared: boolean
  aspectRatio?: number
  quality?: number
  fit?: Fit
  format?: Format
}

export interface ParsedBlurIntent {
  declared: boolean
  quality?: PlaceholderQuality
  format?: PlaceholderFormat
}
