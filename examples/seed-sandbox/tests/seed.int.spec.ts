import { copyFile, cp, mkdtemp, rm, utimes } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import config from '@payload-config'
import { defineSeed, type SeedPluginOptions, SeedValidationError, seed } from '@pro-laico/payload-seed'
import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import postsSeed from '@/collections/Posts/seed'
import servicesSeed from '@/collections/Services/seed'
import siteSettingsSeed from '@/globals/SiteSettings/seed'
import mediaSeed from '@/seed/media'

// Integration test: boots the real example config against a temp SQLite DB and drives the
// REAL seed engine via the Local API — the automated analog of the admin seed buttons.
// The tests run in order and share one database: each builds on what the one before left.

let payload: Payload
let assetsDir: string

const SEEDED = ['posts', 'services', 'media'] as const

/** The example's definitions, with the services definition swappable so a test can change one record. */
const options = (services: typeof servicesSeed = servicesSeed): SeedPluginOptions => ({
  definitions: [mediaSeed, services, postsSeed, siteSettingsSeed],
  options: { assetsDir },
})

const count = async (collection: (typeof SEEDED)[number]): Promise<number> => (await payload.count({ collection })).totalDocs

const bySlug = async (slug: string) => (await payload.find({ collection: 'services', where: { slug: { equals: slug } }, depth: 0 })).docs[0]

const mediaByAlt = async (alt: string) => (await payload.find({ collection: 'media', where: { alt: { equals: alt } }, depth: 0 })).docs[0]

/** Consulting with a new summary — one changed record. */
const servicesEdited = defineSeed('services', ({ ref }) => [
  {
    _key: 'consulting',
    title: 'Consulting',
    slug: 'consulting',
    summary: 'A sharper summary.',
    image: ref('media', 'serviceA'),
    related: [ref('services', 'implementation')],
  },
  {
    _key: 'implementation',
    title: 'Implementation',
    slug: 'implementation',
    summary: 'Hands-on delivery, done right the first time.',
    image: ref('media', 'serviceB'),
    related: [ref('services', 'consulting')],
  },
])

/** Consulting without its summary, plus a third record. */
const servicesGrown = defineSeed('services', ({ ref }) => [
  {
    _key: 'consulting',
    title: 'Consulting',
    slug: 'consulting',
    image: ref('media', 'serviceA'),
    related: [ref('services', 'implementation')],
  },
  {
    _key: 'implementation',
    title: 'Implementation',
    slug: 'implementation',
    summary: 'Hands-on delivery, done right the first time.',
    image: ref('media', 'serviceB'),
    related: [ref('services', 'consulting')],
  },
  { _key: 'training', title: 'Training', slug: 'training' },
])

beforeAll(async () => {
  payload = await getPayload({ config })
  // A private copy of the source files, so a test can change one without touching the repo's.
  assetsDir = await mkdtemp(join(tmpdir(), 'seed-sandbox-assets-'))
  await cp(join(process.cwd(), 'assets'), assetsDir, { recursive: true })
  // The test database outlives a run: start from nothing, tracked or not.
  for (const collection of SEEDED) await payload.delete({ collection, where: { id: { exists: true } } })
  await payload.delete({ collection: 'seed-state', where: { id: { exists: true } } })
})

afterAll(async () => {
  await (payload as unknown as { destroy?: () => Promise<void> }).destroy?.()
  await rm(assetsDir, { recursive: true, force: true })
})

