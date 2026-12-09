import sharp from 'sharp'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import { mongooseAdapter } from '@payloadcms/db-mongodb'
import { sqliteAdapter } from '@payloadcms/db-sqlite'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { buildConfig } from 'payload'
import { plugins } from './plugins'
import { Users } from './collections/Users'
import { Projects } from './collections/Projects'
import { Services } from './collections/Services'
import { SiteSettings } from './globals/SiteSettings'
import { TeamMembers } from './collections/TeamMembers'
import { Testimonials } from './collections/Testimonials'

const filename = fileURLToPath(import.meta.url)
const currentDir = dirname(filename)

// SQLite by default — a local file, which is what CI and the tests run on. Point DATABASE_URI at a
// `mongodb://` URL to run the same app on MongoDB instead; uploads stay on local disk either way.
const databaseURI = process.env.DATABASE_URI || 'file:./service-co.db'
const isMongo = databaseURI.startsWith('mongodb')

const serverURL = process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3060'

export default buildConfig({
  admin: {
    user: Users.slug,
    importMap: { baseDir: resolve(currentDir) },
  },
  collections: [Users, Services, Projects, TeamMembers, Testimonials],
  globals: [SiteSettings],
  editor: lexicalEditor(),
  serverURL,
  cors: [serverURL],
  csrf: [serverURL],
  secret: process.env.PAYLOAD_SECRET || 'dev-secret-change-me',
  // payload-types.ts is committed for SQLite (numeric ids). A MongoDB run would regenerate it with
  // string ids, so dev skips the rewrite there.
  typescript: { outputFile: resolve(currentDir, 'payload-types.ts'), autoGenerate: !isMongo },
  db: isMongo ? mongooseAdapter({ url: databaseURI }) : sqliteAdapter({ client: { url: databaseURI } }),
  sharp,
  plugins,
})
