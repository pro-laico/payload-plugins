import { copyFileSync, cpSync, mkdtempSync, readdirSync, rmSync, utimesSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { type SeedPluginOptions, type SeedResult, SeedRunError, SeedValidationError, seed } from '@pro-laico/payload-seed'
import { createLocalReq, getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import config from '../src/payload.config'
import { seedDefinitions } from '../src/plugins'
import { type Snapshot, seedSnapshot } from './helpers/seedSnapshot'

// The seed's 'update' mode against the real site: every plugin's hooks run, the seeds are the ones
// the site ships, and each test changes them the way a developer would mid-project (edit a record,
// swap an image, rename a key, delete a doc in the admin, break the seed and fix it). The oracle
// is always the same: after the update run the database equals what a reset with the same
// definitions writes (`seedSnapshot`: ids replaced by seed keys, timestamps left out).

type Row = Record<string, unknown>
type Tokens = { ref: (collection: string, key: string) => unknown; file: (name: string) => unknown }
type Definition = (typeof seedDefinitions)[number]
type Edit = (built: Row[] | Row, tokens: Tokens) => Row[] | Row

const SEEDED = ['services', 'projects', 'team', 'testimonials', 'images', 'icon', 'iconSet', 'payload-folders', 'font', 'fontOriginal']
const GLOBALS = ['site-settings', 'fontSet']
const UPLOAD_DIRS = ['images', 'generated-images', 'icon', 'fontOriginal', 'fontOptimized']

let payload: Payload
let assetsDir: string

/** The site's definitions, with the `build` of the given slugs post-processed. */
const withEdits = (edits: Record<string, Edit>): Definition[] =>
  seedDefinitions.map((definition) => {
    const edit = edits[definition.slug]
    if (!edit) return definition
    //EXCUSE: the edit rewrites built records generically; each definition's own record type is not worth threading through a test helper
    const build = definition.build as unknown as (tokens: Tokens) => Row[] | Row
    return { ...definition, build: (tokens: Tokens) => edit(build(tokens), tokens) } as unknown as Definition
  })

const records =
  (change: (list: Row[], tokens: Tokens) => Row[]): Edit =>
  (built, tokens) =>
    change(Array.isArray(built) ? built : [], tokens)

const patch = (key: string, change: (record: Row, tokens: Tokens) => Row): Edit =>
  records((list, tokens) => list.map((record) => (record._key === key ? change(record, tokens) : record)))

const options = (definitions: Definition[]): SeedPluginOptions => ({
  definitions,
  options: { assetsDir, assetSubDirs: { fontOriginal: 'font' } },
})

const run = (definitions: Definition[], mode?: 'update' | 'reset'): Promise<SeedResult> =>
  seed({ payload, options: options(definitions), mode })

// payload-images' virtual URL fields carry the doc's id, which a reset changes.
const snap = (): Promise<Snapshot> =>
  seedSnapshot(payload, { collections: SEEDED, globals: GLOBALS, ignore: { images: ['src', 'srcset', 'placeholderURL'] } })

/** `updatedAt` of every seeded doc: what a run did not touch keeps its stamp. */
const stamps = async (): Promise<Record<string, string>> => {
  const out: Record<string, string> = {}
  for (const collection of SEEDED) {
    const { docs } = await payload.find({ collection: collection as never, pagination: false, depth: 0 })
    for (const doc of docs as unknown as Array<{ id: string | number; updatedAt: string }>) out[`${collection}:${doc.id}`] = doc.updatedAt
  }
  return out
}

const touched = (before: Record<string, string>, after: Record<string, string>): string[] =>
  Object.keys(after)
    .filter((key) => before[key] !== after[key])
    .map((key) => key.slice(0, key.indexOf(':')))
    .sort()

/** What the font plugin derives from the seeded fonts - not seeded itself, so not in the snapshot. */
const optimizedFonts = async (): Promise<string[]> => {
  const { docs } = await payload.find({ collection: 'fontOptimized', pagination: false, depth: 1 })
  return (docs as unknown as Array<{ font?: { title?: string }; weight?: string; style?: string; filesize?: number }>)
    .map((d) => `${d.font?.title} ${d.weight} ${d.style} ${d.filesize}`)
    .sort()
}

const filesIn = (dir: string): string[] => {
  try {
    return readdirSync(join(process.cwd(), dir)).sort()
  } catch {
    return []
  }
}

/** Compare the database an update run left with what a reset of the same definitions writes. */
const expectConverged = async (definitions: Definition[]): Promise<void> => {
  const afterUpdate = { snapshot: await snap(), fonts: await optimizedFonts() }
  await run(definitions, 'reset')
  const afterReset = { snapshot: await snap(), fonts: await optimizedFonts() }
  expect(afterUpdate).toEqual(afterReset)
}

const find = async (collection: string, where: Row): Promise<Row & { id: string | number }> => {
  const { docs } = await payload.find({ collection: collection as never, where: where as never, depth: 0, limit: 1 })
  return docs[0] as unknown as Row & { id: string | number }
}

beforeAll(async () => {
  payload = await getPayload({ config })
  // A private copy of the source files, so a test can swap one without touching the repo's.
  assetsDir = mkdtempSync(join(tmpdir(), 'service-co-assets-'))
  cpSync(join(process.cwd(), 'seed-assets'), assetsDir, { recursive: true })

  for (const dir of UPLOAD_DIRS) rmSync(join(process.cwd(), dir), { recursive: true, force: true })
  const req = await createLocalReq({}, payload)
  for (const slug of [...SEEDED, 'fontOptimized', 'seed-state']) await payload.db.deleteMany({ collection: slug as never, req, where: {} })
  await run(seedDefinitions, 'reset')
}, 180_000)

afterAll(async () => {
  // Leave the upload dirs and the test database as one plain seed of the site's own files does.
  assetsDir = join(process.cwd(), 'seed-assets')
  for (const dir of UPLOAD_DIRS) rmSync(join(process.cwd(), dir), { recursive: true, force: true })
  await run(seedDefinitions, 'reset')
  await payload?.db?.destroy?.()
}, 180_000)

describe("service-co - mode 'update' under real edits", { timeout: 180_000 }, () => {
  it('a run with nothing to do touches no document and no file', async () => {
    const before = { stamps: await stamps(), files: UPLOAD_DIRS.map(filesIn) }
    const result = await run(seedDefinitions)
    expect(result.changed).toEqual({ collections: [], globals: [] })
    expect(await stamps()).toEqual(before.stamps)
    expect(UPLOAD_DIRS.map(filesIn)).toEqual(before.files)
  })

  it('content edits across collections and globals touch exactly those docs', async () => {
    const edited = withEdits({
      projects: patch('foundry-loft', (r) => ({ ...r, summary: 'A new summary.', year: 2025, gallery: [...(r.gallery as Row[])].reverse() })),
      team: patch('theo', (r) => ({ ...r, bio: 'A shorter bio.' })),
      testimonials: records((list) => list.map((r, index) => (index === 0 ? { ...r, quote: 'Edited quote.' } : r))),
      iconSet: records((list) => list.map((r) => ({ ...r, active: r._key === 'alternate' }))), // a drafts collection
      'payload-folders': patch('team', (r) => ({ ...r, name: 'People' })),
      // A child removed from inside a group: Payload merges groups, so the engine has to empty it.
      'site-settings': (built) => ({ ...(built as Row), tagline: 'A new tagline.', contact: { email: 'studio@meridian.example' } }),
    })
    const before = await stamps()
    const result = await run(edited)

    expect(result.created).toEqual({})
    expect(result.updated).toEqual({ projects: 1, team: 1, testimonials: 1, iconSet: 2, 'payload-folders': 1 })
    expect(result.changed.globals).toEqual(['site-settings'])
    expect(touched(before, await stamps())).toEqual(['iconSet', 'iconSet', 'payload-folders', 'projects', 'team', 'testimonials'])

    const settings = (await payload.findGlobal({ slug: 'site-settings', depth: 0 })) as unknown as { contact?: Row }
    expect(settings.contact?.email).toBe('studio@meridian.example')
    expect(settings.contact?.phone ?? null).toBeNull()
    expect(settings.contact?.address ?? null).toBeNull()
    await expectConverged(edited)
  })

  it('a swapped source file replaces its doc - image, icon and font - and re-points what used it', async () => {
    await run(seedDefinitions)
    const before = {
      hero: await find('images', { filename: { equals: 'hero.jpg' } }),
      icon: await find('icon', { filename: { equals: 'architecture.svg' } }),
      stamps: await stamps(),
      counts: UPLOAD_DIRS.map((dir) => filesIn(dir).length),
    }

    copyFileSync(join(assetsDir, 'images', 'team-1.png'), join(assetsDir, 'images', 'hero.jpg')) // different bytes and dimensions
    copyFileSync(join(assetsDir, 'icon', 'check.svg'), join(assetsDir, 'icon', 'architecture.svg'))
    copyFileSync(join(assetsDir, 'font', 'lora-700.woff2'), join(assetsDir, 'font', 'lora.woff2'))
    // Same bytes, new mtime: what a `git checkout` does to a file.
    const later = new Date(Date.now() + 120_000)
    utimesSync(join(assetsDir, 'images', 'cedar-hill.jpg'), later, later)

    const result = await run(seedDefinitions)
    expect(result.created).toEqual({ images: 1, icon: 1, fontOriginal: 1 })
    // What pointed at the three: the Architecture service and the Default icon set (icon), the Lora
    // typeface (font file) - and the site settings (hero image), a global.
    expect(result.updated).toEqual({ services: 1, iconSet: 1, font: 1 })
    expect(result.changed.globals).toEqual(['site-settings'])
    expect(result.deleted).toEqual({})

    const hero = await find('images', { alt: { equals: before.hero.alt } })
    expect(hero.id).not.toBe(before.hero.id)
    expect([hero.width, hero.height]).not.toEqual([before.hero.width, before.hero.height])
    expect((await payload.count({ collection: 'images' })).totalDocs).toBe(14)
    expect((await payload.count({ collection: 'icon' })).totalDocs).toBe(20)
    expect((await payload.count({ collection: 'fontOriginal' })).totalDocs).toBe(11)
    // No stray files: each old file went with its doc.
    expect(UPLOAD_DIRS.map((dir) => filesIn(dir).length)).toEqual(before.counts)

    // The image that was only touched kept its doc, and the stored mtime moved with it: the next run is quiet.
    const cedar = await find('images', { filename: { equals: 'cedar-hill.jpg' } })
    expect((await stamps())[`images:${cedar.id}`]).toBe(before.stamps[`images:${cedar.id}`])
    expect((await run(seedDefinitions)).changed).toEqual({ collections: [], globals: [] })
    await expectConverged(seedDefinitions)
  })

  it('a source file swapped for one with another extension', async () => {
    await run(seedDefinitions)
    copyFileSync(join(assetsDir, 'images', 'cedar-hill.jpg'), join(assetsDir, 'images', 'svc-landscape.jpg'))
    const edited = withEdits({ images: patch('svc-landscape', (r, { file }) => ({ ...r, _file: file('svc-landscape.jpg') })) })

    const result = await run(edited)
    expect(result.created).toEqual({ images: 1 })
    const after = await find('images', { alt: { equals: 'A landscaped garden with a stone path' } })
    expect(after.filename).toBe('svc-landscape.jpg')
    expect(after.mimeType).toBe('image/jpeg')
    expect(filesIn('images')).not.toContain('svc-landscape.png')
    await expectConverged(edited)
  })

  it('a data-only edit to an image keeps the file and what the plugin worked out from it', async () => {
    await run(seedDefinitions)
    // payload-images replaces a 50/50 focal point with the one it detects when the file is uploaded.
    const before = await find('images', { filename: { equals: 'foundry-detail.png' } })
    const edited = withEdits({ images: patch('foundry-detail', (r) => ({ ...r, alt: 'A new alt text' })) })
    const result = await run(edited)
    expect(result.updated).toEqual({ images: 1 })
    const after = await find('images', { id: { equals: before.id } })
    expect(after.alt).toBe('A new alt text')
    expect([after.focalX, after.focalY]).toEqual([before.focalX, before.focalY])
    expect(after.filename).toBe(before.filename)
    await expectConverged(edited)
  })

  it('a renamed _key replaces the doc: unique slug kept, dependents re-pointed', async () => {
    await run(seedDefinitions)
    const edited = withEdits({
      services: patch('interiors', (r) => ({ ...r, _key: 'interior-design' })), // slug stays 'interiors' (unique)
      projects: records((list, { ref }) =>
        list.map((r) => ({
          ...r,
          services: (r.services as Array<{ key?: string }>).map((s) => (s.key === 'interiors' ? ref('services', 'interior-design') : s)),
        })),
      ),
      images: patch('team-1', (r) => ({ ...r, _key: 'portrait-elena' })),
      team: patch('elena', (r, { ref }) => ({ ...r, photo: ref('images', 'portrait-elena') })),
    })
    const result = await run(edited)
    expect(result.created).toEqual({ services: 1, images: 1 })
    expect(result.deleted).toEqual({ services: 1, images: 1 })
    expect((await payload.count({ collection: 'services' })).totalDocs).toBe(4)
    expect((await payload.count({ collection: 'images' })).totalDocs).toBe(14)
    await expectConverged(edited)
  })

  it('docs deleted in the admin come back, and everything that pointed at them is re-pointed', async () => {
    await run(seedDefinitions)
    const service = await find('services', { slug: { equals: 'landscape' } })
    const folder = await find('payload-folders', { name: { equals: 'Projects' } })
    const font = await find('font', { title: { equals: 'Lora' } })
    const imagesBefore = filesIn('images')
    await payload.delete({ collection: 'services', id: service.id })
    await payload.delete({ collection: 'payload-folders', id: folder.id })
    await payload.delete({ collection: 'font', id: font.id })

    const result = await run(seedDefinitions)
    // Deleting a typeface takes its font files with it (the fonts plugin cleans up), so those come back too.
    expect(result.created).toEqual({ services: 1, 'payload-folders': 1, font: 1, fontOriginal: 4 })
    // The two projects that list Landscape, and the six images filed under Projects - no re-upload.
    expect(result.updated).toEqual({ projects: 2, images: 6 })
    expect(result.changed.globals).toEqual(['fontSet'])
    expect(filesIn('images')).toEqual(imagesBefore)
    await expectConverged(seedDefinitions)
  })

  it('records removed from the seed take their docs (and files) with them', async () => {
    await run(seedDefinitions)
    const edited = withEdits({
      testimonials: records((list) => list.filter((r) => r._key !== 'riverside')),
      projects: records((list) => list.filter((r) => r._key !== 'riverside-pavilion')),
      images: records((list) => list.filter((r) => r._key !== 'riverside-pavilion' && r._key !== 'riverside-interior')),
    })
    const result = await run(edited)
    expect(result.deleted).toEqual({ testimonials: 1, projects: 1, images: 2 })
    expect(filesIn('images')).not.toContain('riverside-pavilion.jpg')
    await expectConverged(edited)
  })

  it('a record removed while another record still points at it is refused before anything is written', async () => {
    await run(seedDefinitions)
    const before = await stamps()
    const broken = withEdits({ images: records((list) => list.filter((r) => r._key !== 'cedar-hill')) })
    const error = await run(broken).then(
      () => null,
      (e: unknown) => e,
    )
    expect(error).toBeInstanceOf(SeedValidationError)
    expect((error as SeedValidationError).issues.join('\n')).toContain("no seeded 'images' doc has _key 'cedar-hill'")
    expect(await stamps()).toEqual(before)
  })

  it('an edit made in the admin survives until the seed changes that very field', async () => {
    await run(seedDefinitions)
    const elena = await find('team', { name: { equals: 'Elena Marsh' } })
    await payload.update({ collection: 'team', id: elena.id, data: { role: 'Founder' } })

    expect((await run(seedDefinitions)).changed.collections).toEqual([])
    expect((await find('team', { id: { equals: elena.id } })).role).toBe('Founder')

    // Another field of the same record changes: only that field is written.
    const reordered = withEdits({ team: patch('elena', (r) => ({ ...r, order: 9 })) })
    expect((await run(reordered)).updated).toEqual({ team: 1 })
    const afterOrder = await find('team', { id: { equals: elena.id } })
    expect([afterOrder.order, afterOrder.role]).toEqual([9, 'Founder'])

    // The seed changes the edited field itself: the seed wins.
    const retitled = withEdits({ team: patch('elena', (r) => ({ ...r, order: 9, role: 'Principal' })) })
    await run(retitled)
    expect((await find('team', { id: { equals: elena.id } })).role).toBe('Principal')
    await expectConverged(retitled)
  })

  it('a run that fails half-way keeps what it wrote, and the fixed seed finishes without duplicates', async () => {
    await run(seedDefinitions)
    const edits = (broken: boolean) =>
      withEdits({
        services: patch('architecture', (r) => ({ ...r, summary: 'Edited before the failure.' })),
        projects: patch('riverside-pavilion', (r) => ({ ...r, title: 'Riverside Pavilion II', slug: broken ? null : 'riverside-pavilion' })),
        team: patch('sam', (r) => ({ ...r, role: 'Edited after the failure.' })),
      })
    const error = await run(edits(true)).then(
      () => null,
      (e: unknown) => e,
    )
    expect(error).toBeInstanceOf(SeedRunError)
    expect((error as Error).message).toContain("updating 'projects:riverside-pavilion'")
    expect((await find('services', { slug: { equals: 'architecture' } })).summary).toBe('Edited before the failure.')

    const result = await run(edits(false))
    expect(result.created).toEqual({})
    expect(result.updated).toEqual({ projects: 1, team: 1 }) // the service was already done
    await expectConverged(edits(false))
  })

  it('two runs started at once behave like one after the other', async () => {
    await run(seedDefinitions)
    const edited = withEdits({ team: patch('theo', (r) => ({ ...r, bio: 'Edited once.' })) })
    const [first, second] = await Promise.all([run(edited), run(edited)])
    expect(first.updated).toEqual({ team: 1 })
    expect(second.changed.collections).toEqual([])
    expect((await payload.count({ collection: 'team' })).totalDocs).toBe(3)
  })
})
