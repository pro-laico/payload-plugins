import { isRef } from '../refs'
import type { ValidateArgs } from '../types'
import { localeIssues } from './locales'
import { collectTokens, docNodeId } from './tokens'

/** Thrown before anything is written when the seed can't run as given: invalid data (unresolved `ref`,
 * duplicate `_key`, unknown field or slug, misplaced `_file` or `t()`, a required ref to a skipped
 * definition) or an `'update'` run against a database that isn't tracked yet. All issues are collected
 * on `issues` — the same list `POST /api/seed` returns in its `400` body. */
export class SeedValidationError extends Error {
  constructor(
    public issues: string[],
    summary = 'seed data failed validation',
  ) {
    super(`[payload-seed] ${summary}:\n${issues.map((i) => `  - ${i}`).join('\n')}`)
    this.name = 'SeedValidationError'
  }
}

/** Thrown when the seed fails mid-run — creating or updating a doc, writing a locale, setting a
 * cycle-deferred field, or updating a global; `detail` names the step and the underlying reason. */
export class SeedRunError extends Error {
  constructor(public detail: string) {
    super(`[payload-seed] seed run failed while ${detail}`)
    this.name = 'SeedRunError'
  }
}

const ALLOWED_NON_FIELDS = new Set(['_status'])

export function validateModel({
  model,
  collectionSlugs,
  globalSlugs,
  fileCollections,
  fieldNames,
  locales,
  defaultLocale,
  schemas,
  blocks,
}: ValidateArgs): void {
  const issues: string[] = []
  const docIds = new Set<string>()
  for (const coll of model.collections) for (const rec of coll.records) docIds.add(docNodeId(coll.slug, rec.key))

  for (const coll of model.collections) {
    if (!collectionSlugs.has(coll.slug)) {
      issues.push(`defineSeed('${coll.slug}'): no collection '${coll.slug}' in the Payload config - fix the slug or add the collection.`)
    }
  }
  for (const g of model.globals) {
    if (!globalSlugs.has(g.slug)) {
      issues.push(`defineSeed('${g.slug}'): no global '${g.slug}' in the Payload config - fix the slug or add the global.`)
    }
  }

  const check = (where: string, data: unknown) => {
    for (const token of collectTokens(data)) {
      if (!isRef(token)) continue
      if (!collectionSlugs.has(token.collection)) {
        issues.push(`${where}: ref('${token.collection}', '${token.key}') targets unknown collection '${token.collection}'.`)
      } else if (!docIds.has(docNodeId(token.collection, token.key))) {
        issues.push(`${where}: ref('${token.collection}', '${token.key}') - no seeded '${token.collection}' doc has _key '${token.key}'.`)
      }
    }
  }

  for (const coll of model.collections) for (const rec of coll.records) check(`${coll.slug}:${rec.key}`, rec.data)
  for (const g of model.globals) check(`global:${g.slug}`, g.data)

  for (const coll of model.collections) {
    for (const rec of coll.records) {
      if (rec.file && !fileCollections.has(coll.slug)) {
        issues.push(`${coll.slug}:${rec.key}: _file set, but '${coll.slug}' is not an upload collection or a custom.seedAsset collection.`)
      }
    }
  }

  const checkFields = (where: string, slug: string, data: Record<string, unknown>) => {
    const valid = fieldNames?.get(slug)
    if (!valid) return
    for (const key of Object.keys(data)) {
      if (!valid.has(key) && !ALLOWED_NON_FIELDS.has(key)) issues.push(`${where}: unknown field '${key}' - not in the '${slug}' schema.`)
    }
  }
  for (const coll of model.collections) for (const rec of coll.records) checkFields(`${coll.slug}:${rec.key}`, coll.slug, rec.data)
  for (const g of model.globals) checkFields(`global:${g.slug}`, `global:${g.slug}`, g.data)

  for (const coll of model.collections) {
    for (const rec of coll.records)
      issues.push(...localeIssues(`${coll.slug}:${rec.key}`, rec.data, schemas?.get(coll.slug), { locales, defaultLocale, blocks }))
  }
  for (const g of model.globals)
    issues.push(...localeIssues(`global:${g.slug}`, g.data, schemas?.get(`global:${g.slug}`), { locales, defaultLocale, blocks }))

  const seenBySlug = new Map<string, Set<string>>()
  for (const coll of model.collections) {
    const seen = seenBySlug.get(coll.slug) ?? new Set<string>()
    seenBySlug.set(coll.slug, seen)
    for (const rec of coll.records) {
      if (seen.has(rec.key)) issues.push(`${coll.slug}: duplicate _key '${rec.key}'.`)
      seen.add(rec.key)
    }
  }

  if (issues.length) throw new SeedValidationError(issues)
}
