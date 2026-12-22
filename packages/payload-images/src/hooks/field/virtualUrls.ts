import type { FieldHook } from 'payload'

import { buildSrcset } from '../../lib/urls/srcset'
import { deriveVersion } from '../../lib/urls/version'
import { getImageUrl } from '../../lib/urls/getImageUrl'
import { readImageIntent } from '../../lib/renderIntent'
import { readImagesMarker } from '../../lib/marker'
import { focalInFrame } from '../../lib/transform/geometry'
import { buildVariantUrl } from '../../lib/urls/variantUrl'
import { isRecord } from '../../_kit'
import type { ImageDocLike, ParsedRenderIntent } from '../../types'

export const naturalAspectRatio = (d: ImageDocLike): number | undefined => (d.width && d.height ? d.width / d.height : undefined)

interface ComputeContext {
  baseUrl: string
  pixelStep?: number | number[]
  maxDimension?: number
  intent: ParsedRenderIntent
}

type SavedImageDoc = ImageDocLike & { id: string | number }

// The plugin owns the image collection's schema but can't name its app-generated type; these
// guards confirm a real row and describe the fields the plugin declared.
const isImageDoc = (v: unknown): v is ImageDocLike => isRecord(v)
const isSavedImageDoc = (v: unknown): v is SavedImageDoc => isRecord(v) && (typeof v.id === 'string' || typeof v.id === 'number')

const urlHook =
  (compute: (doc: SavedImageDoc, ctx: ComputeContext) => string | null): FieldHook =>
  ({ data, req }) => {
    if (!isSavedImageDoc(data) || !data.filename) return null
    const cfg = req?.payload?.config
    const marker = readImagesMarker(cfg)
    const ctx = {
      baseUrl: cfg?.serverURL || '',
      pixelStep: marker?.pixelStep,
      maxDimension: marker?.maxDimension,
      intent: readImageIntent(req),
    }
    return compute(data, ctx)
  }

export const aspectRatioAfterRead: FieldHook = ({ data, req }) => {
  const doc: ImageDocLike = isImageDoc(data) ? data : {}
  return readImageIntent(req).aspectRatio ?? naturalAspectRatio(doc) ?? null
}

// The focal point's place inside the frame this read serves, not inside the source: a declared
// ratio is already cropped around the focal, so the source percentages would be applied twice.
// `null` when it lands dead centre — that is the CSS default — and for a fit that shows the image
// whole or stretched (`contain`, `inside`, `fill`), where there is no crop to steer.
export const objectPositionAfterRead: FieldHook = ({ data, req }) => {
  const doc: ImageDocLike = isImageDoc(data) ? data : {}
  const natural = naturalAspectRatio(doc)
  if (!natural) return null
  const intent = readImageIntent(req)
  const fit = intent.fit ?? 'cover'
  if (fit !== 'cover' && fit !== 'outside') return null
  const { x, y } = focalInFrame(natural, intent.aspectRatio ?? natural, fit === 'cover', doc)
  return x === 50 && y === 50 ? null : `${x}% ${y}%`
}

export const variantVersionAfterRead: FieldHook = urlHook((d) => deriveVersion(d) ?? null)

export const srcAfterRead: FieldHook = urlHook((d, { baseUrl, intent }) =>
  getImageUrl(d, {
    width: Math.min(d.width ?? 1280, 1280),
    aspectRatio: intent.aspectRatio,
    quality: intent.quality,
    fit: intent.fit,
    format: intent.format,
    baseUrl,
  }),
)

// The widest rung the endpoint can serve at this ratio: `maxDimension`, or less for a portrait
// crop whose height would pass it first. A rung beyond it comes back smaller than its `w`
// descriptor claims, and the browser lays the image out at the wrong density.
const maxSrcsetWidth = (maxDimension: number | undefined, ar: number | undefined): number | undefined => {
  if (maxDimension == null) return undefined
  return ar && ar < 1 ? Math.max(1, Math.floor(maxDimension * ar)) : maxDimension
}

export const srcsetAfterRead: FieldHook = urlHook((d, { baseUrl, pixelStep, maxDimension, intent }) => {
  const aspectRatio = intent.aspectRatio ?? naturalAspectRatio(d)
  return (
    buildSrcset(d, {
      aspectRatio,
      quality: intent.quality,
      fit: intent.fit,
      format: intent.format,
      baseUrl,
      pixelStep,
      maxWidth: maxSrcsetWidth(maxDimension, aspectRatio),
    })?.srcset ?? null
  )
})

export const placeholderUrlAfterRead: FieldHook = urlHook((d, { baseUrl, intent }) =>
  buildVariantUrl(d.id, 32, {
    quality: 40,
    aspectRatio: intent.aspectRatio ?? naturalAspectRatio(d),
    version: deriveVersion(d),
    baseUrl,
  }),
)

export const thumbnailUrlAfterRead: FieldHook = urlHook((d, { baseUrl }) =>
  buildVariantUrl(d.id, 160, { fit: 'cover', aspectRatio: 1, version: deriveVersion(d), baseUrl }),
)
