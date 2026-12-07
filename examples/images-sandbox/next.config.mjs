import { withPayload } from '@payloadcms/next/withPayload'
import { withWorkspaceSource } from '../../tools/plugin-kit/sourceAliases.mjs'

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Live reads (seeded images/pages, the responsive demo) render as dynamic holes inside <Suspense>,
  // while the shell prerenders — the real-world pattern. No `export const dynamic = 'force-dynamic'`.
  cacheComponents: true,
  // Sharp ships a native binary — keep it out of the bundle (the transform endpoint uses it server-side).
  serverExternalPackages: ['sharp'],
}

// Load the plugins from packages/*/src (no build step) — see MONOREPO.md → Workspace source.
export default withPayload(withWorkspaceSource(nextConfig))
