import type { SanitizedConfig } from 'payload'

import type { PayloadFontsMarker } from '../types'

/** The typed view of `config.custom.payloadFonts` — the supported way to discover the slugs the
 * plugin registered, which follow `collections.<name>.slug` / `globals.fontSet.slug`. Returns
 * `undefined` when the plugin isn't registered (or is `enabled: false`).
 *
 * @example
 * const marker = readFontsMarker(payload.config)
 * const faces = await getActiveFontFaces(payload, {
 *   fontSetSlug: marker?.fontSetSlug ?? undefined,
 *   optimizedSlug: marker?.fontOptimizedSlug,
 * })
 */
export const readFontsMarker = (config: SanitizedConfig | undefined): PayloadFontsMarker | undefined => config?.custom?.payloadFonts
