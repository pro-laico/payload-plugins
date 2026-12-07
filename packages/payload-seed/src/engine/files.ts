import type { File } from 'payload'
import { readFile, stat } from 'node:fs/promises'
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

export async function resolveFilePath(name: string, assetsRoot: string, subdirs: string[]): Promise<string | null> {
  if (isAbsolute(name)) {
    try {
      return (await stat(name)).isFile() ? name : null
    } catch {
      return null
    }
  }
  const { readdir } = await import('node:fs/promises')
  const nameDir = dirname(name)
  const fileName = basename(name)
  const wantBase = stripExt(fileName)
  for (const sub of subdirs) {
    const dir = join(assetsRoot, sub, nameDir)
    let entries: string[]
    try {
      entries = await readdir(dir)
    } catch {
      continue
    }
    if (entries.includes(fileName)) return join(dir, fileName)
    const sibling = entries.find((e) => stripExt(e) === wantBase && TOLERANT_EXTS.has(extname(e).toLowerCase()))
    if (sibling) return join(dir, sibling)
  }
  return null
}

export type FileRequest = { nodeId: string; slug: string; name: string; subdir: string }

export type FileResolution = {
  /** nodeId → absolute path, for every file that was found. */
  paths: Map<string, string>
  /** One message per missing file whose collection can't create a doc without it. */
  missingRequired: string[]
  /** One message per missing file whose doc can still be created without it. */
  missingOptional: string[]
}

/**
 * Resolve every record's `_file` before the seed touches the database, so a missing file is
 * reported up front (with where it was looked for) instead of surfacing mid-run as an opaque
 * create error after the collections were already cleared.
 */
export async function resolveRecordFiles(
  requests: FileRequest[],
  assetsRoot: string,
  isFileRequired: (slug: string) => boolean,
): Promise<FileResolution> {
  const paths = new Map<string, string>()
  const missingRequired: string[] = []
  const missingOptional: string[] = []
  for (const { nodeId, slug, name, subdir } of requests) {
    const subdirs = [subdir, '']
    const path = await resolveFilePath(name, assetsRoot, subdirs)
    if (path) {
      paths.set(nodeId, path)
      continue
    }
    const searched = isAbsolute(name) ? name : searchedDirs(name, assetsRoot, subdirs).join(', ')
    if (isFileRequired(slug)) {
      missingRequired.push(`${nodeId}: _file '${name}' not found, and '${slug}' can't create a doc without a file. Searched: ${searched}`)
    } else {
      missingOptional.push(`${nodeId}: _file '${name}' not found - the doc is created without it. Searched: ${searched}`)
    }
  }
  return { paths, missingRequired, missingOptional }
}

export async function readFileAsUpload(path: string): Promise<File> {
  const data = await readFile(path)
  const name = path.split(/[\\/]/).pop() ?? path
  const mimetype = MIME_BY_EXT[extname(path).toLowerCase()] ?? 'application/octet-stream'
  return { name, data, mimetype, size: data.byteLength }
}
