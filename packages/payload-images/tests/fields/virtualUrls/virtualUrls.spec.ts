import type { FieldHook, NumberField, TextField } from 'payload'
import { describe, expect, it } from 'vitest'

import { createImagesCollection } from '../../../src/collections/images'

const VIRTUAL_URL_FIELDS = ['src', 'srcset', 'aspectRatio', 'objectPosition', 'placeholderURL', 'thumbnailURL', 'variantVersion'] as const

const fieldByName = (name: string): TextField | NumberField =>
  createImagesCollection().fields.find((f) => 'name' in f && f.name === name) as TextField | NumberField

const read = (
  name: string,
  doc: Record<string, unknown>,
  opts: { serverURL?: string; intent?: Record<string, unknown>; marker?: Record<string, unknown> } = {},
): unknown => {
  const hook = fieldByName(name).hooks?.afterRead?.[0] as FieldHook
  const req = {
    ...(opts.serverURL || opts.marker
      ? { payload: { config: { serverURL: opts.serverURL, ...(opts.marker ? { custom: { payloadImages: opts.marker } } : {}) } } }
      : {}),
    ...(opts.intent ? { context: { image: opts.intent } } : {}),
  }
  return hook({ data: doc, req } as never)
}

const doc = { id: 'abc', width: 800, height: 600, filename: 'a.png', focalX: 50, focalY: 50 }

describe('virtual URL fields', () => {
  it('exposes the virtual fields (URLs + ratio + version token), all virtual + hidden from the admin', () => {
    for (const name of VIRTUAL_URL_FIELDS) {
      const f = fieldByName(name)
      expect(f.virtual).toBe(true)
      expect(f.admin?.hidden).toBe(true)
    }
  })

  it('variantVersion matches the token the URL builders derive, and moves on focal/hotspot edits', () => {
    const v = read('variantVersion', doc) as string
    expect(typeof v).toBe('string')
    expect(read('src', doc)).toContain(`v=${v}`)
    expect(read('variantVersion', { ...doc, focalX: 70 })).not.toBe(v)
    expect(read('variantVersion', { ...doc, focalSize: 60 })).not.toBe(v)
  })

  it('builds relative URLs by default and absolute ones when serverURL is set', () => {
    expect(read('src', doc)).toMatch(/^\/api\/img\/abc\?/)
    expect(read('src', doc, { serverURL: 'https://site.com' })).toMatch(/^https:\/\/site\.com\/api\/img\/abc\?/)
  })

  it('honors the declared render intent (context.image): srcset geometry + params, and aspectRatio echoes it', () => {
    const srcset = read('srcset', doc, { intent: { aspectRatio: '16:9', quality: 80, fit: 'contain', format: 'webp' } }) as string
    expect(srcset).toContain('w=800&h=450') // 16:9 h derived per width, not the natural 4/3
    expect(srcset).toContain('q=80')
    expect(srcset).toContain('fit=contain')
    expect(srcset).toContain('fmt=webp')
    expect(read('aspectRatio', doc, { intent: { aspectRatio: '16:9' } })).toBeCloseTo(16 / 9)
    expect(read('aspectRatio', doc)).toBeCloseTo(800 / 600) // undeclared → natural
    // Garbage intent values are ignored, not trusted.
    expect(read('srcset', doc, { intent: { fit: 'zoom', format: 'gif' } })).toContain('fit=cover')
  })

  it('caps `src` at 1280px and emits a width-descriptor `srcset`', () => {
    expect(read('src', { ...doc, width: 4000 })).toContain('w=1280')
    expect(read('src', doc)).toContain('w=800') // smaller source isn't upscaled
    expect(read('srcset', doc)).toMatch(/ \d+w(,|$)/)
  })

  it('placeholder is a tiny low-quality variant; thumbnail is a 160px focal-cropped square', () => {
    expect(read('placeholderURL', doc)).toContain('w=32')
    expect(read('placeholderURL', doc)).toContain('q=40')
    const thumb = read('thumbnailURL', doc) as string
    expect(thumb).toContain('w=160')
    expect(thumb).toContain('h=160')
    expect(thumb).toContain('fit=cover')
  })

  it('returns null without an id or a filename (an unsaved / fileless doc)', () => {
    expect(read('src', { width: 800 })).toBeNull()
    expect(read('src', { id: 'x' })).toBeNull()
  })

  describe('objectPosition — the focal point inside the served frame', () => {
    const focal = { ...doc, focalX: 20, focalY: 65 }

    it('is null for a centred focal point (the CSS default) and for a doc without dimensions', () => {
      expect(read('objectPosition', doc)).toBeNull()
      expect(read('objectPosition', { id: 'abc', focalX: 20, focalY: 65 })).toBeNull()
    })

    it('is the source focal point when the read declared no ratio — the frame is the whole image', () => {
      expect(read('objectPosition', focal)).toBe('20% 65%')
    })

    it('is re-based onto the crop for a declared ratio, so the focal is not applied twice', () => {
      // 4:3 → 1:1 keeps the full height and a 600px-wide window. Focal x=160px pins the window to
      // the left edge, so it sits 160/600 across the crop; y is untouched.
      expect(read('objectPosition', focal, { intent: { aspectRatio: '1:1' } })).toBe('26.7% 65%')
      // A focal the window can centre on lands at 50% along the cropped axis.
      expect(read('objectPosition', { ...doc, focalY: 30 }, { intent: { aspectRatio: '1:1' } })).toBe('50% 30%')
    })

    it("uses the whole frame for `outside`, which the server doesn't crop but the browser does", () => {
      expect(read('objectPosition', focal, { intent: { aspectRatio: '1:1', fit: 'outside' } })).toBe('20% 65%')
    })

    it('is null for a fit that shows the image whole or stretched — there is no crop to steer', () => {
      for (const fit of ['contain', 'inside', 'fill']) expect(read('objectPosition', focal, { intent: { fit } })).toBeNull()
    })
  })

  describe('srcset stops at what the endpoint can serve', () => {
    const big = { ...doc, width: 4096, height: 3072 }
    const marker = { pixelStep: [640, 1280, 1920, 2560], maxDimension: 2560 }
    const widths = (srcset: unknown): number[] => [...String(srcset).matchAll(/ (\d+)w/g)].map((m) => Number(m[1]))

    it('caps the top rung at maxDimension, not the source width', () => {
      expect(widths(read('srcset', big, { marker }))).toEqual([640, 1280, 1920, 2560])
    })

    it('caps a portrait crop where its height reaches maxDimension', () => {
      // 4:5 at w=2560 would be 3200 tall; the widest servable rung is 2048×2560.
      const srcset = read('srcset', big, { marker, intent: { aspectRatio: '4:5' } })
      expect(widths(srcset)).toEqual([640, 1280, 1920, 2048])
      expect(String(srcset)).toContain('w=2048&h=2560')
    })

    it('still stops at a source narrower than the limit', () => {
      expect(widths(read('srcset', { ...doc, width: 1500, height: 1000 }, { marker }))).toEqual([640, 1280, 1500])
    })
  })
})
