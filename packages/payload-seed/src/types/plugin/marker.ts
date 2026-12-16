import type { SeedPluginOptions } from './options'

/** What `seedPlugin` stores on `config.custom.payloadSeed`; read it with `readSeedMarker`. */
export interface PayloadSeedMarker {
  /** The options passed to `seedPlugin()`, as given (defaults not applied). */
  options: SeedPluginOptions
  /** The seed endpoint's path, `'/api/seed'`. */
  endpointPath: string
  /** The resolved assets root (`options.assetsDir`, default `'assets'`). */
  assetsDir: string
  /** Slug of the hidden collection that tracks what was seeded, `'seed-state'`. */
  stateSlug: string
}
