/** How a seed run treats what is already in the database.
 *
 * - `'update'` — create new records, update changed ones in place, skip unchanged ones (no upload, no
 *   write), and delete seeded docs whose record was removed. Docs the seed never created are untouched.
 * - `'reset'` — clear every seeded collection (and queued Payload Jobs), then recreate everything. */
export type SeedMode = 'update' | 'reset'
