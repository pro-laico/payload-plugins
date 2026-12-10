import type { AspectRatio } from '../plugin/renderIntent'
import type { Fit, OutputFormat } from '../transform/format'

/** One named render in `options.presetTemplates` — served at `/api/img/:id?preset=<name>`. */
export interface PresetSpec {
  width?: number
  height?: number
  /** Crop ratio, e.g. `'16:9'`. */
  aspectRatio?: AspectRatio
  fit?: Fit
  quality?: number
  /** A concrete output format — presets don't negotiate (`'auto'` isn't allowed). */
  format?: OutputFormat
}

/** One entry of an image's `presets` array: a plugin template applied by name, or a custom spec. */
export interface PresetEntry extends PresetSpec {
  /** Name of a `presetTemplates` entry to apply; blank for a custom preset. */
  template?: string | null
  /** Name for a custom preset (used when no template is chosen). */
  name?: string | null
}
