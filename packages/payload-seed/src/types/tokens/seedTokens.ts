import type { file, ref, t } from '../../refs'

/** The `{ ref, file, t }` tokens a `defineSeed` builder receives — use it to type a helper that builds
 * seed fragments across files. */
export interface SeedTokens {
  ref: typeof ref
  file: typeof file
  t: typeof t
}
