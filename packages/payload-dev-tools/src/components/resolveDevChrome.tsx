import { cookies } from 'next/headers'
import type { ReactNode } from 'react'

import { parseStage } from '../harness'
import { devEnabled } from '../lib/devEnabled'
import { CHROME_COOKIES } from '../cookies'
import type { ChromeSlot, ResolveDevChromeOptions, Test } from '../types'

export const chromeTestsFor = (tests: Test[], slot: ChromeSlot): Test[] => tests.filter((t) => t.kind === slot)

/**
 * The chrome-swap seam: returns your real `header` / `footer`, or — in development, when a `header`
 * / `footer` test version is selected in the toolbar — that version instead, on every route. Reads
 * `cookies()`, so call it from a server layout. Outside development it returns what you passed in
 * before touching cookies; a variant that throws falls back to the real chrome.
 *
 * @example
 * const { header, footer } = await resolveDevChrome({
 *   tests: devTests,
 *   header: <SiteHeader />,
 *   footer: <SiteFooter />,
 * })
 */
export async function resolveDevChrome({
  tests,
  header,
  footer,
  enabled,
}: ResolveDevChromeOptions): Promise<{ header: ReactNode; footer: ReactNode }> {
  if (!devEnabled(enabled)) return { header, footer }

  const jar = await cookies()
  const resolve = async (slot: ChromeSlot, real: ReactNode): Promise<ReactNode> => {
    const stage = parseStage(jar.get(CHROME_COOKIES[slot])?.value, chromeTestsFor(tests, slot))
    if (!stage) return real
    try {
      return await stage.version.render()
    } catch {
      return real
    }
  }

  const [h, f] = await Promise.all([resolve('header', header), resolve('footer', footer)])
  return { header: h, footer: f }
}
