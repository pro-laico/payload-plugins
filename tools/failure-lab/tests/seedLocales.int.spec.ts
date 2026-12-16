import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { defineSeed, type SeedResult, SeedRunError, SeedValidationError, seed, seedPlugin } from '@pro-laico/payload-seed'
import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import config from '../src/locale.config'
import { type Snapshot, seedSnapshot } from './helpers/seedSnapshot'

// The localization + update-mode lab. It boots src/locale.config.ts (three locales, every field shape
// a t() token can sit in) and tries to break the seed engine: locale writes through groups, tabs,
// nested arrays and blocks, required localized fields, drafts, unique fields, interrupted runs.
// The recurring oracle: after any chain of update runs the database must equal what one reset with
// the same definitions writes (`seedSnapshot`, ids replaced by seed keys, every locale side by side).

type Tokens = {
  ref: (collection: string, key: string) => unknown
  file: (name: string, options?: Record<string, unknown>) => unknown
  t: (values: Record<string, unknown>) => unknown
}
type Row = Record<string, unknown>
type Def = ReturnType<typeof defineSeed>

let payload: Payload
let assetsDir: string

const SEEDED = ['articles', 'authors', 'media', 'codes']

/** The lab has no generated types, so definitions are written loosely. */
const def = (slug: string, build: (tokens: Tokens) => Row[] | Row): Def => defineSeed(slug as never, build as never) as Def

const run = (definitions: Def[], mode?: 'update' | 'reset'): Promise<SeedResult> =>
  seed({ payload, options: { definitions: definitions as never, options: { assetsDir } }, mode })

const snap = (): Promise<Snapshot> => seedSnapshot(payload, { collections: SEEDED, globals: ['site'] })

const wipe = async (): Promise<void> => {
  for (const collection of [...SEEDED].reverse()) await payload.delete({ collection: collection as never, where: { id: { exists: true } } })
  await payload.delete({ collection: 'seed-state' as never, where: { id: { exists: true } } })
  await payload
    .updateGlobal({ slug: 'site' as never, data: { tagline: null, featured: null, nav: [] } as never, locale: 'all' as never })
    .catch(() => {})
}

const allLocales = async (collection: string, slug: string): Promise<Row> => {
  const found = await payload.find({ collection: collection as never, where: { slug: { equals: slug } }, depth: 0, locale: 'all' as never })
  return found.docs[0] as unknown as Row
}

const rich = (text: string) => ({
  root: {
    type: 'root',
    format: '',
    indent: 0,
    version: 1,
    direction: 'ltr',
    children: [
      {
        type: 'paragraph',
        format: '',
        indent: 0,
        version: 1,
        direction: 'ltr',
        textFormat: 0,
        textStyle: '',
        children: [{ type: 'text', text, format: 0, detail: 0, mode: 'normal', style: '', version: 1 }],
      },
    ],
  },
})

/** Expect update runs to have converged on what a reset with the same definitions writes. */
const expectConverged = async (definitions: Def[], ignore?: (s: Snapshot) => void): Promise<void> => {
  const afterUpdate = await snap()
  await run(definitions, 'reset')
  const afterReset = await snap()
  ignore?.(afterUpdate)
  ignore?.(afterReset)
  expect(afterUpdate).toEqual(afterReset)
}

const media = (): Def =>
  def('media', ({ file, t }) => [
    { _key: 'a', _file: file('a.txt'), alt: t({ en: 'A', es: 'A-es' }) },
    { _key: 'b', _file: file('b.txt'), alt: 'B' },
  ])

const authors = (): Def =>
  def('authors', ({ t }) => [
    { _key: 'ann', name: 'Ann', role: t({ en: 'Editor', es: 'Editora' }), bio: t({ es: 'Solo español' }), _status: 'published' },
    { _key: 'bob', name: 'Bob', role: 'Writer', _status: 'draft' },
    { _key: 'cy', name: 'Cy', role: t({ en: 'Developer', es: 'Desarrollador' }), _status: 'draft' },
  ])

type ArticleEdit = (records: Row[], tokens: Tokens) => Row[]

