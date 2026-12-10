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
  /** Tracking config for YOUR collections, keyed by slug; `false` opts one out. This plugin registers
   * no collections of its own — it annotates the ones you already have, so there's no `slug` /
   * `overrides` here, just the per-collection settings.
   *
   * - `idField`
   * - `lists`
   * - `extraTags` */
  collections?: Partial<Record<string, CollectionRevalidateConfig | false>>
  /** Opt one of YOUR globals out by setting its slug to `false`. All are tracked by default. */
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
  /** Namespaces every emitted tag (`'app:'` → `app:posts:my-slug`). Default `''`. */
  prefix?: string
  /** Manual busts for data the field-walk can't see. Default `[]`.
   *
   * - `on`
   * - `bust`
   * - `whenFields` */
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
