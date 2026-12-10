export interface SeedResponseBody {
  error?: string
  issues?: string[]
  message?: string
}

/** Props for `SeedButton`. */
export interface SeedButtonProps {
  /** URL to POST to. Defaults to `${serverURL}${routes.api}/seed` from the Payload config. */
  endpoint?: string
}