const articles = (edit: ArticleEdit = (r) => r): Def =>
  def('articles', (tokens) => {
    const { ref, t } = tokens
    return edit(
      [
        {
          _key: 'one',
          slug: 'one',
          title: t({ en: 'One', es: 'Uno', fr: 'Un' }),
          excerpt: t({ en: 'E', fr: 'F' }),
          body: t({ en: rich('Hello'), es: rich('Hola') }),
          plain: 'p',
          tags: t({ en: ['a', 'b'], es: ['x'] }),
          data: t({ en: { k: 1, nested: { deep: [1, 2] } }, es: { k: 2 } }),
          meta: { description: t({ en: 'd', es: 'd-es' }), keywords: 'k', social: { card: t({ en: 'c', fr: 'c-fr' }) } },
          seo: t({ en: { title: 'S', noindex: false }, es: { title: 'S-es', noindex: true } }),
          sections: [
            {
              anchor: 'a1',
              heading: t({ en: 'H1', es: 'H1-es' }),
              items: [
                { label: t({ en: 'L1', es: 'L1-es' }), value: 'v1' },
                { label: 'L2 plain', value: 'v2' },
              ],
            },
            { anchor: 'a2', heading: 'H2 plain' },
            { anchor: 'a3', heading: t({ fr: 'H3-fr' }), items: [{ label: t({ es: 'only-es' }), value: 'v3' }] },
          ],
          notes: t({ en: [{ text: 'n1' }, { text: 'n2' }], es: [{ text: 'n-es' }] }),
          layout: [
            {
              blockType: 'hero',
              headline: t({ en: 'Head', es: 'Cabeza' }),
              image: ref('media', 'a'),
              links: [{ label: t({ en: 'More', es: 'Más' }), url: '/m' }],
            },
            { blockType: 'quote', quote: t({ en: 'Q', fr: 'Q-fr' }), author: 'Someone' },
          ],
          localLayout: t({
            en: [{ blockType: 'quote', quote: 'en q', author: 'x' }],
            es: [
              { blockType: 'hero', headline: 'es h', image: ref('media', 'b') },
              { blockType: 'quote', quote: 'es q' },
            ],
          }),
          cover: t({ en: ref('media', 'a'), es: ref('media', 'b') }),
          author: ref('authors', 'ann'),
          related: t({ en: [ref('articles', 'two')], es: [ref('articles', 'two'), ref('articles', 'three')] }),
          sibling: ref('articles', 'two'),
          tabText: t({ en: 'tab', es: 'pestaña' }),
          extra: { note: t({ en: 'note', es: 'nota' }), code: 'c1' },
        },
        // A plain value on a required localized field, next to a token that only has a non-default locale.
        { _key: 'two', slug: 'two', title: 'Two', sibling: ref('articles', 'one'), related: t({ es: [ref('articles', 'one')] }) },
        { _key: 'three', slug: 'three', title: t({ en: 'Three', es: 'Tres' }), strapline: t({ en: 'S3', es: 'S3-es' }) },
      ],
      tokens,
    )
  })

const codes = (): Def => def('codes', ({ t }) => [{ _key: 'c1', id: 'CODE-1', label: t({ en: 'Code', es: 'Código' }) }])

const site = (): Def =>
  def('site', ({ ref, t }) => ({
    tagline: t({ en: 'Tag', es: 'Lema' }),
    featured: t({ en: ref('articles', 'one'), es: ref('articles', 'three') }),
    nav: [
      { label: t({ en: 'Home', es: 'Inicio' }), href: '/' },
      { label: 'About', href: '/about' },
    ],
  }))

const base = (edit?: ArticleEdit): Def[] => [media(), authors(), articles(edit), codes(), site()]

const patch =
  (key: string, change: (record: Row, tokens: Tokens) => Row): ArticleEdit =>
  (records, tokens) =>
    records.map((record) => (record._key === key ? change(record, tokens) : record))

beforeAll(async () => {
  await rm('.vitest-locale.db', { force: true })
  await rm('media-locale', { recursive: true, force: true })
  payload = await getPayload({ config, key: 'locale-lab' })
  assetsDir = await mkdtemp(join(tmpdir(), 'locale-lab-assets-'))
  await writeFile(join(assetsDir, 'a.txt'), 'file a')
  await writeFile(join(assetsDir, 'b.txt'), 'file b, a little longer')
  await wipe()
})

afterAll(async () => {
  await (payload as unknown as { destroy?: () => Promise<void> }).destroy?.()
  await rm(assetsDir, { recursive: true, force: true })
})

