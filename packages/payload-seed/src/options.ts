import type { ResolvedSeedOptions, SeedMode, SeedPluginOptions } from './types'

export const SEED_MODES: readonly SeedMode[] = ['update', 'reset']

export const isSeedMode = (value: unknown): value is SeedMode => value === 'update' || value === 'reset'

export function resolveOptions(options: SeedPluginOptions = {}): ResolvedSeedOptions {
  return {
    enabled: options.enabled ?? true,
    definitions: options.definitions,
    options: {
      mode: options.options?.mode ?? 'update',
      assetsDir: options.options?.assetsDir ?? 'assets',
      assetSubDirs: options.options?.assetSubDirs ?? {},
      access: { run: options.options?.access?.run },
    },
  }
}
