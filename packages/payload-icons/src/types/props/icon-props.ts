import type React from 'react'

/** Props for the `<Icon>` component built by `createIcon`. Any other SVG attribute (`className`,
 * `style`, `width`, `aria-*`, …) is spread onto the rendered `<svg>` and wins over the source SVG's own. */
export interface IconProps extends React.SVGAttributes<SVGSVGElement> {
  /** The icon to render, matched against the `name` of a row in the active icon set's Icons array
   * (names are kebab-cased on save). */
  name: string
  /** SVG markup to render when `name` isn't in the active set. Default: a small built-in warning glyph. */
  fallback?: string
  /** Read the draft lane instead of the published one. Default `false`. Pass
   * `(await draftMode()).isEnabled` from a preview route; leaving it alone keeps the page
   * prerenderable, since nothing here touches a request API. */
  draft?: boolean
}