describe('locale writes: every shape a t() can sit in', () => {
  it('seeds a fresh database', async () => {
    const result = await run(base())
    expect(result.created).toEqual({ media: 2, authors: 3, articles: 3, codes: 1 })
  })

  it('stores each locale where the schema says, and nothing else', async () => {
    const snapshot = await snap()
    expect(snapshot.collections.articles?.['articles:one']).toEqual({
      title: { en: 'One', es: 'Uno', fr: 'Un' },
      // Required, not in the record: every locale that is written gets the field's default.
      strapline: { en: 'Default strapline', es: 'Default strapline', fr: 'Default strapline' },
      excerpt: { en: 'E', fr: 'F' },
      tags: { en: ['a', 'b'], es: ['x'] },
      data: { en: { k: 1, nested: { deep: [1, 2] } }, es: { k: 2 } },
      plain: 'p',
      slug: 'one',
      body: { en: rich('Hello'), es: rich('Hola') },
      tabText: { en: 'tab', es: 'pestaña' },
      meta: { description: { en: 'd', es: 'd-es' }, keywords: 'k', social: { card: { en: 'c', fr: 'c-fr' } } },
      seo: { en: { title: 'S', noindex: false }, es: { title: 'S-es', noindex: true } },
      extra: { note: { en: 'note', es: 'nota' }, code: 'c1' },
      sections: [
        {
          anchor: 'a1',
          heading: { en: 'H1', es: 'H1-es' },
          items: [
            { label: { en: 'L1', es: 'L1-es' }, value: 'v1' },
            { label: { en: 'L2 plain' }, value: 'v2' },
          ],
        },
        { anchor: 'a2', heading: { en: 'H2 plain' } },
        { anchor: 'a3', heading: { fr: 'H3-fr' }, items: [{ label: { es: 'only-es' }, value: 'v3' }] },
      ],
      notes: { en: [{ text: 'n1' }, { text: 'n2' }], es: [{ text: 'n-es' }] },
      layout: [
        {
          blockType: 'hero',
          headline: { en: 'Head', es: 'Cabeza' },
          image: 'media:a',
          links: [{ label: { en: 'More', es: 'Más' }, url: '/m' }],
        },
        { blockType: 'quote', quote: { en: 'Q', fr: 'Q-fr' }, author: 'Someone' },
      ],
      localLayout: {
        en: [{ blockType: 'quote', quote: 'en q', author: 'x' }],
        es: [
          { blockType: 'hero', headline: 'es h', image: 'media:b' },
          { blockType: 'quote', quote: 'es q' },
        ],
      },
      cover: { en: 'media:a', es: 'media:b' },
      author: 'authors:ann',
      related: { en: ['articles:two'], es: ['articles:two', 'articles:three'] },
      sibling: 'articles:two',
    })
    // `two` has a Spanish write (its `related`), and `title` is required in every locale that is
    // written: the plain value is copied into Spanish. French is never written, so it stays empty.
    // (`strapline` is left out: MongoDB stores a localized field's default for every locale on create.)
    const { strapline, ...two }: Row = { ...(snapshot.collections.articles?.['articles:two'] as Row | undefined) }
    expect(strapline).toMatchObject({ en: 'Default strapline', es: 'Default strapline' })
    expect(two).toEqual({ title: { en: 'Two', es: 'Two' }, slug: 'two', related: { es: ['articles:one'] }, sibling: 'articles:one' })
    // A draft takes its locales too, and stays a draft.
    expect(snapshot.collections.authors?.['authors:cy']).toMatchObject({ role: { en: 'Developer', es: 'Desarrollador' }, _status: 'draft' })
    expect(snapshot.collections.codes?.['codes:c1']).toEqual({ label: { en: 'Code', es: 'Código' } })
    expect(snapshot.collections.authors?.['authors:ann']).toMatchObject({ role: { en: 'Editor', es: 'Editora' }, bio: { es: 'Solo español' } })
    expect(snapshot.globals.site).toEqual({
      tagline: { en: 'Tag', es: 'Lema' },
      featured: { en: 'articles:one', es: 'articles:three' },
      nav: [
        { label: { en: 'Home', es: 'Inicio' }, href: '/' },
        { label: { en: 'About' }, href: '/about' },
      ],
    })
  })

  it('reads back through fallback the way a site would', async () => {
    const es = (await payload.find({ collection: 'articles' as never, where: { slug: { equals: 'two' } }, locale: 'es' as never, depth: 0 }))
      .docs[0] as unknown as Row
    expect(es.title).toBe('Two') // no Spanish title seeded: falls back to English
    const fr = (await payload.find({ collection: 'articles' as never, where: { slug: { equals: 'one' } }, locale: 'fr' as never, depth: 0 }))
      .docs[0] as unknown as { sections: Array<{ heading?: string }>; title: string }
    expect(fr.title).toBe('Un')
    expect(fr.sections.map((s) => s.heading)).toEqual(['H1', 'H2 plain', 'H3-fr'])
  })

  it('a second run writes nothing', async () => {
    const result = await run(base())
    expect(result.changed).toEqual({ collections: [], globals: [] })
    expect(result.unchanged).toEqual({ media: 2, authors: 3, articles: 3, codes: 1 })
  })

  it('matches what a reset writes', async () => {
    await expectConverged(base())
  })
})

