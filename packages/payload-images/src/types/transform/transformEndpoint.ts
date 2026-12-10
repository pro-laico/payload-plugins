import type { EndpointAccess } from '../../_kit'
import type { PresetSpec } from '../presets/preset'
import type { TransformConstraints } from './transformConstraints'

/** `options.transform`: limits and defaults for the on-demand transform endpoint (`/api/img/:id`). */
export interface TransformEndpointConfig extends Partial<Omit<TransformConstraints, 'dimensionStep' | 'widthLadder'>> {
  /** Also send `CDN-Cache-Control` / `Vercel-CDN-Cache-Control` on public variant responses
   * (default `true`). */
  cdnCacheControl?: boolean
  /** Max transforms in flight; the rest queue. Default: CPU count − 1 (or `IMAGES_TRANSFORM_CONCURRENCY`). */
  maxConcurrency?: number
  /** Sharp's own thread pool size per transform. Default `1` (or `IMAGES_SHARP_CONCURRENCY`); `0` = CPU cores. */
  sharpConcurrency?: number
  /** While a variant is cold, serve a ready nearby one immediately (uncached) and generate the exact
   * one in the background (default `true`). */
  fallback?: boolean
}

export interface TransformEndpointArgs extends TransformEndpointConfig {
  sourceSlug: string
  variantSlug: string
  variantLimit: number
  presetTemplates: Record<string, PresetSpec>
  dimensionStep?: number
  widthLadder?: number[]
  access?: EndpointAccess
}
