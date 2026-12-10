import type { FontDefinitions } from './types'

/** Joins the `next/font/local` variable classes from the generated `definition` module (written by
 * `payload fonts:download`) into one className for `<html>`, which defines the `--font-set*` CSS
 * variables. Returns `undefined` when the definition is empty (no fonts chosen, or a failed download).
 *
 * @example
 * import definitionFonts from '@/app/definition'
 * import { extractFonts } from '@pro-laico/payload-fonts'
 *
 * <html lang="en" className={extractFonts(definitionFonts)}>
 */
export function extractFonts(definitionFonts: FontDefinitions): string | undefined {
  const variables = Object.values(definitionFonts)
    .map((font) => font?.variable)
    .filter(Boolean)
    .join(' ')
  return variables || undefined
}
