import type { FlattenedBlock, FlattenedField, SanitizedConfig } from 'payload'

import { isRecord } from './_kit'
import { tokens } from './defineSeed'
import { localizedPaths } from './engine/locales'
import type { SeedDefinition, SeedLocalization } from './types'

export const SEED_PACKAGE = '@pro-laico/payload-seed'

const union = (values: string[]): string => (values.length ? values.map((v) => `'${v}'`).join(' | ') : 'never')

/** What the registry records about a config's localization: its default locale, and for every seeded
 * collection and global the fields a `t()` may sit on. Without localization that is no field at all. */
export function seedLocalization(config: SanitizedConfig, definitions: SeedDefinition[]): SeedLocalization {
  const blocks = new Map<string, FlattenedBlock>((config.blocks ?? []).map((block) => [block.slug, block]))
  const paths = (kind: SeedDefinition['kind'], scopes: { slug: string; flattenedFields: FlattenedField[] }[]): Record<string, string[]> => {
    const out: Record<string, string[]> = {}
    for (const def of definitions) {
      const fields = def.kind === kind ? scopes.find((scope) => scope.slug === def.slug)?.flattenedFields : undefined
      if (fields) out[def.slug] = config.localization ? localizedPaths(fields, blocks) : []
    }
    return out
  }
  return {
    defaultLocale: config.localization ? config.localization.defaultLocale : undefined,
    collections: paths('collection', config.collections),
    globals: paths('global', config.globals),
  }
}

/** The `SeedRegistry` augmentation appended to `payload-types.ts`: every seeded `_key` per collection,
 * the seeded global slugs, and - given the config's `localization` - its default locale and the
 * localized fields of each seeded collection and global. */
export function buildSeedRegistry(definitions: SeedDefinition[], packageName: string = SEED_PACKAGE, localization?: SeedLocalization): string {
  const collections: Record<string, Set<string>> = {}
  const globals = new Set<string>()

  for (const def of definitions) {
    if (def.kind === 'global') globals.add(def.slug)
    else if (def.kind === 'collection') {
      collections[def.slug] ??= new Set()
      const set = collections[def.slug]
      for (const rec of def.build(tokens)) if (isRecord(rec) && typeof rec._key === 'string') set?.add(rec._key)
    }
  }

  const lines = [`declare module '${packageName}' {`, '  interface SeedRegistry {', '    collections: {']
  for (const slug of Object.keys(collections).sort()) lines.push(`      '${slug}': ${union([...(collections[slug] ?? [])].sort())}`)
  lines.push('    }', `    globals: ${union([...globals].sort())}`)
  if (localization) {
    const scope = (paths: Record<string, string[]>): string[] =>
      Object.keys(paths)
        .sort()
        .map((slug) => `        '${slug}': ${paths[slug]?.length ? paths[slug].join(' | ') : 'never'}`)
    if (localization.defaultLocale) lines.push(`    defaultLocale: '${localization.defaultLocale}'`)
    lines.push('    localized: {', '      collections: {', ...scope(localization.collections), '      }')
    lines.push('      globals: {', ...scope(localization.globals), '      }', '    }')
  }
  lines.push('  }', '}')
  return lines.join('\n')
}
