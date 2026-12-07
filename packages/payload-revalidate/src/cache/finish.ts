import { createOnce } from '../lib/once'
import { recordRead } from '../lib/observe/registry'
import type { FinishInput, IndexSource } from '../types'
import { collectDepTags, indexSchema } from '../lib/walk/collectTags'

const dev = (): boolean => process.env.NODE_ENV === 'development'

const warnedOnce = createOnce()
export const warnOnce = (key: string, message: string): void => {
  if (dev() && warnedOnce(key)) console.warn(`[payload-revalidate] ${message}`)
}

const alertedOnce = createOnce()
export const alertOnce = (key: string, message: string, cause?: unknown): void => {
  if (alertedOnce(key)) console.error(`[payload-revalidate] ${message}`, cause instanceof Error ? cause.message : (cause ?? ''))
}

const NEXT_MAX_TAGS = 128

export const applyCacheTags = async (allTags: string[]): Promise<void> => {
  if (allTags.length === 0) return
  try {
    const { cacheTag } = await import('next/cache.js')
    cacheTag(...allTags)
  } catch (err) {
    alertOnce(
      'cacheTag-failed',
      "cacheTag failed — this entry (and likely every entry) is materializing UNTAGGED and can never be revalidated. Are the cache helpers running inside a 'use cache' function, with cacheComponents enabled?",
      err,
    )
  }
}

export const withDraftVariants = (base: string[], draft: boolean | undefined, allTag: string): string[] => {
  if (!draft) return base
  return [...base, ...base.filter((tag) => tag !== allTag).map((tag) => `${tag}:draft`)]
}

export const finish = async ({
  payload,
  tags,
  observe,
  advise,
  kind,
  collection,
  global,
  as,
  staticTags,
  value,
  slug,
  options,
}: FinishInput): Promise<void> => {
  const indexSource: IndexSource = {
    collections: payload.config.collections,
    globals: payload.config.globals,
    blocks: payload.config.blocks,
    localization: payload.config.localization,
  }
  const index = options.walk === false || value == null ? null : indexSchema(indexSource)
  const entity = index ? (kind === 'global' ? index.global(slug) : index.collection(slug)) : undefined
  const walked: ReturnType<typeof collectDepTags> =
    index && entity
      ? collectDepTags(value, entity.fields, index, options.walk === false ? undefined : options.walk, tags)
      : { tags: [], embeds: [], capped: false }

  const name = options.label ?? `${kind}:${slug}${as !== undefined ? `:${as}` : ''}`
  if (walked.capped && advise)
    warnOnce(`cap:${name}`, `${name}: bake-in walk hit maxTags — this entry may under-tag (raise walk.maxTags or narrow the read).`)
  if (walked.embeds.length && advise)
    warnOnce(
      `baked:${name}`,
      `${name} bakes in ${walked.embeds.length} populated doc(s): ${walked.embeds.map((e) => `${e.via} → ${e.tag}`).join(', ')} — fetch shallow (depth: 0) and render references through id-keyed cacheDoc getters for surgical busts.`,
    )

  const statics = withDraftVariants([...staticTags, ...(options.tags ?? [])], options.draft, tags.all())
  const deps = withDraftVariants(walked.tags, options.draft, tags.all())

  const ordered = [...new Set([...statics, ...deps])]
  const trimmed = ordered.length > NEXT_MAX_TAGS
  const applied = trimmed ? ordered.slice(0, NEXT_MAX_TAGS) : ordered
  if (trimmed)
    alertOnce(
      `overflow:${name}`,
      `${name} computed ${ordered.length} tags — Next's limit is ${NEXT_MAX_TAGS}/entry; ${ordered.length - NEXT_MAX_TAGS} dependency tag(s) were dropped and those embedded docs will NOT refresh this entry. Fetch shallower (depth: 0) or lower walk.maxTags${options.draft ? ' (draft reads double every dep tag)' : ''}.`,
    )

  recordRead(observe, {
    kind,
    collection,
    global,
    as,
    draft: options.draft ?? false,
    label: options.label,
    staticTags: statics,
    depTags: deps,
    bakedIn: walked.embeds,
    capped: walked.capped || trimmed,
  })
  await applyCacheTags(applied)
}
