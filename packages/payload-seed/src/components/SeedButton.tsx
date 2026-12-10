import type React from 'react'

import { seedingEnabled } from '../guard'
import { SeedButtonClient, type SeedButtonProps } from './SeedButtonClient'

export type { SeedButtonProps }

/** The admin "Seed your database" button (a server component). Renders nothing unless
 * `ENABLE_SEED=true`; otherwise it asks for a second click to confirm, POSTs to the seed endpoint as the
 * logged-in user and reports the result in a toast. `seedPlugin` already adds it to
 * `admin.components.actions` — wire it yourself only when placing it elsewhere.
 *
 * @example
 * // payload.config.ts — already done for you by seedPlugin()
 * admin: { components: { actions: ['@pro-laico/payload-seed/components/SeedButton#SeedButton'] } }
 */
export const SeedButton: React.FC<SeedButtonProps> = ({ endpoint }) => (seedingEnabled() ? <SeedButtonClient endpoint={endpoint} /> : null)

export default SeedButton
