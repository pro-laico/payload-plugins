import { FITS, FORMATS, parseAspectRatio } from './transform/params'
import type { ParsedBlurIntent, ParsedRenderIntent } from '../types'
import { isPlaceholderFormat, isPlaceholderQuality } from './placeholders/qualities'

/** The lean `select` for a render-declared read: `alt`, `src`, `aspectRatio`, `objectPosition`,
 * `srcset`, `placeholder`, `variantVersion`.
 * Use it when writing the `findByID` yourself instead of going through `imageFor`.
 *
 * @example
 * const img = await payload.findByID({
 *   collection: 'images',
 *   id,
 *   depth: 0,
 *   select: RESPONSIVE_IMAGE_SELECT,
 *   context: { image: { aspectRatio: '16:9', quality: 80 }, blur: { quality: 'md' } },
 * })
 */
export const RESPONSIVE_IMAGE_SELECT = {
  alt: true,
  src: true,
  // The ratio the read declared (else the image's natural one), so the doc carries the crop it was
  // built for and the component's CSS box can match it without the caller restating it.
  aspectRatio: true,
  // Where the focal point sits in the served frame, for a box the browser crops (`fill`).
  objectPosition: true,
  srcset: true,
  placeholder: true,
  // So a preset URL can be built from this doc: getImageUrl(doc.id, { preset, version }).
  variantVersion: true,
} as const

export const readImageIntent = (req: { context?: Record<string, unknown> } | undefined): ParsedRenderIntent => {
  const raw = req?.context?.image
  if (typeof raw !== 'object' || raw === null) return { declared: false }
  const out: ParsedRenderIntent = { declared: true }
  if ('aspectRatio' in raw && (typeof raw.aspectRatio === 'number' || typeof raw.aspectRatio === 'string'))
    out.aspectRatio = parseAspectRatio(raw.aspectRatio)
  if ('quality' in raw && typeof raw.quality === 'number' && Number.isFinite(raw.quality)) out.quality = raw.quality
  if ('fit' in raw) out.fit = FITS.find((f) => f === raw.fit)
  if ('format' in raw) out.format = FORMATS.find((f) => f === raw.format)
  return out
}

export const readBlurIntent = (req: { context?: Record<string, unknown> } | undefined): ParsedBlurIntent => {
  const raw = req?.context?.blur
  if (typeof raw !== 'object' || raw === null) return { declared: false }
  const out: ParsedBlurIntent = { declared: true }
  if ('quality' in raw && isPlaceholderQuality(raw.quality)) out.quality = raw.quality
  if ('format' in raw && isPlaceholderFormat(raw.format)) out.format = raw.format
  return out
}
