import type { File } from 'payload'
import { readdir, readFile } from 'node:fs/promises'
import { basename, dirname, extname, isAbsolute, join } from 'node:path'

const MIME_BY_EXT: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
}

const TOLERANT_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.avif', '.gif', '.svg'])

const stripExt = (name: string) => name.slice(0, name.length - extname(name).length)

export const searchedDirs = (name: string, assetsRoot: string, subdirs: string[]): string[] =>
  subdirs.map((sub) => join(assetsRoot, sub, dirname(name)))

/** `listings` caches directory reads for one run — a seed with hundreds of files in a folder lists it once. */
export async function resolveFilePath(
  name: string,
  assetsRoot: string,
  subdirs: string[],
  listings: Map<string, string[] | null> = new Map(),
): Promise<string | null> {
  if (isAbsolute(name)) return name
  const nameDir = dirname(name)
  const fileName = basename(name)
  const wantBase = stripExt(fileName)
  for (const sub of subdirs) {
    const dir = join(assetsRoot, sub, nameDir)
    let entries = listings.get(dir)
    if (entries === undefined) {
      entries = await readdir(dir).catch(() => null)
      listings.set(dir, entries)
    }
    if (!entries) continue
    if (entries.includes(fileName)) return join(dir, fileName)
    const sibling = entries.find((e) => stripExt(e) === wantBase && TOLERANT_EXTS.has(extname(e).toLowerCase()))
    if (sibling) return join(dir, sibling)
  }
  return null
}

export async function readFileAsUpload(path: string): Promise<File> {
  const data = await readFile(path)
  const name = path.split(/[\\/]/).pop() ?? path
  const mimetype = MIME_BY_EXT[extname(path).toLowerCase()] ?? 'application/octet-stream'
  return { name, data, mimetype, size: data.byteLength }
}
