import type { ReactNode } from 'react'

import type { Test } from './harness'

/** `resolveDevChrome`'s argument. */
export type ResolveDevChromeOptions = {
  /** Your tests; only the `header` / `footer` kinds are considered. */
  tests: Test[]
  /** The real header, returned when no header variant is selected. */
  header: ReactNode
  /** The real footer, returned when no footer variant is selected. */
  footer: ReactNode
  /** Override the dev gate. Default: `NODE_ENV === 'development'`; can never turn on in production. */
  enabled?: boolean
}
