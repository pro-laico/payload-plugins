/** Every cached image read carries this tag, so one bust flushes them all — the after-seed
 * listener uses it, and an app can too (`revalidateTag('payload-images', { expire: 0 })`). */
export const IMAGES_REVALIDATE_TAG = 'payload-images'

/** The per-image tag: one image's cached reads, every declared render of it. The collection is
 * part of the tag so a renamed source collection can't collide with another plugin instance's ids.
 *
 * @example
 * revalidateTag(imageRevalidateTag('images', id), { expire: 0 })
 */
export const imageRevalidateTag = (collection: string, id: string | number): string => `${IMAGES_REVALIDATE_TAG}:${collection}:${id}`
