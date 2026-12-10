import type { VersionSource } from './versionSource'
import type { BuildUrlOptions } from './buildUrlOptions'

/** An image to build URLs for: its id, or a populated doc (which also supplies width and version). */
export type ImageResource = string | number | ({ id: string | number; width?: number | null } & VersionSource) | null | undefined

/** Options for `getImageUrl`. */
export interface GetImageUrlOptions extends BuildUrlOptions {
  /** Output width. Defaults to the doc's own width, else `1280`. */
  width?: number
  /** Prefix for the URL (default `NEXT_PUBLIC_SERVER_URL`); `''` for a relative URL. */
  baseUrl?: string
}
