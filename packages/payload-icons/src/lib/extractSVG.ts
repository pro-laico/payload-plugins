/** Return the inner markup of an SVG string (everything between `<svg …>` and `</svg>`), for
 * inlining into your own `<svg>` element. Returns the input unchanged if it has no `<svg>` wrapper.
 *
 * @example
 * const svg = await getIconSvg(getPayload({ config }), 'arrow-right')
 * if (svg) return <svg {...extractSvgProps(svg)} className="size-6" dangerouslySetInnerHTML={{ __html: extractSvgContent(svg) }} />
 */
export const extractSvgContent = (svgString: string): string => svgString.match(/<svg[^>]*>([\s\S]*?)<\/svg>/i)?.[1] || svgString

const DROP_PROPS = /^(?:xmlns(?::.+)?|xml:.+|version|enable-background)$/i

const toReactProp = (key: string): string =>
  /^(?:data|aria)-/i.test(key) ? key : key.replace(/[-:]([a-z])/gi, (_, ch: string) => ch.toUpperCase())

/** Parse the root `<svg>` attributes of an SVG string (`viewBox`, `fill`, …) into React props,
 * camelCasing names (`stroke-width` → `strokeWidth`) and dropping `xmlns`, `xml:*`, `version`, and
 * `enable-background`. Spread it first so your own props win.
 *
 * @example
 * <svg {...extractSvgProps(svg)} className="size-6" dangerouslySetInnerHTML={{ __html: extractSvgContent(svg) }} />
 */
export const extractSvgProps = (svgString: string): Record<string, string> => {
  const match = svgString.match(/<svg([^>]*)>/i)
  if (!match?.[1]) return {}
  const props: Record<string, string> = {}
  for (const [, key, dq, sq] of match[1].matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
    if (key && !DROP_PROPS.test(key)) props[toReactProp(key)] = dq ?? sq ?? ''
  }
  return props
}
