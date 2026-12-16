import type { SeedMode } from '../plugin/mode'
import type { DeferredField } from '../graph/graph'

/** What a seed run returns (and `POST /api/seed` sends back alongside `success: true`). */
export interface SeedResult {
  /** The mode this run used. */
  mode: SeedMode
  /** Docs created per collection slug - new records, and docs replaced because their source file (or custom id) changed. */
  created: Record<string, number>
  /** Docs that had changed fields written in place, per collection slug (always empty in `'reset'` mode). */
  updated: Record<string, number>
  /** Docs left alone per collection slug because their record, file and refs were unchanged. */
  unchanged: Record<string, number>
  /** Seeded docs deleted per collection slug because their record was removed from its definition. */
  deleted: Record<string, number>
  /** What this run actually wrote — the slugs an after-seed listener needs to invalidate. */
  changed: { collections: string[]; globals: string[] }
  /** Slugs of the collections seeded this run. */
  collections: string[]
  /** Slugs of the globals seeded this run. */
  globals: string[]
  /** Dependency-sorted create order, e.g. `['media:serviceA', 'services:consulting', 'posts:launch']`. */
  order: string[]
  /** Fields created `null` to break a ref cycle, then set in a second pass. */
  deferred: DeferredField[]
  /** Definitions skipped this run (their own `disabled`, or a collection's `custom.seedDisabled`). */
  skipped: SkippedDefinition[]
}

/** A definition the run skipped, and why. */
export interface SkippedDefinition {
  slug: string
  reason: string
}
