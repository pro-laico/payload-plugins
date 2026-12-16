import sharp from 'sharp'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import { mongooseAdapter } from '@payloadcms/db-mongodb'
import { sqliteAdapter } from '@payloadcms/db-sqlite'
import { buildConfig } from 'payload'
import { lexicalEditor } from '@payloadcms/richtext-lexical'

import { plugins } from './plugins'
import { Pages } from './collections/Pages'
import { Users } from './collections/Users'

const filename = fileURLToPath(import.meta.url)
const currentDir = dirname(filename)

// SQLite by default — a local file, which is what CI and the tests run on. Point DATABASE_URI at a
// `mongodb://` URL to run the same app on MongoDB instead; uploads stay on local disk either way.
const databaseURI = process.env.DATABASE_URI || 'file:./images-sandbox.db'
const isMongo = databaseURI.startsWith('mongodb')

const serverURL = process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:31052'

export default buildConfig({
  admin: { user: Users.slug, importMap: { baseDir: resolve(currentDir) } },
  collections: [Users, Pages],
  editor: lexicalEditor(),
  serverURL,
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
