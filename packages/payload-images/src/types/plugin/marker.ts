import type { ImagesPluginOptions } from './options'
import type { OutputFormat } from '../transform/format'
import type { ResolvedPrewarmStrategy } from '../prewarm/strategy'
import type { TransformConstraints } from '../transform/transformConstraints'

/** The resolved prewarm settings on {@link PayloadImagesMarker}, defaults applied. */
export interface PayloadImagesPrewarmMarker {
  /** The render-profiles collection's slug, after any rename. */
  profilesSlug: string
  /** The prewarm jobs task slug (`imagesPrewarm`). */
  taskSlug: string
  strategy: ResolvedPrewarmStrategy
  /** Formats warmed per target, already intersected with `transform.formats`. */
  formats: OutputFormat[]
  maxVariantsPerImage: number
  constraints: TransformConstraints
}

/** What the plugin stores on `config.custom.payloadImages`: the resolved slugs and settings. Read it
 * with `readImagesMarker(config)` rather than casting. */
export interface PayloadImagesMarker {
  /** The options exactly as passed to `imagesPlugin()`, before defaults. */
  options: ImagesPluginOptions
  /** The images (source) collection's slug, after any rename. */
  sourceSlug: string
  /** The generated-images (variant cache) collection's slug, after any rename. */
  variantSlug: string
  /** The endpoints' path under the API route (`/img`, so `/api/img/:id`). */
  basePath: string
  /** The resolved `options.pixelStep`. */
  pixelStep: number | number[]
  maxInputPixels: number
  /** The resolved `options.transform.maxDimension`: the widest or tallest render the endpoint serves. */
  maxDimension: number
  /** Present only while prewarming is on. */
  prewarm?: PayloadImagesPrewarmMarker
}
