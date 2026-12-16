/** The seeded collections' `_key`s (and global slugs), plus the default locale and localized fields of
 * a localized config, injected into `payload-types.ts` by `generate:types` so `ref(collection, key)`
 * and `t()` are type-checked. Global augmentation — you never import or fill it by hand; until types
 * are generated, refs and `t()` placement are only validated at runtime. */
export interface SeedRegistry {}

type Resolve<K extends string, D> = K extends keyof SeedRegistry ? SeedRegistry[K] : D

export type RegistryCollections = Resolve<'collections', Record<string, string>>

export type RegistryCollectionSlug = keyof RegistryCollections & string

export type RegistryKey<C extends RegistryCollectionSlug> = RegistryCollections[C] & string

export type RegistryGlobal = Resolve<'globals', string>

/** The config's default locale, injected next to the `_key`s when the config is localized. `never`
 * until types are generated (or without localization), which switches the check that uses it off. */
export type RegistryDefaultLocale = Resolve<'defaultLocale', never>

type RegistryLocalized = Resolve<'localized', { collections: Record<string, string>; globals: Record<string, string> }>

/** The localized fields of one seeded collection or global, as paths (`'title' | 'sections.heading'`):
 * where a `t()` may sit. `string` - anywhere - until types are generated for that slug. */
export type RegistryLocalizedPaths<Kind extends 'collections' | 'globals', Slug extends string> = Slug extends keyof RegistryLocalized[Kind]
  ? RegistryLocalized[Kind][Slug] & string
  : string

/** What `generate:types` records about a config's localization. `collections` and `globals` map each
 * seeded slug to the TypeScript type members naming its localized fields (none: `t()` fits nowhere). */
export interface SeedLocalization {
  defaultLocale: string | undefined
  collections: Record<string, string[]>
  globals: Record<string, string[]>
}
