import type { RegistryCollectionSlug, RegistryKey } from '../registry/registry'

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

export type AnyRef = Ref

export type AnyToken = Ref | FileToken
