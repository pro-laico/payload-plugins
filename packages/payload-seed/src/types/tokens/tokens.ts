import type { TypedLocale } from 'payload'

import type { RegistryCollectionSlug, RegistryDefaultLocale, RegistryKey } from '../registry/registry'

/** A `ref()` token: a pointer to another seeded doc by collection and `_key`, resolved to its id at seed time. */
export interface Ref<C extends RegistryCollectionSlug = RegistryCollectionSlug> {
  readonly __seedRef: 'doc'
  readonly collection: C
  readonly key: RegistryKey<C>
}

/** A `file()` token: a source file to attach on a record's `_file`, plus optional ingest options. */
export interface FileToken {
  readonly __seedRef: 'file'
  readonly name: string
  readonly options: Record<string, unknown>
}

/** A locale code: your configured locales once `generate:types` has run, any string before. */
export type SeedLocale = [Extract<TypedLocale, string>] extends [never] ? string : Extract<TypedLocale, string>

/** The default locale a required field's `t()` must carry: known once `generate:types` has run on a
 * localized config, `never` (no requirement) before. */
export type SeedDefaultLocale = Extract<RegistryDefaultLocale, SeedLocale>

/** A `t()` token: one value per locale for a `localized: true` field, written locale by locale at seed
 * time. `L` is the locales it is known to carry: a required field asks for the default locale there,
 * so a `t()` without it is a type error on that field. */
export interface Localized<T = unknown, L extends SeedLocale = never> {
  readonly __seedRef: 'locale'
  readonly values: { [K in L]: T } & Partial<Record<SeedLocale, T>>
}

export type AnyRef = Ref

export type AnyToken = Ref | FileToken
