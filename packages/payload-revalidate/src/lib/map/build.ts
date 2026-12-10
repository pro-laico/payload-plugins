import type { CollectionConfig, GlobalConfig } from 'payload'

import { topLevelFieldNames } from '../fields'
import { buildReferenceGraph } from '../graph/referenceGraph'
import { isRevalidateMarker } from '../marker'
import { resolveCollectionSettings, resolveOptions } from '../../options'
import type { RevalidateInspection, RevalidatePluginOptions } from '../../types'

/** A config to build the static map from — a sanitized Payload config, or a hand-built subset. */
export interface MapConfigSource {
  collections?: CollectionConfig[]
  globals?: GlobalConfig[]
  blocks?: Parameters<typeof buildReferenceGraph>[0]['blocks']
  custom?: Record<string, unknown>
}

/** Build the static dependency map from config alone — no running site, so `reads`, `events` and
 * `getters` are empty. Uses the plugin options from the config's marker unless `optionsOverride` is
 * given. This is what `payload revalidate-map` runs; use it for custom CI checks.
 *
 * @example
 * const inspection = buildStaticInspection(await config)
 * console.log(renderRevalidateMap(inspection))
 */
export function buildStaticInspection(config: MapConfigSource, optionsOverride?: RevalidatePluginOptions): RevalidateInspection {
  const rawMarker = config.custom?.payloadRevalidate
  const marker = isRevalidateMarker(rawMarker) ? rawMarker : undefined
  const resolved = resolveOptions(optionsOverride ?? marker?.options ?? {})

  const collections = (config.collections ?? []).filter((c) => !c.slug.startsWith('payload-'))
  const built = buildReferenceGraph({ collections, globals: config.globals, blocks: config.blocks })
  const known = new Set<string>([...built.collections, ...built.globals, '*'])
  const graph = { ...built, edges: built.edges.filter((e) => known.has(e.from) && known.has(e.to)) }

  const settings: RevalidateInspection['settings'] = {}
  for (const collection of collections) {
    const s = resolveCollectionSettings(collection, resolved)
    if (s) settings[collection.slug] = { ...s, fields: topLevelFieldNames(collection.fields) }
  }

  return {
    graph,
    prefix: resolved.options.prefix,
    observing: false,
    rules: resolved.options.rules,
    settings,
    getters: [],
    reads: [],
    events: [],
  }
}
