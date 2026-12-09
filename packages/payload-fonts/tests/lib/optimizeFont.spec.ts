import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it, vi } from 'vitest'

import { detectMetadata, isSubsetterLoadError, loadUnbundled, probeSubsetter, subsetToWoff2 } from '../../src/lib/optimizeFont'

describe('loadUnbundled', () => {
  it('uses the bundler-hidden import when it resolves, and never touches the visible one', async () => {
    const visible = vi.fn(async () => 'visible')
    await expect(loadUnbundled(async () => 'hidden', visible)).resolves.toBe('hidden')
    expect(visible).not.toHaveBeenCalled()
  })

  it('falls back to the visible import when the hidden one cannot resolve (pnpm isolated installs)', async () => {
    const hidden = vi.fn(async () => {
      throw new Error("Cannot find package 'subset-font' imported from /app/.next/server/chunks/x.js")
    })
    await expect(loadUnbundled(hidden, async () => 'visible')).resolves.toBe('visible')
    expect(hidden).toHaveBeenCalledOnce()
  })

  it("surfaces the visible import's error when neither resolves — that is the one the app can act on", async () => {
    const result = loadUnbundled(
      async () => {
        throw new Error('hidden failed')
      },
      async () => {
        throw new Error('ENOENT hb-subset.wasm')
      },
    )
    await expect(result).rejects.toThrow('ENOENT hb-subset.wasm')
  })
})

// A test runner resolves a bundler-hidden import and a plain one identically, so the behaviour that
// matters here can't be observed from a unit test (fonts-sandbox's `optimizer-in-server` test covers
// it in a real server). What CAN be pinned is that neither half gets "simplified" away: dropping the
// plain import breaks every in-server save under pnpm, dropping the hidden one lets a bundler
// rewrite the wasm path in an app without `serverExternalPackages`.
describe('optimizeFont source — both import forms stay', () => {
  const source = readFileSync(fileURLToPath(new URL('../../src/lib/optimizeFont.ts', import.meta.url)), 'utf8')
  const count = (re: RegExp): number => source.match(re)?.length ?? 0

  for (const specifier of ['fontkit', 'subset-font']) {
    it(`${specifier}: one bundler-hidden import and one plain import`, () => {
      expect(count(new RegExp(`import\\(/\\* turbopackIgnore: true \\*/ /\\* webpackIgnore: true \\*/ '${specifier}'\\)`, 'g'))).toBe(1)
      expect(count(new RegExp(`import\\('${specifier}'\\)`, 'g'))).toBe(1)
    })
  }
})

describe('the real libraries load through the loader', () => {
  it('fontkit loads: a non-font is reported as "no metadata", not as a load failure', async () => {
    await expect(detectMetadata(Buffer.from('not a font'))).resolves.toBeNull()
  })

  it('subset-font loads: a non-font fails inside the subsetter, which the boot probe does not flag', async () => {
    await expect(subsetToWoff2(Buffer.from('not a font'), 'a')).rejects.toThrow()
    await expect(probeSubsetter()).resolves.toBeNull()
  })
})

describe('isSubsetterLoadError', () => {
  it('recognises a bundled wasm path that no longer exists', () => {
    expect(isSubsetterLoadError(new Error("ENOENT: no such file or directory, open '/app/.next/server/chunks/hb-subset.wasm'"))).toBe(true)
  })

  it('recognises a package the server cannot resolve — the pnpm isolated-linker failure', () => {
    const err = new Error("Cannot find package 'subset-font' imported from /app/.next/server/chunks/[root-of-the-server]__1.js")
    expect(isSubsetterLoadError(err)).toBe(true)
  })

  it('does not mistake a corrupt font for a load failure', () => {
    expect(isSubsetterLoadError(new Error('Unknown font format'))).toBe(false)
  })
})
