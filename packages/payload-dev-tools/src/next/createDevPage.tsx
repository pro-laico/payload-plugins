import { cookies } from 'next/headers'
import type { ReactNode } from 'react'
import { notFound } from 'next/navigation'

import { SeedCard } from './client'
import { parseStage } from '../harness'
import { PDTP_CSS } from './pageStyles'
import { devEnabled } from '../lib/devEnabled'
import { STAGE_COOKIE } from '../cookies'
import { buildDevSnapshot } from '../lib/snapshot'
import { FontsView, IconsView, ImagesView, MuxView, RevalidateView } from './views'
import type { CreateDevPageOptions, DevPageProps, DevSnapshot, Test } from '../types'

/**
 * Build the `/dev` pages as one catch-all server component: `/dev` (env, seed, counts) plus
 * `/dev/icons`, `/dev/fonts`, `/dev/images`, `/dev/mux` and `/dev/revalidate` when those plugins are
 * installed, and `/dev/tests/<key>` for each test. Every route 404s outside development. Mount it at
 * `app/(frontend)/dev/[[...view]]/page.tsx` (match `options.devRoute` if you move it) and render it
 * inside `<Suspense>` — it reads live data.
 *
 * @example
 * import config from '@/payload.config'
 * import { getPayload } from 'payload'
 * import { createDevPage } from '@pro-laico/payload-dev-tools/next'
 *
 * const DevPage = createDevPage({ payload: getPayload({ config }), tests: devTests })
 *
 * export default function Page(props: Parameters<typeof DevPage>[0]) {
 *   return (
 *     <Suspense fallback={null}>
 *       <DevPage {...props} />
 *     </Suspense>
 *   )
 * }
 */
export function createDevPage(options: CreateDevPageOptions) {
  const { tests = [], enabled } = options

  return async function DevPage({ params, searchParams }: DevPageProps) {
    // The snapshot is a live database read through the Local API, and Next can't see those — it
    // instruments `fetch`, `cookies()`, and friends, not a database driver. A prerender would
    // resolve it and bake the build machine's counts into the HTML. Nothing here guards against
    // that, because `devEnabled` makes it unreachable: these pages cannot render under
    // NODE_ENV=production, so `next build` never gets far enough to prerender one.
    if (!devEnabled(enabled)) notFound()

    const { view = [] } = await params
    const query = (await searchParams) ?? {}
    const payload = await options.payload
    const snapshot = await buildDevSnapshot(payload)

    const [section, ...rest] = view
    switch (section) {
      case undefined:
        return (
          <Shell snapshot={snapshot} title={snapshot.devRoute}>
            <DevIndex snapshot={snapshot} />
          </Shell>
        )
      case 'icons':
        if (!snapshot.icons || rest.length) notFound()
        return (
          <Shell snapshot={snapshot} title="Icons">
            <IconsView payload={payload} snapshot={snapshot} />
          </Shell>
        )
      case 'fonts':
        if (!snapshot.fonts || rest.length) notFound()
        return (
          <Shell snapshot={snapshot} title="Fonts">
            <FontsView payload={payload} snapshot={snapshot} />
          </Shell>
        )
      case 'images':
        if (!snapshot.images || rest.length) notFound()
        return (
          <Shell snapshot={snapshot} title="Images">
            <ImagesView payload={payload} snapshot={snapshot} searchParams={query} />
          </Shell>
        )
      case 'mux':
        if (!snapshot.mux || rest.length) notFound()
        return (
          <Shell snapshot={snapshot} title="Mux">
            <MuxView payload={payload} snapshot={snapshot} />
          </Shell>
        )
      case 'revalidate':
        if (!snapshot.revalidate || rest.length) notFound()
        return (
          <Shell snapshot={snapshot} title="Revalidate">
            <RevalidateView snapshot={snapshot} />
          </Shell>
        )
      case 'tests': {
        if (!tests.length || rest.length > 1) notFound()
        if (rest.length === 1) return <TestPage tests={tests} testKey={rest[0] ?? ''} />
        return (
          <Shell snapshot={snapshot} title="Tests">
            <TestsIndex tests={tests} />
          </Shell>
        )
      }
      default:
        notFound()
    }
  }
}

