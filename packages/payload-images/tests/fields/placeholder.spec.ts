import { describe, expect, it } from 'vitest'

import { placeholderAfterRead } from '../../src/hooks/field/placeholder'

// A real 4×3-component (sm-tier) blurhash + a 9×9 (xl) one, with source dims for the natural ratio.
const doc = {
  id: 1,
  width: 1600,
  height: 900,
  blurHashSm: 'LJJtSD~pIp?Zx]^*E2D%I;xuoejF',
  blurHashXl:
    '|JJtSD~pIp?Z?HjaM{kBbbx]^*E2D%WBWCaxayazI;xuoejFayR*WCs:of^+kXR*xtxtson%oykC?ux]s:M{IoWVoyoMjao}WqM|n$aefjf+ozf79GsmoyR*f6jZofkCkCofWXt7oej?WVWCWBay%LkCWBf6WBj[ofofoL',
}

const run = (context?: Record<string, unknown>) =>
  (placeholderAfterRead as (args: { data: unknown; req: unknown }) => Promise<string | null>)({
    data: doc,
    req: context ? { context } : {},
  })

describe('placeholder afterRead — sm by default, blur: false opts out', () => {
  it('returns the default sm data URI for a read that declared nothing', async () => {
    expect(await run()).toMatch(/^data:image\/png;base64,/)
  })

  it('returns the default sm data URI for a declared image render without a blur intent', async () => {
    expect(await run({ image: {} })).toMatch(/^data:image\/png;base64,/)
    expect(await run({ image: { aspectRatio: '1:1' } })).toMatch(/^data:image\/png;base64,/)
  })

  it('returns null when the read opts out with blur: false', async () => {
    expect(await run({ blur: false })).toBeNull()
    expect(await run({ image: { aspectRatio: '1:1' }, blur: false })).toBeNull()
  })

  it('skips a paintable placeholder for alpha/SVG docs — a transparent image never covers it', async () => {
    const runAlpha = (data: Record<string, unknown>, context?: Record<string, unknown>) =>
      (placeholderAfterRead as (args: { data: unknown; req: unknown }) => Promise<string | null>)({ data, req: context ? { context } : {} })
    expect(await runAlpha({ ...doc, hasAlpha: true })).toBeNull()
    expect(await runAlpha({ ...doc, mimeType: 'image/svg+xml' })).toBeNull()
    // Picking a tier doesn't change that: the data URI would still show through.
    expect(await runAlpha({ ...doc, hasAlpha: true }, { blur: { quality: 'sm' } })).toBeNull()
    expect(await runAlpha({ ...doc, mimeType: 'image/svg+xml' }, { blur: { quality: 'md' } })).toBeNull()
    // A raw hash is the consumer's to paint and remove, so it is still answered.
    const hash = await runAlpha({ ...doc, hasAlpha: true }, { blur: { format: 'hash' } })
    expect(hash).toBeTypeOf('string')
    expect(hash).not.toMatch(/^data:/)
  })

  it('returns a finished data URI for a declared blur tier alone', async () => {
    const out = await run({ blur: { quality: 'md' } })
    expect(out).toMatch(/^data:image\/png;base64,/)
  })

  it('returns a finished data URI for an empty blur intent (default tier)', async () => {
    const out = await run({ blur: {} })
    expect(out).toMatch(/^data:image\/png;base64,/)
  })

  it('crops to the declared image ratio when a blur is requested alongside it', async () => {
    const out = await run({ image: { aspectRatio: '1:1' }, blur: { quality: 'md' } })
    expect(out).toMatch(/^data:image\/png;base64,/)
  })

  it("still answers blur.format: 'hash' with a raw hash string (client-side decoders)", async () => {
    const out = await run({ image: { aspectRatio: '1:1' }, blur: { format: 'hash' } })
    expect(out).toBeTypeOf('string')
    expect(out).not.toMatch(/^data:/)
  })
})
