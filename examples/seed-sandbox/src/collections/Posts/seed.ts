import { defineSeed } from '@pro-laico/payload-seed'

export default defineSeed('posts', ({ ref, t }) => [
  {
    _key: 'launch',
    title: t({ en: 'We launched', es: 'Hemos lanzado' }),
    slug: 'we-launched',
    excerpt: t({ en: 'Announcing our new consulting practice.', es: 'Presentamos nuestra nueva consultoría.' }),
    sections: [
      { anchor: 'why', heading: t({ en: 'Why now', es: 'Por qué ahora' }) },
      // No Spanish heading here: `es` falls back to English.
      { anchor: 'next', heading: t({ en: 'What comes next' }) },
    ],
    heroImage: ref('media', 'post'),
    relatedService: ref('services', 'consulting'),
  },
])
