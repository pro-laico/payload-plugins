import type { PayloadRequest } from 'payload'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { resolveOptions } from '../src/options'
import { SeedValidationError } from '../src/engine/validate'

const runSeed = vi.fn()
vi.mock('../src/engine/run', () => ({ runSeed: (...args: unknown[]) => runSeed(...args) }))

const { createSeedEndpoint } = await import('../src/endpoints/seed')

const endpoint = createSeedEndpoint(resolveOptions({ options: { access: { run: () => true } } }))

const post = (query = ''): Promise<Response> => {
  //EXCUSE: the handler reads only `searchParams` and `payload.logger` off the request; building a full PayloadRequest here would test Payload, not the endpoint
  const req = { searchParams: new URLSearchParams(query), payload: { logger: { error: vi.fn() } } } as unknown as PayloadRequest
  return Promise.resolve(endpoint.handler(req))
}

describe('POST /seed', () => {
  beforeEach(() => {
    process.env.ENABLE_SEED = 'true'
    runSeed.mockReset()
    runSeed.mockResolvedValue({ mode: 'update', created: {} })
  })

  afterEach(() => {
    delete process.env.ENABLE_SEED
  })

  it('refuses when ENABLE_SEED is off, before anything else', async () => {
    delete process.env.ENABLE_SEED
    expect((await post('mode=reset')).status).toBe(403)
    expect(runSeed).not.toHaveBeenCalled()
  })

  it('runs the configured mode when the query names none', async () => {
    const res = await post()
    expect(res.status).toBe(200)
    expect(runSeed.mock.calls[0]?.[0]).toMatchObject({ mode: undefined })
    expect(await res.json()).toMatchObject({ success: true, mode: 'update' })
  })

  it('passes ?mode= through to the run', async () => {
    await post('mode=reset')
    expect(runSeed.mock.calls[0]?.[0]).toMatchObject({ mode: 'reset' })
  })

  it('rejects an unknown mode with a 400 and never runs', async () => {
    const res = await post('mode=wipe')
    expect(res.status).toBe(400)
    expect(await res.json()).toMatchObject({ error: "Unknown seed mode 'wipe'.", issues: ['mode must be one of: update, reset.'] })
    expect(runSeed).not.toHaveBeenCalled()
  })

  it('returns the collected issues of a refused or invalid seed as a 400', async () => {
    runSeed.mockRejectedValue(new SeedValidationError(['nothing is tracked yet'], "seed can't run in mode 'update'"))
    const res = await post()
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ error: 'Seed validation failed.', issues: ['nothing is tracked yet'] })
  })
})
