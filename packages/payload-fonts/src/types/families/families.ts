export type FontFamily = string

/** One font slot in `options.families` (and the `<PreviewFonts families>` prop). */
export interface FontFamilyConfig {
  /** Family id. Becomes a `family` option, a `fontSet` slot, and (capitalised) the generated
   * `font<Key>` export and `--font-set<Key>` CSS variable. */
  key: string
  /** Admin label for the family option and `fontSet` slot. Default: the capitalised key. */
  label?: string
  /** CSS fallback stack appended after the served family in its variable. Default
   * `'ui-sans-serif, system-ui, sans-serif'`. */
  fallback?: string
}

export interface ResolvedFontFamily {
  key: string
  label: string
  fallback: string
}
