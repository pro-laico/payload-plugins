import type { CollectionSlug, DataFromGlobalSlug, GlobalSlug, RequiredDataFromCollectionSlug } from 'payload'

import type { FileToken, Ref } from '../tokens/tokens'

/** Widens a data type so every nested field also accepts a `Ref` token — for typing seed fragments built outside `defineSeed`. */
export type WithRefs<T> = T extends Ref
  ? T
  : T extends Date
    ? T
    : T extends (infer U)[]
      ? Array<WithRefs<U> | Ref>
      : T extends object
        ? { [K in keyof T]: WithRefs<T[K]> | Ref }
        : T

/** One collection seed record: the collection's create data (refs allowed), a required `_key`, and an optional `_file`. */
export type CollectionSeedData<TSlug extends CollectionSlug> = WithRefs<RequiredDataFromCollectionSlug<TSlug>> & {
  _key: string
  _file?: FileToken
}

/** A global's seed data: its fields (refs allowed) without `id`, `globalType` or timestamps. */
export type GlobalSeedData<TSlug extends GlobalSlug> = WithRefs<
  Omit<DataFromGlobalSlug<TSlug>, 'id' | 'globalType' | 'createdAt' | 'updatedAt'>
>
