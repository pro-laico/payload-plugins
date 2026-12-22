import type { Payload } from 'payload'

import { asSlug, isRecord } from '../_kit'
import { readImagesMarker } from './marker'
import { RESPONSIVE_IMAGE_SELECT } from './renderIntent'
import type {
  BlurRenderIntent,
  ImageDocReader,
  ImageFor,
  ImageForChain,
  ImageRenderContext,
  ImageRenderIntent,
  ImageSource,
  ResponsiveImageDoc,
} from '../types'

interface ChainState {
  source: ImageSource
  image?: ImageRenderIntent
  blur?: BlurRenderIntent | false
}

const sourceId = (source: ImageSource): string | number | null => {
  const id = typeof source === 'object' && source !== null ? source.id : source
  return id == null || id === '' ? null : id
}

let warnedMissingCollection = false

/** The read contract, verbatim: one `findByID` that declares its render on the read. */
export const readImageDoc: ImageDocReader = (payload, collection, id, context) =>
  payload.findByID({ id, collection: asSlug(collection), depth: 0, select: RESPONSIVE_IMAGE_SELECT, context, disableErrors: true })

/** The chain, over whichever reader runs the read — `createImageFor` passes the direct one,
 * `createCachedImageFor` (src/cache) the cached one. Everything else is shared. */
export const buildImageFor = (payload: Payload | Promise<Payload>, read: ImageDocReader): ImageFor => {
  const chain = (state: ChainState): ImageForChain => ({
    aspectRatio: (aspectRatio) => chain({ ...state, image: { ...state.image, aspectRatio } }),
    quality: (quality) => chain({ ...state, image: { ...state.image, quality } }),
    fit: (fit) => chain({ ...state, image: { ...state.image, fit } }),
    format: (format) => chain({ ...state, image: { ...state.image, format } }),
    blur: (quality) => chain({ ...state, blur: quality === false ? false : { ...(state.blur || undefined), quality } }),
    fetch: async () => {
      const id = sourceId(state.source)
      if (id == null) return null
      const p = await payload
      const collection = asSlug(readImagesMarker(p.config)?.sourceSlug ?? 'images')
      // Keep the documented img-or-null contract when the plugin isn't registered (enabled: false,
      // preview/CI env) — findByID would otherwise reject with a generic unknown-collection APIError.
      if (p.collections && !(collection in p.collections)) {
        if (!warnedMissingCollection) {
          warnedMissingCollection = true
          p.logger.warn(`[payload-images] imageFor: collection "${collection}" is not registered — is the plugin enabled? Returning null.`)
        }
        return null
      }
      const context: Record<string, unknown> = {
        ...(state.image ? { image: state.image } : {}),
        ...(state.blur !== undefined ? { blur: state.blur } : {}),
      } satisfies ImageRenderContext
      const doc = await read(p, collection, id, context)
      // The RESPONSIVE_IMAGE_SELECT projection produces this row's shape; a light record check confirms a real doc.
      const isResponsive = (v: unknown): v is ResponsiveImageDoc => isRecord(v)
      return isResponsive(doc) ? doc : null
    },
  })
  return (source, render) =>
    chain({ source, ...(render?.image ? { image: render.image } : {}), ...(render?.blur !== undefined ? { blur: render.blur } : {}) })
}

/** Seed an `imageFor` getter once with your app's Payload handle, then chain the render and
 * `fetch()` a doc ready to spread into `<ResponsiveImage>`. Pass the `getPayload` promise as-is;
 * only `fetch()` awaits it.
 *
 * Runs the Local API with its defaults, so access is not scoped. On Next's Cache Components use
 * `createCachedImageFor` from `@pro-laico/payload-images/cache` instead.
 *
 * @example
 * // src/lib/imageFor.ts
 * export const imageFor = createImageFor(getPayload({ config }))
 *
 * // in a Server Component
 * const img = await imageFor(id).aspectRatio('16:9').quality(80).blur('md').fetch()
 * return img ? <ResponsiveImage {...img} sizes="(max-width: 768px) 100vw, 50vw" /> : null
 */
export const createImageFor = (payload: Payload | Promise<Payload>): ImageFor => buildImageFor(payload, readImageDoc)
