import sharp from 'sharp'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import { mongooseAdapter } from '@payloadcms/db-mongodb'
import { sqliteAdapter } from '@payloadcms/db-sqlite'
import { buildConfig } from 'payload'
import { lexicalEditor } from '@payloadcms/richtext-lexical'

import { plugins } from './plugins'
import { Media } from './collections/Media'
import { Posts } from './collections/Posts'
import { Users } from './collections/Users'
import { Services } from './collections/Services'
import { SiteSettings } from './globals/SiteSettings'

const filename = fileURLToPath(import.meta.url)
const currentDir = dirname(filename)

// SQLite by default — a local file, which is what CI and the tests run on. Point DATABASE_URI at a
// `mongodb://` URL to run the same app on MongoDB instead; uploads stay on local disk either way.
const databaseURI = process.env.DATABASE_URI || 'file:./seed-sandbox.db'
const isMongo = databaseURI.startsWith('mongodb')

export default buildConfig({
  admin: { user: Users.slug, importMap: { baseDir: resolve(currentDir) } },
  collections: [Users, Media, Services, Posts],
  globals: [SiteSettings],
  editor: lexicalEditor(),
  // Two locales, so the seeds can show `t()`: one value per locale on a `localized: true` field.
  localization: { locales: ['en', 'es'], defaultLocale: 'en', fallback: true },
  secret: process.env.PAYLOAD_SECRET || 'dev-secret-change-me',
  // payload-types.ts is committed for SQLite (numeric ids). A MongoDB run would regenerate it with
  // string ids, so dev skips the rewrite there.
  typescript: { outputFile: resolve(currentDir, 'payload-types.ts'), autoGenerate: !isMongo },
  // Dev pushes the schema; nothing here self-migrates. These apps hold nothing but seed data, so
  // `prebuild` seeds (a reset) — which boots Payload outside production, pushing the schema on the way and
  // giving `next build` real content to prerender. Change the seed, reseed; there is no migration.
  db: isMongo ? mongooseAdapter({ url: databaseURI }) : sqliteAdapter({ client: { url: databaseURI } }),
  sharp,
  plugins,
})
