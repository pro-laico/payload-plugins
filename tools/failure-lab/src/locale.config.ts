import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import { sqliteAdapter } from '@payloadcms/db-sqlite'
import { mongooseAdapter } from '@payloadcms/db-mongodb'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { type Block, buildConfig, type CollectionConfig, type GlobalConfig } from 'payload'
import { seedPlugin } from '@pro-laico/payload-seed'

import { captureDestination } from './logCapture'

const filename = fileURLToPath(import.meta.url)
const currentDir = dirname(filename)

// The seed engine's localization + update-mode lab: one schema with every shape a `t()` token can
// sit in (group, tabs, nested arrays, blocks, a localized array, uploads, relationships, drafts,
// required localized fields, unique fields), so the tests can try to break the locale writes.
// It has its own database: LOCALE_LAB_DATABASE_URI (a mongodb:// URL runs the same lab on MongoDB).

const databaseURI = process.env.LOCALE_LAB_DATABASE_URI || 'file:./.vitest-locale.db'

const Hero: Block = {
  slug: 'hero',
  fields: [
    { name: 'headline', type: 'text', localized: true },
    { name: 'image', type: 'upload', relationTo: 'media' },
    {
      name: 'links',
      type: 'array',
      fields: [
        { name: 'label', type: 'text', localized: true },
        { name: 'url', type: 'text' },
      ],
    },
  ],
}

const Quote: Block = {
  slug: 'quote',
  fields: [
    { name: 'quote', type: 'textarea', localized: true },
    { name: 'author', type: 'text' },
  ],
}

const Articles: CollectionConfig = {
  slug: 'articles',
  admin: { useAsTitle: 'title' },
  fields: [
    { name: 'title', type: 'text', required: true, localized: true },
    { name: 'slug', type: 'text', required: true, unique: true, index: true },
    { name: 'strapline', type: 'text', localized: true, required: true, defaultValue: 'Default strapline' },
    { name: 'excerpt', type: 'textarea', localized: true },
    { name: 'body', type: 'richText', localized: true },
    { name: 'plain', type: 'text' },
    { name: 'tags', type: 'text', hasMany: true, localized: true },
    { name: 'data', type: 'json', localized: true },
    {
      name: 'meta',
      type: 'group',
      fields: [
        { name: 'description', type: 'text', localized: true },
        { name: 'keywords', type: 'text' },
        { name: 'social', type: 'group', fields: [{ name: 'card', type: 'text', localized: true }] },
      ],
    },
    // `seo.title` asks for localized inside a localized group: Payload ignores the inner flag.
    {
      name: 'seo',
      type: 'group',
      localized: true,
      fields: [
        { name: 'title', type: 'text', localized: true },
        { name: 'noindex', type: 'checkbox' },
      ],
    },
    {
      name: 'sections',
      type: 'array',
      fields: [
        { name: 'anchor', type: 'text', required: true },
        { name: 'heading', type: 'text', localized: true },
        {
          name: 'items',
          type: 'array',
          fields: [
            { name: 'label', type: 'text', localized: true },
            { name: 'value', type: 'text' },
          ],
        },
      ],
    },
    { name: 'notes', type: 'array', localized: true, fields: [{ name: 'text', type: 'text' }] },
    { name: 'layout', type: 'blocks', blocks: [Hero, Quote] },
    { name: 'localLayout', type: 'blocks', localized: true, blocks: [Hero, Quote] },
    { name: 'cover', type: 'upload', relationTo: 'media', localized: true },
    { name: 'author', type: 'relationship', relationTo: 'authors' },
    { name: 'related', type: 'relationship', relationTo: 'articles', hasMany: true, localized: true },
    { name: 'sibling', type: 'relationship', relationTo: 'articles' },
    {
      type: 'tabs',
      tabs: [
        { label: 'Loose', fields: [{ name: 'tabText', type: 'text', localized: true }] },
        {
          name: 'extra',
          fields: [
            { name: 'note', type: 'text', localized: true },
            { name: 'code', type: 'text' },
          ],
        },
      ],
    },
  ],
}

const Authors: CollectionConfig = {
  slug: 'authors',
  admin: { useAsTitle: 'name' },
  versions: { drafts: true },
  fields: [
    { name: 'name', type: 'text', required: true },
    { name: 'bio', type: 'textarea', localized: true },
    { name: 'role', type: 'text', localized: true, required: true },
  ],
}

const Media: CollectionConfig = {
  slug: 'media',
  upload: { staticDir: resolve(currentDir, '../media-locale') },
  fields: [{ name: 'alt', type: 'text', localized: true }],
}

/** A text id the seed supplies itself. */
const Codes: CollectionConfig = {
  slug: 'codes',
  fields: [
    { name: 'id', type: 'text', required: true },
    { name: 'label', type: 'text', localized: true },
  ],
}

const Site: GlobalConfig = {
  slug: 'site',
  fields: [
    { name: 'tagline', type: 'text', localized: true },
    { name: 'featured', type: 'relationship', relationTo: 'articles', localized: true },
    {
      name: 'nav',
      type: 'array',
      fields: [
        { name: 'label', type: 'text', localized: true },
        { name: 'href', type: 'text' },
      ],
    },
  ],
}

export default buildConfig({
  secret: process.env.PAYLOAD_SECRET || 'test-secret',
  db: databaseURI.startsWith('mongodb') ? mongooseAdapter({ url: databaseURI }) : sqliteAdapter({ client: { url: databaseURI } }),
  editor: lexicalEditor(),
  telemetry: false,
  logger: { options: { level: 'info' }, destination: captureDestination },
  localization: { locales: ['en', 'es', 'fr'], defaultLocale: 'en', fallback: true },
  collections: [Articles, Authors, Media, Codes],
  globals: [Site],
  plugins: [seedPlugin()],
  typescript: { autoGenerate: false },
})
