import { describe, expect, it } from 'vitest'

import {
  bucketQuality,
  clampInt,
  DEFAULT_CONSTRAINTS,
  extForFormat,
  negotiateFormat,
  parseAspectRatio,
  parseTransformParams,
} from '../../../src/lib/transform/params'
import type { TransformConstraints } from '../../../src/types'

const C: TransformConstraints = DEFAULT_CONSTRAINTS

describe('parseAspectRatio', () => {
  it('parses the colon and decimal forms', () => {
    expect(parseAspectRatio('16:9')).toBeCloseTo(16 / 9)
    expect(parseAspectRatio('1.5')).toBe(1.5)
    expect(parseAspectRatio(1.5)).toBe(1.5)
  })
  it('rejects the slash form, invalid, and non-positive', () => {
    expect(parseAspectRatio('16/9')).toBeUndefined() // `:` is the one canonical separator
    expect(parseAspectRatio('0:1')).toBeUndefined()
    expect(parseAspectRatio('abc')).toBeUndefined()
    expect(parseAspectRatio(undefined)).toBeUndefined()
    expect(parseAspectRatio(-2)).toBeUndefined()
  })
})

describe('clampInt', () => {
  it('clamps and rounds', () => {
    expect(clampInt(5, 40, 95)).toBe(40)
    expect(clampInt(200, 40, 95)).toBe(95)
    expect(clampInt(74.6, 40, 95)).toBe(75)
  })
})

describe('bucketQuality', () => {
  it('snaps to the nearest multiple of 5, then clamps to the range', () => {
    expect(bucketQuality(73, [40, 95])).toBe(75)
    expect(bucketQuality(72, [40, 95])).toBe(70)
    expect(bucketQuality(77, [40, 95])).toBe(75)
    expect(bucketQuality(5, [40, 95])).toBe(40) // snaps to 5, clamps up to the floor
    expect(bucketQuality(200, [40, 95])).toBe(95) // snaps to 200, clamps to the ceiling
  })
})

describe('negotiateFormat', () => {
  it('defaults to webp (not avif) even when the browser accepts avif', () => {
    expect(negotiateFormat('image/avif,image/webp,*/*')).toBe('webp')
    expect(negotiateFormat('image/webp,*/*')).toBe('webp')
    expect(negotiateFormat('text/html')).toBe('jpeg')
    expect(negotiateFormat('')).toBe('jpeg')
    expect(negotiateFormat(null)).toBe('jpeg')
  })

  it('prefers avif when preferAvif is set and the browser accepts it', () => {
    expect(negotiateFormat('image/avif,image/webp,*/*', undefined, true)).toBe('avif')
    // No avif in Accept → still webp even with preferAvif on.
    expect(negotiateFormat('image/webp,*/*', undefined, true)).toBe('webp')
  })

  it('never returns a format outside the configured allowlist', () => {
    // Browser advertises avif/webp, but the consumer only permits jpeg/png.
    const allowed: ('auto' | 'jpeg' | 'png')[] = ['auto', 'jpeg', 'png']
    expect(negotiateFormat('image/avif,image/webp,*/*', allowed)).toBe('jpeg')
    expect(negotiateFormat('image/webp,*/*', allowed)).toBe('jpeg')
    // avif allowed but not webp, preferAvif on → avif when advertised, else fall through.
    expect(negotiateFormat('image/avif,image/webp', ['auto', 'avif', 'png'], true)).toBe('avif')
    expect(negotiateFormat('image/webp', ['auto', 'avif', 'png'])).toBe('png')
  })
})

describe('extForFormat', () => {
  it('maps jpeg to jpg, others passthrough', () => {
    expect(extForFormat('jpeg')).toBe('jpg')
    expect(extForFormat('webp')).toBe('webp')
    expect(extForFormat('avif')).toBe('avif')
    expect(extForFormat('png')).toBe('png')
  })
})

