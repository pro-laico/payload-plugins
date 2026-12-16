import { createLocalReq, type FlattenedBlock, type FlattenedField, type Payload, type PayloadRequest } from 'payload'

import { isRecord } from '../_kit'
import { buildGraph } from './graph'
import { queued } from './queue'
import { tokens } from '../defineSeed'
import { resolveOptions } from '../options'
import { isFileToken, isRef } from '../refs'
import { notifyAfterSeed } from '../listeners'
import { SEED_STATE_SLUG } from '../collections/SeedState'
import { clearCollection, deepestReason } from './clear'
import { localesIn, localeView, pathValues, pickPaths, projectLocale, removedPaths, withCleared } from './locales'
import { collectTokens, docNodeId, resolveTokens } from './tokens'
import { resolveFilePath, readFileAsUpload, searchedDirs } from './files'
import { SeedRunError, SeedValidationError, validateModel } from './validate'
import {
  deleteRow,
  deleteScopes,
  existingDocIds,
  fingerprintFile,
  globalScope,
  hashRecord,
  hashValue,
  loadState,
  PENDING_HASH,
  nativeId,
  stateId,
  writeRow,
} from './state'
import type {
  AssetCollection,
  BuiltCollection,
  BuiltGlobal,
  BuiltModel,
  BuiltRecord,
  FingerprintResult,
  PreviousWrite,
  RunSeedArgs,
  SeedDefinition,
  SeedMode,
  SeedPluginOptions,
  SeedResult,
  SeedStateRow,
  SkippedDefinition,
} from '../types'

function discoverAssetCollections(payload: Payload): Map<string, AssetCollection> {
  const map = new Map<string, AssetCollection>()
  for (const slug of Object.keys(payload.collections)) {
    const raw = payload.collections[slug]?.config.custom?.seedAsset
    if (raw !== true && !isRecord(raw)) continue
    const sourceField = raw !== true && typeof raw.sourceField === 'string' ? raw.sourceField : 'source'
    const subdir = raw !== true && typeof raw.subdir === 'string' ? raw.subdir : undefined
    map.set(slug, { sourceField, subdir })
  }
  return map
}

function buildModel(definitions: SeedDefinition[]): BuiltModel {
  const collections: BuiltCollection[] = []
  const globals: BuiltGlobal[] = []

  for (const def of definitions) {
    if (def.kind === 'collection') {
      const records: BuiltRecord[] = def.build(tokens).map((rec) => {
        const { _key, _file, ...data } = isRecord(rec) ? rec : {}
        return { key: typeof _key === 'string' ? _key : '', file: isFileToken(_file) ? _file : undefined, data }
      })
      collections.push({ slug: def.slug, records })
    } else if (def.kind === 'global') {
      const built = def.build(tokens)
      globals.push({ slug: def.slug, data: isRecord(built) ? built : {} })
    }
  }

  return { collections, globals }
}

function partitionDefinitions(payload: Payload, defs: SeedDefinition[]): { active: SeedDefinition[]; skipped: SkippedDefinition[] } {
  const active: SeedDefinition[] = []
  const skipped: SkippedDefinition[] = []
  for (const def of defs) {
    const rawDisabled = def.kind === 'collection' ? payload.collections[def.slug]?.config.custom?.seedDisabled : undefined
    const fromCollection = typeof rawDisabled === 'boolean' || typeof rawDisabled === 'string' ? rawDisabled : undefined
    const flag = def.disabled || fromCollection
    if (!flag) {
      active.push(def)
      continue
    }
    const reason = typeof flag === 'string' ? flag : 'disabled'
    skipped.push({ slug: def.slug, reason })
    payload.logger.warn(`[payload-seed] skipping '${def.slug}': ${reason}`)
  }
  return { active, skipped }
}