describe('update mode: locale edits', () => {
  it('a change to one locale of one token rewrites that doc only, and keeps the other locales', async () => {
    const edited = base(patch('one', (r, { t }) => ({ ...r, title: t({ en: 'One', es: 'Uno!', fr: 'Un' }) })))
    const result = await run(edited)
    expect(result.updated).toEqual({ articles: 1 })
    expect((await allLocales('articles', 'one')).title).toEqual({ en: 'One', es: 'Uno!', fr: 'Un' })
    await expectConverged(edited)
  })

  it('a locale dropped from a token is cleared, as a reset would leave it', async () => {
    await run(base())
    const edited = base(
      patch('one', (r, { t }) => ({
        ...r,
        title: t({ en: 'One', es: 'Uno' }), // fr removed
        meta: { description: t({ en: 'd' }), keywords: 'k', social: { card: t({ en: 'c', fr: 'c-fr' }) } }, // es removed, nested
        notes: t({ en: [{ text: 'n1' }] }), // es removed from a localized array
      })),
    )
    await run(edited)
    await expectConverged(edited)
  })

  it('a localized field removed from the record is cleared in every locale', async () => {
    await run(base())
    const edited = base(
      patch('one', (r) => {
        const { excerpt: _excerpt, tabText: _tabText, cover: _cover, seo: _seo, notes: _notes, ...rest } = r
        return rest
      }),
    )
    await run(edited)
    await expectConverged(edited)
  })

  it('a child removed from inside a group is cleared too (Payload merges a group into what the doc holds)', async () => {
    await run(base())
    const edited = base(
      patch('one', (r, { t }) => ({
        ...r,
        meta: { social: { card: t({ en: 'c' }) } }, // description (localized), keywords, and the French card are gone
        extra: { note: t({ en: 'note', es: 'nota' }) }, // code is gone
      })),
    )
    const result = await run(edited)
    expect(result.updated).toEqual({ articles: 1 })
    const one = (await snap()).collections.articles?.['articles:one'] as Row
    expect(one.meta).toEqual({ social: { card: { en: 'c' } } })
    expect(one.extra).toEqual({ note: { en: 'note', es: 'nota' } })
    await expectConverged(edited)
  })

  it('array rows added, removed and reordered keep every locale lined up', async () => {
    await run(base())
    const edited = base(
      patch('one', (r, { t }) => ({
        ...r,
        sections: [
          { anchor: 'a0', heading: t({ en: 'H0', es: 'H0-es' }) },
          { anchor: 'a3', heading: t({ fr: 'H3-fr' }), items: [{ label: t({ es: 'only-es' }), value: 'v3' }] },
          { anchor: 'a1', heading: t({ en: 'H1', es: 'H1-es' }), items: [{ label: 'L2 plain', value: 'v2' }] },
        ],
      })),
    )
    await run(edited)
    await expectConverged(edited)
  })

  it('a token turned into a plain value (and back) converges', async () => {
    await run(base())
    const plain = base(patch('one', (r) => ({ ...r, title: 'One plain', tabText: 'tab plain' })))
    await run(plain)
    await expectConverged(plain)
    await run(base())
    await expectConverged(base())
  })

  it('a referenced doc deleted by hand is recreated and re-pointed in every locale', async () => {
    await run(base())
    const b = (await payload.find({ collection: 'media' as never, where: { alt: { equals: 'B' } }, depth: 0 })).docs[0] as unknown as {
      id: number
    }
    await payload.delete({ collection: 'media' as never, id: b.id })
    const three = (await allLocales('articles', 'three')) as { id: number }
    await payload.delete({ collection: 'articles' as never, id: three.id })

    const result = await run(base())
    expect(result.created).toEqual({ media: 1, articles: 1 })
    await expectConverged(base())
  })

  it('the global follows the same rules', async () => {
    await run(base())
    const edited = [
      media(),
      authors(),
      articles(),
      codes(),
      def('site', ({ ref, t }) => ({
        tagline: t({ en: 'Tag' }), // es dropped
        featured: t({ en: ref('articles', 'one'), es: ref('articles', 'three') }),
        nav: [{ label: t({ en: 'Start', es: 'Inicio', fr: 'Accueil' }), href: '/' }],
      })),
    ]
    const result = await run(edited)
    expect(result.changed).toEqual({ collections: [], globals: ['site'] })
    await expectConverged(edited)
  })

  it('a reset empties what a global no longer sets (the global itself is never cleared)', async () => {
    await run(base(), 'reset')
    await run([media(), authors(), articles(), codes(), def('site', ({ t }) => ({ tagline: t({ en: 'Only this' }) }))], 'reset')
    expect((await snap()).globals.site).toEqual({ tagline: { en: 'Only this' } })
  })
})

