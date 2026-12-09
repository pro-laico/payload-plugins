import { isRecord } from '../_kit'

/** Expire a cache tag from wherever the write happened.
 *
 * `updateTag` first: inside a Server Action it gives read-your-own-writes. Everywhere else it
 * throws, and `revalidateTag` with `{ expire: 0 }` takes over — immediate expiry rather than the
 * stale-while-revalidate a named profile gives, so the first render after an edit is already the
 * new image. (Next 15 has no second argument and no `updateTag`; its one-argument form already
 * expires immediately.)
 *
 * Both need a Next request scope. A CLI seed or script has none and no server cache to reach, so
 * that case is a silent no-op: the write itself succeeded. `next/cache` is imported lazily because
 * the hooks that call this also load under the Payload CLI. */
export const bustTag = async (tag: string): Promise<void> => {
  let mod: unknown
  try {
    mod = await import('next/cache')
  } catch {
    return
  }
  if (!isRecord(mod)) return
  try {
    if (typeof mod.updateTag === 'function') {
      mod.updateTag(tag)
      return
    }
  } catch {}
  try {
    if (typeof mod.revalidateTag === 'function') mod.revalidateTag(tag, { expire: 0 })
  } catch {}
}
