import { Suspense } from 'react'
import { ResponsiveImage } from '@pro-laico/payload-images/components/image'
import { EmptyState, SandboxShell } from '@pro-laico/sandbox-shell'
import { getFirstImage } from '@/lib/getters'
import { imageFor } from '@/lib/imageFor'

import { shellProps } from '../shell'

export default function ResponsivePage() {
  return (
    <SandboxShell {...shellProps}>
      <p style={{ margin: '0 0 16px' }}>
        <a href="/">← Back to the gallery</a>
      </p>

      {/* The demo hangs off a live read of the first seeded image — a dynamic hole inside Suspense. */}
      <Suspense fallback={<p className="shell-muted">Loading…</p>}>
        <ResponsiveDemo />
      </Suspense>
    </SandboxShell>
  )
}

/** The first seeded image, rendered full-bleed with its emitted srcset. Cached, so this page
 * prerenders; uploading or deleting an image busts the tag. */
async function ResponsiveDemo() {
  const first = await getFirstImage()
  // The render-ready doc itself, so the srcset printed below is the one the <img> carries.
  const img = first ? await imageFor(first.id).fetch() : null

  if (!img) {
    return (
      <EmptyState>
        No images yet — <a href="/">seed the samples</a> first, then come back.
      </EmptyState>
    )
  }

  return (
    <>
      <h2>One image, every screen size</h2>
      <p className="shell-lead">
        A single <code>&lt;ResponsiveImage&gt;</code> with <code>sizes=&quot;100vw&quot;</code>, full-bleed. No JavaScript and no resize handler
        — the browser reads the <code>srcset</code> and downloads the one variant that fits your screen.
      </p>

      <ol className="shell-seed-steps">
        <li>
          Open DevTools → <strong>Network</strong>, filter to <strong>Img</strong>, and tick <strong>Disable cache</strong>.
        </li>
        <li>
          Turn on the <strong>device toolbar</strong> and make the viewport <strong>narrow</strong> (phone-sized).
        </li>
        <li>
          <strong>Reload.</strong> Exactly one variant loads — the smallest that covers that width × DPR. Note its <code>?w=</code>.
        </li>
        <li>
          Drag the viewport <strong>wider</strong>; each time you cross a step, a larger <code>?w=</code> variant streams in.
        </li>
        <li>
          Grow from narrow → wide, not the reverse: <code>srcset</code> never downgrades once it has a big-enough variant.
        </li>
      </ol>

      <div style={{ width: '100vw', marginLeft: 'calc(50% - 50vw)', marginTop: 24 }}>
        <ResponsiveImage {...img} sizes="100vw" loading="eager" fetchPriority="high" />
      </div>

      <h2>The srcset it emitted</h2>
      <pre className="shell-code">{(img.srcset ?? '').split(', ').join('\n')}</pre>
    </>
  )
}
