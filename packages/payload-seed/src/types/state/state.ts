/** What the engine remembers about a seeded source file, so an unchanged file is never re-uploaded. */
export interface FileFingerprint {
  /** Size in bytes. */
  size: number
  /** Last-modified time, whole milliseconds. Matching `size` + `mtimeMs` skips hashing the bytes. */
  mtimeMs: number
  /** sha256 of the file's bytes. */
  sha: string
  /** sha256 of the `file()` token (name + options) — a renamed file or changed ingest options count as a change. */
  token: string
}

/** One row of the seed-state collection: which doc a seed record became, and what it looked like. */
export interface SeedStateRow {
  /** The state row's own id. */
  rowId: string | number
  /** Collection slug, or `global:<slug>`. */
  scope: string
  /** The record's `_key` (empty for a global). */
  key: string
  /** The seeded doc's id, as a string (empty for a global). */
  docId: string
  /** sha256 of the built record's data, tokens unresolved. */
  hash: string
  /** The field paths last written (top-level names, and `group.child` for what sits in a group), each
   * with a short hash of the value the record gave it - an in-place update writes only the paths that differ. */
  fields: Record<string, string>
  /** The extra (non-default) locales last written. */
  locales: string[]
  file?: FileFingerprint
}

export interface FingerprintResult {
  fingerprint: FileFingerprint
  /** The bytes or the token differ from the previous fingerprint (always true without one). */
  changed: boolean
  /** Only the mtime moved — the stored fingerprint is worth refreshing, the upload is not. */
  touched: boolean
}

/** What the last run wrote for a doc that is now updated in place. */
export interface PreviousWrite {
  /** The extra locales it wrote - visited again, to empty what the seed dropped. */
  locales: string[]
  /** The field paths it wrote that the record no longer sets. */
  removed: string[]
}
