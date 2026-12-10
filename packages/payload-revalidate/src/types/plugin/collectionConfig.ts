/** One collection's tracking config. Set it in either of two places:
 *
 * - `revalidatePlugin({ collections: { [slug]: … } })`: in your app config.
 * - `custom: { revalidate: … }` on the collection itself: no import needed, which is how plugins
 *   ship defaults for their own collections.
 *
 * When both are set they merge key by key and the plugin option wins. Setting the slug to `false`
 * in the plugin options always opts the collection out. `custom.revalidate: false` opts it out
 * unless the plugin options give that slug a config object.
 *
 * Every key is optional. With none, the collection still gets its doc tags and one bare list tag.
 *
 * @example
 * revalidatePlugin({
 *   collections: {
 *     posts: {
 *       idField: 'slug',
 *       lists: { recent: ['publishedAt'], featured: ['featured', 'publishedAt'] },
 *       extraTags: ['site-search'],
 *     },
 *   },
 * })
 */
export interface CollectionRevalidateConfig {
  /** Field whose value becomes a second doc tag, so a read keyed by slug (`posts:my-slug`) busts
   * along with the id tag (`posts:42`). Renaming busts both the old and the new value.
   *
   * Default: `'slug'` if the collection has a top-level `slug` field, otherwise `false` (id tags
   * only). Pass `as: value` to `findDoc` so the read carries this tag.
   *
   * @example
   * { idField: 'uid' } // busts posts:<uid> alongside posts:<id>
   */
  idField?: string | false
  /** Named list scopes. Each scope is a list your site renders (recent posts, featured posts, a
   * category archive) together with the fields that decide its order or membership.
   *
   * A scope gets its own tag, `posts:list:<scope>`. That tag busts when a doc is created, deleted,
   * published, unpublished, trashed or restored, AND when one of the scope's fields changes on any
   * doc. Pass the scope name as the finder's `list` option: `findIds('posts', { list: 'recent' })`.
   *
   * Without a scope, a list read only gets the bare `posts` tag, which busts on membership changes
   * alone, so a re-sort by `publishedAt` would leave it stale. Fields may be dotted paths
   * (`meta.featured`). Relationship fields compare by id.
   *
   * @example
   * { lists: { recent: ['publishedAt'], byCategory: ['category'], featured: { fields: ['featured'] } } }
   */
  lists?: Record<string, string[] | { fields: string[] }>
  /** Fixed tags busted on every write to this collection (draft-only saves bust `<tag>:draft`
   * instead). Tags are used exactly as written: `options.prefix` is not added.
   *
   * Use them for cached reads that bake this collection's content in, where the doc tags don't
   * reach. Tag the read yourself with the finder's `tags` option.
   *
   * @example
   * // config
   * { extraTags: ['nav'] }
   * // getter
   * findGlobal('header', { tags: ['nav'] })
   */
  extraTags?: string[]
}

/** The `custom.revalidate` value a collection or global can ship without importing this package.
 *
 * - On a collection: a `CollectionRevalidateConfig`, or `false` to opt out.
 * - On a global: `false` only, to opt out.
 *
 * Plugin options take precedence; see `CollectionRevalidateConfig`.
 *
 * @example
 * { slug: 'iconRequest', custom: { revalidate: false }, fields: [...] }
 * { slug: 'icons', custom: { revalidate: { extraTags: ['payload-icons'] } }, fields: [...] }
 */
export type RevalidateMarker = false | CollectionRevalidateConfig

export interface CollectionSettings {
  idField: string | false
  lists: Record<string, string[]>
  extraTags: string[]
}
