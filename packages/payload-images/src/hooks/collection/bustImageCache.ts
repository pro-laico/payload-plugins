import type { CollectionAfterChangeHook, CollectionAfterDeleteHook } from 'payload'

import { bustTag } from '../../lib/bustTag'
import { imageRevalidateTag } from '../../lib/revalidateTag'

// The cached read (`createCachedImageFor`, src/cache) pins `cacheLife('max')`, so these two hooks
// are the only thing that ever refreshes it: an alt, focal, or file edit busts that image's tag and
// every declared render of it re-materializes with fresh `v=` tokens; a delete stops serving it.
//
// Both honor `context.disableRevalidate`, the flag payload-seed sets on every write (and
// `images:backfill` sets for metadata-only stamps) — a seed flushes once at the end instead, through
// the after-seed listener in src/lib/seedListener.ts.

export const bustImageCacheAfterChange =
  (): CollectionAfterChangeHook =>
  async ({ doc, collection, context }) => {
    if (!context.disableRevalidate && doc?.id != null) await bustTag(imageRevalidateTag(collection.slug, doc.id))
    return doc
  }

export const bustImageCacheAfterDelete =
  (): CollectionAfterDeleteHook =>
  async ({ id, doc, collection, context }) => {
    if (!context.disableRevalidate) await bustTag(imageRevalidateTag(collection.slug, id))
    return doc
  }
