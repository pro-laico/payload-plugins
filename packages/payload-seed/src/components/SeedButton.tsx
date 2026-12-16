import type React from 'react'

import { seedingEnabled } from '../guard'
import { SeedButtonClient, type SeedButtonProps } from './SeedButtonClient'

export type { SeedButtonProps }

/** The admin seed buttons (a server component). Renders nothing unless `ENABLE_SEED=true`; otherwise
 * it shows "Seed your database" (an `'update'` run: only what changed) and "Reset and reseed" (a
 * `'reset'` run, which asks for a second click to confirm). Each POSTs to the seed endpoint as the
 * logged-in user and reports the result in a toast. `seedPlugin` already adds it to
 * `admin.components.actions` — wire it yourself only when placing it elsewhere.
 *
 * @example
 * // payload.config.ts — already done for you by seedPlugin()
 * admin: { components: { actions: ['@pro-laico/payload-seed/components/SeedButton#SeedButton'] } }
 */
export const SeedButton: React.FC<SeedButtonProps> = ({ endpoint, mode }) =>
  seedingEnabled() ? <SeedButtonClient endpoint={endpoint} mode={mode} /> : null

export default SeedButton
