import type { DependencyRule } from './dependencyRule'
import type { RevalidatePluginOptions } from './options'

/** What the plugin stores at `config.custom.payloadRevalidate` — read it with `readRevalidateMarker`. */
export interface PayloadRevalidateMarker {
  /** The raw options passed to `revalidatePlugin()`. */
  options: RevalidatePluginOptions
  /** `/api/revalidate-map` while observing, otherwise `null` (endpoints not registered). */
  endpointPath: string | null
  prefix: string
  observe: boolean
  advisories: boolean
  /** Declared list scope names, keyed by collection slug. */
  lists: Record<string, string[]>
  /** Resolved `extraTags`, keyed by collection slug. */
  extraTags: Record<string, string[]>
  rules: DependencyRule[]
}
