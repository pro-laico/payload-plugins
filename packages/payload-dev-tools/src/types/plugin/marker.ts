import type { DevRegion } from '../region'
import type { DevToolsPluginOptions } from './options'

/** What the plugin stores at `config.custom.payloadDevTools`; read it with `readDevToolsMarker`. */
export interface PayloadDevToolsMarker {
  /** The options exactly as passed to `devToolsPlugin` (defaults not applied). */
  options: DevToolsPluginOptions
  /** The resolved dev route (default `'/dev'`). */
  devRoute: string
  /** The resolved toolbar regions (default `DEFAULT_REGIONS`). */
  regions: DevRegion[]
}
