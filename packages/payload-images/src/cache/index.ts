import type { Payload } from 'payload'
import { cacheLife, cacheTag } from 'next/cache'

import type { ImageFor } from '../types'
import { buildImageFor, readImageDoc } from '../lib/imageFor'
import { IMAGES_REVALIDATE_TAG, imageRevalidateTag } from '../lib/revalidateTag'

export { IMAGES_REVALIDATE_TAG, imageRevalidateTag } from '../lib/revalidateTag'

/** The app's handle, held at module scope and reached by key — NOT captured in the cached
 * function's closure. A `'use cache'` entry is keyed by its arguments *and its closure*, both of
 * which get serialized; a Payload instance is a class, so capturing it fails the build with "Only
 * plain objects … can be passed". Module-scope bindings aren't part of that key. Same shape as
 * payload-icons' cache module; the key is the source collection's slug, stable per config.
 *
 * The handle still only ever arrives from the app, through `createCachedImageFor(payload)`. */
const handles = new Map<string, Payload>()

/** One entry per (image, declared render). `cacheLife('max')` because invalidation is the tags'
 * job — without an explicit profile the scope falls to Next's default 15-minute revalidate and
 * hands every page that renders an image a time-based lifetime. The plugin's own write hooks bust
 * the per-image tag; the plugin-wide one is for a reseed, or an app that wants to flush them all. */
const readCachedImageDoc = async (collection: string, id: string | number, context: Record<string, unknown>): Promise<unknown> => {
  'use cache'
  cacheLife('max')
  cacheTag(IMAGES_REVALIDATE_TAG, imageRevalidateTag(collection, id))

  const payload = handles.get(collection)
  return payload ? readImageDoc(payload, collection, id, context) : null
}

/** `createImageFor`, with the read inside a tagged `'use cache'` scope.
 *
 * This is the getter for an app on Next's Cache Components: `fetch()` can be awaited straight from
 * a Server Component and the page still prerenders, on any database adapter. (A bare read cannot —
 * a networked driver touches the clock before its first byte of IO, which Next rejects during a
 * prerender; a local SQLite file only gets away with it.) Each image is its own entry, refreshed
 * when that image is edited or deleted — nothing to wire up.
 *
 * The entry is shared across requesters, so like `createImageFor` this runs the Local API with its
 * defaults: access is not scoped. Same chain, same result shape.
 *
 * @example
 * // src/lib/imageFor.ts
 * import { createCachedImageFor } from '@pro-laico/payload-images/cache'
 *
 * export const imageFor = createCachedImageFor(getPayload({ config }))
 *
 * // in a Server Component — the page still prerenders
 * const img = await imageFor(id).aspectRatio('16:9').blur('md').fetch()
 */
export const createCachedImageFor = (payload: Payload | Promise<Payload>): ImageFor =>
  buildImageFor(payload, (resolved, collection, id, context) => {
    handles.set(collection, resolved)
    return readCachedImageDoc(collection, id, context)
  })
