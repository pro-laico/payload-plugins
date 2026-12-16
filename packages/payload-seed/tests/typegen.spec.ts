import { describe, expect, it } from 'vitest'
import { defineSeed } from '../src/defineSeed'
import { buildSeedRegistry } from '../src/typegen'

describe('buildSeedRegistry', () => {
  const definitions = [
    defineSeed('services' as never, () => [{ _key: 'consulting' }, { _key: 'implementation' }] as never),
    defineSeed('posts' as never, () => [{ _key: 'launch' }] as never),
    defineSeed('site-settings' as never, () => ({}) as never),
  ]

  it('augments SeedRegistry with sorted collection/global key unions', () => {
    const out = buildSeedRegistry(definitions, '@pro-laico/payload-seed')
    expect(out).toContain("declare module '@pro-laico/payload-seed'")
    expect(out).toContain("'posts': 'launch'")
    expect(out).toContain("'services': 'consulting' | 'implementation'")
    expect(out).toContain("globals: 'site-settings'")
    expect(out).not.toContain('assets')
    expect(out).not.toContain('SeedProviders')
  })

  it('hands the builder the t token', () => {
    const out = buildSeedRegistry([defineSeed('posts' as never, ({ t }) => [{ _key: 'launch', title: t({ en: 'Hi' }) }] as never)])
    expect(out).toContain("'posts': 'launch'")
  })

  it('records the default locale and the localized fields when given the localization', () => {
    const records = [defineSeed('posts' as never, () => [{ _key: 'launch' }] as never)]
    const out = buildSeedRegistry(records, undefined, {
      defaultLocale: 'en',
      collections: { posts: ["'sections.heading'", "'title'"], media: [] },
      globals: { site: ["'tagline'"] },
    })
    expect(out).toContain("    defaultLocale: 'en'")
    expect(out).toContain("        'posts': 'sections.heading' | 'title'")
    expect(out).toContain("        'media': never")
    expect(out).toContain("        'site': 'tagline'")
    expect(buildSeedRegistry(records)).not.toMatch(/defaultLocale|localized/)
  })

  it('lets no field take a t() when the config has no localization', () => {
    const records = [defineSeed('posts' as never, () => [{ _key: 'launch' }] as never)]
    const out = buildSeedRegistry(records, undefined, { defaultLocale: undefined, collections: { posts: [] }, globals: {} })
    expect(out).not.toContain('defaultLocale')
    expect(out).toContain("        'posts': never")
  })

  it('emits `never` for empty globals', () => {
    const out = buildSeedRegistry([defineSeed('services' as never, () => [{ _key: 'a' }] as never)])
    expect(out).toContain('globals: never')
  })
})
