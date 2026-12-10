import { Suspense } from 'react'

import { PDT_CSS } from './styles'
import { devEnabled } from '../lib/devEnabled'
import { toTestMeta } from '../harness'
import type { DevToolbarProps } from '../types'
import { DevToolbarClient } from './DevToolbarClient'

/**
 * The floating dev toolbar: navigates the `/dev` pages, toggles test versions, regions and Next.js
 * draft mode, seeds, and shows diagnostics. A self-styled server component — no CSS import, no
 * `isDev` check; it renders `null` outside development. Mount it in a layout so the panel survives
 * client-side navigation (add it to `app/(payload)/layout.tsx` too to get it in the admin).
 *
 * @example
 * import { DevToolbar } from '@pro-laico/payload-dev-tools/toolbar'
 *
 * export default function Layout({ children }) {
 *   return (
 *     <html lang="en">
 *       <body>
 *         {children}
 *         <DevToolbar tests={devTests} links={devLinks} />
 *       </body>
 *     </html>
 *   )
 * }
 */
export function DevToolbar({ tests = [], links = [], enabled }: DevToolbarProps) {
  if (!devEnabled(enabled)) return null

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: PDT_CSS }} />
      <Suspense fallback={null}>
        <DevToolbarClient tests={toTestMeta(tests)} links={links} />
      </Suspense>
    </>
  )
}
