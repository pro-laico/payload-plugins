import { deriveVersion } from './version'
import { buildVariantUrl } from './variantUrl'
import type { GetImageUrlOptions, ImageResource } from '../../types'

/** Build one transform URL for an image (an id or a populated doc) — for OG tags, CSS backgrounds,
 * or emails. `baseUrl` defaults to `NEXT_PUBLIC_SERVER_URL`, so the URL is absolute; pass
 * `baseUrl: ''` for a relative one. A doc also supplies the default width and the cache-busting
 * version. Returns `null` for an empty resource.
 *
 * @example
 * const url = getImageUrl(page.heroImage, { width: 1200, aspectRatio: '1200:630' })
 * // or a guaranteed preset:
 * const og = getImageUrl(page.heroImage, { preset: 'og' })
 */
export const getImageUrl = (resource: ImageResource, o: GetImageUrlOptions = {}): string | null => {
  if (resource == null) return null
  const doc = typeof resource === 'object' ? resource : undefined
  const id = doc ? (doc.id == null ? '' : String(doc.id)) : String(resource)
  if (!id) return null
  const width = o.width ?? doc?.width ?? 1280
  return buildVariantUrl(id, width, {
    ...o,
    baseUrl: o.baseUrl ?? (process.env.NEXT_PUBLIC_SERVER_URL || undefined),
    version: o.version ?? deriveVersion(doc),
  })
}
