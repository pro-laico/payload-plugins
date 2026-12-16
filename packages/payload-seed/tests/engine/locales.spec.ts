import type { FlattenedBlock, FlattenedField } from 'payload'
import { describe, expect, it } from 'vitest'
import { ref, t } from '../../src/refs'
import {
  fieldPaths,
  hasLocalized,
  localeIssues,
  localizedPaths,
  localesIn,
  localeView,
  pathValues,
  pickPaths,
  projectLocale,
  removedPaths,
  withCleared,
} from '../../src/engine/locales'

describe('projectLocale', () => {
  it('replaces each t() with its value for the locale, at any depth', () => {
    const data = {
      slug: 'launch',
      title: t({ en: 'We launched', es: 'Lanzamos' }),
      sections: [{ heading: t({ en: 'Why', es: 'Por qué' }), kind: 'text' }],
      meta: { description: t({ en: 'About', es: 'Acerca' }) },
    }
    expect(projectLocale(data, 'es')).toEqual({
      slug: 'launch',
      title: 'Lanzamos',
      sections: [{ heading: 'Por qué', kind: 'text' }],
      meta: { description: 'Acerca' },
    })
  })

  it('drops the property when the locale has no value, so fallback applies', () => {
    const data = { title: t({ en: 'Hello' }), sections: [{ heading: t({ en: 'Why' }), kind: 'text' }] }
    expect(projectLocale(data, 'es')).toEqual({ sections: [{ kind: 'text' }] })
  })

  it('keeps ref tokens, including the ones inside a t()', () => {
    const data = { hero: t({ en: ref('media', 'en'), es: ref('media', 'es') }), logo: ref('media', 'logo') }
    expect(projectLocale(data, 'es')).toEqual({ hero: ref('media', 'es'), logo: ref('media', 'logo') })
  })

  it('leaves dates and other non-plain values intact', () => {
    const when = new Date('2026-01-01T00:00:00Z')
    expect(projectLocale({ when, title: t({ en: 'x' }) }, 'en')).toEqual({ when, title: 'x' })
  })
})

describe('localesIn / hasLocalized', () => {
  it('collects every locale code in use', () => {
    const data = { a: t({ en: 1, es: 2 }), b: [{ c: t({ en: 1, fr: 2 }) }] }
    expect([...localesIn(data)].sort()).toEqual(['en', 'es', 'fr'])
    expect(hasLocalized(data)).toBe(true)
    expect(hasLocalized({ a: 1, b: [{ c: ref('media', 'x') }] })).toBe(false)
  })
})

//EXCUSE: a hand-built schema fixture — Payload's FlattenedField carries dozens of sanitized keys the walk never reads
const fields = (list: unknown[]): FlattenedField[] => list as unknown as FlattenedField[]

const viewSchema = fields([
  { name: 'title', type: 'text', localized: true, required: true },
  { name: 'slug', type: 'text', required: true },
  { name: 'excerpt', type: 'text', localized: true },
  { name: 'status', type: 'text', defaultValue: 'new' },
  {
    name: 'meta',
    type: 'group',
    flattenedFields: [
      { name: 'description', type: 'text', localized: true },
      { name: 'keywords', type: 'text' },
    ],
  },
  { name: 'seo', type: 'group', localized: true, flattenedFields: [{ name: 'title', type: 'text' }] },
  {
    name: 'sections',
    type: 'array',
    flattenedFields: [
      { name: 'heading', type: 'text', localized: true },
      { name: 'kind', type: 'text' },
      { name: 'items', type: 'array', flattenedFields: [{ name: 'label', type: 'text', localized: true }] },
    ],
  },
  { name: 'notes', type: 'array', localized: true, flattenedFields: [{ name: 'text', type: 'text' }] },
  {
    name: 'layout',
    type: 'blocks',
    blocks: [
      {
        slug: 'cta',
        flattenedFields: [
          { name: 'label', type: 'text', localized: true },
          { name: 'href', type: 'text' },
        ],
      },
    ],
  },
])

