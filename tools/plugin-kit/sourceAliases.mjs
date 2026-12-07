// Workspace-only: load plugin SOURCE instead of the built dist/.
//
// Every package's `exports` resolve to dist/ — what a consumer installs, and the only thing that works
// from node_modules (the Payload CLI's tsx won't compile TypeScript there, and plain Node ESM can't
// load it at all). Each export entry also carries a `"@pro-laico/source"` condition pointing at its
// src/ file, which nothing outside this repo ever enables. The workspace apps opt in, so an edit in
// packages/*/src shows up instantly with no build step:
//
//   - Payload CLI (tsx) / Node:  NODE_OPTIONS="--conditions=@pro-laico/source"  (the `payload` script)
//   - Next.js:                   withWorkspaceSource(nextConfig)  — Turbopack has no custom conditions,
//                                so this maps each entry point with resolveAlias (+ webpack alias)
//   - Vitest:                    resolve: { alias: sourceAliases() }
//   - tsc keeps resolving the `types` condition (dist/*.d.ts), exactly as a consumer would.

import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

export const SOURCE_CONDITION = '@pro-laico/source'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

/** Every `@pro-laico/*` entry point and the absolute path of its source file. */
export function workspaceSourceEntries() {
  const out = []
  for (const dir of readdirSync(join(ROOT, 'packages'), { withFileTypes: true })) {
    if (!dir.isDirectory()) continue
    const pkgDir = join(ROOT, 'packages', dir.name)
    let pkg
    try {
      pkg = JSON.parse(readFileSync(join(pkgDir, 'package.json'), 'utf8'))
    } catch {
      continue
    }
    for (const [subpath, target] of Object.entries(pkg.exports ?? {})) {
      const file = typeof target === 'object' && target !== null ? target[SOURCE_CONDITION] : undefined
      if (typeof file !== 'string') continue
      out.push({ specifier: subpath === '.' ? pkg.name : `${pkg.name}/${subpath.slice(2)}`, file: join(pkgDir, file) })
    }
  }
  return out
}

const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')

/** Vite/Vitest `resolve.alias` entries (exact matches only). */
export function sourceAliases() {
  return workspaceSourceEntries().map(({ specifier, file }) => ({ find: new RegExp(`^${escapeRegExp(specifier)}$`), replacement: file }))
}

/** Wraps a Next.js config so the app bundles plugin source (Turbopack and webpack). */
export function withWorkspaceSource(nextConfig = {}, appDir = process.cwd()) {
  const entries = workspaceSourceEntries()
  // Turbopack wants project-relative paths ('./…'), not absolute ones.
  const rel = (file) => `./${relative(appDir, file).split(sep).join('/')}`
  const turboAlias = Object.fromEntries(entries.map(({ specifier, file }) => [specifier, rel(file)]))
  const webpackAlias = Object.fromEntries(entries.map(({ specifier, file }) => [`${specifier}$`, file]))
  const userWebpack = nextConfig.webpack
  return {
    ...nextConfig,
    turbopack: { ...nextConfig.turbopack, resolveAlias: { ...turboAlias, ...nextConfig.turbopack?.resolveAlias } },
    webpack: (config, ctx) => {
      config.resolve ??= {}
      config.resolve.alias = { ...webpackAlias, ...config.resolve.alias }
      return userWebpack ? userWebpack(config, ctx) : config
    },
  }
}
