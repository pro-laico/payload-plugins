import type { CollectionSlug, DataFromGlobalSlug, GlobalSlug, RequiredDataFromCollectionSlug } from 'payload'

import type { RegistryLocalizedPaths } from '../registry/registry'
import type { FileToken, Localized, Ref, SeedDefaultLocale } from '../tokens/tokens'

/** The locale a field's `t()` has to carry: the default one when the field is required (it can't be
 * left to fallback - the default-locale write would have no value), none when it is optional. */
type MustCarry<V> = undefined extends V ? never : null extends V ? never : SeedDefaultLocale

/** A data type whose fields also accept a `ref()` token and, where `Paths` lists the field, a `t()`
 * token. `Prefix` is the path walked so far (`'sections.'`): rows add no index and blocks no slug, to
 * match the paths `generate:types` records. Nothing inside a `t()` takes another one. */
type Widen<T, Paths extends string, Prefix extends string> = T extends Ref
  ? T
  : T extends Date
    ? T
    : T extends (infer U)[]
      ? Array<Widen<U, Paths, Prefix> | Ref>
      : T extends object
        ? { [K in keyof T]: Field<T[K], Paths, `${Prefix}${K & string}`> }
        : T

type Field<V, Paths extends string, Path extends string> =
  | Widen<V, Paths, `${Path}.`>
  | Ref
  | (Path extends Paths ? Token<V> : Token<V> & NotLocalized<Path>)

type Token<V> = Localized<Widen<V, never, ''> | Ref, MustCarry<V>>

/** Never satisfied: it stands where a `t()` is not allowed, so the type error on one names the reason
 * and the field instead of listing what a `Ref` is made of. */
interface NotLocalized<Path extends string> {
  readonly 'this field is not localized, so it takes a plain value and not a t()': Path & never
}

/** Widens a data type so every nested field also accepts a `ref()` token, or a `t()` token carrying
 * one value per locale — for typing seed fragments built outside `defineSeed`. A required field's
 * `t()` must include the default locale. It does not know which fields are localized, so it takes a
 * `t()` on any of them; `CollectionSeedData` and `GlobalSeedData` do know. */
export type WithRefs<T> = Widen<T, string, ''>

/** One collection seed record: the collection's create data (refs allowed, `t()` allowed on its localized fields), a required `_key`, and an optional `_file`. */
export type CollectionSeedData<TSlug extends CollectionSlug> = Widen<
  RequiredDataFromCollectionSlug<TSlug>,
  RegistryLocalizedPaths<'collections', TSlug>,
  ''
> & {
  _key: string
  _file?: FileToken
}

/** A global's seed data: its fields (refs allowed, `t()` allowed on its localized fields) without `id`, `globalType` or timestamps. */
export type GlobalSeedData<TSlug extends GlobalSlug> = Widen<
  Omit<DataFromGlobalSlug<TSlug>, 'id' | 'globalType' | 'createdAt' | 'updatedAt'>,
  RegistryLocalizedPaths<'globals', TSlug>,
  ''
>
