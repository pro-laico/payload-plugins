import type { IconsPluginOptions } from './options'

/** What the plugin stores at `config.custom.payloadIcons`; read it with `readIconsMarker(config)`. */
export interface PayloadIconsMarker {
  /** The options `iconsPlugin()` was called with, as passed (defaults not applied). */
  options: IconsPluginOptions
  /** The registered slug of the `icon` collection. */
  iconSlug: string
  /** The registered slug of the `iconSet` collection, or `null` when `collections.iconSet` is `false`. */
  iconSetSlug: string | null
  /** The registered slug of the `iconRequest` collection, or `null` when `collections.iconRequest` is `false`. */
  iconRequestSlug: string | null
}
