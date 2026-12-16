import type { FlattenedBlock, FlattenedField } from 'payload'

import { isRecord } from '../_kit'
import { isAnyToken, isLocalized } from '../refs'

const DROP = Symbol('payload-seed.drop')

// Dates, Buffers and class instances are values, not containers — walking them would flatten them to `{}`.
const isPlain = (value: unknown): value is Record<string, unknown> => {
  if (!isRecord(value)) return false
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

function project(value: unknown, locale: string): unknown {
  if (isLocalized(value)) {
    const picked = Object.entries(value.values).find(([code]) => code === locale)
    return picked === undefined || picked[1] === undefined ? DROP : project(picked[1], locale)
  }
  if (Array.isArray(value)) return value.map((item) => project(item, locale)).filter((item) => item !== DROP)
  if (!isPlain(value) || isAnyToken(value)) return value
  const out: Record<string, unknown> = {}
  for (const [key, item] of Object.entries(value)) {
    const projected = project(item, locale)
    if (projected !== DROP) out[key] = projected
  }
  return out
}

/** Replace every `t()` token with its value for `locale`. A token with no value for that locale drops
 * its property, so Payload's own fallback applies instead of a hard-copied default. */
export function projectLocale(data: Record<string, unknown>, locale: string): Record<string, unknown> {
  const projected = project(data, locale)
  return isPlain(projected) ? projected : {}
}

/** Does `value` hold a `t()` token anywhere? */
export function hasLocalized(value: unknown): boolean {
  if (isLocalized(value)) return true
  if (Array.isArray(value)) return value.some(hasLocalized)
  return isPlain(value) && Object.values(value).some(hasLocalized)
}

/** Every locale code used by a `t()` token in `value`. */
export function localesIn(value: unknown, out: Set<string> = new Set()): Set<string> {
  if (isLocalized(value)) {
    for (const [code, item] of Object.entries(value.values)) {
      if (item !== undefined) out.add(code)
      localesIn(item, out)
    }
  } else if (Array.isArray(value)) {
    for (const item of value) localesIn(item, out)
  } else if (isPlain(value)) {
    for (const item of Object.values(value)) localesIn(item, out)
  }
  return out
}

const isLocalizedField = (field: FlattenedField): boolean => 'localized' in field && field.localized === true

const isRequiredField = (field: FlattenedField): boolean => 'required' in field && field.required === true

const hasFields = (field: FlattenedField): field is Extract<FlattenedField, { type: 'group' | 'tab' }> =>
  field.type === 'group' || field.type === 'tab'

function blockFields(field: FlattenedField, blockType: unknown, blocks: Map<string, FlattenedBlock> | undefined): FlattenedField[] | undefined {
  if (field.type !== 'blocks' || typeof blockType !== 'string') return undefined
  const inline = field.blocks.find((b) => b.slug === blockType)
  if (inline) return inline.flattenedFields
  for (const reference of field.blockReferences ?? []) {
    if (typeof reference !== 'string' && reference.slug === blockType) return reference.flattenedFields
  }
  return blocks?.get(blockType)?.flattenedFields
}

/** Every block a blocks field can hold: its inline ones, then the config-level ones it references. */
function blocksOf(field: Extract<FlattenedField, { type: 'blocks' }>, blocks: Map<string, FlattenedBlock> | undefined): FlattenedBlock[] {
  const referenced = (field.blockReferences ?? []).map((reference) => (typeof reference === 'string' ? blocks?.get(reference) : reference))
  return [...field.blocks, ...referenced.filter((block): block is FlattenedBlock => block !== undefined)]
}

/** Where a `t()` may sit in one collection's or global's seed data, as TypeScript type members for the
 * generated `SeedRegistry`: `'title'`, `'meta.description'`, `'sections.heading'`. A path names the
 * fields on the way down - rows have no index, blocks no slug - and stops at the first localized
 * field, since nothing below one is localized on its own. A block that contains itself ends in a
 * `${string}` wildcard instead of recursing forever. */
export function localizedPaths(fields: FlattenedField[], blocks?: Map<string, FlattenedBlock>): string[] {
  const out = new Set<string>()
  const open = new Set<FlattenedBlock>()
  const walk = (level: FlattenedField[], prefix: string): void => {
    for (const field of level) {
      const path = `${prefix}${field.name}`
      if (isLocalizedField(field)) out.add(`'${path}'`)
      else if (hasFields(field) || field.type === 'array') walk(field.flattenedFields, `${path}.`)
      else if (field.type === 'blocks') {
        for (const block of blocksOf(field, blocks)) {
          if (open.has(block)) {
            out.add(`\`${path}.\${string}\``)
            continue
          }
          open.add(block)
          walk(block.flattenedFields, `${path}.`)
          open.delete(block)
        }
      }
    }
  }
  walk(fields, '')
  return [...out].sort()
}

/** A field Payload fills in itself when no value is given. */
const hasOwnDefault = (field: FlattenedField): boolean => 'defaultValue' in field && field.defaultValue !== undefined

const pick = (token: { values: Record<string, unknown> }, locale: string): unknown =>
  Object.entries(token.values).find(([code]) => code === locale)?.[1]

/** The value that empties `field`: its static default (default locale only), `[]` for rows, `null`
 * for a value, every child emptied for a group. `DROP` when the field has to keep what it holds. */
function emptied(field: FlattenedField, useDefault: boolean): unknown {
  if (field.type === 'join') return DROP
  if (useDefault && 'defaultValue' in field && field.defaultValue !== undefined && typeof field.defaultValue !== 'function') {
    return structuredClone(field.defaultValue)
  }
  if (isRequiredField(field)) return DROP
  if (field.type === 'array' || field.type === 'blocks') return []
  if (hasFields(field)) {
    const out: Record<string, unknown> = {}
    for (const child of field.flattenedFields) {
      const value = emptied(child, useDefault)
      if (value !== DROP) out[child.name] = value
    }
    return Object.keys(out).length ? out : DROP
  }
  return null
}

/** What one extra locale's write carries for a record, after the default-locale write returned `written`.
 *
 * Read against the schema, because a value means different things in different places:
 * - a `t()` on a localized field gives this locale its value;
 * - a plain value on a localized field belongs to the default locale only, so it is left out;
 * - a **required** localized field with no value for this locale gets the default locale's value.
 *   Payload validates each locale on its own, so the write would be rejected without it;
 * - array and block rows are sent with the ids of the rows just written. Payload matches rows by
 *   id, and a row sent without one would replace the stored row and drop the other locales' values.
 *   Rows inside a localized field are separate per locale and get no ids.
 *
 * With `clear` (an in-place update) a localized field the record sets, but not for this locale, is
 * sent empty, so a translation dropped from the seed does not linger.
 * Only the top-level fields that carry something for this locale are returned. */
export function localeView(args: {
  data: Record<string, unknown>
  schema: FlattenedField[] | undefined
  blocks?: Map<string, FlattenedBlock>
  locale: string
  defaultLocale: string
  written?: unknown
  clear?: boolean
}): Record<string, unknown> {
  const { data, schema, blocks, locale, defaultLocale, written, clear = false } = args
  type Viewed = [value: unknown, carries: boolean]

  const localized = (value: unknown, field: FlattenedField, canClear: boolean): Viewed => {
    const own = isLocalized(value) ? pick(value, locale) : undefined
    if (own !== undefined) return [project(own, locale), true]
    if (isRequiredField(field)) {
      const fallback = isLocalized(value) ? pick(value, defaultLocale) : value
      const filled = fallback === undefined ? DROP : project(fallback, defaultLocale)
      return [filled, filled !== DROP]
    }
    const empty = canClear ? emptied(field, false) : DROP
    return [empty, empty !== DROP]
  }

  const rows = (items: unknown[], stored: unknown, fieldsOf: (row: Record<string, unknown>) => FlattenedField[] | undefined): Viewed => {
    const storedRows = Array.isArray(stored) ? stored : []
    let carries = false
    const out = items.map((item, index) => {
      if (!isPlain(item) || isAnyToken(item) || isLocalized(item)) return item
      const storedRow: unknown = storedRows[index]
      const [row, rowCarries] = record(item, fieldsOf(item), storedRow, false)
      carries ||= rowCarries
      const id = isRecord(storedRow) ? storedRow.id : undefined
      return row.id === undefined && (typeof id === 'string' || typeof id === 'number') ? { ...row, id } : row
    })
    return [out, carries]
  }

  const view = (value: unknown, field: FlattenedField | undefined, stored: unknown, canClear: boolean): Viewed => {
    if (!field) return [project(value, locale), false]
    if (isLocalizedField(field)) return localized(value, field, canClear)
    if (isLocalized(value)) return [DROP, false]
    if (hasFields(field)) return isPlain(value) && !isAnyToken(value) ? record(value, field.flattenedFields, stored, canClear) : [value, false]
    if (field.type === 'array' || field.type === 'blocks') {
      if (!Array.isArray(value)) return [value, false]
      return rows(value, stored, (row) => (field.type === 'array' ? field.flattenedFields : blockFields(field, row.blockType, blocks)))
    }
    return [value, false]
  }

  const record = (
    row: Record<string, unknown>,
    fields: FlattenedField[] | undefined,
    stored: unknown,
    canClear: boolean,
  ): [Record<string, unknown>, boolean] => {
    const out: Record<string, unknown> = {}
    let carries = false
    for (const [key, value] of Object.entries(row)) {
      if (value === undefined) continue
      const field = fields?.find((f) => f.name === key)
      const [viewed, fieldCarries] = view(value, field, isRecord(stored) ? stored[key] : undefined, canClear)
      if (viewed !== DROP) out[key] = viewed
      carries ||= fieldCarries
    }
    return [out, carries]
  }

  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(data)) {
    if (value === undefined) continue
    const field = schema?.find((f) => f.name === key)
    const [viewed, carries] = view(value, field, isRecord(written) ? written[key] : undefined, clear)
    if (carries && viewed !== DROP) out[key] = viewed
  }
  return out
}

