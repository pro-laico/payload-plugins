import type { DevRegion } from '../region'
import type { EnvSnapshot } from './env'

/** One collection's doc count in the snapshot; `count` is `null` if counting failed. */
export type CollectionCount = { slug: string; count: number | null }

/** The snapshot's payload-mux panel: video totals and whether Mux credentials are set. */
export type MuxSnapshot = { slug: string; credentialed: boolean; total: number | null; ready: number | null }

/** The snapshot's payload-seed panel: whether seeding is enabled, its definitions, and per-slug doc counts. */
export type SeedSnapshot = {
  enabled: boolean
  endpoint: string
  definitions: { slug: string; kind: 'collection' | 'global'; disabled?: string }[]
  counts: Record<string, number>
  totalDocs: number
  seeded: boolean
}

/** The snapshot's payload-icons panel: icon count, the active set, and icons requested but missing. */
export type IconsSnapshot = {
  iconSlug: string
  iconSetSlug: string | null
  iconCount: number | null
  activeSet: string | null
  misses: { name: string; count: number; lastRequestedAt: string | null }[]
}

/** The snapshot's payload-fonts panel: family slots and which font fills each. */
export type FontsSnapshot = {
  fontSlug: string
  fontSetSlug: string | null
  fontOptimizedSlug: string | null
  familyKeys: string[]
  slots: Record<string, string | null>
  fontCount: number | null
  exportPath: string
}

/** The snapshot's payload-images panel: source/variant collections, counts, and the serving base path. */
export type ImagesSnapshot = {
  sourceSlug: string
  variantSlug: string | null
  basePath: string
  sourceCount: number | null
  variantCount: number | null
}

export type RevalidateSnapshot = {
  endpointPath: string | null
  prefix: string
  observing: boolean
  edges: number
  reads: number
  events: number
}

/** The `GET /api/dev` response: environment, installed plugins, and per-collection counts. Each plugin
 * panel (`seed`, `images`, `icons`, `fonts`, `mux`, `revalidate`) is `null` when that plugin isn't installed. */
export type DevSnapshot = {
  generatedAt: string
  env: EnvSnapshot
  adminRoute: string
  devRoute: string
  regions: DevRegion[]
  plugins: { seed: boolean; images: boolean; icons: boolean; fonts: boolean; mux: boolean; revalidate: boolean }
  seed: SeedSnapshot | null
  images: ImagesSnapshot | null
  icons: IconsSnapshot | null
  fonts: FontsSnapshot | null
  mux: MuxSnapshot | null
  revalidate: RevalidateSnapshot | null
  collections: CollectionCount[]
  globals: string[]
}
