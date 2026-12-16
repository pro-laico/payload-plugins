import { isRecord } from '../_kit'
import { bustTag } from './bustTag'
import { IMAGES_REVALIDATE_TAG } from './revalidateTag'

const AFTER_SEED_SLOT = Symbol.for('pro-laico.payload-seed.afterSeed')

const touched = (result: unknown, slug: string): boolean => {
  if (!isRecord(result)) return false
  // A payload-seed with update mode reports what it actually wrote; an update run that left the images alone flushes nothing.
  if (isRecord(result.changed) && Array.isArray(result.changed.collections)) return result.changed.collections.includes(slug)
  const created = isRecord(result.created) ? Object.keys(result.created) : []
  const collections = Array.isArray(result.collections) ? result.collections : []
  return created.includes(slug) || collections.includes(slug)
}

/** A seed's writes carry `context.disableRevalidate`, so the per-image hooks stay quiet and this
 * flushes every cached image read once at the end, when the run created, updated or deleted an
 * image — a reset deletes and recreates them all, and on SQLite the new rows reuse the old ids.
 *
 * Registers into payload-seed's `Symbol.for` after-seed slot without importing it (the decoupled
 * cross-package channel payload-revalidate uses too); with payload-seed absent the slot is never read. */
export const registerImageSeedListener = (sourceSlug: string): void => {
  const existing = Reflect.get(globalThis, AFTER_SEED_SLOT)
  const listeners = isRecord(existing) ? existing : {}
  listeners['pro-laico/payload-images'] = async (result: unknown): Promise<void> => {
    if (touched(result, sourceSlug)) await bustTag(IMAGES_REVALIDATE_TAG)
  }
  Reflect.set(globalThis, AFTER_SEED_SLOT, listeners)
}
