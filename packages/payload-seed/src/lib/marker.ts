import type { SanitizedConfig } from 'payload'

import type { PayloadSeedMarker } from '../types'

/** Read the typed `config.custom.payloadSeed` marker `seedPlugin` leaves on the config — the options
 * it was given, the endpoint path and the resolved assets dir — so a script can reuse them instead of
 * restating them. `undefined` when the plugin isn't installed (or `enabled: false`).
 *
 * @example
 * const payload = await getPayload({ config })
 * const options = readSeedMarker(payload.config)?.options ?? {}
 * await seed({ payload, options })
 */
export const readSeedMarker = (config: SanitizedConfig | undefined): PayloadSeedMarker | undefined => config?.custom?.payloadSeed
