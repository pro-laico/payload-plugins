import { bust } from '../bust'
import { isRecord } from '../../_kit'
import type { Bust, SeedFlushState, SeedResultLike } from '../../types'

const AFTER_SEED_SLOT = Symbol.for('pro-laico.payload-seed.afterSeed')

export const seedBusts = (state: SeedFlushState, result: SeedResultLike): Bust[] => {
  const { tags, lists, extraTags, rules } = state
  // `changed` narrows the flush to what the run wrote; an older payload-seed reports only what it seeded.
  const slugs = new Set<string>(
    result.changed ? (result.changed.collections ?? []) : [...Object.keys(result.created ?? {}), ...(result.collections ?? [])],
  )
  const globals = result.changed ? (result.changed.globals ?? []) : (result.globals ?? [])
  const busts: Bust[] = []
  for (const slug of slugs) {
    for (const scope of [undefined, ...(lists[slug] ?? [])]) {
      busts.push({ tag: tags.list(slug, { scope }), reason: 'list' }, { tag: tags.list(slug, { scope, draft: true }), reason: 'list' })
    }
    for (const tag of extraTags[slug] ?? []) busts.push({ tag, reason: 'extra' })
    for (const rule of rules) if (rule.on === slug) busts.push(...rule.bust.map((tag) => ({ tag, reason: 'rule' as const })))
  }
  for (const slug of globals) {
    busts.push({ tag: tags.global(slug), reason: 'global' }, { tag: tags.global(slug, { draft: true }), reason: 'global' })
  }
  if (busts.length) busts.push({ tag: tags.all(), reason: 'all' })
  return busts
}

export const registerSeedListener = (state: SeedFlushState): void => {
  // Registers into payload-seed's Symbol.for afterSeed slot without importing it (decoupled cross-package channel).
  const existing = Reflect.get(globalThis, AFTER_SEED_SLOT)
  const listeners = isRecord(existing) ? existing : {}
  listeners['pro-laico/payload-revalidate'] = async (result: SeedResultLike): Promise<void> => {
    await bust(seedBusts(state, result), { slug: 'seed', operation: 'seed', lane: 'published' }, 'seed', state.observe)
  }
  Reflect.set(globalThis, AFTER_SEED_SLOT, listeners)
}
