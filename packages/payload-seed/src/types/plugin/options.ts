import type { CollectionSlug } from 'payload'

import type { SeedMode } from './mode'
import type { EndpointAccess } from '../../_kit'
import type { SeedDefinition } from '../definitions/definitions'

/** Per-endpoint access gates for the seed plugin (`options.access`). */
export interface SeedAccessOptions {
  /** Who may run the seed (`POST /seed`). Defaults to any logged-in user. The `ENABLE_SEED` env
   * kill-switch is checked first and independently — this gate never widens it. */
  run?: EndpointAccess
}

/** Options for `seedPlugin()` — also accepted by `seed({ options })`. */
export interface SeedPluginOptions {
  /** Register nothing when false — no command, endpoint, button, state collection, or type augmentation. Default `true`. */
  enabled?: boolean
  /** Your `defineSeed` exports. Feeds both the seed run and the typed `SeedRegistry`. */
  definitions?: SeedDefinition[]
  /** Everything else.
   *
   * - `mode`
   * - `assetsDir`
   * - `assetSubDirs`
   * - `access` */
  options?: SeedOptions
}

/** The plugin's own knobs (`SeedPluginOptions.options`). */
export interface SeedOptions {
  /** The mode a run uses when none is passed. `'update'` (default) only writes what changed;
   * `'reset'` clears the seeded collections and recreates everything. */
  mode?: SeedMode
  /** Root for `_file` source files, relative to the project. Default `'assets'`. */
  assetsDir?: string
  /** Per-collection subdirectory under `assetsDir`. Defaults to the collection slug, e.g. `{ media: 'images' }` to read `assets/images/`. */
  assetSubDirs?: Partial<Record<CollectionSlug, string>>
  /** Per-endpoint gate for the seed endpoint.
   *
   * - `run` — seed runner; defaults to any logged-in user */
  access?: SeedAccessOptions
}

/** `SeedPluginOptions` with the defaults applied — same keys, same nesting. */
export interface ResolvedSeedOptions {
  enabled: boolean
  definitions: SeedDefinition[] | undefined
  options: {
    mode: SeedMode
    assetsDir: string
    assetSubDirs: Partial<Record<CollectionSlug, string>>
    access: { run: EndpointAccess | undefined }
  }
}
