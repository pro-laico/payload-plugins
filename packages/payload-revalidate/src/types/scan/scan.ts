export interface ScannedCall {
  helper: 'cacheDoc' | 'cacheIds' | 'cacheGlobal'
  slug: string
  list?: string
  label?: string
  getter?: string
  line: number
}

/** A `cacheDoc` / `cacheIds` / `cacheGlobal` call found by scanning your source, with its file. */
export interface ScannedGetter extends ScannedCall {
  file: string
}

export interface LiveScanOptions {
  roots?: string[]
  cwd?: string
}