/** `[path, value]` for every field path a record sets, descending through groups and named tabs only:
 * `meta.description`, but `sections`, never `sections.0.heading`. Rows are replaced whole on every
 * write; a group is merged into what the doc holds, so its children are tracked one by one. */
export function pathValues(
  data: Record<string, unknown>,
  schema: FlattenedField[] | undefined,
  prefix = '',
): Array<[path: string, value: unknown]> {
  const out: Array<[string, unknown]> = []
  for (const [key, value] of Object.entries(data)) {
    if (value === undefined) continue
    const field = schema?.find((f) => f.name === key)
    if (field && hasFields(field) && isPlain(value) && !isAnyToken(value) && !isLocalized(value)) {
      out.push(...pathValues(value, field.flattenedFields, `${prefix}${key}.`))
    } else out.push([`${prefix}${key}`, value])
  }
  return out
}

/** The field paths a record sets - see `pathValues`. */
export const fieldPaths = (data: Record<string, unknown>, schema: FlattenedField[] | undefined): string[] =>
  pathValues(data, schema).map(([path]) => path)

/** The part of `data` that sits under `paths`, in the shape of `data`. */
export function pickPaths(
  data: Record<string, unknown>,
  paths: Set<string>,
  schema: FlattenedField[] | undefined,
  prefix = '',
): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(data)) {
    if (value === undefined) continue
    const field = schema?.find((f) => f.name === key)
    if (field && hasFields(field) && isPlain(value) && !isAnyToken(value) && !isLocalized(value)) {
      const child = pickPaths(value, paths, field.flattenedFields, `${prefix}${key}.`)
      if (Object.keys(child).length) out[key] = child
    } else if (paths.has(`${prefix}${key}`)) out[key] = value
  }
  return out
}

