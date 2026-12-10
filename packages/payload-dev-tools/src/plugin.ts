import type { Config, Plugin } from 'payload'

import { resolveOptions } from './options'
import { createDevEndpoint } from './endpoints/dev'
import { createDraftEndpoint } from './endpoints/draft'
import { createStageEndpoint } from './endpoints/stage'
import { createRegionEndpoint } from './endpoints/region'
import { createActivateIconSetEndpoint } from './endpoints/activateIconSet'
import type { DevToolsPluginOptions, PayloadDevToolsMarker } from './types'

/**
 * Dev-only toolbar, `/dev` pages, and a machine-readable app snapshot. Registers the `/api/dev*`
 * endpoints (snapshot, stage, region, draft, icon-set switch) and a `config.custom.payloadDevTools`
 * marker. Off by default outside `NODE_ENV=development`, and never on in production: when disabled
 * it returns the config untouched, so the endpoints don't exist at all.
 *
 * Pair it with `createDevPage` (`/next`) for the pages and `<DevToolbar />` (`/toolbar`) in your layout.
 *
 * - `enabled`
 * - `options`
 *
 * @example
 * import { devToolsPlugin } from '@pro-laico/payload-dev-tools'
 *
 * export default buildConfig({
 *   plugins: [
 *     devToolsPlugin({
 *       options: {
 *         devRoute: '/dev',
 *         access: { dev: (req) => Boolean(req.user) },
 *       },
 *     }),
 *   ],
 * })
 */
export const devToolsPlugin =
  (opts: DevToolsPluginOptions = {}): Plugin =>
  (config: Config): Config => {
    const { enabled, options } = resolveOptions(opts)
    const { devRoute, regions, access } = options
    // Gate at config time rather than per-request: when off, the endpoints don't exist at all
    // instead of registering and 404ing.
    if (!enabled) return config

    const marker: PayloadDevToolsMarker = { options: opts, devRoute, regions }

    return {
      ...config,
      custom: { ...config.custom, payloadDevTools: marker },
      endpoints: [
        ...(config.endpoints ?? []),
        createDevEndpoint({ devRoute, access }),
        createStageEndpoint({ devRoute, access }),
        createRegionEndpoint({ regions, access }),
        createDraftEndpoint({ access }),
        createActivateIconSetEndpoint({ access }),
      ],
    }
  }

export default devToolsPlugin
