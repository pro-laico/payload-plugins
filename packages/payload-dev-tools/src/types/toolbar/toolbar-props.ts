import type { Test } from '../harness/harness'

/** An extra entry in the toolbar's Pages view, e.g. your own `/dev/blocks` lab. */
export type DevLink = { href: string; title: string }

/** `<DevToolbar />`'s props. */
export type DevToolbarProps = {
  /** Tests to show in the Tests view; pass the same array you give `createDevPage`. */
  tests?: Test[]
  /** Extra links added to the Pages view. */
  links?: DevLink[]
  /** Override the dev gate. Default: `NODE_ENV === 'development'`; can never turn on in production. */
  enabled?: boolean
}
