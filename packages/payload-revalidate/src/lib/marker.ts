import type { Payload, SanitizedConfig } from 'payload'

import { isRecord } from '../_kit'
import { createTags } from './tags'
import type { PayloadRevalidateMarker, Tags } from '../types'

/** For hand-built config sources (see MapConfigSource) where `custom` is genuinely unknown. */
export const isRevalidateMarker = (value: unknown): value is PayloadRevalidateMarker => isRecord(value)

/** Read the plugin's resolved settings (`prefix`, `observe`, `lists`, `extraTags`, `rules`, map
 * `endpointPath`) from a sanitized config; `undefined` when `revalidatePlugin` isn't installed.
 *
 * @example
 * const marker = readRevalidateMarker(payload.config)
 * if (marker?.endpointPath) console.log(`map at ${marker.endpointPath}`)
 */
export const readRevalidateMarker = (config: SanitizedConfig | undefined): PayloadRevalidateMarker | undefined =>
  config?.custom?.payloadRevalidate

/** Tag builders that apply the configured `prefix`, for the rare hand-spelled `cacheTag` /
 * `revalidateTag` the finders don't cover. Prefer the finders, which tag for you.
 *
 * @example
 * const tags = tagsFor(payload)
 * revalidateTag(tags.list('posts', { scope: 'featured' })) // 'posts:list:featured' with no prefix
 */
export const tagsFor = (payload: Payload): Tags => createTags(readRevalidateMarker(payload.config)?.prefix)