function stripRefsToSkipped(payload: Payload, model: BuiltModel, skipped: SkippedDefinition[], requiredFields: Map<string, Set<string>>): void {
  if (!skipped.length) return
  const issues: string[] = []
  const reasonBySlug = new Map(skipped.map((s) => [s.slug, s.reason]))

  const strip = (where: string, slug: string | undefined, data: Record<string, unknown>) => {
    for (const [field, value] of Object.entries(data)) {
      const hit = collectTokens(value).find((t) => isRef(t) && reasonBySlug.has(t.collection))
      if (!hit || !isRef(hit)) continue
      if (slug && requiredFields.get(slug)?.has(field)) {
        issues.push(
          `${where}.${field}: required, but ref('${hit.collection}', '${hit.key}') targets a skipped definition (${reasonBySlug.get(hit.collection)}).`,
        )
        continue
      }
      delete data[field]
      payload.logger.warn(
        `[payload-seed] dropping entire field '${field}' on ${where} (contains ref('${hit.collection}', '${hit.key}') to skipped '${hit.collection}': ${reasonBySlug.get(hit.collection)}).`,
      )
    }
  }

  for (const coll of model.collections) for (const rec of coll.records) strip(docNodeId(coll.slug, rec.key), coll.slug, rec.data)
  for (const g of model.globals) strip(`global:${g.slug}`, undefined, g.data)

  if (issues.length) throw new SeedValidationError(issues)
}

const UPDATE_REFUSED = "seed can't run in mode 'update'"

const bump = (counts: Record<string, number>, slug: string, by = 1): void => {
  counts[slug] = (counts[slug] ?? 0) + by
}

/** What a write failure adds when the cause is a unique field and the run edits docs in place. */
const uniqueHint = (mode: SeedMode, reason: string): string =>
  mode === 'update' && /unique/i.test(reason)
    ? " - mode 'update' edits documents in place, so a unique value can't move from one seeded doc to another (or onto a hand-made doc) in one run; run once with mode 'reset'."
    : ''

const total = (counts: Record<string, number>): number => Object.values(counts).reduce((sum, n) => sum + n, 0)

/** Run the seed. A run waits for one already in flight in this process: two at once would each
 * create the docs the other has not tracked yet. */
export async function runSeed(args: RunSeedArgs): Promise<SeedResult> {
  const result = await queued(
    () => runSeedNow(args),
    () => args.payload.logger.info('[payload-seed] another seed is running - this one starts when it has finished.'),
  )
  // Outside the queue: a listener is free to start a seed of its own.
  await notifyAfterSeed(args.payload, args.req, result)
  return result
}

