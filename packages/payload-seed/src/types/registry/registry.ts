/** The seeded collections' `_key`s (and global slugs), injected into `payload-types.ts` by
 * `generate:types` so `ref(collection, key)` is type-checked. Global augmentation — you never import or
 * fill it by hand; until types are generated, refs are only validated at runtime. */
export interface SeedRegistry {}

type Resolve<K extends string, D> = K extends keyof SeedRegistry ? SeedRegistry[K] : D

export type RegistryCollections = Resolve<'collections', Record<string, string>>

export type RegistryCollectionSlug = keyof RegistryCollections & string

export type RegistryKey<C extends RegistryCollectionSlug> = RegistryCollections[C] & string

export type RegistryGlobal = Resolve<'globals', string>
