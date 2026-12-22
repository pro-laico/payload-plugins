import type { Payload } from 'payload'

import type { Fit, Format } from '../transform/format'
import type { PlaceholderQuality } from '../../lib/placeholders/qualities'
import type { AspectRatio, ImageRenderContext, ResponsiveImageDoc } from '../plugin/renderIntent'

/** What `imageFor` accepts: an image id, a populated doc, or nothing (`fetch()` then resolves `null`). */
export type ImageSource = string | number | { id: string | number } | null | undefined

/** How an `imageFor` chain reads its doc. The direct reader runs the `findByID` as-is; the cached one
 * (`createCachedImageFor`) runs the same read inside a tagged 'use cache' scope. */
export type ImageDocReader = (payload: Payload, collection: string, id: string | number, context: Record<string, unknown>) => Promise<unknown>

/** The getter `createImageFor` / `createCachedImageFor` return. Start a chain from an image, optionally
 * seeding the whole render at once (`{ image, blur }`).
 *
 * @example
 * const img = await imageFor(page.heroImage, { image: { aspectRatio: '4:3' }, blur: { quality: 'sm' } }).fetch()
 */
export type ImageFor = (source: ImageSource, render?: ImageRenderContext) => ImageForChain

/** An immutable render chain — each setter returns a new chain, so a partial one can be shared and branched. */
export interface ImageForChain {
  /** Crop to this ratio (`'16:9'` or a number), centered on the focal point. */
  aspectRatio(ratio: AspectRatio): ImageForChain
  /** Encode quality (default `90`). */
  quality(quality: number): ImageForChain
  /** How the crop fills the box (default `'cover'`). */
  fit(fit: Fit): ImageForChain
  /** Output format (default `'auto'`). */
  format(format: Format): ImageForChain
  /** Pick the placeholder tier (`xs`–`xl` blurhash, `2xl`/`3xl` micro-webp). Without it,
   * `placeholder` is the `sm` tier; `blur(false)` asks for none. */
  blur(quality: PlaceholderQuality | false): ImageForChain
  /** Run the read. Resolves `null` for an empty source, a missing doc, or an unregistered collection.
   *
   * @example
   * const img = await imageFor(id).aspectRatio('1:1').fetch()
   */
  fetch(): Promise<ResponsiveImageDoc | null>
}
