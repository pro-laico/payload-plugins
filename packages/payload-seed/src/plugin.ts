import type { Config, Plugin } from 'payload'

import { resolveOptions } from './options'
import { binScriptPath } from './_kit'
import { buildSeedRegistry, seedLocalization } from './typegen'
import { createSeedEndpoint } from './endpoints/seed'
import { SEED_STATE_SLUG, seedStateCollection } from './collections/SeedState'
import type { PayloadSeedMarker, SeedPluginOptions } from './types'

/** Declarative, typed seeding: your `defineSeed` exports become one repeatable run. By default a run
 * is an `'update'`: it creates new records, writes the changed fields of changed ones and skips the
 * rest, so files that are already uploaded are never uploaded again. `mode: 'reset'` clears the seeded
 * collections (and queued Payload Jobs) and recreates everything.
 *
 * Registers the `payload seed` command, `POST /api/seed`, the admin "Seed your database" and "Reset
 * and reseed" buttons, a hidden `seed-state` collection that tracks what was seeded, and the
 * `SeedRegistry` type augmentation (on `generate:types`). The command, endpoint and buttons refuse to
 * run unless `ENABLE_SEED=true`; regenerate the import map after adding it so the buttons resolve.
 *
 * - `enabled`
 * - `definitions`
 * - `options`
 *
 * @example
 * // payload.config.ts
 * import { seedPlugin } from '@pro-laico/payload-seed'
 * import mediaSeed from './seed/media'
 * import postsSeed from './collections/Posts/seed'
 *
 * export default buildConfig({
 *   plugins: [
 *     seedPlugin({
 *       definitions: [mediaSeed, postsSeed],
 *       options: { mode: 'update', assetsDir: 'assets', access: { run: (req) => req.user?.role === 'admin' } },
 *     }),
 *   ],
 * })
 */
export const seedPlugin =
  (opts: SeedPluginOptions = {}): Plugin =>
  (incomingConfig: Config): Config => {
    const resolved = resolveOptions(opts)
    if (!resolved.enabled) return incomingConfig

    // The seed button and endpoint both no-op unless ENABLE_SEED=true (see guard.ts) — that env var
    // is the real switch, so registering them unconditionally costs nothing and removes the trap of
    // opting into seeding and still getting no button.
    const components = incomingConfig.admin?.components ?? {}
    const marker: PayloadSeedMarker = {
      options: opts,
      endpointPath: '/api/seed',
      assetsDir: resolved.options.assetsDir,
      stateSlug: SEED_STATE_SLUG,
    }

    const config: Config = {
      ...incomingConfig,
      admin: {
        ...incomingConfig.admin,
        components: { ...components, actions: [...(components.actions ?? []), '@pro-laico/payload-seed/components/SeedButton#SeedButton'] },
      },
      bin: [...(incomingConfig.bin ?? []), { key: 'seed', scriptPath: binScriptPath(import.meta.url, 'seed') }],
      collections: [...(incomingConfig.collections ?? []), seedStateCollection()],
      custom: { ...incomingConfig.custom, payloadSeed: marker },
      endpoints: [...(incomingConfig.endpoints ?? []), createSeedEndpoint(resolved)],
    }

    if (resolved.definitions?.length) {
      const definitions = resolved.definitions
      config.typescript = {
        ...config.typescript,
        postProcess: [
          ...(config.typescript?.postProcess ?? []),
          ({ compiledTypes, config: sanitized }) =>
            `${compiledTypes}\n\n${buildSeedRegistry(definitions, undefined, seedLocalization(sanitized, definitions))}\n`,
        ],
      }
    }

    return config
  }

export default seedPlugin
