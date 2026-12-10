import type { SanitizedConfig } from 'payload'

import type { PayloadDevToolsMarker } from '../types'

/**
 * Read this plugin's `config.custom.payloadDevTools` marker: the resolved `devRoute` and `regions`
 * plus the options as passed. `undefined` when the plugin isn't installed or is disabled (a disabled
 * plugin writes no marker).
 *
 * @example
 * const marker = readDevToolsMarker(payload.config)
 * const devRoute = marker?.devRoute ?? '/dev'
 */
export const readDevToolsMarker = (config: SanitizedConfig | undefined): PayloadDevToolsMarker | undefined => config?.custom?.payloadDevTools
