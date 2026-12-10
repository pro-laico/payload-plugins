import type { EndpointAccess } from '../../_kit'
import type { DependencyRule } from './dependencyRule'
import type { CollectionRevalidateConfig } from './collectionConfig'

/** Gates for the plugin's HTTP endpoints (`options.access`). */
export interface RevalidateAccessOptions {
  /** Gates both `GET` and `POST /revalidate-map`. Default: open in dev, requires a logged-in user in
   * production (an unauthenticated prod request gets a 404 that hides the endpoint's existence). */
  inspect?: EndpointAccess
}

/** Options for `revalidatePlugin()`. Every key is optional — `revalidatePlugin()` alone tracks every
 * collection and global. */
export interface RevalidatePluginOptions {
  /** Register no hooks or endpoints when false. Default `true`. */
  enabled?: boolean
  /** Per-collection settings, keyed by your collection slugs. Every collection is hooked whether
   * you list it here or not. List one only to tune it, or set it to `false` to stop revalidating it.
   * These settings merge over the collection's own `custom.revalidate`, and these win.
   *
   * - `idField`: second doc tag for slug-keyed reads (default `'slug'` when the field exists)
   * - `lists`: named list scopes and the fields that re-sort or re-filter them
   * - `extraTags`: fixed tags busted on every write to the collection
   *
   * @example
   * collections: {
   *   posts: { lists: { recent: ['publishedAt'] } },
   *   'audit-logs': false,
   * }
   */
  collections?: Partial<Record<string, CollectionRevalidateConfig | false>>
  /** Opt one of your globals out by setting its slug to `false`. Every global is tracked by default.
   * Its edits bust `global:<slug>`, the tag `findGlobal` attaches. Globals have no other settings.
   *
   * @example
   * globals: { 'admin-preferences': false }
   */
  globals?: Partial<Record<string, false>>
  /** This plugin's own knobs.
   *
   * - `prefix`
   * - `rules`
   * - `observe`
   * - `advisories`
   * - `access` */
  options?: RevalidateOptions
}

/** The plugin's own knobs (`revalidatePlugin({ options })`). */
export interface RevalidateOptions {
  /** Namespaces every tag the plugin builds. The `:` separator is added for you. Use it when two
   * Payload apps share one Next cache. `extraTags` and rule `bust` tags are not prefixed.
   * Default `''`.
   *
   * @example
   * prefix: 'app' // posts:my-slug → app:posts:my-slug
   */
  prefix?: string
  /** Manual busts for dependencies the plugin can't see, such as content copied from one
   * collection into another by a build step. Default `[]`.
   *
   * - `on`: collection slug whose writes trigger the rule
   * - `bust`: tags to bust, used exactly as written
   * - `whenFields`: only fire when one of these fields changed
   *
   * @example
   * rules: [{ on: 'faqs', bust: ['services'], whenFields: ['question', 'answer'] }]
   */
  rules?: DependencyRule[]
  /** Force the dependency-map observation on in production. Default: dev only. Off means the
   * `/api/revalidate-map` endpoints aren't registered at all. */
  observe?: boolean
  /** Print the dev-only anti-pattern advisories to the console (bake-ins, undeclared list scopes,
   * content-carrying `cacheIds`, risky aliases). Default `false` — the `/dev/revalidate` map
   * surfaces the same findings without flooding the dev logs. Hard failures (untagged entries,
   * dropped tags) always print regardless. */
  advisories?: boolean
  /** Per-endpoint gates for the plugin's HTTP endpoints.
   *
   * - `inspect` — gates `GET` + `POST /revalidate-map`; default open in dev, requires a user in production */
  access?: RevalidateAccessOptions
}

/** `RevalidatePluginOptions` with the defaults applied — same keys, same nesting. */
export interface ResolvedRevalidateOptions {
  enabled: boolean
  collections: Partial<Record<string, CollectionRevalidateConfig | false>>
  globals: Partial<Record<string, false>>
  options: { prefix: string; rules: DependencyRule[]; observe: boolean; advisories: boolean; access: { inspect: EndpointAccess | undefined } }
}
