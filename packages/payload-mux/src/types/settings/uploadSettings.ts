import type Mux from '@mux/mux-node'

type AssetOptions = Mux.Video.Assets.AssetOptions

/** Mux's `new_asset_settings` for a created asset, with `playback_policy` narrowed to `'public' | 'signed'`. */
export type MuxVideoNewAssetSettings = AssetOptions & {
  playback_policy?: Array<'public' | 'signed'>
}

/** Settings applied to every direct upload (`options.uploadSettings`). */
export interface MuxVideoUploadSettings {
  /** CORS origin for the direct-upload URL — usually your site. Default: `NEXT_PUBLIC_SERVER_URL`, else `'*'`. */
  cors_origin?: string
  /** Extra `new_asset_settings` forwarded to Mux. An explicit `playback_policy` here beats the top-level `playbackPolicy`. */
  new_asset_settings?: MuxVideoNewAssetSettings
}
