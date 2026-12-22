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

/** The placeholder a read declares under `context.blur`. Without one, `placeholder` is the `sm` tier. */
export interface BlurRenderIntent {
  /** Placeholder tier: `xs`–`xl` are blurhash, `2xl`/`3xl` micro-webp (default `'sm'`). */
  quality?: PlaceholderQuality
  /** `'uri'` (default) for a paintable data URI, `'hash'` for the raw cropped blurhash string. */
  format?: PlaceholderFormat
}

/** The render a read declares on `findByID`'s `context` — `{ image, blur }`. */
export interface ImageRenderContext {
  image?: ImageRenderIntent
  /** `false` opts the read out of a placeholder entirely (`placeholder` comes back `null`). */
  blur?: BlurRenderIntent | false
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
  /** Focal-cropped placeholder: the `sm` tier unless the read picked one. `null` when the read
   * opted out (`blur: false`) or the image has transparency. */
  placeholder?: string | null
  /** CSS `object-position` that keeps the focal point in view when the browser crops the served
   * image (`fill`). `null` when the focal point is centred. */
  objectPosition?: string | null
  /** Cache-busting token for this image's transform URLs — pass it as `version` to `getImageUrl`. */
  variantVersion?: string | null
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
