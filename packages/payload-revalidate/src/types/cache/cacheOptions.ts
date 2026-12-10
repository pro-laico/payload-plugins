import type { Payload } from 'payload'

import type { Tags } from './tagOptions'
import type { WalkOptions } from './walk'
import type { CacheFinders } from './finders'

interface BaseOptions {
  /** Read drafts. One flag drives both the fetch and the `:draft` tag variants. */
  draft?: boolean
  /** Extra raw tags to attach to the entry (prefix them yourself, e.g. via `tagsFor(payload)`). */
  tags?: string[]
  /** Display name for this read in the `/dev/revalidate` map and dev warnings. */
  label?: string
}

export interface CacheDocOptions extends BaseOptions {
  /**
   * Alias value for the doc's alias tag (e.g. the slug you queried by → `posts:my-slug`).
   * Overrides the collection's `idField`, and tags even a `null` result so a cached miss
   * purges as soon as that alias is created.
   */
  as?: string | number
  /**
   * Bake-in walk: also tag every doc embedded in the result (populated relationships,
   * uploads, joins, rich-text links), so editing an embedded doc busts this entry too.
   * Pass `false` to skip it, or `{ maxTags }` to change the cap (default 64).
   */
  walk?: false | WalkOptions
}

export interface CacheIdsOptions extends BaseOptions {
  /**
   * Name of a declared list scope (`revalidatePlugin({ collections: { posts: { lists: { recent: ['createdAt'] } } } })`).
   * Gives the id-list its own scope tag (`posts:list:recent`) that also busts when the
   * scope's fields change — use it whenever the list is sorted or filtered by a field.
   */
  list?: string
}

export interface FinishInput {
  payload: Payload
  tags: Tags
  observe: boolean
  advise: boolean
  kind: 'doc' | 'global'
  collection?: string
  global?: string
  as?: string | number
  staticTags: string[]
  value: unknown
  slug: string
  options: CacheDocOptions
}

export interface CacheHelpers extends CacheFinders {
  /**
   * Low-level primitive behind `findDoc` / `findDocByID`: tag the surrounding `'use cache'`
   * entry for a doc you already fetched, then return it unchanged. Use it when a finder
   * can't express the read (several reads in one entry, post-processed results).
   *
   * @example
   * export async function getPostWithAuthor(id: string) {
   *   'use cache'
   *   const post = await payload.findByID({ collection: 'posts', id, depth: 1 })
   *   return cacheDoc(post, 'posts')
   * }
   */
  cacheDoc: <T>(doc: T, collection: string, options?: CacheDocOptions) => Promise<T>
  /**
   * Low-level primitive behind `findIds`: tag the surrounding `'use cache'` entry with the
   * collection's list tag (membership only) for a result you already fetched — a
   * `find()` result or an array of docs — then return it unchanged.
   *
   * @example
   * export async function getSitemap() {
   *   'use cache'
   *   const res = await payload.find({ collection: 'posts', select: { slug: true }, pagination: false })
   *   return cacheIds(res, 'posts', { list: 'sitemap' })
   * }
   */
  cacheIds: <T>(result: T, collection: string, options?: CacheIdsOptions) => Promise<T>
  /**
   * Low-level primitive behind `findGlobal`: tag the surrounding `'use cache'` entry for a
   * global you already fetched, then return it unchanged.
   *
   * @example
   * const nav = await payload.findGlobal({ slug: 'nav' })
   * return cacheGlobal(nav, 'nav')
   */
  cacheGlobal: <T>(doc: T, slug: string, options?: CacheDocOptions) => Promise<T>
  /**
   * Manually bust one doc's tags (published and `:draft` lanes, prefix-aware). The plugin's
   * hooks already do this on every Payload write — reach for it only for changes made outside Payload.
   *
   * @example
   * await revalidateDoc('posts', post.id)
   */
  revalidateDoc: (slug: string, id: string | number) => Promise<void>
  /**
   * Manually bust a collection's bare list tag plus every declared list scope.
   *
   * @example
   * await revalidateList('posts')
   */
  revalidateList: (slug: string) => Promise<void>
  /**
   * Manually bust a global's tags (published and `:draft` lanes).
   *
   * @example
   * await revalidateGlobal('site-settings')
   */
  revalidateGlobal: (slug: string) => Promise<void>
  /**
   * Bust the `all` tag — every entry tagged through these helpers. A blunt instrument.
   *
   * @example
   * await revalidateAll()
   */
  revalidateAll: () => Promise<void>
}
