import type { Payload, PayloadRequest } from 'payload'

import { isRecord } from '../_kit'

export function deepestReason(err: unknown, fallback?: string): string {
  let deepest = err instanceof Error ? err : undefined
  while (deepest?.cause instanceof Error) deepest = deepest.cause
  let msg = deepest?.message ?? fallback ?? String(err)
  const data = isRecord(deepest) && isRecord(deepest.data) ? deepest.data : undefined
  const errors = data && Array.isArray(data.errors) ? data.errors : undefined
  if (errors?.length) {
    const fields = errors
      .map((e) => {
        const r = isRecord(e) ? e : {}
        const path = typeof r.path === 'string' ? r.path : typeof r.field === 'string' ? r.field : '?'
        return `${path}: ${typeof r.message === 'string' ? r.message : '?'}`
      })
      .join('; ')
    msg = `${msg} — ${fields}`
  }
  return msg.replace(/\s+/g, ' ').slice(0, 300)
}

async function describeFailedDoc(
  payload: Payload,
  req: PayloadRequest,
  slug: string,
  useAsTitle: string | undefined,
  id: string | number,
): Promise<string> {
  try {
    const doc = await payload.findByID({ collection: slug, id, req, depth: 0 })
    const label = [useAsTitle ? doc[useAsTitle] : undefined, doc.title, doc.name, doc.slug, doc.filename].find(
      (v): v is string => typeof v === 'string' && v.trim().length > 0,
    )
    if (label) return `"${label}" [${id}]`
  } catch {}
  return `[${id}]`
}

/** Empty one collection for a `'reset'` run. Upload collections and collections with delete hooks go
 * through `payload.delete` so those hooks fire (stored files, external assets); the rest are wiped directly. */
export async function clearCollection(payload: Payload, req: PayloadRequest, collection: string): Promise<void> {
  const config = payload.collections[collection]?.config
  if (!config) return
  payload.logger.info(`[payload-seed] clearing ${collection}`)
  const withHooks = Boolean(config.upload || config.hooks?.beforeDelete?.length || config.hooks?.afterDelete?.length)
  if (withHooks) {
    const result = await payload.delete({
      collection,
      where: { id: { exists: true } },
      req,
      context: { disableRevalidate: true },
      disableTransaction: true,
    })
    const failed: Array<{ label: string; reason: string }> = []
    for (const e of result?.errors ?? []) {
      if (e.id == null) continue
      try {
        await payload.delete({
          collection,
          id: e.id,
          req,
          context: { disableRevalidate: true },
          disableTransaction: true,
        })
      } catch (err) {
        const reason = deepestReason(err, e.message)
        const label = await describeFailedDoc(payload, req, collection, config.admin?.useAsTitle, e.id)
        failed.push({ label, reason })
      }
    }
    if (failed.length) {
      const detail = failed.map((f) => `${f.label}: ${f.reason}`).join(' | ')
      payload.logger.warn(
        `[payload-seed] could not clear ${failed.length} doc(s) in '${collection}' — these STALE docs now sit beside the fresh seed; re-run the seed or delete them in the admin. Reasons: ${detail}`,
      )
    }
  } else {
    await payload.db.deleteMany({ collection, req, where: {} })
  }
  if (config.versions) await payload.db.deleteVersions({ collection, req, where: {} })
}
