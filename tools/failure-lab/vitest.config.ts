import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import { defineConfig } from 'vitest/config'
import { sourceAliases } from '../plugin-kit/sourceAliases.mjs'

const dir = dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  test: { include: ['tests/**/*.spec.ts'], testTimeout: 60_000, hookTimeout: 60_000, fileParallelism: false },
  resolve: {
    // Plugins load from packages/*/src (see MONOREPO.md → Workspace source).
    alias: [
      ...sourceAliases(),
      { find: '@payload-config', replacement: resolve(dir, 'src/payload.config.ts') },
      { find: '@', replacement: resolve(dir, 'src') },
      { find: 'server-only', replacement: resolve(dir, 'src/stubs/server-only.ts') },
    ],
  },
})