const Shell = ({ snapshot, title, children }: { snapshot: DevSnapshot; title: string; children: ReactNode }) => (
  <div className="pdtp">
    <style dangerouslySetInnerHTML={{ __html: PDTP_CSS }} />
    <div className="pdtp-container">
      <div className="pdtp-head">
        <h1>{title}</h1>
        <span className="pdtp-badge">dev only</span>
        <span className="pdtp-env">
          {snapshot.env.nodeEnv} · node {snapshot.env.nodeVersion} · navigate via the dev toolbar ↘
        </span>
      </div>
      {children}
    </div>
  </div>
)

const DevIndex = ({ snapshot }: { snapshot: DevSnapshot }) => (
  <>
    <div className="pdtp-chips">
      {Object.entries(snapshot.plugins).map(([name, on]) => (
        <span key={name}>
          <span className={`pdtp-dot ${on ? 'pdtp-dot-on' : 'pdtp-dot-off'}`} />
          payload-{name}
        </span>
      ))}
    </div>

    <div className="pdtp-section">
      <div className="pdtp-grid">
        {snapshot.seed ? <SeedCard seed={snapshot.seed} adminRoute={snapshot.adminRoute} /> : null}
        <EnvCard snapshot={snapshot} />
        <div className="pdtp-card">
          <h2>
            Collections <span className="pdtp-kind">docs</span>
          </h2>
          <table className="pdtp-table">
            <tbody>
              {snapshot.collections.map((c) => (
                <tr key={c.slug}>
                  <td>{c.slug}</td>
                  <td className="pdtp-mono">{c.count ?? '?'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <p className="pdtp-note">
      Machine-readable: <span className="pdtp-code">GET /api/dev</span> serves this as JSON (browsers land here instead).
    </p>
  </>
)

const EnvCard = ({ snapshot }: { snapshot: DevSnapshot }) => (
  <div className="pdtp-card">
    <h2>
      Environment <span className="pdtp-kind">{snapshot.env.name ?? snapshot.env.nodeEnv}</span>
    </h2>
    <table className="pdtp-table">
      <tbody>
        {snapshot.env.file ? (
          <tr>
            <td>env file</td>
            <td className="pdtp-mono">{snapshot.env.file}</td>
          </tr>
        ) : null}
        {snapshot.env.database ? (
          <tr>
            <td>{snapshot.env.database.variable}</td>
            <td className="pdtp-mono">{snapshot.env.database.host ?? 'unknown host'}</td>
          </tr>
        ) : null}
        {snapshot.env.vars.map((v) => (
          <tr key={v.name}>
            <td>
              <span className={`pdtp-dot ${v.set ? 'pdtp-dot-on' : 'pdtp-dot-off'}`} />
              {v.name}
            </td>
            <td className="pdtp-mono">{v.set ? 'set' : v.required ? 'missing' : 'unset'}</td>
          </tr>
        ))}
      </tbody>
    </table>
    {snapshot.env.warnings.map((warning) => (
      <p key={warning} className="pdtp-note">
        {warning}
      </p>
    ))}
    <p className="pdtp-note">
      Presence only — no values. Boot another env with <span className="pdtp-code">payload-dev-env staging -- pnpm dev</span>.
    </p>
  </div>
)

const TestsIndex = ({ tests }: { tests: Test[] }) => (
  <>
    <table className="pdtp-table">
      <thead>
        <tr>
          <th>test</th>
          <th>kind</th>
          <th>versions</th>
        </tr>
      </thead>
      <tbody>
        {tests.map((t) => (
          <tr key={t.key}>
            <td>{t.label}</td>
            <td className="pdtp-mono">{t.kind}</td>
            <td className="pdtp-mono">{t.versions.map((v) => v.label).join(' · ')}</td>
          </tr>
        ))}
      </tbody>
    </table>
    <p className="pdtp-note">
      Each test is one page — open it (and toggle versions) from the toolbar's Tests view, or script it via{' '}
      <span className="pdtp-code">/api/dev/stage?test=…&version=…</span>
    </p>
  </>
)

const TestPage = async ({ tests, testKey }: { tests: Test[]; testKey: string }) => {
  const test = tests.find((t) => t.key === testKey)
  if (!test) notFound()

  const jar = await cookies()
  const stage = parseStage(jar.get(STAGE_COOKIE)?.value, tests)
  const version = (stage?.test.key === test.key ? stage.version : undefined) ?? test.versions[0]
  if (!version) notFound()

  return (
    <div style={{ display: 'contents' }} data-pdt-test={test.key} data-pdt-version={version.id}>
      {await version.render()}
    </div>
  )
}