describe('update mode: things that should not break it', () => {
  it('a _key renamed on a doc with a unique field', async () => {
    await run(base(), 'reset')
    const renamed = base((records, { ref }) =>
      records.map((r) => {
        if (r._key === 'three') return { ...r, _key: 'third' }
        return r._key === 'one' ? { ...r, related: [ref('articles', 'two'), ref('articles', 'third')] } : r
      }),
    )
    // `one.related` is localized; a plain array targets the default locale only.
    const edited = [media(), authors(), renamed[2] as Def, codes(), def('site', ({ ref }) => ({ featured: ref('articles', 'third') }))]
    const result = await run(edited)
    expect(result.created).toEqual({ articles: 1 })
    expect(result.deleted).toEqual({ articles: 1 })
    await expectConverged(edited)
  })

  it('a custom id changed in the seed', async () => {
    await run(base(), 'reset')
    const edited = [
      media(),
      authors(),
      articles(),
      def('codes', ({ t }) => [{ _key: 'c1', id: 'CODE-2', label: t({ en: 'Code', es: 'Código' }) }]),
      site(),
    ]
    const result = await run(edited)
    // A doc can't change its id in place: it is replaced.
    expect(result.created).toEqual({ codes: 1 })
    const ids = (await payload.find({ collection: 'codes' as never, depth: 0 })).docs.map((d) => (d as { id: string }).id)
    expect(ids).toEqual(['CODE-2'])
    await expectConverged(edited)
  })

  it('unique values swapped between two records: refused with a way out, and nothing half-done is lost', async () => {
    await run(base(), 'reset')
    const swapped = base((records) =>
      records.map((r) => (r._key === 'two' ? { ...r, slug: 'three' } : r._key === 'three' ? { ...r, slug: 'two' } : r)),
    )
    const error = await run(swapped).then(
      () => null,
      (e: unknown) => e,
    )
    expect(error).toBeInstanceOf(SeedRunError)
    expect((error as Error).message).toMatch(/unique/i)
    expect((error as Error).message).toMatch(/mode 'reset'/)
    await run(swapped, 'reset')
    expect((await allLocales('articles', 'three')).title).toMatchObject({ en: 'Two' })
  })

  it('a run that dies in the deferred pass is finished by the next one', async () => {
    await wipe()
    // one <-> two point at each other, so one side's fields wait for the second pass - where the
    // Spanish `related` is not an id.
    const broken = base(patch('one', (r, { ref, t }) => ({ ...r, related: t({ en: [ref('articles', 'two')], es: ['not-an-id'] }) })))
    const error = await run(broken).then(
      () => null,
      (e: unknown) => e,
    )
    expect(error).toBeInstanceOf(SeedRunError)
    expect((error as Error).message).toContain("writing locale 'es' of 'articles:one'")
    expect((await payload.count({ collection: 'articles' as never })).totalDocs).toBe(3) // every doc exists: it died in the second pass
    const result = await run(base())
    expect(result.created).toEqual({})
    expect((await payload.count({ collection: 'articles' as never })).totalDocs).toBe(3)
    await expectConverged(base())
  })

  it('a run that dies in a locale write leaves nothing untracked, and the fixed seed finishes the job', async () => {
    await wipe()
    // The Spanish role is empty: authors.role is required, so the Spanish write fails after the doc exists.
    const broken = [
      media(),
      def('authors', ({ t }) => [
        { _key: 'ann', name: 'Ann', role: t({ en: 'Editor', es: '' }), _status: 'published' },
        { _key: 'bob', name: 'Bob', role: 'Writer', _status: 'draft' },
        { _key: 'cy', name: 'Cy', role: 'Developer', _status: 'draft' },
      ]),
      articles(),
      codes(),
      site(),
    ]
    await expect(run(broken)).rejects.toBeInstanceOf(SeedRunError)
    const result = await run(base())
    expect((await payload.count({ collection: 'authors' as never })).totalDocs).toBe(3)
    expect(result.created.media ?? 0).toBe(0)
    await expectConverged(base())
  })

  it('a run that dies mid-way resumes without duplicating what it already wrote', async () => {
    await wipe()
    const broken = base((records) => records.map((r) => (r._key === 'three' ? { ...r, title: undefined } : r)))
    await expect(run(broken)).rejects.toBeInstanceOf(SeedRunError)
    const result = await run(base())
    expect(result.created.media ?? 0).toBe(0)
    expect((await payload.count({ collection: 'media' as never })).totalDocs).toBe(2)
    await expectConverged(base())
  })

  it('two runs at once do not duplicate anything', async () => {
    await wipe()
    const settled = await Promise.allSettled([run(base()), run(base())])
    expect(settled.some((s) => s.status === 'fulfilled')).toBe(true)
    await run(base())
    expect((await payload.count({ collection: 'media' as never })).totalDocs).toBe(2)
    expect((await payload.count({ collection: 'articles' as never })).totalDocs).toBe(3)
    expect((await payload.count({ collection: 'authors' as never })).totalDocs).toBe(3)
  })
})

