import { withPayload } from '@payloadcms/next/withPayload'
import { withWorkspaceSource } from '../../tools/plugin-kit/sourceAliases.mjs'

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Cache Components (Next 16): 'use cache' + cacheTag are the primitives
  // @pro-laico/payload-revalidate targets — this flag is required.
  cacheComponents: true,
}

// Load the plugins from packages/*/src (no build step) — see MONOREPO.md → Workspace source.
export default withPayload(withWorkspaceSource(nextConfig))
