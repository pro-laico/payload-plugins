import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'
import { sourceAliases } from '../../tools/plugin-kit/sourceAliases.mjs'

const dir = dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  test: {
    include: ['tests/**/*.spec.ts'],
    testTimeout: 60_000,
    hookTimeout: 60_000,
    // One Payload instance, shared across the file — no parallel DB access.
    fileParallelism: false,
  },
  resolve: {
    // Plugins load from packages/*/src (see MONOREPO.md → Workspace source).
    alias: [
      ...sourceAliases(),
      { find: '@payload-config', replacement: resolve(dir, 'src/payload.config.ts') },
      { find: '@', replacement: resolve(dir, 'src') },
      { find: 'server-only', replacement: resolve(dir, 'tests/stubs/server-only.ts') },
    ],
  },
})
