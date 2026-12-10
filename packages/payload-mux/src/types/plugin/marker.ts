import type { MuxVideoPluginOptions } from './options'

/** What the plugin stores on `config.custom.payloadMux`; read it with `readMuxMarker`. */
export interface PayloadMuxMarker {
  /** The options `muxPlugin` was called with, as passed (defaults not applied). */
  options: MuxVideoPluginOptions
  /** The slug the video collection was registered under (`'mux-video'` unless renamed). */
  muxVideoSlug: string
  /** Direct-upload endpoint path, relative to Payload's API route. */
  uploadPath: string
  /** Mux webhook endpoint path, relative to Payload's API route. */
  webhookPath: string
  /** Encoding-status refresh endpoint path, relative to Payload's API route. */
  refreshPath: string
}
