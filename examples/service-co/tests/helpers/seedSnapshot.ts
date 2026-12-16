import type { FlattenedBlock, FlattenedField, Payload } from 'payload'

// A database dump the seed tests compare run against run: every doc of the given collections (and
// the given globals) with ids replaced by seed `_key`s, every locale side by side, and everything a
// rerun legitimately changes (ids, timestamps) left out. Two databases that hold the same seeded
// content produce the same snapshot, so "an update run converges on what a reset writes" is one
// `toEqual`.

type Json = unknown
type Dict = Record<string, unknown>

const isDict = (value: unknown): value is Dict => typeof value === 'object' && value !== null && !Array.isArray(value)

const isEmpty = (value: unknown): boolean =>
  value === null || value === undefined || (Array.isArray(value) && value.length === 0) || (isDict(value) && Object.keys(value).length === 0)

export type Snapshot = { collections: Record<string, Record<string, Json>>; globals: Record<string, Json> }

export type SnapshotOptions = {
  collections: string[]
  globals?: string[]
  /** Top-level field names to leave out, per collection slug (e.g. a filename that a re-upload suffixes). */
  ignore?: Record<string, string[]>
}

const SKIP = new Set(['id', 'createdAt', 'updatedAt'])
/** Derived from the filename on an upload doc - skipped at the top level only (a row may have its own `url`). */
const SKIP_TOP = new Set(['url', 'thumbnailURL'])

export async function seedSnapshot(payload: Payload, options: SnapshotOptions): Promise<Snapshot> {
  const localized = Boolean(payload.config.localization)
  const locale = localized ? ({ locale: 'all' } as const) : {}
  const localeCodes = payload.config.localization ? payload.config.localization.localeCodes : []
  // Widened to plain string keys: the helper takes slugs as strings, whatever the project's generated types are.
  const collections: Record<string, { config: { flattenedFields: FlattenedField[] } } | undefined> = payload.collections
  const sharedBlocks: Record<string, FlattenedBlock | undefined> = payload.blocks ?? {}

  const state = await payload.find({ collection: 'seed-state' as never, pagination: false, depth: 0 })
  const keyOf = new Map<string, string>()
  for (const row of state.docs as unknown as Array<{ scope: string; key: string; docId: string }>) {
    if (row.docId) keyOf.set(`${row.scope}\u0000${row.docId}`, row.key)
  }
  const label = (collection: string, id: unknown): string => {
    const raw = isDict(id) ? id.id : id
    return `${collection}:${keyOf.get(`${collection}\u0000${String(raw)}`) ?? `untracked#${String(raw)}`}`
  }

  const relation = (field: FlattenedField, value: unknown): Json => {
    if (field.type !== 'relationship' && field.type !== 'upload') return value
    const one = (item: unknown): Json => {
      if (item === null || item === undefined) return item
      if (isDict(item) && typeof item.relationTo === 'string' && 'value' in item) return label(item.relationTo, item.value)
      return label(typeof field.relationTo === 'string' ? field.relationTo : '?', item)
    }
    return Array.isArray(value) ? value.map(one) : one(value)
  }

  const blockFor = (field: FlattenedField, blockType: unknown): FlattenedBlock | undefined => {
    if (field.type !== 'blocks' || typeof blockType !== 'string') return undefined
    return field.blocks.find((b) => b.slug === blockType) ?? sharedBlocks[blockType]
  }

  const value = (field: FlattenedField, raw: unknown): Json => {
    if (raw === null || raw === undefined) return raw
    if (field.type === 'relationship' || field.type === 'upload') return relation(field, raw)
    if (field.type === 'group' || field.type === 'tab') return isDict(raw) ? fields(raw, field.flattenedFields) : raw
    if (field.type === 'array') return Array.isArray(raw) ? raw.map((row) => (isDict(row) ? fields(row, field.flattenedFields) : row)) : raw
    if (field.type === 'blocks') {
      if (!Array.isArray(raw)) return raw
      return raw.map((row) => {
        if (!isDict(row)) return row
        const block = blockFor(field, row.blockType)
        return { blockType: row.blockType, ...(block ? fields(row, block.flattenedFields) : row) }
      })
    }
    return raw
  }

  const fields = (data: Dict, schema: FlattenedField[], ignore?: string[]): Dict => {
    const out: Dict = {}
    for (const field of schema) {
      // A join is a query for the docs that point here, not something the doc stores.
      if (field.type === 'join' || SKIP.has(field.name) || (ignore && (SKIP_TOP.has(field.name) || ignore.includes(field.name)))) continue
      const raw = data[field.name]
      let normalized: Json
      const isLocaleMap =
        localized && 'localized' in field && field.localized && isDict(raw) && Object.keys(raw).every((code) => localeCodes.includes(code))
      if (isLocaleMap && isDict(raw)) {
        const perLocale: Dict = {}
        for (const [code, item] of Object.entries(raw)) {
          const one = value(field, item)
          if (!isEmpty(one)) perLocale[code] = one
        }
        normalized = perLocale
      } else normalized = value(field, raw)
      if (!isEmpty(normalized)) out[field.name] = normalized
    }
    return out
  }

  const snapshot: Snapshot = { collections: {}, globals: {} }
  for (const slug of options.collections) {
    const schema = collections[slug]?.config.flattenedFields ?? []
    const found = await payload.find({ collection: slug as never, pagination: false, depth: 0, ...locale })
    const docs: Record<string, Json> = {}
    for (const doc of found.docs as unknown as Dict[]) docs[label(slug, doc.id)] = fields(doc, schema, options.ignore?.[slug] ?? [])
    snapshot.collections[slug] = Object.fromEntries(Object.entries(docs).sort(([a], [b]) => a.localeCompare(b)))
  }
  for (const slug of options.globals ?? []) {
    const schema = payload.config.globals.find((g) => g.slug === slug)?.flattenedFields ?? []
    const doc = (await payload.findGlobal({ slug: slug as never, depth: 0, ...locale })) as unknown as Dict
    snapshot.globals[slug] = fields(doc, schema, [])
  }
  return snapshot
}
