import { type ChildProcess, spawn, spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { createServer } from 'node:net'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

// The other specs run the font optimizer under Vitest, where `fontkit` and `subset-font` resolve
// from the plugin's own node_modules — always fine. Inside a Next server the plugin is compiled into
// the app's `.next` output and those imports resolve from THERE, which is a different question with
// a different answer: an import hidden from the bundler can't find a dependency of the plugin under
// pnpm's isolated linker, and every font saved through the admin or API came out with zero
// optimized files (0.8.4–0.8.5) while this suite stayed green.
//
// So this boots the real app with `next dev`, reseeds through the HTTP endpoint — the optimizer
// running in the server process — and counts what it produced.

const appDir = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const dbFile = '.vitest-server.db'
const removeDb = (): void => {
  for (const suffix of ['', '-journal', '-wal', '-shm']) rmSync(resolve(appDir, dbFile + suffix), { force: true })
}

let server: ChildProcess | undefined
let base = ''
let output = ''

const freePort = (): Promise<number> =>
  new Promise((done, fail) => {
    const probe = createServer()
    probe.once('error', fail)
    probe.listen(0, () => {
      const address = probe.address()
      probe.close(() => (address && typeof address === 'object' ? done(address.port) : fail(new Error('no free port'))))
    })
  })

/** `next dev` forks the real server; stop the whole tree or the port stays held. */
const stop = (child: ChildProcess | undefined): void => {
  if (!child?.pid || child.exitCode !== null) return
  if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'])
  else
    try {
      process.kill(-child.pid, 'SIGKILL')
    } catch {
      child.kill('SIGKILL')
    }
}

const sleep = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms))

const json = async (path: string, init?: RequestInit): Promise<Record<string, unknown>> => {
  const res = await fetch(base + path, init)
  const body = await res.text()
  if (!res.ok) throw new Error(`${init?.method ?? 'GET'} ${path} -> ${res.status} ${body.slice(0, 300)}`)
  return JSON.parse(body)
}

beforeAll(async () => {
  removeDb()
  const port = await freePort()
  base = `http://127.0.0.1:${port}`

  // The server is its own process: hand it a clean environment (Vitest's NODE_ENV=test would stop
  // `next dev` from running as development) and its own throwaway database.
  const env: NodeJS.ProcessEnv = { ...process.env, DATABASE_URI: `file:./${dbFile}`, ENABLE_SEED: 'true', NEXT_PUBLIC_SERVER_URL: base }
  for (const key of Object.keys(env)) if (key === 'NODE_ENV' || key === 'TEST' || key.startsWith('VITEST')) delete env[key]

  const nextBin = createRequire(import.meta.url).resolve('next/dist/bin/next')
  server = spawn(process.execPath, [nextBin, 'dev', '-p', String(port)], { cwd: appDir, env, detached: process.platform !== 'win32' })
  server.stdout?.on('data', (chunk) => (output += chunk))
  server.stderr?.on('data', (chunk) => (output += chunk))

  // First request compiles the API route and boots Payload (which pushes the schema).
  for (let attempt = 0; attempt < 120; attempt++) {
    if (server.exitCode !== null)
      throw new Error(`next dev exited early (is another dev server running in this example?):\n${output.slice(-2000)}`)
    try {
      if ((await fetch(`${base}/api/users/init`)).ok) return
    } catch {}
    await sleep(1000)
  }
  throw new Error(`next dev never answered:\n${output.slice(-2000)}`)
}, 180_000)

afterAll(() => {
  stop(server)
  removeDb()
})

describe('font optimizer inside a running Next server', () => {
  it('subsets every seeded original when the save happens in the server process', async () => {
    // A throwaway admin in the throwaway database — the seed endpoint is admin-only.
    const credentials = { email: 'optimizer-test@example.com', password: randomBytes(18).toString('base64url') }
    const { token } = await json('/api/users/first-register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(credentials),
    })
    const headers = { Authorization: `JWT ${token}` }

    await json('/api/seed', { method: 'POST', headers })

    const originals = (await json('/api/fontOriginal?limit=1&depth=0', { headers })).totalDocs as number
    const optimized = (await json('/api/fontOptimized?limit=1&depth=0', { headers })).totalDocs as number

    // The server's own words first: they name the cause, where a bare count would only say "0".
    const complaints = output.split('\n').filter((line) => /Cannot find package|failed to LOAD|optimization failed/.test(line))
    expect(complaints.map((line) => line.trim().slice(0, 200))).toEqual([])
    expect(originals).toBeGreaterThan(0)
    expect(optimized).toBeGreaterThanOrEqual(originals)
  }, 120_000)
})
