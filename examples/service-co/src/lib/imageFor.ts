import config from '@payload-config'
import { getPayload } from 'payload'
import { createCachedImageFor } from '@pro-laico/payload-images/cache'

/**
 * The project's Sanity-style image getter, seeded ONCE with this app's Payload handle —
 * `createCachedImageFor` takes the `getPayload` promise as-is (only `fetch()` awaits it):
 *
 *   const img = await imageFor(id).aspectRatio('4:3').blur('md').fetch()
 *   if (img) return <ResponsiveImage {...img} sizes="50vw" />
 *
 * The read runs inside the plugin's own tagged 'use cache' scope: each (image, render) is one
 * entry, so pages that render images still prerender, and the plugin's write hooks refresh an
 * image's entries when it is edited or deleted. Nothing to wire up here.
 */
export const imageFor = createCachedImageFor(getPayload({ config }))
