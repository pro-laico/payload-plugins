import config from '@payload-config'
import { getPayload } from 'payload'
import { createCachedImageFor } from '@pro-laico/payload-images/cache'

/**
 * The project's Sanity-style image getter, seeded ONCE with this app's Payload handle —
 * `createCachedImageFor` takes the `getPayload` promise as-is (only `fetch()` awaits it):
 *
 *   const img = await imageFor(id).aspectRatio('16:9').blur('md').fetch()
 *   if (img) return <ResponsiveImage {...img} sizes="50vw" />
 *
 * The read runs inside the plugin's own tagged 'use cache' scope, so a page that renders images
 * still prerenders, and editing or deleting an image refreshes its entries — nothing to wire up.
 */
export const imageFor = createCachedImageFor(getPayload({ config }))
