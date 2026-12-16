import { isRecord } from './_kit'
import type { AnyToken, FileToken, Localized, Ref, RegistryCollectionSlug, RegistryCollections, SeedLocale } from './types'

export type { AnyRef, AnyToken, FileToken, Localized, Ref } from './types'

/** Point a relationship/upload field at another seeded doc by its `_key`. Records a dependency edge so
 * the target is created first; both arguments are type-checked once `generate:types` has filled the
 * `SeedRegistry`. Inside a `defineSeed` builder, prefer the `ref` it hands you — import this one for
 * fragments built outside a builder (helpers, tests).
 *
 * @example
 * defineSeed('posts', ({ ref }) => [{ _key: 'launch', title: 'We launched', heroImage: ref('media', 'post') }])
 */
export function ref<C extends RegistryCollectionSlug>(collection: C, key: RegistryCollections[C] & string): Ref<C> {
  return { __seedRef: 'doc', collection, key }
}

/** Attach a source file to a seeded doc via its `_file` meta-key. `name` resolves under
 * `<assetsDir>/<collection subdir>/` (an absolute path is used as-is; image extensions are forgiving).
 * `options` is merged into a `custom.seedAsset` collection's ingest source (e.g. a Mux `playbackPolicy`).
 * Only valid on upload and `custom.seedAsset` collections.
 *
 * @example
 * defineSeed('media', ({ file }) => [{ _key: 'serviceA', _file: file('service-a.jpg'), alt: 'Consulting service' }])
 */
export function file(name: string, options: Record<string, unknown> = {}): FileToken {
  return { __seedRef: 'file', name, options }
}

/** Give a `localized: true` field one value per locale. The default locale's value is written with
 * the doc; each other locale you list is written in a follow-up update, and a locale you leave out
 * falls back as your Payload config says. It must be the whole value of a localized field — at any
 * depth (inside a group, an array row, a block) — and a value may itself hold `ref()` tokens.
 *
 * @example
 * defineSeed('posts', ({ t }) => [{ _key: 'launch', slug: 'launch', title: t({ en: 'We launched', es: 'Lanzamos' }) }])
 */
export function t<V, const L extends SeedLocale = never>(values: { [K in L]: V } & Partial<Record<SeedLocale, V>>): Localized<V, L> {
  return { __seedRef: 'locale', values }
}

/** Type guard: is `value` a `ref()` token? */
export function isRef(value: unknown): value is Ref {
  return isRecord(value) && value.__seedRef === 'doc'
}

/** Type guard: is `value` a `file()` token? */
export function isFileToken(value: unknown): value is FileToken {
  return isRecord(value) && value.__seedRef === 'file'
}

/** Type guard: is `value` a `t()` token? */
export function isLocalized(value: unknown): value is Localized {
  return isRecord(value) && value.__seedRef === 'locale' && isRecord(value.values)
}

export function isAnyToken(value: unknown): value is AnyToken {
  return isRef(value) || isFileToken(value)
}
