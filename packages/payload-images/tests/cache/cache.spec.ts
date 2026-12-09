import type { Payload } from 'payload'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { RESPONSIVE_IMAGE_SELECT } from '../../src/lib/renderIntent'

const tagged: string[][] = []
const lives: string[] = []
vi.mock('next/cache', () => ({
  cacheTag: (...tags: string[]) => {
    tagged.push(tags)
  },
  cacheLife: (profile: string) => {
    lives.push(profile)
  },
}))

const { createCachedImageFor, IMAGES_REVALIDATE_TAG, imageRevalidateTag } = await import('../../src/cache')

const doc = { id: '1', alt: 'a lighthouse', src: '/api/img/1?w=1280', srcset: '/api/img/1?w=640 640w', placeholder: null }

type FindArgs = { id: string | number; collection: string; context: Record<string, unknown> } & Record<string, unknown>

const fakePayload = (sourceSlug?: string, found: typeof doc | null = doc) => {
  const findByID = vi.fn<(args: FindArgs) => Promise<typeof doc | null>>().mockResolvedValue(found)
  const payload = { config: { custom: { payloadImages: sourceSlug ? { sourceSlug } : {} } }, findByID } as unknown as Payload
  return { payload, findByID }
}

beforeEach(() => {
  tagged.length = 0
  lives.length = 0
})

describe('createCachedImageFor', () => {
  it('runs the same read contract as createImageFor', async () => {
    const { payload, findByID } = fakePayload()
    await expect(createCachedImageFor(payload)('1').aspectRatio('16:9').blur('md').fetch()).resolves.toBe(doc)
    expect(findByID).toHaveBeenCalledExactlyOnceWith({
      id: '1',
      collection: 'images',
      depth: 0,
      select: RESPONSIVE_IMAGE_SELECT,
      disableErrors: true,
      context: { image: { aspectRatio: '16:9' }, blur: { quality: 'md' } },
    })
  })

  // The whole point of the entry: a networked driver reads the clock before its first byte of IO,
  // which Next rejects in a prerender unless the read sits inside a cache scope — and a cache scope
  // nothing can bust is worse than none.
  it('tags the read plugin-wide and per image, so the write hooks can bust exactly that image', async () => {
    const { payload } = fakePayload()
    await createCachedImageFor(payload)('42').fetch()
    expect(tagged).toEqual([[IMAGES_REVALIDATE_TAG, imageRevalidateTag('images', '42')]])
    expect(imageRevalidateTag('images', '42')).toBe('payload-images:images:42')
  })

  it("pins cacheLife('max') so pages don't inherit the default time-based lifetime", async () => {
    await createCachedImageFor(fakePayload().payload)('1').fetch()
    expect(lives).toEqual(['max'])
  })

  it('follows a renamed source collection in both the read and the tag', async () => {
    const { payload, findByID } = fakePayload('photos')
    await createCachedImageFor(payload)(7).fetch()
    expect(findByID).toHaveBeenCalledWith(expect.objectContaining({ collection: 'photos', id: 7 }))
    expect(tagged).toEqual([[IMAGES_REVALIDATE_TAG, 'payload-images:photos:7']])
  })

  it('takes the getPayload promise as-is', async () => {
    const { payload, findByID } = fakePayload()
    await expect(createCachedImageFor(Promise.resolve(payload))('1').fetch()).resolves.toBe(doc)
    expect(findByID).toHaveBeenCalledOnce()
  })

  it('keeps the img-or-null contract: no read for an empty source, null for a missing doc', async () => {
    const empty = fakePayload()
    await expect(createCachedImageFor(empty.payload)(null).fetch()).resolves.toBeNull()
    expect(empty.findByID).not.toHaveBeenCalled()
    expect(tagged).toEqual([])

    const missing = fakePayload(undefined, null)
    await expect(createCachedImageFor(missing.payload)('gone').fetch()).resolves.toBeNull()
  })
})
