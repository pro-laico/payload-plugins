import { mkdtemp, rm, utimes, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { file, ref, t } from '../../src/refs'
import { fingerprintFile, hashRecord, stableStringify, stateId } from '../../src/engine/state'

describe('stableStringify / hashRecord', () => {
  it('ignores key order and undefined values', () => {
    expect(stableStringify({ b: 1, a: { d: 2, c: undefined } })).toBe(stableStringify({ a: { d: 2 }, b: 1 }))
    expect(hashRecord({ title: 'x', slug: 'y' })).toBe(hashRecord({ slug: 'y', title: 'x' }))
  })

  it('keeps array order', () => {
    expect(hashRecord({ tags: ['a', 'b'] })).not.toBe(hashRecord({ tags: ['b', 'a'] }))
  })

  it('hashes a ref by collection and key, never by id', () => {
    const one = hashRecord({ image: ref('media', 'hero') })
    expect(one).toBe(hashRecord({ image: ref('media', 'hero') }))
    expect(one).not.toBe(hashRecord({ image: ref('media', 'other') }))
  })

  it('changes when any locale value changes', () => {
    expect(hashRecord({ title: t({ en: 'a', es: 'b' }) })).not.toBe(hashRecord({ title: t({ en: 'a', es: 'c' }) }))
  })

  it('serializes dates', () => {
    expect(stableStringify({ at: new Date('2026-01-01T00:00:00Z') })).toBe('{"at":"2026-01-01T00:00:00.000Z"}')
  })
})

describe('stateId', () => {
  it('keeps scope and key apart', () => {
    expect(stateId('a', 'b:c')).not.toBe(stateId('a:b', 'c'))
  })
})

describe('fingerprintFile', () => {
  let dir: string
  let path: string
  const token = file('hero.jpg')

  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), 'seed-state-'))
    path = join(dir, 'hero.jpg')
    await writeFile(path, 'first')
  })

  afterAll(async () => {
    await rm(dir, { recursive: true, force: true })
  })

  it('reports a file with no previous fingerprint as changed', async () => {
    const result = await fingerprintFile(path, token)
    expect(result.changed).toBe(true)
    expect(result.fingerprint.size).toBe(5)
    expect(result.fingerprint.sha).toMatch(/^[0-9a-f]{64}$/)
  })

  it('trusts matching size + mtime without reading the file', async () => {
    const { fingerprint } = await fingerprintFile(path, token)
    // A deliberately wrong sha proves the bytes were not hashed again.
    const result = await fingerprintFile(path, token, { ...fingerprint, sha: 'stale' })
    expect(result).toMatchObject({ changed: false, touched: false })
    expect(result.fingerprint.sha).toBe('stale')
  })

  it('reads an mtime-only change as touched, not changed', async () => {
    const { fingerprint } = await fingerprintFile(path, token)
    const later = new Date(Date.now() + 60_000)
    await utimes(path, later, later)
    const result = await fingerprintFile(path, token, fingerprint)
    expect(result).toMatchObject({ changed: false, touched: true })
    expect(result.fingerprint.mtimeMs).not.toBe(fingerprint.mtimeMs)
  })

  it('reports new bytes as changed', async () => {
    const { fingerprint } = await fingerprintFile(path, token)
    await writeFile(path, 'second!')
    expect((await fingerprintFile(path, token, fingerprint)).changed).toBe(true)
  })

  it('reports changed file() options as changed even when the bytes are the same', async () => {
    const { fingerprint } = await fingerprintFile(path, token)
    expect((await fingerprintFile(path, file('hero.jpg', { playbackPolicy: 'signed' }), fingerprint)).changed).toBe(true)
  })
})
