import type { FlattenedBlock, FlattenedField } from 'payload'

import type { BuiltModel } from './model'

export interface ValidateArgs {
  model: BuiltModel
  collectionSlugs: Set<string>
  globalSlugs: Set<string>
  fileCollections: Set<string>
  fieldNames?: Map<string, Set<string>>
  /** The configured locale codes, or `false` when localization is off. Omit to skip the `t()` checks. */
  locales?: string[] | false
  /** The default locale: a `t()` on a required field has to carry it. */
  defaultLocale?: string
  /** Schema per collection slug / `global:<slug>`, so a `t()` can be checked against `localized: true`. */
  schemas?: Map<string, FlattenedField[]>
  /** `config.blocks` by slug, for `blockReferences` given as strings. */
  blocks?: Map<string, FlattenedBlock>
}
