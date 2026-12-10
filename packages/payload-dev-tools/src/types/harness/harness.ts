import type { ReactNode } from 'react'

/** Where a test shows up. `header` / `footer` swap into the real layout via `resolveDevChrome`; the
 * other kinds render on their own `/dev/tests/<key>` page. */
export type TestKind = 'page' | 'header' | 'footer' | 'block' | 'custom'

/** One selectable version of a test. */
export type TestVersion = {
  /** Stable id, used in the stage cookie and `/api/dev/stage?version=…`. */
  id: string
  /** Chip label in the toolbar. */
  label: string
  /** A prop-less (optionally async) server component; fetch your own data inside it. */
  render: () => ReactNode | Promise<ReactNode>
}

/** A test defined with `defineTest`: a named set of versions you flip between from the toolbar. */
export type Test = {
  /** Unique id, used in the URL (`/dev/tests/<key>`) and `/api/dev/stage?test=…`. Must not contain `:`. */
  key: string
  /** Display name in the toolbar and the tests index. */
  label: string
  kind: TestKind
  /** The versions to compare; the first is shown when none is selected. */
  versions: TestVersion[]
}

export type ActiveStage = { test: Test; version: TestVersion }

/** A `Test` without its `render` functions — the serializable shape the toolbar receives. */
export type TestMeta = { key: string; label: string; kind: TestKind; versions: { id: string; label: string }[] }
