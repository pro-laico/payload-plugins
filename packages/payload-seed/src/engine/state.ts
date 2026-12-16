import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import type { Payload, PayloadRequest } from 'payload'

import { isRecord } from '../_kit'
import type { FileFingerprint, FileToken, FingerprintResult, SeedStateRow } from '../types'

const sha256 = (input: string): string => createHash('sha256').update(input).digest('hex')

/** JSON with object keys sorted and `undefined` dropped, so the same data always yields the same string. */
export function stableStringify(value: unknown): string {
  if (value === undefined || typeof value === 'function' || typeof value === 'symbol') return 'null'
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null'
  if (value instanceof Date) return JSON.stringify(value.toISOString())
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`
  const record: Record<string, unknown> = isRecord(value) ? value : {}
  const parts: string[] = []
  for (const key of Object.keys(record).sort()) {
    if (record[key] !== undefined) parts.push(`${JSON.stringify(key)}:${stableStringify(record[key])}`)
  }
  return `{${parts.join(',')}}`
}

/** Hash a built record's data with its tokens left unresolved: a `ref()` hashes as its collection and
 * `_key`, never as an id, so the hash is the same on every database. */
export const hashRecord = (data: Record<string, unknown>): string => sha256(stableStringify(data))

/** The hash of a row whose doc exists but whose follow-up writes (extra locales, deferred fields) are
 * not in yet. It never equals a real hash, so a run that died there updates the doc on the next run. */
export const PENDING_HASH = 'pending'

/** A short hash of one field's value - enough to tell "same as last run" from "changed". */
export const hashValue = (value: unknown): string => sha256(stableStringify(value)).slice(0, 16)

export const hashFileToken = (token: FileToken): string => sha256(stableStringify({ name: token.name, options: token.options }))

const hashFile = (path: string): Promise<string> =>
  new Promise((resolve, reject) => {
    const hash = createHash('sha256')
    createReadStream(path)
      .on('data', (chunk) => hash.update(chunk))
      .on('error', reject)
      .on('end', () => resolve(hash.digest('hex')))
  })

/** Fingerprint a source file against what was stored last run. Matching size and mtime is trusted
 * without reading the file; anything else hashes the bytes, so a checkout that only moves the mtime
 * reads as `touched`, not `changed`. */
export async function fingerprintFile(path: string, token: FileToken, previous?: FileFingerprint): Promise<FingerprintResult> {
  const info = await stat(path)
  const size = info.size
  const mtimeMs = Math.trunc(info.mtimeMs)
  const tokenHash = hashFileToken(token)
  if (previous && previous.size === size && previous.mtimeMs === mtimeMs) {
    return { fingerprint: { ...previous, token: tokenHash }, changed: previous.token !== tokenHash, touched: false }
  }
  const sha = await hashFile(path)
  const fingerprint: FileFingerprint = { size, mtimeMs, sha, token: tokenHash }
  if (!previous) return { fingerprint, changed: true, touched: false }
  const changed = previous.sha !== sha || previous.token !== tokenHash
  return { fingerprint, changed, touched: !changed }
}

export const stateId = (scope: string, key: string): string => `${scope}\u0000${key}`

export const globalScope = (slug: string): string => `global:${slug}`

const readFingerprint = (raw: unknown): FileFingerprint | undefined => {
  if (!isRecord(raw)) return undefined
  const { size, mtimeMs, sha, token } = raw
  if (typeof size !== 'number' || typeof mtimeMs !== 'number' || typeof sha !== 'string' || typeof token !== 'string') return undefined
  return { size, mtimeMs, sha, token }
}

const strings = (raw: unknown): string[] => (Array.isArray(raw) ? raw.filter((item): item is string => typeof item === 'string') : [])

/** `{ path: hash }`. A bare list of names (no hashes) reads as "every path changed". */
const readFields = (raw: unknown): Record<string, string> => {
  if (Array.isArray(raw)) return Object.fromEntries(strings(raw).map((name) => [name, '']))
  if (!isRecord(raw)) return {}
  return Object.fromEntries(Object.entries(raw).filter((entry): entry is [string, string] => typeof entry[1] === 'string'))
}

const readRow = (raw: unknown): SeedStateRow | undefined => {
  if (!isRecord(raw)) return undefined
  const { id, scope, key, docId, contentHash, fieldNames, locales, fingerprint } = raw
  if ((typeof id !== 'string' && typeof id !== 'number') || typeof scope !== 'string' || typeof contentHash !== 'string') return undefined
  return {
    rowId: id,
    scope,
    key: typeof key === 'string' ? key : '',
    docId: typeof docId === 'string' ? docId : '',
    hash: contentHash,
    fields: readFields(fieldNames),
    locales: strings(locales),
    file: readFingerprint(fingerprint),
  }
}

const baseArgs = (req: PayloadRequest) => ({ depth: 0, context: { disableRevalidate: true }, req }) as const

/** Every state row, keyed by `stateId(scope, key)`. */
export async function loadState(payload: Payload, req: PayloadRequest, stateSlug: string): Promise<Map<string, SeedStateRow>> {
  const rows = new Map<string, SeedStateRow>()
  const found = await payload.find({ collection: stateSlug, pagination: false, ...baseArgs(req) })
  for (const doc of found.docs) {
    const row = readRow(doc)
    if (row) rows.set(stateId(row.scope, row.key), row)
  }
  return rows
}

/** A doc id as the collection stores it — state rows keep ids as strings. */
export function nativeId(payload: Payload, collection: string, docId: string): string | number {
  const idType = payload.collections[collection]?.customIDType ?? payload.db.defaultIDType
  return idType === 'number' ? Number(docId) : docId
}

const ID_CHUNK = 500

/** Which of these tracked docs still exist — one id-only query per chunk, so a doc deleted by hand is recreated. */
export async function existingDocIds(payload: Payload, req: PayloadRequest, collection: string, docIds: string[]): Promise<Set<string>> {
  const existing = new Set<string>()
  for (let start = 0; start < docIds.length; start += ID_CHUNK) {
    const ids = docIds.slice(start, start + ID_CHUNK).map((id) => nativeId(payload, collection, id))
    const found = await payload.find({ collection, where: { id: { in: ids } }, pagination: false, select: {}, ...baseArgs(req) })
    for (const doc of found.docs) existing.add(String(doc.id))
  }
  return existing
}

/** Create or update one state row; returns it with its row id. */
export async function writeRow(
  payload: Payload,
  req: PayloadRequest,
  stateSlug: string,
  row: Omit<SeedStateRow, 'rowId'>,
  rowId: string | number | undefined,
): Promise<SeedStateRow> {
  const data = {
    scope: row.scope,
    key: row.key,
    docId: row.docId,
    contentHash: row.hash,
    fieldNames: row.fields,
    locales: row.locales,
    fingerprint: row.file ?? null,
  }
  const saved =
    rowId === undefined
      ? await payload.create({ collection: stateSlug, data, ...baseArgs(req) })
      : await payload.update({ collection: stateSlug, id: rowId, data, ...baseArgs(req) })
  return { ...row, rowId: saved.id }
}

export async function deleteRow(payload: Payload, req: PayloadRequest, stateSlug: string, rowId: string | number): Promise<void> {
  await payload.delete({ collection: stateSlug, id: rowId, ...baseArgs(req) })
}

export async function deleteScopes(payload: Payload, req: PayloadRequest, stateSlug: string, scopes: string[]): Promise<void> {
  if (scopes.length) await payload.db.deleteMany({ collection: stateSlug, req, where: { scope: { in: scopes } } })
}