describe('parseTransformParams', () => {
  it('requires at least one dimension', () => {
    const r = parseTransformParams({}, C)
    expect(r.ok).toBe(false)
  })
  it('snaps the width to the dimension grid and carries the ar-derived height along at the ratio', () => {
    const r = parseTransformParams({ w: '730', ar: '16:9' }, C)
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.params.w).toBe(750) // 730 → nearest multiple of 50
      expect(r.params.h).toBe(422) // round(730 / (16/9)) = 411, scaled by 750/730
      expect(r.params.fit).toBe('cover')
    }
  })

  it('keeps an explicit width + height at its ratio — only the width snaps', () => {
    const onGrid = parseTransformParams({ w: '600', h: '730' }, C)
    expect(onGrid.ok && onGrid.params.w).toBe(600)
    expect(onGrid.ok && onGrid.params.h).toBe(730) // width already on-grid → height untouched
    const off = parseTransformParams({ w: '610', h: '305' }, C)
    expect(off.ok && off.params.w).toBe(600)
    expect(off.ok && off.params.h).toBe(300) // follows the width, still 2:1
  })

  it('does not bend a small crop into another shape (ladder rungs never capture the height)', () => {
    const L = { ...C, widthLadder: [64, 128, 256, 640] }
    const tiny = parseTransformParams({ w: '64', h: '79' }, L)
    expect(tiny.ok && [tiny.params.w, tiny.params.h]).toEqual([64, 79]) // was 64×64
    const card = parseTransformParams({ w: '640', h: '480' }, L)
    expect(card.ok && [card.params.w, card.params.h]).toEqual([640, 480]) // was 640×500
  })

  it('lands a w+ar replay on the same dimensions as the w+h URL it stands for', () => {
    for (const w of [64, 730, 1080, 1333]) {
      const url = parseTransformParams({ w: String(w), h: String(Math.round(w / 0.8)) }, C)
      const replay = parseTransformParams({ w: String(w), ar: '0.8' }, C)
      expect(url.ok && replay.ok && [url.params.w, url.params.h]).toEqual(replay.ok && [replay.params.w, replay.params.h])
    }
  })

  it('still snaps a lone height to the grid', () => {
    const r = parseTransformParams({ h: '730' }, C)
    expect(r.ok && r.params.h).toBe(750)
  })

  it('lets a width-ladder rung win over the grid when it is closer (array pixelStep passes unchanged)', () => {
    const L = { ...C, widthLadder: [220, 470, 730] }
    const exact = parseTransformParams({ w: '730' }, L)
    expect(exact.ok && exact.params.w).toBe(730) // a ladder width passes the snap exactly (grid would give 750)
    const near = parseTransformParams({ w: '468' }, L)
    expect(near.ok && near.params.w).toBe(470) // 2 from the rung beats 18 from grid 450
    const far = parseTransformParams({ w: '600' }, L)
    expect(far.ok && far.params.w).toBe(600) // on-grid and far from every rung → grid wins
  })

  it('honors exact dimensions when snapping is disabled (dimensionStep <= 1)', () => {
    const r = parseTransformParams({ w: '730', h: '411' }, { ...C, dimensionStep: 1 })
    expect(r.ok && r.params.w).toBe(730)
    expect(r.ok && r.params.h).toBe(411)
  })
  it('buckets + clamps quality and rejects bad dims', () => {
    const lo = parseTransformParams({ w: '640', q: '5' }, C)
    const hi = parseTransformParams({ w: '640', q: '200' }, C)
    const bucketed = parseTransformParams({ w: '640', q: '73' }, C)
    expect(lo.ok && lo.params.q).toBe(40)
    expect(hi.ok && hi.params.q).toBe(95)
    expect(bucketed.ok && bucketed.params.q).toBe(75) // 73 snaps to the nearest 5
    expect(parseTransformParams({ w: '-5' }, C).ok).toBe(false)
  })
  it('clamps an explicit height to maxDimension', () => {
    const r = parseTransformParams({ h: '99999' }, C)
    expect(r.ok && r.params.h).toBe(C.maxDimension)
  })
  it('scales an over-limit width + height together, keeping the shape', () => {
    const M = { ...C, maxDimension: 2560, dimensionStep: 1 }
    const top = parseTransformParams({ w: '2560', h: '3200' }, M)
    expect(top.ok && [top.params.w, top.params.h]).toEqual([2048, 2560]) // was 2560×2560
    const both = parseTransformParams({ w: '4096', h: '5120' }, M)
    expect(both.ok && [both.params.w, both.params.h]).toEqual([2048, 2560])
    const wide = parseTransformParams({ w: '5120', h: '2880' }, M)
    expect(wide.ok && [wide.params.w, wide.params.h]).toEqual([2560, 1440])
    const within = parseTransformParams({ w: '1200', h: '1500' }, M)
    expect(within.ok && [within.params.w, within.params.h]).toEqual([1200, 1500])
  })
  it('lands an over-limit w+h URL on the same dimensions as its w+ar replay', () => {
    const L = { ...C, maxDimension: 2560, widthLadder: [640, 1280, 1920, 2560] }
    const url = parseTransformParams({ w: '2560', h: '3200' }, L)
    const replay = parseTransformParams({ w: '2560', ar: '0.8' }, L)
    expect(url.ok && replay.ok && [url.params.w, url.params.h]).toEqual(replay.ok && [replay.params.w, replay.params.h])
  })
  it('preserves the aspect ratio when an ar-derived height exceeds maxDimension (scales both, not just one)', () => {
    // w=4000, ar=0.5 (tall) → h would be 8000 > 4096; both must scale to keep ratio 0.5, not squash to 4000×4096.
    const r = parseTransformParams({ w: '4000', ar: '1:2' }, { ...C, dimensionStep: 1 })
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.params.h).toBe(C.maxDimension) // clipped dimension pinned to the ceiling
      expect(r.params.w).toBe(Math.round(C.maxDimension * 0.5)) // partner rescaled → ratio preserved
      expect(r.params.w! / r.params.h!).toBeCloseTo(0.5, 5)
    }
  })
  it('preserves the aspect ratio when an ar-derived width exceeds maxDimension', () => {
    const r = parseTransformParams({ h: '4000', ar: '2:1' }, { ...C, dimensionStep: 1 })
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.params.w).toBe(C.maxDimension)
      expect(r.params.h).toBe(Math.round(C.maxDimension / 2))
      expect(r.params.w! / r.params.h!).toBeCloseTo(2, 5)
    }
  })
  it('falls back on unknown fit / format', () => {
    const r = parseTransformParams({ w: '640', fit: 'bogus', fmt: 'tiff' }, C)
    expect(r.ok && r.params.fit).toBe('cover')
    expect(r.ok && r.params.fmt).toBe('auto')
  })
  it('accepts a valid fit and format', () => {
    const r = parseTransformParams({ w: '640', fit: 'contain', fmt: 'webp' }, C)
    expect(r.ok && r.params.fit).toBe('contain')
    expect(r.ok && r.params.fmt).toBe('webp')
  })
})