describe('localeView', () => {
  const view = (data: Record<string, unknown>, extra: { locale?: string; written?: unknown; clear?: boolean } = {}) =>
    localeView({ data, schema: viewSchema, locale: extra.locale ?? 'es', defaultLocale: 'en', written: extra.written, clear: extra.clear })

  it('carries only the top-level fields that hold something for the locale', () => {
    const data = { slug: 'launch', title: t({ en: 'Launched', es: 'Lanzamos' }), excerpt: t({ en: 'Only English' }) }
    expect(view(data)).toEqual({ title: 'Lanzamos' })
    expect(view(data, { locale: 'fr' })).toEqual({ title: 'Launched' }) // see the next test
  })

  it("fills a required localized field with the default locale's value - Payload validates each locale on its own", () => {
    expect(view({ slug: 'a', title: 'Plain', excerpt: t({ en: 'E', es: 'Ex' }) })).toEqual({ title: 'Plain', excerpt: 'Ex' })
    expect(view({ slug: 'a', title: t({ en: 'English' }), excerpt: t({ es: 'Ex' }) })).toEqual({ title: 'English', excerpt: 'Ex' })
  })

  it('leaves a plain value on a localized field to the default locale', () => {
    const data = {
      slug: 'a',
      title: t({ en: 'T', es: 'T-es' }),
      excerpt: 'English only',
      sections: [{ heading: 'Plain', kind: 'text' }, { heading: t({ es: 'Sí' }) }],
    }
    expect(view(data)).toEqual({ title: 'T-es', sections: [{ kind: 'text' }, { heading: 'Sí' }] })
  })

  it('sends rows with the ids of the rows just written, at every depth', () => {
    const data = {
      title: 'T',
      sections: [{ heading: t({ en: 'A', es: 'B' }), kind: 'text', items: [{ label: t({ en: 'i', es: 'j' }) }] }],
      layout: [{ blockType: 'cta', id: 'mine', label: t({ en: 'Go', es: 'Ir' }), href: '/go' }],
    }
    const written = {
      sections: [{ id: 'row1', heading: 'A', kind: 'text', items: [{ id: 'item1', label: 'i' }] }],
      layout: [{ id: 'theirs', blockType: 'cta', label: 'Go', href: '/go' }],
    }
    expect(view(data, { written })).toEqual({
      title: 'T',
      sections: [{ id: 'row1', heading: 'B', kind: 'text', items: [{ id: 'item1', label: 'j' }] }],
      layout: [{ blockType: 'cta', id: 'mine', label: 'Ir', href: '/go' }], // an id the seed set is kept
    })
  })

  it('gives the rows of a localized array no ids - each locale has its own rows', () => {
    const data = { title: 'T', notes: t({ en: [{ text: 'one' }], es: [{ text: 'uno' }] }) }
    expect(view(data, { written: { notes: [{ id: 'enRow', text: 'one' }] } })).toEqual({ title: 'T', notes: [{ text: 'uno' }] })
  })

  it('takes a localized group whole, and keeps refs for the engine to resolve', () => {
    const data = { title: 'T', seo: t({ en: { title: 'S' }, es: { title: 'S-es' } }), excerpt: t({ es: ref('media', 'x') }) }
    expect(view(data)).toEqual({ title: 'T', seo: { title: 'S-es' }, excerpt: ref('media', 'x') })
  })

  it('with clear, empties a localized field the record sets but not for this locale - outside rows', () => {
    const data = {
      title: t({ en: 'T', es: 'T-es' }),
      excerpt: t({ en: 'English only' }),
      meta: { description: 'plain', keywords: 'k' },
      notes: t({ en: [{ text: 'one' }] }),
      seo: t({ en: { title: 'S' } }),
      sections: [{ heading: t({ en: 'A' }), kind: 'text' }],
    }
    expect(view(data, { clear: true })).toEqual({
      title: 'T-es',
      excerpt: null,
      meta: { description: null, keywords: 'k' },
      notes: [],
      seo: { title: null },
    })
  })

  it('returns nothing when the locale has nothing to carry', () => {
    expect(view({ slug: 'a', excerpt: 'x' })).toEqual({})
  })
})

