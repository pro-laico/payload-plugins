import type { CollectionConfig } from 'payload'

import type { CollectionOption, EndpointAccess } from '../../_kit'
import type { PresetSpec } from '../presets/preset'
import type { PrewarmOptions } from '../prewarm/options'
import type { TransformEndpointConfig } from '../transform/transformEndpoint'

/** The images collection's own knobs — everything about the managed upload collection itself. */
export interface ImagesCollectionOptions {
  /** The focal-point picker, preset manager, and variants panel. On by default; `false` leaves a
   * clean upload collection, and the import map isn't needed. */
  focalUI?:
    | false
    | {
        /** Aspect ratios shown as preview tiles (default `['16:9', '9:16', '1:1', '4:3', '3:2', '21:9']`). */
        previewRatios?: string[]
      }
  /** Payload's native folder organization on the managed collection, so editors can organize a
   * large library. On by default — a managed image library without organization is the wrong default. */
  folders?: boolean
  /** Defaults to whether the app configures localization — a localized site localizes its alt text.
   * Flipping this on an existing collection is a data migration; set it explicitly to opt out. */
  localizeAlt?: boolean
  /** Accepted upload MIME types. Defaults to the raster formats the transform pipeline can process
   * (`image/avif`, `image/webp`, `image/jpeg`, `image/png`); non-raster uploads are served as-is. */
  mimeTypes?: string[]
  /** Cap the stored original's longest edge, in pixels, applied once on upload. Off by default —
   * the original is kept untouched; set it only to bound storage. */
  maxOriginalSize?: number
}

/** Per-endpoint gates for the plugin's HTTP endpoints. */
export interface ImagesAccessOptions {
  /** Who may call the per-source admin endpoints (`/img/purge`, `/img/presets`, `/img/prewarm`).
   * Defaults to any logged-in user; the source doc's own read access is still enforced on top. */
  manage?: EndpointAccess
  /** Who may call the on-demand transform endpoint (`GET /img/:id`). Defaults to public — image
   * serving must answer anonymous traffic; the source collection's read access still applies. */
  serve?: EndpointAccess
}

/** The render engine — the transform endpoint, its prewarming, and the variant/preset ladder. */
export interface ImagesOptions {
  /** The transform endpoint's limits and defaults.
   *
   * - `maxDimension`
   * - `qualityRange`
   * - `defaultQuality`
   * - `formats`
   * - `defaultFormat`
   * - `preferAvif`
   * - `maxInputPixels`
   * - `cdnCacheControl`
   * - `maxConcurrency`
   * - `sharpConcurrency`
   * - `fallback` */
  transform?: TransformEndpointConfig
  /** Pre-generate the variants the site actually serves. On by default; `false` opts out.
   *
   * - `strategy`
   * - `formats`
   * - `maxVariantsPerImage` */
  prewarm?: false | PrewarmOptions
  /** Widths for generated `srcset`s — a step size (default `50`), or an explicit ladder of widths.
   * Also the endpoint's snap grid, so freeform requests land on the same widths. */
  pixelStep?: number | number[]
  /** Named render specs, guaranteed to exist and exempt from `variantLimit`. Editors toggle them onto
   * an image by name, they're pre-generated on upload, and served at `/api/img/:id?preset=<name>`.
   * Merged over the built-in `og` (1200×630 jpeg) and `thumbnail` (160×160 webp) templates.
   *
   * - `width`
   * - `height`
   * - `aspectRatio`
   * - `fit`
   * - `quality`
   * - `format` */
  presetTemplates?: Record<string, PresetSpec>
  /** Max cached variants per image before new sizes are served from a nearby one instead
   * (default `200`). Presets don't count toward it. */
  variantLimit?: number
  /** Per-endpoint gates.
   *
   * - `manage` — the per-source admin endpoints; defaults to any logged-in user
   * - `serve` — the transform endpoint; defaults to public */
  access?: ImagesAccessOptions
}

/** Options for `imagesPlugin()`. Every key is optional — `imagesPlugin()` is a complete setup. */
export interface ImagesPluginOptions {
  /** Register nothing when false — no collections, endpoints, or hooks. Default `true`. */
  enabled?: boolean
  /** The collections this plugin registers.
   *
   * - `images`
   * - `generatedImages`
   * - `renderProfiles` */
  collections?: {
    /** The managed image library — its own knobs under `options`, Payload passthrough under `overrides`. */
    images?: CollectionOption<ImagesCollectionOptions>
    /** The generated-images (variant cache) collection — `slug` renames it. */
    generatedImages?: CollectionOption
    /** The render-profiles collection prewarming records its observations in. Only registered while
     * `options.prewarm` is on, which is what governs its existence. */
    renderProfiles?: CollectionOption
  }
  /** The render engine's limits and behavior.
   *
   * - `transform`
   * - `prewarm`
   * - `pixelStep`
   * - `presetTemplates`
   * - `variantLimit` */
  options?: ImagesOptions
}

/** Mirrors {@link ImagesCollectionOptions}, defaults applied. */
export interface ResolvedImagesCollectionOptions {
  focalUI: false | { previewRatios: string[] | undefined }
  folders: boolean
  localizeAlt: boolean
  mimeTypes: string[] | undefined
  maxOriginalSize: number | undefined
}

/** Mirrors {@link ImagesOptions}, defaults applied. */
export interface ResolvedImagesOptions {
  transform: TransformEndpointConfig
  prewarm: false | PrewarmOptions
  pixelStep: number | number[]
  presetTemplates: Record<string, PresetSpec>
  variantLimit: number
  access: { manage: EndpointAccess | undefined; serve: EndpointAccess | undefined }
}

/** Mirrors {@link ImagesPluginOptions} key for key, with the defaults applied. */
export interface ResolvedImagesPluginOptions {
  enabled: boolean
  collections: {
    images: { slug: string | undefined; overrides: Partial<CollectionConfig> | undefined; options: ResolvedImagesCollectionOptions }
    generatedImages: { slug: string | undefined; overrides: Partial<CollectionConfig> | undefined }
    renderProfiles: { slug: string | undefined; overrides: Partial<CollectionConfig> | undefined }
  }
  options: ResolvedImagesOptions
}
