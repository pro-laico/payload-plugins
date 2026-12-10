export { default, fontsPlugin } from './plugin'

export { readFontsMarker } from './lib/marker'
export type { PayloadFontsMarker } from './types'

export type { FontFamilyConfig } from './types'
export { DEFAULT_FONT_FAMILIES } from './lib/families'

export type { EndpointAccess } from './_kit'
export type { Charset, FontsAccessOptions, FontsOptions, FontsPluginOptions } from './types'

export { extractFonts } from './extractFonts'
export type { ActiveFace, ActiveTypeface } from './types'
export { buildFontFaceCss, getActiveFontFaces } from './lib/activeFonts'

export type { ExportFamilyDiagnostics, ExportFontsResponse } from './types'