describe('update mode: what it leaves alone', () => {
  it('a definition that is skipped, or taken out, keeps its docs and its tracking', async () => {
    await run(base(), 'reset')
    const disabled = [media(), authors(), articles(), { ...codes(), disabled: 'not today' } as Def, site()]
    const skipped = await run(disabled)
    expect(skipped.skipped).toEqual([{ slug: 'codes', reason: 'not today' }])
    expect(skipped.changed).toEqual({ collections: [], globals: [] })

    const without = await run([media(), authors(), articles(), site()])
    expect(without.deleted).toEqual({})
    expect((await payload.count({ collection: 'codes' as never })).totalDocs).toBe(1)

    // Back in: it picks up where it left off.
    expect((await run(base())).changed).toEqual({ collections: [], globals: [] })
  })

  it('hand-made docs beside the seeded ones, including after the seeded ones were all deleted', async () => {
    await run(base(), 'reset')
    const handMade = (await payload.create({
      collection: 'authors' as never,
      locale: 'en' as never,
      data: { name: 'Hand made', role: 'Guest', _status: 'published' } as never,
    })) as unknown as { id: number | string }
    // Every seeded doc of the collection goes; the tracking rows stay, so this is not an untracked database.
    await payload.delete({ collection: 'codes' as never, where: { id: { exists: true } } })

    const result = await run(base())
    expect(result.created).toEqual({ codes: 1 })
    expect(result.deleted).toEqual({})
    expect((await payload.findByID({ collection: 'authors' as never, id: handMade.id })) as unknown as Row).toMatchObject({ name: 'Hand made' })
    await payload.delete({ collection: 'authors' as never, id: handMade.id })
  })

  it('a new record whose unique value a hand-made doc already holds: refused, naming the way out', async () => {
    await run(base(), 'reset')
    const squatter = (await payload.create({
      collection: 'articles' as never,
      locale: 'en' as never,
      data: { title: 'Hand made', slug: 'four' } as never,
    })) as unknown as { id: number | string }
    const grown = base((records) => [...records, { _key: 'four', slug: 'four', title: 'Four' }])
    const error = await run(grown).then(
      () => null,
      (e: unknown) => e,
    )
    expect(error).toBeInstanceOf(SeedRunError)
    expect((error as Error).message).toContain("creating 'articles:four'")
    expect((error as Error).message).toMatch(/hand-made doc/)
    await payload.delete({ collection: 'articles' as never, id: squatter.id })
    expect((await run(grown)).created).toEqual({ articles: 1 })
  })

  it('a listener that starts a seed of its own does not hang the run', async () => {
    await run(base(), 'reset')
    const { registerAfterSeedListener } = await import('@pro-laico/payload-seed')
    let nested = 0
    registerAfterSeedListener('lab-nested', async () => {
      if (nested++ > 0) return
      await run(base())
    })
    await run(base())
    registerAfterSeedListener('lab-nested', async () => {})
    expect(nested).toBe(2)
  })
})

