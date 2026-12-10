import type { Payload } from 'payload'

import type { Test } from '../harness/harness'

/** `createDevPage`'s argument. */
export type CreateDevPageOptions = {
  /** A Payload instance or the promise from `getPayload({ config })`. */
  payload: Payload | Promise<Payload>
  /** Tests to serve at `/dev/tests/<key>`; pass the same array you give `<DevToolbar />`. */
  tests?: Test[]
  /** Override the dev gate. Default: `NODE_ENV === 'development'`; can never turn on in production. */
  enabled?: boolean
}

export type DevPageProps = { params: Promise<{ view?: string[] }>; searchParams?: Promise<Record<string, string | string[] | undefined>> }