async function runSeedNow({ payload, req, options, definitions, mode: modeArg }: RunSeedArgs): Promise<SeedResult> {
  const mode: SeedMode = modeArg ?? options.options.mode
  const defs = definitions ?? options.definitions ?? []
  if (defs.length === 0) payload.logger.warn('[payload-seed] no seed definitions: pass `definitions` to seedPlugin() or seed().')

  const { active, skipped } = partitionDefinitions(payload, defs)

  const model = buildModel(active)
  const collectionSlugs = new Set(Object.keys(payload.collections))

  const isUpload = (slug: string): boolean => Boolean(payload.collections[slug]?.config.upload)
  const assetBySlug = discoverAssetCollections(payload)

  const fileCollections = new Set<string>([...collectionSlugs].filter(isUpload))
  for (const slug of assetBySlug.keys()) fileCollections.add(slug)

  const schemas = new Map<string, FlattenedField[]>()
  const fieldNames = new Map<string, Set<string>>()
  const requiredFields = new Map<string, Set<string>>()
  for (const coll of model.collections) {
    const cfg = payload.collections[coll.slug]?.config
    if (!cfg) continue
    schemas.set(coll.slug, cfg.flattenedFields)
    fieldNames.set(coll.slug, new Set(cfg.flattenedFields.map((f) => f.name)))
    requiredFields.set(coll.slug, new Set(cfg.flattenedFields.filter((f) => 'required' in f && f.required).map((f) => f.name)))
  }
  for (const g of model.globals) {
    const cfg = payload.config.globals.find((gc) => gc.slug === g.slug)
    if (!cfg) continue
    schemas.set(globalScope(g.slug), cfg.flattenedFields)
    fieldNames.set(globalScope(g.slug), new Set(cfg.flattenedFields.map((f) => f.name)))
  }

  stripRefsToSkipped(payload, model, skipped, requiredFields)

  const localization = payload.config.localization || undefined
  const defaultLocale = localization?.defaultLocale
  const localeCodes = localization?.localeCodes ?? []
  const blocks = new Map<string, FlattenedBlock>(Object.entries(payload.blocks ?? {}))

  const globalSlugs = new Set(payload.config.globals.map((g) => g.slug))
  validateModel({
    model,
    collectionSlugs,
    globalSlugs,
    fileCollections,
    fieldNames,
    locales: localization ? localeCodes : false,
    defaultLocale,
    schemas,
    blocks,
  })
  const isRequired = (collection: string, field: string): boolean => requiredFields.get(collection)?.has(field) ?? false
  const { order, deferred } = buildGraph(model, { isRequired })

  const deferredByNode = new Map<string, Set<string>>()
  for (const d of deferred) {
    const set = deferredByNode.get(d.node) ?? new Set<string>()
    set.add(d.field)
    deferredByNode.set(d.node, set)
  }

  const baseArgs = { depth: 0, context: { disableRevalidate: true }, req } as const
  const localeArgs = defaultLocale ? { locale: defaultLocale } : {}
  // An extra locale's write must not read the doc through fallback: Payload merges what it reads into
  // the write, which would copy the default locale's values into every locale that is written.
  const noFallback = { fallbackLocale: false } as const

  const docIds = new Map<string, string | number>()
  const recordIndex = new Map<string, { slug: string; record: BuiltRecord }>()
  for (const coll of model.collections)
    for (const rec of coll.records) recordIndex.set(docNodeId(coll.slug, rec.key), { slug: coll.slug, record: rec })

  const seededCollections = [...new Set(model.collections.map((c) => c.slug))]
  const seededGlobals = model.globals.map((g) => g.slug)

  // --- state ---------------------------------------------------------------------------------------
  const tracked = Boolean(payload.collections[SEED_STATE_SLUG])
  if (!tracked && mode === 'update') {
    throw new SeedValidationError(
      [
        `mode 'update' needs the '${SEED_STATE_SLUG}' collection, which this Payload config doesn't have - add seedPlugin() to the config (it registers the collection), or run with mode 'reset'.`,
      ],
      UPDATE_REFUSED,
    )
  }
  if (!tracked) {
    payload.logger.warn(
      `[payload-seed] no '${SEED_STATE_SLUG}' collection in this config - this reset run is not tracked (add seedPlugin() to track it).`,
    )
  }
  const rows: Map<string, SeedStateRow> = tracked ? await loadState(payload, req, SEED_STATE_SLUG) : new Map()

  if (mode === 'update' && rows.size === 0) {
    const occupied: string[] = []
    for (const slug of seededCollections) {
      const { totalDocs } = await payload.count({ collection: slug, req })
      if (totalDocs > 0) occupied.push(`${slug} (${totalDocs})`)
    }
    if (occupied.length) {
      throw new SeedValidationError(
        [
          `mode 'update' can't tell which existing documents came from the seed: nothing is tracked yet, but these seeded collections already hold documents: ${occupied.join(', ')}. Run once with mode 'reset' (payload seed --mode reset, POST /api/seed?mode=reset, or "Reset and reseed" in the admin) to rebuild them and start tracking - it clears those collections.`,
        ],
        UPDATE_REFUSED,
      )
    }
  }

  // Tracked docs that still exist, per collection — a doc deleted by hand is recreated, not updated.
  const alive = new Map<string, Set<string>>()

  if (mode === 'reset') {
    const creationOrder: string[] = []
    const seen = new Set<string>()
    for (const nodeId of order) {
      const slug = recordIndex.get(nodeId)?.slug
      if (slug && !seen.has(slug)) {
        seen.add(slug)
        creationOrder.push(slug)
      }
    }
    for (const slug of seededCollections) if (!seen.has(slug)) creationOrder.push(slug)
    payload.logger.info('[payload-seed] clearing collections...')
    for (const slug of [...creationOrder].reverse()) await clearCollection(payload, req, slug)
    // Queued jobs reference docs that were just cleared (prewarm sources, scheduled publishes) —
    // stale by definition after a reset. Jobs enqueued while seeding survive: this runs first.
    if (payload.collections['payload-jobs']) {
      payload.logger.info('[payload-seed] clearing queued jobs')
      await payload.db.deleteMany({ collection: 'payload-jobs', req, where: {} })
    }
    // A global is never cleared, so its row survives a reset: it says which fields to empty below.
    if (tracked) {
      await deleteScopes(payload, req, SEED_STATE_SLUG, seededCollections)
      for (const [id, row] of rows) if (seededCollections.includes(row.scope)) rows.delete(id)
    }
  } else {
    for (const slug of seededCollections) {
      const ids = [...rows.values()].filter((row) => row.scope === slug && row.docId).map((row) => row.docId)
      alive.set(slug, ids.length ? await existingDocIds(payload, req, slug, ids) : new Set())
    }
  }

  // --- writes --------------------------------------------------------------------------------------
  const created: Record<string, number> = {}
  const updated: Record<string, number> = {}
  const unchanged: Record<string, number> = {}
  const deleted: Record<string, number> = {}
  const changedGlobals: string[] = []
  /** Nodes whose doc got a new id this run — anything that refs them must be rewritten. */
  const idChanged = new Set<string>()
  /** Nodes created or updated this run. */
  const written = new Set<string>()
  const listings = new Map<string, string[] | null>()

  const baseData = (data: Record<string, unknown>): Record<string, unknown> => (defaultLocale ? projectLocale(data, defaultLocale) : data)
  const resolve = (data: Record<string, unknown>, where: string): Record<string, unknown> => {
    const resolved = resolveTokens(data, { docs: docIds, where })
    return isRecord(resolved) ? resolved : {}
  }
  const refsChanged = (value: unknown): boolean => collectTokens(value).some((token) => idChanged.has(docNodeId(token.collection, token.key)))
  const track = async (id: string, row: Omit<SeedStateRow, 'rowId'>): Promise<void> => {
    if (tracked) rows.set(id, await writeRow(payload, req, SEED_STATE_SLUG, row, rows.get(id)?.rowId))
  }
  /** The extra locales a record's `t()` tokens carry. */
  const extraLocales = (data: Record<string, unknown>): string[] => {
    if (!defaultLocale) return []
    const used = localesIn(data)
    return localeCodes.filter((code) => code !== defaultLocale && used.has(code))
  }
  /** One follow-up write per extra locale, after the default-locale write returned `doc`. An in-place
   * update also visits the locales the last run wrote (`previous`), to empty what the seed dropped. */
  const writeLocales = async (args: {
    data: Record<string, unknown>
    scope: string
    doc: unknown
    where: string
    previous?: PreviousWrite
    /** The changed part of `data`, when the doc is updated in place. */
    subset?: Record<string, unknown>
    write: (locale: string, localeData: Record<string, unknown>) => Promise<unknown>
  }): Promise<void> => {
    if (!defaultLocale) return
    const { data, scope, doc, where, previous, subset, write } = args
    const used = extraLocales(data)
    const schema = schemas.get(scope)
    for (const locale of localeCodes) {
      if (locale === defaultLocale || !(used.includes(locale) || previous?.locales.includes(locale))) continue
      // A locale the doc already has takes the changed fields only. One it gets for the first time
      // takes the whole record: every required localized field needs a value in it.
      const source = subset && previous?.locales.includes(locale) ? subset : data
      let localeData = localeView({ data: source, schema, blocks, locale, defaultLocale, written: doc, clear: Boolean(previous) })
      if (previous) localeData = withCleared(localeData, previous.removed, schema, 'other')
      if (!Object.keys(localeData).length) continue
      try {
        await write(locale, resolve(localeData, `${where}[${locale}]`))
      } catch (err) {
        throw new SeedRunError(`writing locale '${locale}' of '${where}': ${deepestReason(err)}`)
      }
    }
  }
  /** Docs whose row says "not finished" (`PENDING_HASH`) until their locale and deferred writes are in:
   * a run that dies in between finds the doc tracked and updates it, instead of creating it again. */
  const unfinished = new Map<
    string,
    { rowKey: string; row: Omit<SeedStateRow, 'rowId'>; previous?: PreviousWrite; subset?: Record<string, unknown> }
  >()
  /** Docs replaced this run that could not be deleted first - they go after the writes. */
  const stale: Array<{ slug: string; id: string | number; node: string }> = []
  /** What an in-place write carries: the paths whose value, or the id behind a ref, differs from the
   * last run. A row left unfinished by a run that died can't say what reached the doc, so it gets all of them. */
  const plan = (
    data: Record<string, unknown>,
    scope: string,
    prev: SeedStateRow,
    everything: boolean,
  ): { fields: Record<string, string>; subset: Record<string, unknown>; previous: PreviousWrite } => {
    const values = pathValues(data, schemas.get(scope))
    const fields = Object.fromEntries(values.map(([path, value]) => [path, hashValue(value)]))
    const all = everything || prev.hash === PENDING_HASH
    const changed = new Set(
      values.filter(([path, value]) => all || prev.fields[path] !== fields[path] || refsChanged(value)).map(([path]) => path),
    )
    return {
      fields,
      subset: pickPaths(data, changed, schemas.get(scope)),
      previous: { locales: prev.locales, removed: removedPaths(Object.keys(prev.fields), Object.keys(fields)) },
    }
  }
  const hashFields = (data: Record<string, unknown>, scope: string): Record<string, string> =>
    Object.fromEntries(pathValues(data, schemas.get(scope)).map(([path, value]) => [path, hashValue(value)]))

  // A record removed from a definition that is still seeded takes its doc with it, as a reset would.
  // Rows of a collection that isn't seeded this run (a skipped or unregistered definition) are left alone.
  const activeRows = new Set<string>()
  for (const coll of model.collections) for (const rec of coll.records) activeRows.add(stateId(coll.slug, rec.key))
  /** Delete the docs of removed records; returns how many went. Not `lastTry`: a doc that can't be
   * deleted yet keeps its row for the pass after the writes. */
  const prune = async (lastTry: boolean): Promise<number> => {
    let removed = 0
    for (const [id, row] of [...rows]) {
      if (row.scope.startsWith('global:') || activeRows.has(id)) continue
      if (payload.collections[row.scope] && !seededCollections.includes(row.scope)) continue
      if (payload.collections[row.scope] && alive.get(row.scope)?.has(row.docId)) {
        const node = docNodeId(row.scope, row.key)
        try {
          await payload.delete({ collection: row.scope, id: nativeId(payload, row.scope, row.docId), ...baseArgs })
          payload.logger.info(`[payload-seed] deleted '${node}' (removed from the seed)`)
          bump(deleted, row.scope)
          removed += 1
        } catch (err) {
          if (!lastTry) continue
          payload.logger.warn(`[payload-seed] could not delete '${node}': ${deepestReason(err)} - delete it in the admin.`)
        }
      }
      await deleteRow(payload, req, SEED_STATE_SLUG, row.rowId)
      rows.delete(id)
    }
    return removed
  }
  // Before the writes, so a record that takes over a removed one's unique value (a renamed `_key`
  // keeps its slug) finds it free. A doc that something still points at through a required relation
  // can't be deleted yet on SQL: it goes after the writes, once its dependents have been re-pointed.
  if (mode === 'update') {
    let removed = await prune(false)
    while (removed > 0) removed = await prune(false)
  }

  payload.logger.info(`[payload-seed] seeding documents (mode: ${mode})...`)
  for (const nodeId of order) {
    const entry = recordIndex.get(nodeId)
    if (!entry) continue
    const { slug, record } = entry
    const deferFields = deferredByNode.get(nodeId)
    const source = deferFields ? Object.fromEntries(Object.entries(record.data).filter(([k]) => !deferFields.has(k))) : record.data
    const rowKey = stateId(slug, record.key)
    const prev = rows.get(rowKey)
    const prevDocId = prev?.docId && alive.get(slug)?.has(prev.docId) ? nativeId(payload, slug, prev.docId) : undefined
    const hash = hashRecord(record.data)
    const asset = assetBySlug.get(slug)

    let filePath: string | null = null
    let fingerprint: FingerprintResult | undefined
    if (record.file) {
      const subdir = asset?.subdir ?? options.options.assetSubDirs[slug] ?? slug
      const subdirs = [subdir, '']
      filePath = await resolveFilePath(record.file.name, options.options.assetsDir, subdirs, listings)
      if (!filePath) {
        const searched = searchedDirs(record.file.name, options.options.assetsDir, subdirs).join(', ')
        payload.logger.warn({ msg: `[payload-seed] ${nodeId}: _file '${record.file.name}' not found - skipped. Searched: ${searched}` })
      } else {
        try {
          fingerprint = await fingerprintFile(filePath, record.file, prevDocId === undefined ? undefined : prev?.file)
        } catch (err) {
          throw new SeedRunError(`reading the _file of '${nodeId}' (${filePath}): ${deepestReason(err)}`)
        }
      }
    }
    const fileChanged = fingerprint?.changed ?? false

    if (prev && prevDocId !== undefined && prev.hash === hash && !fileChanged && !refsChanged(source)) {
      docIds.set(nodeId, prevDocId)
      bump(unchanged, slug)
      // Only the mtime moved: store it so the next run trusts size + mtime instead of hashing the bytes again.
      if (fingerprint?.touched) await track(rowKey, { ...prev, file: fingerprint.fingerprint })
      continue
    }

    // A changed source file means a new doc, not an edit: plugins work a file out when its doc is
    // created (image metadata, optimized fonts, a Mux asset), and a fresh doc is what a reset would
    // hold. A doc can't change its id either. Whatever refs the doc is re-pointed.
    let targetId = prevDocId
    const seedId = payload.collections[slug]?.customIDType ? record.data.id : undefined
    const idMoved = (typeof seedId === 'string' || typeof seedId === 'number') && prev !== undefined && String(seedId) !== prev.docId
    if (targetId !== undefined && (fileChanged || idMoved)) {
      payload.logger.info(`[payload-seed] replacing '${nodeId}' (its ${idMoved ? 'id' : 'file'} changed)`)
      try {
        await payload.delete({ collection: slug, id: targetId, ...baseArgs })
      } catch {
        // Something still points at it through a required relation (SQL): it goes once the new doc has taken its place.
        stale.push({ slug, id: targetId, node: nodeId })
      }
      targetId = undefined
    }

    const withoutDeferred = (fields: Record<string, unknown>): Record<string, unknown> =>
      deferFields ? Object.fromEntries(Object.entries(fields).filter(([k]) => !deferFields.has(k))) : fields
    // In place, only what changed is written. The rest of the doc - an edit made in the admin, a value
    // a hook worked out when the doc was created - stays as it is.
    const inPlace = targetId !== undefined && prev ? plan(record.data, slug, prev, false) : undefined
    const previous = inPlace?.previous
    const subset = inPlace ? withoutDeferred(inPlace.subset) : undefined

    let data = resolve(baseData(subset ?? source), nodeId)
    let uploadFile: Awaited<ReturnType<typeof readFileAsUpload>> | undefined
    if (record.file && filePath && targetId === undefined) {
      if (asset) data = { ...data, [asset.sourceField]: { file: filePath, ...record.file.options } }
      else if (isUpload(slug)) uploadFile = await readFileAsUpload(filePath)
    }

    let doc: { id: string | number }
    if (targetId === undefined) {
      payload.logger.info(`[payload-seed] creating '${nodeId}'`)
      try {
        doc = await payload.create({ collection: slug, data, ...(uploadFile ? { file: uploadFile } : {}), ...localeArgs, ...baseArgs })
      } catch (err) {
        const reason = deepestReason(err)
        throw new SeedRunError(`creating '${nodeId}': ${reason}${uniqueHint(mode, reason)}`)
      }
      idChanged.add(nodeId)
      bump(created, slug)
    } else {
      // A field the record no longer sets is emptied, so the doc ends up as a reset would leave it.
      if (previous) data = withCleared(data, previous.removed, schemas.get(slug), 'default')
      payload.logger.info(`[payload-seed] updating '${nodeId}'`)
      try {
        doc = await payload.update({ collection: slug, id: targetId, data, ...localeArgs, ...baseArgs })
      } catch (err) {
        const reason = deepestReason(err)
        throw new SeedRunError(`updating '${nodeId}': ${reason}${uniqueHint(mode, reason)}`)
      }
      bump(updated, slug)
    }

    const id = doc.id
    docIds.set(nodeId, id)
    written.add(nodeId)
    const row: Omit<SeedStateRow, 'rowId'> = {
      scope: slug,
      key: record.key,
      docId: String(id),
      hash,
      fields: inPlace?.fields ?? hashFields(record.data, slug),
      locales: extraLocales(record.data),
      file: fingerprint?.fingerprint ?? (targetId === undefined ? undefined : prev?.file),
    }
    // A record with deferred fields gets its locales in the second pass, once every doc it points at exists.
    if (deferFields) {
      await track(rowKey, { ...row, hash: PENDING_HASH })
      unfinished.set(nodeId, { rowKey, row, previous, subset })
      continue
    }
    if (row.locales.length || previous?.locales.length) await track(rowKey, { ...row, hash: PENDING_HASH })
    await writeLocales({
      data: record.data,
      scope: slug,
      doc,
      where: nodeId,
      previous,
      subset,
      write: (locale, localeData) => payload.update({ collection: slug, id, data: localeData, locale, ...noFallback, ...baseArgs }),
    })
    await track(rowKey, row)
  }

  // An untouched doc keeps its deferred fields unless a doc they point at was recreated.
  const pending = new Map<string, string[]>()
  for (const { node, field } of deferred) {
    const entry = recordIndex.get(node)
    if (!entry || !docIds.has(node) || !(written.has(node) || refsChanged(entry.record.data[field]))) continue
    pending.set(node, [...(pending.get(node) ?? []), field])
  }
  if (pending.size) {
    const count = [...pending.values()].reduce((sum, fields) => sum + fields.length, 0)
    payload.logger.info(`[payload-seed] resolving ${count} deferred reference(s)...`)
    for (const [node, fields] of pending) {
      const entry = recordIndex.get(node)
      const id = docIds.get(node)
      if (!entry || id === undefined) continue
      const rowKey = stateId(entry.slug, entry.record.key)
      const existing = rows.get(rowKey)
      if (!unfinished.has(node) && existing) {
        const { rowId: _rowId, ...row } = existing
        await track(rowKey, { ...row, hash: PENDING_HASH })
        unfinished.set(node, { rowKey, row, previous: { locales: row.locales, removed: [] }, subset: {} })
      }
      const data = Object.fromEntries(fields.map((field) => [field, entry.record.data[field]]))
      const resumed = unfinished.get(node)
      const where = `${node}.${fields.join(', ')}`
      let doc: unknown
      try {
        doc = await payload.update({ collection: entry.slug, id, data: resolve(baseData(data), where), ...localeArgs, ...baseArgs })
      } catch (err) {
        throw new SeedRunError(`setting deferred field '${where}': ${deepestReason(err)}`)
      }
      // The first pass left this doc's locales for now, so they cover its fields as well as the deferred ones.
      await writeLocales({
        data: entry.record.data,
        scope: entry.slug,
        doc,
        where: node,
        previous: resumed?.previous,
        subset: resumed?.subset ? { ...resumed.subset, ...data } : undefined,
        write: (locale, localeData) => payload.update({ collection: entry.slug, id, data: localeData, locale, ...noFallback, ...baseArgs }),
      })
      if (!written.has(node)) {
        written.add(node)
        bump(updated, entry.slug)
        bump(unchanged, entry.slug, -1)
      }
    }
  }
  for (const { rowKey, row } of unfinished.values()) await track(rowKey, row)

  for (const { slug, id, node } of stale) {
    try {
      await payload.delete({ collection: slug, id, ...baseArgs })
    } catch (err) {
      // A hook on a doc that pointed at it may have removed it already.
      if (isRecord(err) && err.status === 404) continue
      payload.logger.warn(
        `[payload-seed] could not delete the doc '${node}' replaced (${slug} ${id}): ${deepestReason(err)} - delete it in the admin.`,
      )
    }
  }

  for (const g of model.globals) {
    const scope = globalScope(g.slug)
    const rowKey = stateId(scope, '')
    const prev = rows.get(rowKey)
    const hash = hashRecord(g.data)
    if (mode === 'update' && prev && prev.hash === hash && !refsChanged(g.data)) continue

    payload.logger.info(`[payload-seed] seeding global '${g.slug}'`)
    // A global always exists, so it is always written in place: the changed fields on an update, all of them on a reset.
    const inPlace = prev ? plan(g.data, scope, prev, mode === 'reset') : undefined
    const previous = inPlace?.previous
    const subset = mode === 'reset' ? undefined : inPlace?.subset
    let data = resolve(baseData(subset ?? g.data), scope)
    if (previous) data = withCleared(data, previous.removed, schemas.get(scope), 'default')
    let doc: unknown
    try {
      doc = await payload.updateGlobal({ slug: g.slug, data, ...localeArgs, ...baseArgs })
    } catch (err) {
      throw new SeedRunError(`updating global '${g.slug}': ${deepestReason(err)}`)
    }
    const row: Omit<SeedStateRow, 'rowId'> = {
      scope,
      key: '',
      docId: '',
      hash,
      fields: inPlace?.fields ?? hashFields(g.data, scope),
      locales: extraLocales(g.data),
    }
    if (row.locales.length || previous?.locales.length) await track(rowKey, { ...row, hash: PENDING_HASH })
    await writeLocales({
      data: g.data,
      scope,
      doc,
      where: scope,
      previous,
      subset,
      write: (locale, localeData) => payload.updateGlobal({ slug: g.slug, data: localeData, locale, ...noFallback, ...baseArgs }),
    })
    changedGlobals.push(g.slug)
    await track(rowKey, row)
  }

  if (mode === 'update') await prune(true)

  for (const slug of Object.keys(unchanged)) if (!unchanged[slug]) delete unchanged[slug]

  const changedCollections =
    mode === 'reset'
      ? seededCollections
      : seededCollections.filter((slug) => (created[slug] ?? 0) + (updated[slug] ?? 0) + (deleted[slug] ?? 0) > 0)

  payload.logger.info(
    `[payload-seed] seed complete (${mode}): ${total(created)} created, ${total(updated)} updated, ${total(unchanged)} unchanged, ${total(deleted)} deleted.`,
  )
  const result: SeedResult = {
    mode,
    created,
    updated,
    unchanged,
    deleted,
    changed: { collections: changedCollections, globals: changedGlobals },
    collections: model.collections.map((c) => c.slug),
    globals: seededGlobals,
    order,
    deferred,
    skipped,
  }
  return result
}

/** Run the seed from code — a test, migration or custom script. Builds a Local API `req` when you don't
 * pass one and applies the option defaults. Unlike the button, endpoint and CLI it is NOT gated by
 * `ENABLE_SEED`. `mode` overrides `options.options.mode` for this call: `'update'` (the default) only
 * writes what changed, `'reset'` clears the seeded collections first — call that one deliberately.
 *
 * @example
 * const payload = await getPayload({ config })
 * const result = await seed({ payload, options: { definitions: [mediaSeed, servicesSeed, postsSeed] } })
 * result.created // docs created per collection, e.g. { media: 4, services: 2, posts: 1 }
 * result.unchanged // docs skipped because nothing about them changed
 *
 * await seed({ payload, options, mode: 'reset' }) // wipe and recreate
 */
export async function seed(args: {
  payload: Payload
  req?: PayloadRequest
  options?: SeedPluginOptions
  mode?: SeedMode
}): Promise<SeedResult> {
  const req = args.req ?? (await createLocalReq({}, args.payload))
  return runSeed({ payload: args.payload, req, options: resolveOptions(args.options), mode: args.mode })
}