describe('fieldPaths / removedPaths / withCleared', () => {
  it('lists the paths a record sets, descending through groups only', () => {
    const data = {
      slug: 'a',
      meta: { description: t({ en: 'd' }), keywords: 'k' },
      seo: t({ en: { title: 'S' } }),
      sections: [{ kind: 'x' }],
      gone: undefined,
    }
    expect(fieldPaths(data, viewSchema)).toEqual(['slug', 'meta.description', 'meta.keywords', 'seo', 'sections'])
  })

  it('pairs each path with its value, and picks a subset back out in the same shape', () => {
    const data = { slug: 'a', excerpt: 'e', meta: { description: 'd', keywords: 'k' }, sections: [{ kind: 'x' }] }
    expect(pathValues(data, viewSchema)).toEqual([
      ['slug', 'a'],
      ['excerpt', 'e'],
      ['meta.description', 'd'],
      ['meta.keywords', 'k'],
      ['sections', [{ kind: 'x' }]],
    ])
    expect(pickPaths(data, new Set(['excerpt', 'meta.keywords']), viewSchema)).toEqual({ excerpt: 'e', meta: { keywords: 'k' } })
    expect(pickPaths(data, new Set(), viewSchema)).toEqual({})
  })

  it('finds what the last run wrote and this one does not', () => {
    expect(removedPaths(['slug', 'excerpt', 'meta.description', 'meta.keywords'], ['slug', 'meta.keywords'])).toEqual([
      'excerpt',
      'meta.description',
    ])
    // A group written whole before, child by child now (or the reverse), is still being written.
    expect(removedPaths(['meta'], ['meta.keywords'])).toEqual([])
    expect(removedPaths(['meta.keywords'], ['meta'])).toEqual([])
  })

  it('empties removed paths in the default locale: null, [], the static default - never a required field', () => {
    const cleared = withCleared(
      { slug: 'a', meta: { keywords: 'k' } },
      ['excerpt', 'status', 'meta.description', 'sections', 'title', 'unknown'],
      viewSchema,
      'default',
    )
    expect(cleared).toEqual({ slug: 'a', excerpt: null, status: 'new', meta: { keywords: 'k', description: null }, sections: [] })
  })

  it('in another locale only empties what is localized', () => {
    const cleared = withCleared({}, ['excerpt', 'status', 'meta.description', 'meta.keywords', 'notes', 'seo', 'sections'], viewSchema, 'other')
    expect(cleared).toEqual({ excerpt: null, meta: { description: null }, notes: [], seo: { title: null } })
  })

  it('does not overwrite a value the write already carries', () => {
    expect(withCleared({ excerpt: 'kept' }, ['excerpt'], viewSchema, 'default')).toEqual({ excerpt: 'kept' })
  })
})

describe('localizedPaths', () => {
  //EXCUSE: hand-built schema fixtures — Payload's FlattenedField and FlattenedBlock carry dozens of sanitized keys the walk never reads
  const fields = (list: unknown[]) => list as unknown as FlattenedField[]
  const block = (slug: string, flattenedFields: unknown[]) => ({ slug, flattenedFields }) as unknown as FlattenedBlock

  it('names localized fields through groups, tabs, rows and blocks', () => {
    const schema = fields([
      { name: 'title', type: 'text', localized: true },
      { name: 'slug', type: 'text' },
      { name: 'meta', type: 'group', flattenedFields: [{ name: 'description', type: 'text', localized: true }] },
      { name: 'seo', type: 'tab', flattenedFields: [{ name: 'image', type: 'upload', localized: true }] },
      {
        name: 'sections',
        type: 'array',
        flattenedFields: [
          { name: 'heading', type: 'text', localized: true },
          { name: 'anchor', type: 'text' },
        ],
      },
      {
        name: 'layout',
        type: 'blocks',
        blocks: [block('cta', [{ name: 'label', type: 'text', localized: true }])],
        blockReferences: ['quote', block('hero', [{ name: 'label', type: 'text' }])],
      },
    ])
    const shared = new Map([['quote', block('quote', [{ name: 'text', type: 'text', localized: true }])]])
    expect(localizedPaths(schema, shared)).toEqual([
      "'layout.label'",
      "'layout.text'",
      "'meta.description'",
      "'sections.heading'",
      "'seo.image'",
      "'title'",
    ])
  })

  it('stops at a localized field: nothing below it takes a t() of its own', () => {
    const schema = fields([
      { name: 'meta', type: 'group', localized: true, flattenedFields: [{ name: 'description', type: 'text', localized: true }] },
    ])
    expect(localizedPaths(schema)).toEqual(["'meta'"])
  })

  it('ends a block that contains itself in a wildcard', () => {
    const nested = block('columns', [{ name: 'label', type: 'text', localized: true }])
    nested.flattenedFields.push({ name: 'children', type: 'blocks', blocks: [nested] } as unknown as FlattenedField)
    expect(localizedPaths(fields([{ name: 'layout', type: 'blocks', blocks: [nested] }]))).toEqual([
      "'layout.label'",
      `\`layout.children.\${string}\``,
    ])
  })

  it('is empty for a schema without localized fields', () => {
    expect(localizedPaths(fields([{ name: 'slug', type: 'text' }]))).toEqual([])
  })
})

