import type { SanitizedConfig } from 'payload'

import type { PayloadMuxMarker } from '../types'

/** The typed view of `config.custom.payloadMux`: the options the plugin was called with plus the
 * `mux-video` slug and endpoint paths it registered. The supported way to find the collection's
 * slug, since it follows `collections.muxVideo.slug`. Returns `undefined` when the plugin isn't
 * registered.
 *
 * @example
 * const slug = readMuxMarker(payload.config)?.muxVideoSlug ?? 'mux-video'
 * const { docs } = await payload.find({ collection: slug, limit: 10 })
 */
export const readMuxMarker = (config: SanitizedConfig | undefined): PayloadMuxMarker | undefined => config?.custom?.payloadMux
