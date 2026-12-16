import type { SeedMode } from '../plugin/mode'

export interface SeedResponseBody {
  error?: string
  issues?: string[]
  message?: string
}

/** Props for `SeedButton`. */
export interface SeedButtonProps {
  /** URL to POST to. Defaults to `${serverURL}${routes.api}/seed` from the Payload config. */
  endpoint?: string
  /** The mode the main button runs. Defaults to `'update'`; the secondary button runs the other one. */
  mode?: SeedMode
}
