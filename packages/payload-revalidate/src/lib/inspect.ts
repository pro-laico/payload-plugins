import type { RevalidateInspection } from '../types'

// Cross-package read channel — payload-dev-tools reads this Symbol.for slot without importing us;
// Reflect reads/writes globalThis by symbol without an untyped-global cast.
const INSPECT_SLOT = Symbol.for('pro-laico.payload-revalidate.inspect')

export const stashInspect = (fn: () => RevalidateInspection): void => {
  Reflect.set(globalThis, INSPECT_SLOT, fn)
}

/** The live dependency map for this process — reference graph, resolved settings, observed reads
 * and bust events — or `null` when the plugin isn't active. Same data `GET /api/revalidate-map`
 * serves; reads/events are only recorded while `observe` is on.
 *
 * @example
 * const inspection = getInspection()
 * if (inspection) console.log(renderRevalidateMap(inspection))
 */
export const getInspection = (): RevalidateInspection | null => {
  const fn = Reflect.get(globalThis, INSPECT_SLOT)
  return typeof fn === 'function' ? fn() : null
}
