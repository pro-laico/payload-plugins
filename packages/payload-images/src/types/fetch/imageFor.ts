import type { Payload } from 'payload'

import type { Fit, Format } from '../transform/format'
import type { PlaceholderQuality } from '../../lib/placeholders/qualities'
import type { AspectRatio, ImageRenderContext, ResponsiveImageDoc } from '../plugin/renderIntent'

export type ImageSource = string | number | { id: string | number } | null | undefined

/** How an `imageFor` chain reads its doc. The direct reader runs the `findByID` as-is; the cached one
 * (`createCachedImageFor`) runs the same read inside a tagged 'use cache' scope. */
export type ImageDocReader = (payload: Payload, collection: string, id: string | number, context: Record<string, unknown>) => Promise<unknown>

export type ImageFor = (source: ImageSource, render?: ImageRenderContext) => ImageForChain

export interface ImageForChain {
  aspectRatio(ratio: AspectRatio): ImageForChain
  quality(quality: number): ImageForChain
  fit(fit: Fit): ImageForChain
  format(format: Format): ImageForChain
  blur(quality: PlaceholderQuality): ImageForChain
  fetch(): Promise<ResponsiveImageDoc | null>
}
