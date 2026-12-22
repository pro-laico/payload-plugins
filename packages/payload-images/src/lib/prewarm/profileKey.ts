import { parseTransformParams } from '../transform/params'
import type { ProfileParts, RatioToken, TransformConstraints } from '../../types'

export interface RatioCandidate {
  token: RatioToken
  ratio: number
}

export const ratioToken = (ratio: number): RatioToken => `${Math.round(ratio * 1000) / 1000}`

/** The ratio a stored token stands for. Three decimals are too coarse to rebuild a height from:
 * 16:9 at w=600 is 337.5, and 1.778 falls on the other side of it — a warmed 600×337 nobody
 * requests. Render ratios are nearly always small fractions, so this recovers the simplest one
 * that rounds to the token, and keeps the token's own value when there is none. */
export const ratioFromToken = (token: string): number | undefined => {
  const value = Number(token)
  if (!Number.isFinite(value) || value <= 0) return undefined
  for (let b = 1; b <= 64; b++) {
    const a = Math.round(value * b)
    if (a > 0 && ratioToken(a / b) === token) return a / b
  }
  return value
}

export const canonicalProfileKey = (parts: ProfileParts): string => `${parts.ratio}|${parts.fit}|${parts.quality}|${parts.format}`

export interface ClassifyRatioArgs {
  w?: number
  h?: number
  sourceW?: number | null
  sourceH?: number | null
  candidates: RatioCandidate[]
  constraints: TransformConstraints
}

export const classifyRatio = ({ w, h, sourceW, sourceH, candidates, constraints }: ClassifyRatioArgs): RatioToken => {
  if (h == null) return 'none'
  if (w == null) return h > 0 ? ratioToken(1) : 'none'

  const natural: RatioCandidate[] = sourceW && sourceH && sourceH > 0 ? [{ token: 'natural', ratio: sourceW / sourceH }] : []
  for (const c of [...natural, ...candidates]) {
    if (!Number.isFinite(c.ratio) || c.ratio <= 0) continue
    const replay = parseTransformParams({ w: String(w), ar: String(c.ratio) }, constraints)
    if (replay.ok && replay.params.h === h) return c.token
  }
  return ratioToken(w / h)
}
