/** Signed playback URL settings (`options.signedUrlOptions`), used under a signed policy. */
export interface MuxVideoSignedUrlOptions {
  /** How long a signed playback / poster / gif URL stays valid. Default `'1d'`. */
  expiration?: string
}
