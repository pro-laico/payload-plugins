import type { MuxSource } from './source'
import type { MuxVideoNewAssetSettings } from '../settings/uploadSettings'

export interface IngestMuxAssetOptions {
  newAssetSettings?: MuxVideoNewAssetSettings
  playbackPolicy?: 'public' | 'signed'
  corsOrigin?: string
}

/** Options for `ingestMuxVideo`. */
export interface IngestMuxVideoOptions {
  /** A local file path or an `http(s)` URL to upload to Mux. */
  source: MuxSource
  /** The video doc's title. */
  title: string
  /** Override the plugin's `options.playbackPolicy` for this one video. */
  playbackPolicy?: 'public' | 'signed'
  /** Poster frame, in seconds into the video. Default: the first frame. */
  posterTimestamp?: number
  /** Target collection. Default: the slug on the plugin's marker, so a renamed collection needs
   * this only when `payload` was built without the plugin. */
  collection?: string
}
