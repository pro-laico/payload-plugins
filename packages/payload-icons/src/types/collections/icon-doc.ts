/** A document in the `icon` upload collection. */
export interface IconDoc {
  id: string | number
  filename?: string | null
  /** The optimized, sanitized SVG markup that `<Icon>` and `getIconSvg` render. */
  svgString?: string | null
  optimized?: string | null
}
