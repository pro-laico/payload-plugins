import type { BuildUrlOptions } from '../../types'
import { parseAspectRatio } from '../transform/params'

export const DEFAULT_TRANSFORM_API_PATH = '/api/img'

export const buildVariantUrl = (id: string | number, width: number, o: BuildUrlOptions = {}): string => {
  const base = o.baseUrl ?? ''
  const params = new URLSearchParams()
  const apiPath = o.path ?? DEFAULT_TRANSFORM_API_PATH
  if (o.preset) {
    params.set('preset', o.preset)
    if (o.version) params.set('v', o.version)
    return `${base}${apiPath}/${encodeURIComponent(id)}?${params.toString()}`
  }
  const ar = parseAspectRatio(o.aspectRatio)
  params.set('w', String(Math.round(width)))
  // Clamped: an extreme ratio at a small width rounds to 0, which the endpoint 400s.
  if (ar) params.set('h', String(Math.max(1, Math.round(width / ar))))
  params.set('fit', o.fit ?? 'cover')
  // An undeclared quality or format is left off, so the endpoint applies the configured
  // `transform.defaultQuality` / `defaultFormat`. The builder runs without the config (client
  // code, `getImageUrl`), so writing a default here would disagree with any app that changed it —
  // the same render under two cache keys, and prewarmed variants nobody requests.
  if (o.quality != null) params.set('q', String(o.quality))
  if (o.format) params.set('fmt', o.format)
  if (o.version) params.set('v', o.version)
  return `${base}${apiPath}/${encodeURIComponent(id)}?${params.toString()}`
}