/** The paths the last run wrote that this record no longer sets. */
export function removedPaths(previous: string[], current: string[]): string[] {
  const overlaps = (a: string, b: string): boolean => a === b || a.startsWith(`${b}.`) || b.startsWith(`${a}.`)
  return previous.filter((path) => !current.some((now) => overlaps(path, now)))
}

/** Add what empties each removed path to `data`, so an in-place update leaves the doc as a reset would.
 * `'default'` is the default-locale write (a field falls back to its static default); `'other'` is an
 * extra locale's write, which only concerns localized fields. A required field is left as it is. */
export function withCleared(
  data: Record<string, unknown>,
  paths: string[],
  schema: FlattenedField[] | undefined,
  mode: 'default' | 'other',
): Record<string, unknown> {
  if (!schema || !paths.length) return data
  const out = structuredCloneRecord(data)
  for (const path of paths) {
    const names = path.split('.')
    const chain: FlattenedField[] = []
    let fields: FlattenedField[] | undefined = schema
    for (const name of names) {
      const field: FlattenedField | undefined = fields?.find((f) => f.name === name)
      if (!field) break
      chain.push(field)
      fields = hasFields(field) ? field.flattenedFields : undefined
    }
    const last = chain.at(-1)
    if (!last || chain.length !== names.length) continue
    // In another locale only a localized field holds anything of its own - and a field under a
    // localized group was written for the default locale alone.
    if (mode === 'other' && (!isLocalizedField(last) || chain.slice(0, -1).some(isLocalizedField))) continue
    const value = emptied(last, mode === 'default')
    if (value === DROP) continue
    let target = out
    let reachable = true
    for (const name of names.slice(0, -1)) {
      const next = target[name]
      if (next === undefined) target[name] = {}
      else if (!isPlain(next)) reachable = false
      if (!reachable) break
      const child = target[name]
      if (!isPlain(child)) {
        reachable = false
        break
      }
      target = child
    }
    const leaf = names.at(-1)
    if (reachable && leaf !== undefined && !(leaf in target)) target[leaf] = value
  }
  return out
}

