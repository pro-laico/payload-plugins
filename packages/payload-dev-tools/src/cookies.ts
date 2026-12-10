import type { ChromeSlot } from './types'

/** Cookie holding the staged test version for `/dev/tests/<key>`, as `encodeURIComponent('<testKey>:<versionId>')`. */
export const STAGE_COOKIE = 'pdt-stage'

/** Cookie holding the toolbar's region override (a region `code`, e.g. `'DE'`), read by `resolveDevRegion`. */
export const REGION_COOKIE = 'pdt-region'

export const CHROME_COOKIES: Record<ChromeSlot, string> = { header: 'pdt-chrome-header', footer: 'pdt-chrome-footer' }
