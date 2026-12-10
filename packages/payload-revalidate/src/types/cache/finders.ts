import type {
  CollectionSlug,
  FindOptions,
  GlobalSlug,
  PopulateType,
  RequestContext,
  SelectType,
  TransformCollectionWithSelect,
  TransformGlobalWithSelect,
  TypedCollectionSelect,
  TypedFallbackLocale,
  TypedGlobalSelect,
  TypedLocale,
} from 'payload'

import type { CacheDocOptions, CacheIdsOptions } from './cacheOptions'

/** Payload keeps these derivations internal (collections/config/types) — same shape, re-derived from root exports. */
export type SelectFromCollectionSlug<TSlug extends CollectionSlug> = TypedCollectionSelect[TSlug]
export type SelectFromGlobalSlug<TSlug extends GlobalSlug> = TypedGlobalSelect[TSlug]

/** A 'use cache' entry is keyed by arguments and shared across requesters — a user-scoped
 *  read would serve the first requester's view to everyone, so finders never accept these. */
type SharedReadScrub = 'req' | 'user'

export type FindDocOptions<TSlug extends CollectionSlug, TSelect extends SelectFromCollectionSlug<TSlug>> = CacheDocOptions &
  Omit<FindOptions<TSlug, TSelect>, 'collection' | 'currentDepth' | 'disableErrors' | 'limit' | 'page' | 'pagination' | SharedReadScrub>

export type FindDocByIDOptions<TSlug extends CollectionSlug, TSelect extends SelectFromCollectionSlug<TSlug>> = Omit<CacheDocOptions, 'as'> &
  Omit<
    FindOptions<TSlug, TSelect>,
    'collection' | 'currentDepth' | 'disableErrors' | 'limit' | 'page' | 'pagination' | 'sort' | 'where' | SharedReadScrub
  >

export type FindIdsOptions<TSlug extends CollectionSlug> = CacheIdsOptions &
  Omit<
    FindOptions<TSlug, Record<string, never>>,
    'collection' | 'currentDepth' | 'depth' | 'disableErrors' | 'joins' | 'populate' | 'select' | 'showHiddenFields' | SharedReadScrub
  >

export interface FindGlobalOptions<TSelect extends SelectType = SelectType> extends Omit<CacheDocOptions, 'as'> {
  context?: RequestContext
  depth?: number
  fallbackLocale?: TypedFallbackLocale
  locale?: 'all' | TypedLocale
  overrideAccess?: boolean
  populate?: PopulateType
  select?: TSelect
  showHiddenFields?: boolean
}

/** What `findIds` resolves: the matching ids plus Payload's pagination meta. */
export interface IdsResult {
  ids: (string | number)[]
  page: number
  totalDocs: number
  totalPages: number
  hasNextPage: boolean
  hasPrevPage: boolean
}

export interface CacheFinders {
  /**
   * Fetch an id-list (plus pagination meta) and tag the surrounding `'use cache'` entry
   * with the collection's list tag — it busts on membership changes (create/delete/publish),
   * or on reorders too when `list` names a declared scope. Forced to `select: {}`: render each
   * item through its own id-keyed getter so content edits refresh only that item.
   *
   * @example
   * export async function getRecentPostIds() {
   *   'use cache'
   *   const { ids } = await findIds('posts', { sort: '-createdAt', limit: 12, list: 'recent' })
   *   return ids
   * }
   */
  findIds: <TSlug extends CollectionSlug>(collection: TSlug, options?: FindIdsOptions<TSlug>) => Promise<IdsResult>
  /**
   * Fetch a global and tag the surrounding `'use cache'` entry with its global tag (plus tags
   * for anything it embeds at `depth > 0`), so saving the global busts exactly this entry.
   * Defaults to `depth: 0`.
   *
   * @example
   * export async function getSettings() {
   *   'use cache'
   *   return findGlobal('site-settings')
   * }
   */
  findGlobal: <TSlug extends GlobalSlug, TSelect extends SelectFromGlobalSlug<TSlug>>(
    slug: TSlug,
    options?: FindGlobalOptions<TSelect>,
  ) => Promise<TransformGlobalWithSelect<TSlug, TSelect>>
  /**
   * Fetch the first doc matching a query and tag the surrounding `'use cache'` entry with its
   * doc tag. Pass `as` (e.g. the slug you queried by) to also tag the alias — that tag is applied
   * even when the result is `null`, so a cached miss purges the moment that slug is created.
   * Defaults to `depth: 0`; resolves `null` when nothing matches.
   *
   * @example
   * export async function getPostBySlug(slug: string) {
   *   'use cache'
   *   return findDoc('posts', { where: { slug: { equals: slug } }, as: slug })
   * }
   */
  findDoc: <TSlug extends CollectionSlug, TSelect extends SelectFromCollectionSlug<TSlug>>(
    collection: TSlug,
    options?: FindDocOptions<TSlug, TSelect>,
  ) => Promise<TransformCollectionWithSelect<TSlug, TSelect> | null>
  /**
   * Fetch one doc by id and tag the surrounding `'use cache'` entry with its doc tag — the
   * atomic, id-keyed cache unit: editing the doc busts exactly this entry. Defaults to
   * `depth: 0`; resolves `null` (instead of throwing) when the doc doesn't exist.
   *
   * @example
   * export async function getPost(id: string | number) {
   *   'use cache'
   *   return findDocByID('posts', id)
   * }
   */
  findDocByID: <TSlug extends CollectionSlug, TSelect extends SelectFromCollectionSlug<TSlug>>(
    collection: TSlug,
    id: string | number,
    options?: FindDocByIDOptions<TSlug, TSelect>,
  ) => Promise<TransformCollectionWithSelect<TSlug, TSelect> | null>
}