describe('validation: tokens the schema cannot hold', () => {
  const issuesOf = async (definitions: Def[]): Promise<string[]> => {
    try {
      await run(definitions)
    } catch (err) {
      expect(err).toBeInstanceOf(SeedValidationError)
      return (err as SeedValidationError).issues
    }
    throw new Error('expected a validation error')
  }

  it('flags t() on non-localized fields at every depth, and inside localized parents', async () => {
    const issues = await issuesOf(
      base(
        patch('one', (r, { t }) => ({
          ...r,
          plain: t({ en: 'x' }),
          meta: { keywords: t({ en: 'k' }) },
          sections: [{ anchor: t({ en: 'a' }), items: [{ value: t({ en: 'v' }) }] }],
          layout: [{ blockType: 'quote', author: t({ en: 'a' }) }],
          extra: { code: t({ en: 'c' }) },
          notes: [{ text: t({ en: 'row text' }) }],
          seo: { title: t({ en: 'seo title' }) },
          data: { k: t({ en: 1 }) },
        })),
      ),
    )
    const all = issues.join('\n')
    for (const path of [
      'plain',
      'meta.keywords',
      'sections.0.anchor',
      'sections.0.items.0.value',
      'layout.0.author',
      'extra.code',
      'notes.0.text',
      'seo.title',
      'data',
    ])
      expect(all, path).toContain(`articles:one.${path}`)
  })
})

describe('type generation: where a t() may sit', () => {
  // The plugin appends its registry through `typescript.postProcess`, which Payload calls with the
  // sanitized config. The lab's own plugin has no definitions, so build the hook from one that does.
  const registry = (definitions: Def[]): string => {
    const withHook = seedPlugin({ definitions: definitions as never })({ collections: [] } as never)
    const hook = (withHook as { typescript?: { postProcess?: ((args: { compiledTypes: string; config: unknown }) => string)[] } }).typescript
      ?.postProcess?.[0]
    if (!hook) throw new Error('the seed plugin added no postProcess hook')
    return hook({ compiledTypes: '', config: payload.config })
  }

  it('records the default locale and every localized field of the seeded scopes', () => {
    const out = registry([
      def('articles', () => [{ _key: 'one' }]),
      def('authors', () => [{ _key: 'ada' }]),
      def('media', () => []),
      def('site', () => ({})),
    ])
    expect(out).toContain("    defaultLocale: 'en'")
    const paths = (slug: string): string[] =>
      (out.match(new RegExp(`^ {8}'${slug}': (.*)$`, 'm'))?.[1] ?? '').split(' | ').map((member) => member.replace(/^'|'$/g, ''))

    // Through groups, named and unnamed tabs, nested rows and blocks; a localized container is one
    // path, and nothing under it (`seo.title`, `notes.text`, `localLayout.headline`) is listed.
    expect(paths('articles')).toEqual(
      [
        'body',
        'cover',
        'data',
        'excerpt',
        'extra.note',
        'layout.headline',
        'layout.links.label',
        'layout.quote',
        'localLayout',
        'meta.description',
        'meta.social.card',
        'notes',
        'related',
        'sections.heading',
        'sections.items.label',
        'seo',
        'strapline',
        'tabText',
        'tags',
        'title',
      ].sort(),
    )
    expect(paths('authors')).toEqual(['bio', 'role'])
    expect(paths('media')).toEqual(['alt'])
    expect(paths('site')).toEqual(['featured', 'nav.label', 'tagline'])
    // `codes` is not in these definitions, so the registry says nothing about it.
    expect(out).not.toContain("'codes'")
  })

  it('agrees with the validation: a path the registry lacks is one validation rejects', () => {
    const out = registry([def('articles', () => [{ _key: 'one' }])])
    for (const path of [
      'plain',
      'meta.keywords',
      'sections.anchor',
      'sections.items.value',
      'layout.author',
      'extra.code',
      'notes.text',
      'seo.title',
    ])
      expect(out, path).not.toContain(`'${path}'`)
  })
})
