import type { DeferredField } from '../graph/graph'

/** What a seed run returns (and `POST /api/seed` sends back alongside `success: true`). */
export interface SeedResult {
  /** Docs created per collection slug. */
  created: Record<string, number>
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
