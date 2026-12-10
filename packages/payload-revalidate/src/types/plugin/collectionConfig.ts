/** One collection's tracking config — set under `revalidatePlugin({ collections: { [slug]: … } })`
 * or on the collection itself as `custom.revalidate`. */
export interface CollectionRevalidateConfig {
  /** Field used for the alias doc tag (`posts:my-slug`). Default `'slug'` when the collection has a
   * top-level slug field, otherwise `false` (id-keyed tags only). */
  idField?: string | false
  /** Declared list scopes: `{ scope: [determinant fields] }`. A scope gets its own list tag
   * (`posts:list:featured`) that busts on membership changes AND when one of its fields changes —
   * pass the scope name as a finder's `list` option. The `{ fields }` object form is the
   * future-extension slot. */
  lists?: Record<string, string[] | { fields: string[] }>
  /** Fixed tags busted (verbatim, not prefixed) on every write to this collection; tag your own
   * cached reads with them to refresh content that bakes this collection in. */
  extraTags?: string[]
}

/** The `custom.revalidate` value a collection (or global, `false` only) can ship without importing
 * this package: a `CollectionRevalidateConfig`, or `false` to opt out of revalidation.
 *
 * @example
 * { slug: 'iconRequest', custom: { revalidate: false }, fields: [...] }
 */
export type RevalidateMarker = false | CollectionRevalidateConfig

export interface CollectionSettings {
  idField: string | false
  lists: Record<string, string[]>
  extraTags: string[]
}
