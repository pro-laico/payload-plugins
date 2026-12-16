export { default, seedPlugin } from './plugin'
export type { SeedMode, SeedOptions, SeedPluginOptions } from './types'

export type { EndpointAccess } from './_kit'
export type { SeedAccessOptions } from './types'

// The typed view of `config.custom.payloadSeed` — resolve the configured paths from a script.
export { readSeedMarker } from './lib/marker'
export type { PayloadSeedMarker } from './types'

export { defineSeed } from './defineSeed'

export type { SeedRegistry } from './types'

export type { SeedTokens } from './types'
export type { FileToken, Localized, Ref, SeedLocale } from './types'
export { file, isFileToken, isLocalized, isRef, ref, t } from './refs'
export type { CollectionSeedData, GlobalSeedData, WithRefs } from './types'

export { seed } from './engine/run'
export type { SeedResult } from './types'

export type { AfterSeedListener } from './types'
export { registerAfterSeedListener } from './listeners'

export { SeedRunError, SeedValidationError } from './engine/validate'
