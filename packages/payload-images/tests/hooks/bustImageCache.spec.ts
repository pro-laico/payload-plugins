import { beforeEach, describe, expect, it, vi } from 'vitest'

const updateTag = vi.fn<(tag: string) => void>()
const revalidateTag = vi.fn<(tag: string, profile: unknown) => void>()
vi.mock('next/cache', () => ({ updateTag, revalidateTag }))

const { bustTag } = await import('../../src/lib/bustTag')
const { registerImageSeedListener } = await import('../../src/lib/seedListener')
const { bustImageCacheAfterChange, bustImageCacheAfterDelete } = await import('../../src/hooks/collection/bustImageCache')

const outsideServerAction = () => {
  updateTag.mockImplementation(() => {
    throw new Error('updateTag can only be called from within a Server Action')
  })
}

beforeEach(() => {
  updateTag.mockReset()
  revalidateTag.mockReset()
})

describe('bustTag', () => {
  it('uses updateTag where it works — read-your-own-writes inside a Server Action', async () => {
    await bustTag('payload-images:images:1')
    expect(updateTag).toHaveBeenCalledExactlyOnceWith('payload-images:images:1')
    expect(revalidateTag).not.toHaveBeenCalled()
  })

  // An admin save arrives through a route handler, where updateTag throws. A named profile there
  // would serve the stale image once more; `expire: 0` makes the next render the new one.
  it('falls back to an immediate revalidateTag outside a Server Action', async () => {
    outsideServerAction()
    await bustTag('payload-images:images:1')
    expect(revalidateTag).toHaveBeenCalledExactlyOnceWith('payload-images:images:1', { expire: 0 })
  })

  // A CLI seed has no request scope and no server cache to reach — the write still succeeded.
  it('is a silent no-op with no Next request scope', async () => {
    outsideServerAction()
    revalidateTag.mockImplementation(() => {
      throw new Error('Invariant: static generation store missing in revalidateTag')
    })
    await expect(bustTag('payload-images:images:1')).resolves.toBeUndefined()
  })
})

describe('image cache hooks', () => {
  const change = (context: Record<string, unknown>, slug = 'images') =>
    bustImageCacheAfterChange()({ doc: { id: 5 }, collection: { slug }, context } as never)
  const remove = (context: Record<string, unknown>, slug = 'images') =>
    bustImageCacheAfterDelete()({ id: 5, doc: { id: 5 }, collection: { slug }, context } as never)

  it('busts exactly the edited image, and hands the doc back untouched', async () => {
    await expect(change({})).resolves.toEqual({ id: 5 })
    expect(updateTag).toHaveBeenCalledExactlyOnceWith('payload-images:images:5')
  })

  it('busts a deleted image so its cached reads stop serving it', async () => {
    await remove({})
    expect(updateTag).toHaveBeenCalledExactlyOnceWith('payload-images:images:5')
  })

  it('tags under the collection the write actually hit, so a renamed source collection works', async () => {
    await change({}, 'photos')
    expect(updateTag).toHaveBeenCalledExactlyOnceWith('payload-images:photos:5')
  })

  // payload-seed sets this on every write and flushes once at the end instead.
  it('stays quiet under context.disableRevalidate', async () => {
    await change({ disableRevalidate: true })
    await remove({ disableRevalidate: true })
    expect(updateTag).not.toHaveBeenCalled()
  })
})

describe('after-seed listener', () => {
  const SLOT = Symbol.for('pro-laico.payload-seed.afterSeed')
  const run = async (result: unknown): Promise<void> => {
    const listeners = Reflect.get(globalThis, SLOT) as Record<string, (result: unknown) => Promise<void>>
    await listeners['pro-laico/payload-images']?.(result)
  }

  beforeEach(() => {
    Reflect.deleteProperty(globalThis, SLOT)
  })

  // A reseed deletes and recreates the images with the per-image hooks silenced, and on SQLite the
  // new rows reuse the old ids — one plugin-wide flush is what keeps the cached reads honest.
  it('flushes every cached image read once when the seed touched the source collection', async () => {
    registerImageSeedListener('images')
    await run({ created: { images: 3, pages: 1 }, collections: ['images', 'pages'] })
    expect(updateTag).toHaveBeenCalledExactlyOnceWith('payload-images')
  })

  it('does nothing for a seed that never touched images', async () => {
    registerImageSeedListener('images')
    await run({ created: { pages: 1 }, collections: ['pages'] })
    await run(undefined)
    expect(updateTag).not.toHaveBeenCalled()
  })

  it('follows what an update run changed, not what it merely seeded', async () => {
    registerImageSeedListener('images')
    await run({ created: {}, collections: ['images', 'pages'], changed: { collections: ['pages'], globals: [] } })
    expect(updateTag).not.toHaveBeenCalled()
    await run({ created: {}, collections: ['images', 'pages'], changed: { collections: ['images'], globals: [] } })
    expect(updateTag).toHaveBeenCalledExactlyOnceWith('payload-images')
  })

  it('keeps the listeners other plugins already registered', async () => {
    const other = vi.fn()
    Reflect.set(globalThis, SLOT, { 'pro-laico/payload-revalidate': other })
    registerImageSeedListener('photos')
    const listeners = Reflect.get(globalThis, SLOT) as Record<string, unknown>
    expect(Object.keys(listeners)).toEqual(['pro-laico/payload-revalidate', 'pro-laico/payload-images'])
  })
})
