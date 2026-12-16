import { defineSeed } from '@pro-laico/payload-seed'

// Compile-time checks only - nothing here runs. `pnpm typecheck` fails when a line marked
// `@ts-expect-error` stops being an error, or an unmarked line becomes one. It pins what a seed file
// reports in the editor, before the seed is ever run. (In `posts`, `title` is required and localized,
// `excerpt` and `sections.heading` are optional and localized, `slug` is required and not localized;
// the default locale is `en`.)

defineSeed('posts', ({ ref, t }) => [
  // What a seed is allowed to say.
  { _key: 'plain', slug: 'plain', title: 'A plain value: the default locale' },
  { _key: 'both', slug: 'both', title: t({ en: 'Hello', es: 'Hola' }) },
  { _key: 'default-only', slug: 'default-only', title: t({ en: 'Hello' }) },
  // An optional field may leave the default locale to fallback.
  { _key: 'optional', slug: 'optional', title: 'T', excerpt: t({ es: 'Solo en español' }) },
  { _key: 'rows', slug: 'rows', title: 'T', sections: [{ anchor: 'a', heading: t({ es: 'Sección' }) }] },
  { _key: 'refs', slug: 'refs', title: 'T', heroImage: ref('media', 'post'), relatedService: ref('services', 'consulting') },

  // @ts-expect-error a required field is missing
  { _key: 'no-title', slug: 'no-title' },
  {
    _key: 'no-default',
    slug: 'no-default',
    // @ts-expect-error a required field's t() has to carry the default locale
    title: t({ es: 'Hola' }),
  },
  {
    _key: 'unknown-locale',
    slug: 'unknown-locale',
    // @ts-expect-error 'de' is not a locale of this config
    title: t({ en: 'Hello', de: 'Hallo' }),
  },
  {
    _key: 'wrong-type',
    slug: 'wrong-type',
    // @ts-expect-error the value of each locale is checked against the field
    title: t({ en: 1 }),
  },
  {
    _key: 'null-default',
    slug: 'null-default',
    // @ts-expect-error a required field can't be null in the default locale
    title: t({ en: null, es: 'Hola' }),
  },
  {
    _key: 'bad-ref',
    slug: 'bad-ref',
    title: 'T',
    // @ts-expect-error no seeded media doc has this _key
    heroImage: ref('media', 'nope'),
  },
  {
    _key: 'bad-row',
    slug: 'bad-row',
    title: 'T',
    // @ts-expect-error a row's required field is missing
    sections: [{ heading: t({ en: 'Section' }) }],
  },
  {
    _key: 'not-localized',
    // @ts-expect-error `slug` is not a localized field
    slug: t({ en: 'not-localized', es: 'no-localizado' }),
    title: 'T',
  },
  {
    _key: 'not-localized-row',
    slug: 'not-localized-row',
    title: 'T',
    // @ts-expect-error `anchor` is not a localized field (`heading`, next to it, is)
    sections: [{ anchor: t({ en: 'a', es: 'b' }), heading: t({ en: 'Section' }) }],
  },
  {
    _key: 'whole-array',
    slug: 'whole-array',
    title: 'T',
    // @ts-expect-error the `sections` array is not localized itself, only the `heading` of its rows
    sections: t({ en: [{ anchor: 'a' }] }),
  },
  {
    _key: 'nested',
    slug: 'nested',
    // @ts-expect-error a t() can't sit inside another t()
    title: t({ en: t({ en: 'Hello' }) }),
  },
])

// A collection with no localized field takes no t() at all.
defineSeed('services', ({ t }) => [
  { _key: 'plain', slug: 'plain', title: 'Plain' },
  // @ts-expect-error `title` of services is not localized
  { _key: 'localized', slug: 'localized', title: t({ en: 'Hello', es: 'Hola' }) },
])

// The same holds for a global.
// @ts-expect-error `siteName` of site-settings is not localized
defineSeed('site-settings', ({ t }) => ({ siteName: t({ en: 'Site', es: 'Sitio' }) }))
