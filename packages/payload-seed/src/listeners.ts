import type { Payload, PayloadRequest } from 'payload'

import { isRecord } from './_kit'
import type { AfterSeedListener, SeedResult } from './types'

// A Symbol.for slot on globalThis is the decoupled cross-package channel (payload-revalidate
// registers here without importing us); Reflect reads/writes it without an untyped-global cast.
const AFTER_SEED_SLOT = Symbol.for('pro-laico.payload-seed.afterSeed')

/** Run a callback after every successful seed, with the `SeedResult` and the run's `payload`/`req`.
 * Listeners are keyed (registering the same `key` again replaces it) and stored on a global slot, so
 * a sibling plugin can hook in without importing the run. A listener that throws is logged as a
 * warning and never fails the seed.
 *
 * @example
 * registerAfterSeedListener('my-plugin', async (result, { payload }) => {
 *   payload.logger.info(`seeded ${result.collections.join(', ')}`)
 * })
 */
export const registerAfterSeedListener = (key: string, listener: AfterSeedListener): void => {
  const existing = Reflect.get(globalThis, AFTER_SEED_SLOT)
  const listeners = isRecord(existing) ? existing : {}
  listeners[key] = listener
  Reflect.set(globalThis, AFTER_SEED_SLOT, listeners)
}

export const afterSeedListeners = (): Record<string, unknown> => {
  const existing = Reflect.get(globalThis, AFTER_SEED_SLOT)
  return isRecord(existing) ? existing : {}
}

export const notifyAfterSeed = async (payload: Payload, req: PayloadRequest, result: SeedResult): Promise<void> => {
  for (const [key, listener] of Object.entries(afterSeedListeners())) {
    if (typeof listener !== 'function') continue
    try {
      await listener(result, { payload, req })
    } catch (err) {
      payload.logger.warn(`[payload-seed] afterSeed listener '${key}' failed: ${err instanceof Error ? err.message : String(err)}`)
    }
  }
}