/** Copy the plain-object spine of `data` (the containers `withCleared` writes into); leaves are shared. */
function structuredCloneRecord(data: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(data))
    out[key] = isPlain(value) && !isAnyToken(value) && !isLocalized(value) ? structuredCloneRecord(value) : value
  return out
}

/** Collect what is wrong with the `t()` tokens in one record: used without localization, an unknown
 * locale code, nested inside another `t()`, or sitting somewhere that is not a `localized: true` field.
 * `schema` undefined skips the placement checks (the codes are still checked). */
export function localeIssues(
  where: string,
  data: Record<string, unknown>,
  schema: FlattenedField[] | undefined,
  ctx: { locales?: string[] | false; defaultLocale?: string; blocks?: Map<string, FlattenedBlock> },
): string[] {
  const { locales, defaultLocale, blocks } = ctx
  if (locales === undefined) return []
  const issues: string[] = []

  // `field`: a schema field, `null` when the schema is known and has no such field, `undefined` when the schema is unknown.
  const visit = (value: unknown, field: FlattenedField | null | undefined, path: string, inside: boolean): void => {
    if (!isLocalized(value)) {
      descend(value, field, path, inside)
      return
    }
    const at = `${where}.${path}`
    if (locales === false) {
      issues.push(`${at}: t() used, but the Payload config has no localization - add localization or pass a plain value.`)
    } else {
      const unknown = Object.keys(value.values).filter((code) => !locales.includes(code))
      if (unknown.length)
        issues.push(`${at}: t() has unknown locale(s) ${unknown.map((c) => `'${c}'`).join(', ')} - configured: ${locales.join(', ')}.`)
    }
    if (inside) issues.push(`${at}: t() nested inside another t() - only the outer field is localized, so give the inner one a plain value.`)
    else if (field === null) issues.push(`${at}: t() is not on a field of the schema.`)
    else if (field && !isLocalizedField(field)) {
      issues.push(`${at}: t() on '${field.name}', which is not localized - add localized: true to the field or pass a plain value.`)
    } else if (field && defaultLocale && isRequiredField(field) && !hasOwnDefault(field) && pick(value, defaultLocale) == null) {
      // The doc is written in the default locale first, and Payload would reject it there.
      issues.push(`${at}: t() on '${field.name}', which is required, has no value for the default locale '${defaultLocale}' - add one.`)
    }
    for (const [code, item] of Object.entries(value.values)) visit(item, field, `${path}[${code}]`, true)
  }

  const visitFields = (row: Record<string, unknown>, fields: FlattenedField[] | undefined, path: string, inside: boolean): void => {
    for (const [key, value] of Object.entries(row)) {
      const field = fields ? (fields.find((f) => f.name === key) ?? null) : undefined
      visit(value, field, path ? `${path}.${key}` : key, inside)
    }
  }

  const descend = (value: unknown, field: FlattenedField | null | undefined, path: string, inside: boolean): void => {
    if (field === null) return
    if (field === undefined) {
      if (Array.isArray(value)) for (const [index, item] of value.entries()) visit(item, undefined, `${path}.${index}`, inside)
      else if (isPlain(value) && !isAnyToken(value)) visitFields(value, undefined, path, inside)
      return
    }
    if (field.type === 'group' || field.type === 'tab') {
      if (isPlain(value)) visitFields(value, field.flattenedFields, path, inside)
      return
    }
    if (field.type === 'array' || field.type === 'blocks') {
      if (!Array.isArray(value)) return
      value.forEach((row, index) => {
        if (!isPlain(row)) return
        const fields = field.type === 'array' ? field.flattenedFields : blockFields(field, row.blockType, blocks)
        visitFields(row, fields, `${path}.${index}`, inside)
      })
      return
    }
    // A leaf field (text, json, richText, relationship…): a token below this point is inside the field's value.
    if (!(Array.isArray(value) || isPlain(value)) || !hasLocalized(value)) return
    if (inside)
      issues.push(`${where}.${path}: t() nested inside another t() - only the outer field is localized, so give the inner one a plain value.`)
    else issues.push(`${where}.${path}: t() inside the value of '${field.name}' (${field.type}) - wrap the whole field in t() instead.`)
  }

  visitFields(data, schema, '', false)
  return issues
}
