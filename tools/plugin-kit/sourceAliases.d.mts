// Types for sourceAliases.mjs, so TypeScript configs (vitest.config.ts) can import it under strict mode.
export declare const SOURCE_CONDITION: '@pro-laico/source'

export type SourceEntry = { specifier: string; file: string }

/** Every `@pro-laico/*` entry point and the absolute path of its source file. */
export declare function workspaceSourceEntries(): SourceEntry[]

/** Vite/Vitest aliases mapping each entry point to its source file. */
export declare function sourceAliases(): { find: RegExp; replacement: string }[]

/** Point Next (Turbopack and webpack) at plugin source. */
export declare function withWorkspaceSource<T extends object>(nextConfig?: T, appDir?: string): T
