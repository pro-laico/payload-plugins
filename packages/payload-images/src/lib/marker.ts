import type { SanitizedConfig } from 'payload'

import type { PayloadImagesMarker } from '../types'

/** Read the plugin's resolved settings (slugs, pixelStep, prewarm config) off
 * `config.custom.payloadImages`. Returns `undefined` when the plugin isn't registered or is disabled.
 *
 * @example
 * const payload = await getPayload({ config })
 * const slug = readImagesMarker(payload.config)?.sourceSlug ?? 'images'
 * const { docs } = await payload.find({ collection: slug, limit: 10 })
 */
export const readImagesMarker = (config: SanitizedConfig | undefined): PayloadImagesMarker | undefined => config?.custom?.payloadImages
