import type { CollectionSlug, GlobalSlug } from 'payload'

import { file, ref, t } from './refs'
import type { DefinitionFor, ExactFor, SeedDisabledMarker, SeedTokens, ShapeFor } from './types'

const tokens = { ref, file, t }

/** Declare the seed data for one collection or global; the slug decides which. A collection builder
 * returns an array of records (each with a unique `_key`, plus `_file` for upload collections); a global
 * builder returns one data object. Records are typed against your generated Payload types, with
 * relationship fields widened to accept `ref()` tokens and every field widened to accept a `t()` token
 * (one value per locale, for `localized: true` fields). Pass the result to `seedPlugin({ definitions })`.
 *
 * `opts.disabled` skips the definition at seed time without unregistering it (a string becomes the
 * warning's reason), so the generated ref types stay stable.
 *
 * @example
 * // src/collections/Services/seed.ts
 * export default defineSeed('services', ({ ref }) => [
 *   { _key: 'consulting', title: 'Consulting', slug: 'consulting', image: ref('media', 'serviceA') },
 * ])
 */
export function defineSeed<TSlug extends CollectionSlug | GlobalSlug, const T extends ShapeFor<TSlug>>(
  slug: TSlug,
  build: (tokens: SeedTokens) => ExactFor<T, ShapeFor<TSlug>>,
  opts?: { disabled?: SeedDisabledMarker },
): DefinitionFor<TSlug> {
  let built: unknown
  try {
    built = build(tokens)
  } catch (e) {
    throw new Error(`[payload-seed] defineSeed('${slug}'): builder threw during classification: ${e instanceof Error ? e.message : String(e)}`)
  }
  const kind = Array.isArray(built) ? 'collection' : 'global'
  //EXCUSE: DefinitionFor<TSlug> is a deferred conditional type (collection-vs-global on the generic TSlug); TS can't verify a runtime-built object matches it, so the return needs a bridge cast
  return { kind, slug, build, ...(opts?.disabled !== undefined ? { disabled: opts.disabled } : {}) } as unknown as DefinitionFor<TSlug>
}

export { tokens }
