import type { CSSProperties, ReactElement } from 'react'

import type { Fit, ResponsiveImageProps } from '../types'
import { parseAspectRatio } from '../lib/transform/params'

export type { ImageProps, ResponsiveImageProps } from '../types'

const CSS_OBJECT_FIT: Record<Fit, NonNullable<CSSProperties['objectFit']>> = {
  cover: 'cover',
  contain: 'contain',
  fill: 'fill',
  inside: 'contain',
  outside: 'cover',
}

/** A passive `<img>` that paints a doc from `imageFor` (or a `RESPONSIVE_IMAGE_SELECT` read): its
 * `src`/`srcset`, the declared crop as a CSS `aspect-ratio` box, and the placeholder as an inline
 * background. Fetches nothing and ships no client JS. Renders `null` when `src` or `srcset` is
 * missing. Set `sizes` to how big the image actually renders (default `100vw`).
 *
 * @example
 * const img = await imageFor(id).aspectRatio('16:9').blur('md').fetch()
 * if (!img) return null
 * return <ResponsiveImage {...img} sizes="(max-width: 768px) 100vw, 50vw" className="rounded-xl" />
 */
export const ResponsiveImage = (props: ResponsiveImageProps): ReactElement | null => {
  const {
    alt,
    sizes = '100vw',
    aspectRatio,
    fill = false,
    fit = 'cover',
    loading = 'lazy',
    fetchPriority = 'auto',
    decoding = 'async',
    className,
    style,
    placeholder,
    objectPosition,
    dataAttributes,
    src,
    srcset,
  } = props

  if (!src || !srcset) return null

  // `fill` means the positioned parent owns the box, so a ratio would be inert at best — and the
  // doc now carries one for every read, so this is what keeps that promise ("ignored with fill").
  const cssAr = fill ? undefined : parseAspectRatio(aspectRatio)
  const bgSize = fit === 'contain' || fit === 'inside' ? 'contain' : 'cover'
  const bg = placeholder && /^(data:|https?:|\/)/.test(placeholder) ? placeholder : undefined

  return (
    // biome-ignore lint/performance/noImgElement: intentional plain <img> — a hand-built srcset + inline LQIP that next/image would defeat
    <img
      src={src}
      sizes={sizes}
      srcSet={srcset}
      loading={loading}
      decoding={decoding}
      className={className}
      // Always present: a missing attribute makes a screen reader read out the URL, where an
      // empty one marks the image as decorative.
      alt={alt ?? ''}
      fetchPriority={fetchPriority}
      style={{
        display: 'block',
        width: '100%',
        height: fill ? '100%' : 'auto',
        ...(cssAr ? { aspectRatio: cssAr } : null),
        objectFit: CSS_OBJECT_FIT[fit],
        // Inert while the box matches the served crop; steers the browser's crop when it doesn't.
        // Only for a fit the browser crops: under `contain` it would push a letterboxed image
        // off-centre instead.
        ...(objectPosition && CSS_OBJECT_FIT[fit] === 'cover' ? { objectPosition } : null),
        ...(fill ? { position: 'absolute', inset: 0 } : null),
        ...(bg ? { backgroundImage: `url(${bg})`, backgroundSize: bgSize, backgroundPosition: 'center', backgroundRepeat: 'no-repeat' } : null),
        ...style,
      }}
      {...dataAttributes}
    />
  )
}
