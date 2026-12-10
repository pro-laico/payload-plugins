import type { EndpointAccess } from '../../_kit'
import type { DevRegion } from '../region'

/** The `devToolsPlugin(options?)` argument. Every field is optional. */
export interface DevToolsPluginOptions {
  /** Turn the toolbar and dev endpoints on or off. Default: `NODE_ENV === 'development'`; when off,
   * nothing is registered.
   *
   * It cannot force them on under `NODE_ENV=production` — these tools are development-only, and a
   * deployed build never serves them whatever you pass. `true` is for the environments in between
   * (a test run, an integration harness). */
  enabled?: boolean
  /** Everything else.
   *
   * - `devRoute`
   * - `regions`
   * - `access` */
  options?: DevToolsOptions
}

/** Per-endpoint gates for the plugin's HTTP endpoints (`options.access`). */
export interface DevToolsAccessOptions {
  /** Gates all `/dev*` endpoints. Defaults to public (they only register in development). */
  dev?: EndpointAccess
}

/** `devToolsPlugin`'s `options`: the dev route, region chips, and endpoint gates. */
export interface DevToolsOptions {
  /** Where the app mounts the `createDevPage` catch-all. Default `'/dev'`. */
  devRoute?: string
  /** The locations the toolbar's Region toggle offers, and the regime each one implies. Defaults to
   * one region per distinct behaviour (`DEFAULT_REGIONS`). Entries here also win over the built-in
   * lookup table, so this is where you correct or add a region. */
  regions?: DevRegion[]
  /** Per-endpoint gates for the plugin's HTTP endpoints.
   *
   * - `dev` — all `/dev*` endpoints; defaults to public (they only register in development) */
  access?: DevToolsAccessOptions
}

/** `DevToolsPluginOptions` with the defaults applied — same keys, same nesting. */
export interface ResolvedDevToolsOptions {
  enabled: boolean
  options: { devRoute: string; regions: DevRegion[]; access: { dev: EndpointAccess | undefined } }
}