describe('localeIssues', () => {
  const schema = [
    { name: 'title', type: 'text', localized: true },
    { name: 'slug', type: 'text' },
    { name: 'body', type: 'json' },
    { name: 'meta', type: 'group', flattenedFields: [{ name: 'description', type: 'text', localized: true }] },
    {
      name: 'sections',
      type: 'array',
      flattenedFields: [
        { name: 'heading', type: 'text', localized: true },
        { name: 'kind', type: 'text' },
      ],
    },
    {
      name: 'layout',
      type: 'blocks',
      blocks: [{ slug: 'cta', flattenedFields: [{ name: 'label', type: 'text', localized: true }] }],
    },
    //EXCUSE: a hand-built schema fixture — Payload's FlattenedField carries dozens of sanitized keys the walk never reads
  ] as unknown as FlattenedField[]
  const ctx = { locales: ['en', 'es'] }
  const run = (data: Record<string, unknown>, context: { locales?: string[] | false } = ctx) =>
    localeIssues('posts:launch', data, schema, context)

  it('accepts tokens on localized fields at any depth', () => {
    expect(
      run({
        title: t({ en: 'a', es: 'b' }),
        slug: 'launch',
        meta: { description: t({ en: 'a' }) },
        sections: [{ heading: t({ en: 'a', es: 'b' }), kind: 'text' }],
        layout: [{ blockType: 'cta', label: t({ es: 'b' }) }],
      }),
    ).toEqual([])
  })

  it('flags a token on a field that is not localized', () => {
    expect(run({ slug: t({ en: 'a' }) })[0]).toMatch(/posts:launch\.slug: t\(\) on 'slug', which is not localized/)
    expect(run({ sections: [{ kind: t({ en: 'a' }) }] })[0]).toMatch(/posts:launch\.sections\.0\.kind/)
  })

  it('flags an unknown locale code', () => {
    expect(run({ title: t({ en: 'a', de: 'b' }) })[0]).toMatch(/unknown locale\(s\) 'de' - configured: en, es/)
  })

  describe('a required field', () => {
    const required = [
      { name: 'title', type: 'text', localized: true, required: true },
      { name: 'status', type: 'text', localized: true, required: true, defaultValue: 'draft' },
      { name: 'sections', type: 'array', flattenedFields: [{ name: 'heading', type: 'text', localized: true, required: true }] },
      //EXCUSE: a hand-built schema fixture — Payload's FlattenedField carries dozens of sanitized keys the walk never reads
    ] as unknown as FlattenedField[]
    const check = (data: Record<string, unknown>, defaultLocale: string | undefined = 'en') =>
      localeIssues('posts:launch', data, required, { locales: ['en', 'es'], defaultLocale })

    it('flags a token without a value for the default locale', () => {
      expect(check({ title: t({ es: 'Hola' }) })).toEqual([
        "posts:launch.title: t() on 'title', which is required, has no value for the default locale 'en' - add one.",
      ])
      expect(check({ title: t({ en: null, es: 'Hola' }) })).toHaveLength(1)
      expect(check({ sections: [{ heading: t({ es: 'Hola' }) }] })[0]).toMatch(/posts:launch\.sections\.0\.heading: .* default locale 'en'/)
    })

    it('accepts a token that carries the default locale, alone or with others', () => {
      expect(check({ title: t({ en: 'Hi' }) })).toEqual([])
      expect(check({ title: t({ en: 'Hi', es: 'Hola' }), sections: [{ heading: t({ en: 'Why' }) }] })).toEqual([])
    })

    it('leaves a field with its own default value alone', () => {
      expect(check({ title: t({ en: 'Hi' }), status: t({ es: 'borrador' }) })).toEqual([])
    })

    it('skips the check when the default locale is not supplied', () => {
      expect(localeIssues('posts:launch', { title: t({ es: 'Hola' }) }, required, { locales: ['en', 'es'] })).toEqual([])
    })
  })

  it('flags a token nested inside another token', () => {
    expect(run({ title: t({ en: t({ en: 'a' }) }) })[0]).toMatch(/nested inside another t\(\)/)
  })

  it('flags a token inside the value of a leaf field', () => {
    expect(run({ body: { heading: t({ en: 'a' }) } })[0]).toMatch(/inside the value of 'body' \(json\)/)
  })

  it('flags any token when localization is off', () => {
    expect(run({ title: t({ en: 'a' }) }, { locales: false })[0]).toMatch(/no localization/)
  })

  it('skips every check when the locales are not supplied', () => {
    expect(run({ slug: t({ xx: 'a' }) }, {})).toEqual([])
  })

  it('checks codes but not placement without a schema', () => {
    expect(localeIssues('posts:launch', { slug: t({ en: 'a' }) }, undefined, ctx)).toEqual([])
    expect(localeIssues('posts:launch', { slug: t({ de: 'a' }) }, undefined, ctx)).toHaveLength(1)
  })
})
