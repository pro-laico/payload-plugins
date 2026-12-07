import { describe, expect, it } from 'vitest'
import { isSubsetterLoadError } from '../../src/lib/optimizeFont'

const withCode = (message: string, code: string) => Object.assign(new Error(message), { code })

describe('isSubsetterLoadError', () => {
  it('flags a bundled wasm path that does not exist', () => {
    expect(isSubsetterLoadError(new Error("ENOENT: no such file or directory, open '/virtual/hb-subset.wasm'"))).toBe(true)
  })

  it("flags Node ESM's 'Cannot find package' (the app can't resolve the peer dependency)", () => {
    const err = withCode("Cannot find package 'subset-font' imported from /app/.next/server/chunks/x.js", 'ERR_MODULE_NOT_FOUND')
    expect(isSubsetterLoadError(err)).toBe(true)
  })

  it("flags CommonJS's 'Cannot find module'", () => {
    expect(isSubsetterLoadError(withCode("Cannot find module 'fontkit'", 'MODULE_NOT_FOUND'))).toBe(true)
  })

  it('does not flag a bad font file', () => {
    expect(isSubsetterLoadError(new Error('Unknown font format'))).toBe(false)
  })
})
