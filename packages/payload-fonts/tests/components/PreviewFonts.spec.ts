import { afterEach, describe, expect, it, vi } from 'vitest'

const connection = vi.fn<() => Promise<void>>()
vi.mock('next/server', () => ({ connection }))

const { PreviewFonts } = await import('../../src/components/PreviewFonts')

// PreviewFonts is the live-selection escape hatch: no NODE_ENV gate and no baked stand-down, so it
// runs the same everywhere. These cover the no-DB branches (marker read, empty selection → null) and
// prove the gates DevFonts had are gone.
describe('PreviewFonts', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    connection.mockReset()
  })

  const payloadWith = (marker: Record<string, unknown>, docs: unknown[] = []) => ({
    config: { custom: { payloadFonts: marker } },
    find: vi.fn().mockResolvedValue({ docs }),
    findGlobal: vi.fn().mockResolvedValue({}),
  })

  it('runs in production too — no NODE_ENV gate (DevFonts returned null here)', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    const payload = payloadWith({ fontSetSlug: 'fontSet', fontOptimizedSlug: 'fontOptimized', familyKeys: ['sans'] })
    await PreviewFonts({ payload: payload as never })
    expect(payload.findGlobal).toHaveBeenCalled() // it queried instead of bailing out on env
  })

  it('reads the renamed slugs off the marker rather than assuming the defaults', async () => {
    const payload = payloadWith({ fontSetSlug: 'typography', fontOptimizedSlug: 'served', familyKeys: ['sans'] })
    await PreviewFonts({ payload: payload as never })
    expect(payload.findGlobal).toHaveBeenCalledWith(expect.objectContaining({ slug: 'typography' }))
  })

  // A live read has to say so. Left implicit, a networked database driver reads the clock before
  // its first byte of IO and Next fails the prerender on it — SQLite only gets away with it.
  it('declares itself request-time before it touches the database', async () => {
    const payload = payloadWith({ fontSetSlug: 'fontSet', fontOptimizedSlug: 'fontOptimized', familyKeys: ['sans'] })
    connection.mockImplementation(async () => {
      expect(payload.findGlobal).not.toHaveBeenCalled()
    })
    await PreviewFonts({ payload: payload as never })
    expect(connection).toHaveBeenCalledOnce()
    expect(payload.findGlobal).toHaveBeenCalled()
  })

  // During a prerender connection() rejects to end the static pass. Swallowing that in the
  // component's own catch logs a bogus "failed to load" and hides the signal from Next.
  it('lets the prerender bail-out through instead of reporting it as a failed font load', async () => {
    const payload = payloadWith({ fontSetSlug: 'fontSet', fontOptimizedSlug: 'fontOptimized', familyKeys: ['sans'] })
    const bailout = new Error('During prerendering, `connection()` rejects when the prerender is complete.')
    connection.mockRejectedValue(bailout)
    await expect(PreviewFonts({ payload: payload as never })).rejects.toBe(bailout)
    expect(payload.findGlobal).not.toHaveBeenCalled()
  })

  it('renders nothing when there is no active selection', async () => {
    const payload = payloadWith({ fontSetSlug: 'fontSet', fontOptimizedSlug: 'fontOptimized', familyKeys: ['sans'] })
    const el = await PreviewFonts({ payload: payload as never })
    expect(el).toBeNull()
  })
})
