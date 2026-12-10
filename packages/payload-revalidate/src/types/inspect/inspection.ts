import type { ScannedGetter } from '../scan/scan'
import type { ReferenceGraph } from '../graph/referenceGraph'
import type { DependencyRule } from '../plugin/dependencyRule'
import type { ObservedRead, RevalidateEvent } from '../observe/observe'

/** One tracked collection's resolved settings, plus its top-level field names. */
export interface InspectedCollection {
  idField: string | false
  lists: Record<string, string[]>
  extraTags: string[]
  fields: string[]
}

/** The dependency map: what `getInspection()` / `buildStaticInspection()` return and
 * `GET /api/revalidate-map` serves. */
export interface RevalidateInspection {
  graph: ReferenceGraph
  prefix: string
  /** Whether live observation is on; `false` for a static inspection. */
  observing: boolean
  rules: DependencyRule[]
  /** Resolved settings for each tracked (not opted-out) collection, keyed by slug. */
  settings: Record<string, InspectedCollection>
  /** Cache-helper calls found by scanning source files (live inspection while observing only). */
  getters: ScannedGetter[]
  /** Cached reads observed in this process. */
  reads: ObservedRead[]
  /** Bust events recorded in this process. */
  events: RevalidateEvent[]
}