describe('seed engine (integration)', () => {
  it('seeds an empty database: docs, refs, assets and cycles', async () => {
    const result = await seed({ payload, options: options() })

    expect(result.mode).toBe('update')
    expect(result.created).toEqual({ media: 4, services: 2, posts: 1 })
    expect(result.updated).toEqual({})
    expect(result.changed.collections.sort()).toEqual(['media', 'posts', 'services'])
    expect(result.changed.globals).toEqual(['site-settings'])

    // The order is *a* valid topological order (not a canonical one — it depends on input
    // ordering), so assert the dependency invariant: the referenced service is created
    // before the post that depends on it.
    expect(result.order.indexOf('services:consulting')).toBeGreaterThanOrEqual(0)
    expect(result.order.indexOf('services:consulting')).toBeLessThan(result.order.indexOf('posts:launch'))

    const consulting = await bySlug('consulting')
    const implementation = await bySlug('implementation')
    expect(consulting?.image).toBeTruthy() // ref('media', 'serviceA') resolved to a media doc id

    // Cross-file ref: the post points at the Consulting service created earlier.
    const post = (await payload.find({ collection: 'posts', depth: 0 })).docs[0]
    expect(post?.relatedService).toBe(consulting?.id)
    expect(post?.heroImage).toBeTruthy()

    // Global ref + asset resolved.
    const settings = await payload.findGlobal({ slug: 'site-settings', depth: 0 })
    expect(settings.featuredService).toBe(implementation?.id)
    expect(settings.logo).toBeTruthy()

    // Circular refs: the two services reference each other. The engine defers one side's `related`
    // to break the cycle, then sets it in the second pass — so both end up wired.
    expect(result.deferred.length).toBeGreaterThan(0)
    expect(consulting?.related).toContain(implementation?.id)
    expect(implementation?.related).toContain(consulting?.id)
  })

  it('wrote every locale a t() carries, and left the rest to fall back', async () => {
    const en = (await payload.find({ collection: 'posts', depth: 0, locale: 'en' })).docs[0]
    const es = (await payload.find({ collection: 'posts', depth: 0, locale: 'es' })).docs[0]
    const esOnly = (await payload.find({ collection: 'posts', depth: 0, locale: 'es', fallbackLocale: false })).docs[0]

    expect(en?.title).toBe('We launched')
    expect(es?.title).toBe('Hemos lanzado')
    expect(es?.excerpt).toBe('Presentamos nuestra nueva consultoría.')

    // The array's rows are shared across locales; only the localized field inside them differs.
    expect(en?.sections?.map((s) => s.heading)).toEqual(['Why now', 'What comes next'])
    expect(es?.sections?.map((s) => s.anchor)).toEqual(['why', 'next'])
    expect(es?.sections?.map((s) => s.id)).toEqual(en?.sections?.map((s) => s.id))
    expect(es?.sections?.[0]?.heading).toBe('Por qué ahora')
    // No Spanish value was seeded for the second row: it reads the English one through fallback only.
    expect(es?.sections?.[1]?.heading).toBe('What comes next')
    expect(esOnly?.sections?.[1]?.heading ?? null).toBeNull()

    // A localized field on an upload collection.
    const media = await mediaByAlt('Consulting service')
    const mediaEs = await payload.findByID({ collection: 'media', id: media?.id ?? '', locale: 'es' })
    expect(mediaEs.alt).toBe('Servicio de consultoría')
  })

  it('writes nothing on a second run — no upload, no update', async () => {
    const before = (await payload.find({ collection: 'media', depth: 0, sort: 'id' })).docs
    const result = await seed({ payload, options: options() })

    expect(result.created).toEqual({})
    expect(result.updated).toEqual({})
    expect(result.deleted).toEqual({})
    expect(result.unchanged).toEqual({ media: 4, services: 2, posts: 1 })
    expect(result.changed).toEqual({ collections: [], globals: [] })

    const after = (await payload.find({ collection: 'media', depth: 0, sort: 'id' })).docs
    expect(after.map((m) => [m.id, m.filename, m.updatedAt])).toEqual(before.map((m) => [m.id, m.filename, m.updatedAt]))
  })

  it('updates only the record that changed, in place', async () => {
    const before = await bySlug('consulting')
    const result = await seed({ payload, options: options(servicesEdited) })

    expect(result.created).toEqual({})
    expect(result.updated).toEqual({ services: 1 })
    expect(result.unchanged).toEqual({ media: 4, services: 1, posts: 1 })
    expect(result.changed.collections).toEqual(['services'])

    const after = await bySlug('consulting')
    expect(after?.id).toBe(before?.id)
    expect(after?.summary).toBe('A sharper summary.')
    // The cycle-deferred field survives the in-place update.
    expect(after?.related).toContain((await bySlug('implementation'))?.id)
  })

  it('clears a field a record no longer sets, and creates a record that was added', async () => {
    const result = await seed({ payload, options: options(servicesGrown) })

    expect(result.created).toEqual({ services: 1 })
    expect(result.updated).toEqual({ services: 1 })
    expect((await bySlug('consulting'))?.summary ?? null).toBeNull()
    expect((await bySlug('training'))?.title).toBe('Training')
  })

  it('deletes the doc of a record that was removed, and leaves hand-made docs alone', async () => {
    const handMade = await payload.create({ collection: 'services', data: { title: 'Hand made', slug: 'hand-made' } })
    const result = await seed({ payload, options: options() })

    expect(result.deleted).toEqual({ services: 1 })
    expect(await bySlug('training')).toBeUndefined()
    expect((await bySlug('hand-made'))?.id).toBe(handMade.id)
    expect((await bySlug('consulting'))?.summary).toBe('Strategic guidance tailored to your goals.')
    await payload.delete({ collection: 'services', id: handMade.id })
  })

  it('replaces the doc of a changed source file, re-points what used it, and ignores a file that was only touched', async () => {
    const before = await mediaByAlt('Consulting service')
    const cover = await mediaByAlt('Blog post cover')

    // New bytes for service-a.jpg; a new mtime (same bytes) for post-cover.jpg.
    await copyFile(join(assetsDir, 'media', 'logo.jpg'), join(assetsDir, 'media', 'service-a.jpg'))
    const later = new Date(Date.now() + 60_000)
    await utimes(join(assetsDir, 'media', 'post-cover.jpg'), later, later)

    const result = await seed({ payload, options: options() })
    // A changed file is a new doc (what a reset would hold); the Consulting service pointed at the old one.
    expect(result.created).toEqual({ media: 1 })
    expect(result.updated).toEqual({ services: 1 })
    expect(result.unchanged).toEqual({ media: 3, services: 1, posts: 1 })

    const after = await mediaByAlt('Consulting service')
    expect(after?.id).not.toBe(before?.id)
    expect(after?.filename).toBe(before?.filename)
    expect(after?.filesize).not.toBe(before?.filesize)
    expect(await count('media')).toBe(4)
    expect((await bySlug('consulting'))?.image).toBe(after?.id)
    expect((await mediaByAlt('Blog post cover'))?.updatedAt).toBe(cover?.updatedAt)
    // The new doc got its Spanish alt as well.
    expect((await payload.findByID({ collection: 'media', id: after?.id ?? '', locale: 'es' })).alt).toBe('Servicio de consultoría')

    // The refreshed mtime was stored: the next run takes the fast path and writes nothing.
    expect((await seed({ payload, options: options() })).changed).toEqual({ collections: [], globals: [] })
  })

  it('recreates a seeded doc that was deleted by hand, and re-points what referenced it', async () => {
    const cover = await mediaByAlt('Blog post cover')
    await payload.delete({ collection: 'media', id: cover?.id ?? '' })

    const result = await seed({ payload, options: options() })
    expect(result.created).toEqual({ media: 1 })
    expect(result.updated).toEqual({ posts: 1 })

    const recreated = await mediaByAlt('Blog post cover')
    const post = (await payload.find({ collection: 'posts', depth: 0 })).docs[0]
    expect(post?.heroImage).toBe(recreated?.id)
    expect((await payload.find({ collection: 'posts', depth: 0, locale: 'es' })).docs[0]?.title).toBe('Hemos lanzado')
  })

  it("mode 'reset' clears the seeded collections and recreates them, tracked for the next update", async () => {
    await payload.create({ collection: 'services', data: { title: 'Hand made', slug: 'hand-made' } })

    const result = await seed({ payload, options: options(), mode: 'reset' })
    expect(result.mode).toBe('reset')
    expect(result.created).toEqual({ media: 4, services: 2, posts: 1 })
    expect(await bySlug('hand-made')).toBeUndefined() // a reset owns the whole collection
    expect(await count('services')).toBe(2)
    expect(await count('posts')).toBe(1)
    expect(await count('media')).toBe(4)

    const next = await seed({ payload, options: options() })
    expect(next.unchanged).toEqual({ media: 4, services: 2, posts: 1 })
    expect(next.changed).toEqual({ collections: [], globals: [] })
  })

  it("mode 'update' refuses a database that holds seeded docs but no tracking state", async () => {
    await payload.delete({ collection: 'seed-state', where: { id: { exists: true } } })

    const run = seed({ payload, options: options() })
    await expect(run).rejects.toBeInstanceOf(SeedValidationError)
    await expect(run).rejects.toThrow(/nothing is tracked yet/)
    // Nothing was written: no duplicates beside the untracked docs.
    expect(await count('services')).toBe(2)
    expect(await count('media')).toBe(4)

    // One reset adopts the database.
    await seed({ payload, options: options(), mode: 'reset' })
    expect((await seed({ payload, options: options() })).created).toEqual({})
  })
})
