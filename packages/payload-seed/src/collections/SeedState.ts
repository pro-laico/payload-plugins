import type { CollectionConfig } from 'payload'

export const SEED_STATE_SLUG = 'seed-state'

const nobody = (): boolean => false

/** The hidden collection the engine tracks seeded docs in: one row per seed record (and per seeded
 * global) holding the doc's id and a hash of what was written, so an `'update'` run can tell new,
 * changed and unchanged records apart. Only the engine reads or writes it, over the Local API. */
export const seedStateCollection = (): CollectionConfig => ({
  slug: SEED_STATE_SLUG,
  access: { create: nobody, delete: nobody, read: nobody, update: nobody },
  admin: { hidden: true },
  graphQL: false,
  lockDocuments: false,
  fields: [
    { name: 'scope', type: 'text', index: true, required: true },
    { name: 'key', type: 'text', index: true },
    { name: 'docId', type: 'text' },
    { name: 'contentHash', type: 'text', required: true },
    { name: 'fieldNames', type: 'json' },
    { name: 'locales', type: 'json' },
    { name: 'fingerprint', type: 'json' },
  ],
})
