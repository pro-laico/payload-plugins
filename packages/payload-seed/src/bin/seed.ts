import { getPayload, type SanitizedConfig } from 'payload'

import { seed } from '../engine/run'
import { readSeedMarker } from '../lib/marker'
import { isSeedMode, SEED_MODES } from '../options'
import type { SeedPluginOptions } from '../types'
import { SEED_DISABLED_MESSAGE, seedingEnabled } from '../guard'
import { SeedRunError, SeedValidationError } from '../engine/validate'

/** `--mode reset` or `--mode=reset`; `undefined` when the flag is absent, `null` when it has no value. */
const modeFlag = (argv: string[]): string | null | undefined => {
  const inline = argv.find((arg) => arg.startsWith('--mode='))
  if (inline) return inline.slice('--mode='.length) || null
  const index = argv.indexOf('--mode')
  return index === -1 ? undefined : (argv[index + 1] ?? null)
}

export const script = async (config: SanitizedConfig): Promise<void> => {
  if (!seedingEnabled()) {
    console.error(SEED_DISABLED_MESSAGE)
    process.exitCode = 1
    return
  }
  const requested = modeFlag(process.argv.slice(2))
  if (requested !== undefined && !isSeedMode(requested)) {
    console.error(`[payload-seed] --mode must be one of: ${SEED_MODES.join(', ')} (got '${requested ?? ''}').`)
    process.exitCode = 1
    return
  }
  const options: SeedPluginOptions = readSeedMarker(config)?.options ?? {}
  const payload = await getPayload({ config })
  let failed = false
  try {
    // The engine logs the outcome itself (`seed complete (update): 0 created, 1 updated, …`).
    await seed({ payload, options, mode: requested })
  } catch (err) {
    // The engine's own errors already read as a story — print that, not a stack trace.
    if (!(err instanceof SeedValidationError) && !(err instanceof SeedRunError)) throw err
    payload.logger.error(err.message)
    failed = true
  } finally {
    await payload.db.destroy?.()
  }
  process.exit(failed ? 1 : 0)
}
