import type { CSSProperties } from 'react'

import type { Fit } from '../transform/format'
import type { AspectRatio, BlurRenderIntent, ImageRenderIntent } from '../plugin/renderIntent'

/** Props for `<ResponsiveImage>`: the fetched doc's fields (spread them in) plus presentation. */
export interface ResponsiveImageProps {
  id: string | number
  /** Alt text from the doc. Empty/`null` renders `alt=""`, which marks the image as decorative. */
  alt?: string | null
  /** The `<img sizes>` attribute — set it to how big the image actually renders (default `'100vw'`). */
  sizes?: string
  /** Carried by the doc spread — the ratio the read declared, so the CSS box matches the crop
   * without you restating it. Pass it to override; `fill` ignores it. */
  aspectRatio?: AspectRatio | null
  /** Absolutely fill a positioned parent that sets its own height (a full-bleed hero) instead of an
   * aspect-ratio box. Default `false`. */
  fill?: boolean
  /** CSS `object-fit` (default `'cover'`). Pass the same fit the read declared. */
  fit?: Fit
  /** Default `'lazy'`; use `'eager'` for an above-the-fold image. */
  loading?: 'lazy' | 'eager'
  /** Default `'auto'`; use `'high'` for the LCP image. */
  fetchPriority?: 'high' | 'low' | 'auto'
  /** Default `'async'`. */
  decoding?: 'async' | 'auto' | 'sync'
  className?: string
  /** Merged onto the `<img>` style, winning over the built-in layout styles. */
  style?: CSSProperties
  /** Painted as the background while loading when it's URL-shaped (`data:`, `http(s):`, or `/`); a raw
   * blurhash string is carried but not painted. */
  placeholder?: string | null
  /** Carried by the doc spread — keeps the focal point in view wherever the box crops the image
   * (`fill`, or a ratio you overrode). Pass it to override. */
  objectPosition?: string | null
  /** Extra `data-*` attributes for the `<img>`. */
  dataAttributes?: Record<`data-${string}`, string>
  /** From the doc. Missing → the component renders `null`. */
  src?: string | null | undefined
  /** From the doc. Missing → the component renders `null`. */
  srcset?: string | null | undefined
}

/** Props for an app-level wrapper that fetches its own doc: `id` + the declared render (`image`,
 * `blur`) + every presentation prop of `<ResponsiveImage>`.
 *
 * @example
 * export async function Image({ id, image, blur, ...rest }: ImageProps) {
 *   const doc = await imageFor(id, { image, blur }).fetch()
 *   return doc ? <ResponsiveImage {...doc} {...rest} /> : null
 * }
 */
export interface ImageProps extends Omit<ResponsiveImageProps, 'id' | 'alt' | 'src' | 'srcset' | 'placeholder' | 'objectPosition'> {
  id: string | number
  image?: ImageRenderIntent
  blur?: BlurRenderIntent | false
}
