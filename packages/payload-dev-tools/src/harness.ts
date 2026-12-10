import type { ActiveStage, Test, TestMeta } from './types'

/**
 * Define a toolbar test: a named set of versions you flip between from the `<DevToolbar />`. An
 * identity helper that only adds typing. `page` / `block` / `custom` tests render on their own
 * `/dev/tests/<key>` page; `header` / `footer` tests swap into your real layout via `resolveDevChrome`.
 * Pass the same array of tests to `createDevPage` and `<DevToolbar tests={…} />`.
 *
 * @example
 * export const heroTest = defineTest({
 *   key: 'hero',
 *   label: 'Homepage hero',
 *   kind: 'page',
 *   versions: [
 *     { id: 'bold', label: 'Bold', render: () => <BoldHero /> },
 *     { id: 'split', label: 'Split', render: async () => <SplitHero data={await load()} /> },
 *   ],
 * })
 */
export const defineTest = (test: Test): Test => test

export const toTestMeta = (tests: Test[]): TestMeta[] =>
  tests.map((t) => ({ key: t.key, label: t.label, kind: t.kind, versions: t.versions.map((v) => ({ id: v.id, label: v.label })) }))

export const parseStage = (raw: string | undefined, tests: Test[]): ActiveStage | null => {
  if (!raw) return null
  let decoded = raw
  try {
    decoded = decodeURIComponent(raw)
  } catch {
    return null
  }
  const sep = decoded.indexOf(':')
  if (sep < 1) return null
  const test = tests.find((t) => t.key === decoded.slice(0, sep))
  const version = test?.versions.find((v) => v.id === decoded.slice(sep + 1))
  return test && version ? { test, version } : null
}
