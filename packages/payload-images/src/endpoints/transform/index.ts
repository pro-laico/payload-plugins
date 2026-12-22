import { after } from 'next/server'
import type { Endpoint, PayloadRequest, WhereField } from 'payload'

import { routeId } from '../routeId'
import { asSlug, isAllowed, isRecord, publicRequest } from '../../_kit'
import { readSourceDoc } from './sourceDoc'
import { resolveConstraints } from './config'
import { createSingleFlight } from './coalesce'
import { readBytes } from '../../lib/transform/source'
import { getServerSideURL } from '../../lib/getServerSideURL'
import { kickPrewarmRunner } from '../../lib/prewarm/kick'
import { resolveStaticDir } from '../../lib/transform/staticDir'
import { presetQuery, resolvePreset } from '../../lib/presets/resolve'
import { setTransformConcurrency } from '../../lib/transform/limit'
import { setSharpConcurrency } from '../../lib/transform/sharpInstance'
import { buildFallbackHeaders, buildHeaders, toBody } from './response'
import { GENERATED_IMAGES_SLUG } from '../../collections/generatedImages'
import { countVariantsForSource } from '../../lib/transform/variantCount'
import { classifyRatio, type RatioCandidate } from '../../lib/prewarm/profileKey'
import { effectiveRequestWidth, FALLBACK_MIN_WIDTH_RATIO, pickFallbackVariant } from '../../lib/transform/fallback'
import { createObservationRecorder, type ObservationRecorder } from '../../lib/prewarm/recorder'
import { getCachedVariantBytes, generateVariantBytes } from '../../lib/transform/getVariantBytes'
import { mimeForFormat, negotiateFormat, parseTransformParams } from '../../lib/transform/params'
import type { FallbackCandidate, OutputFormat, ParsedParams, SourceDoc, TransformEndpointArgs } from '../../types'

const isFallbackCandidate = (v: unknown): v is FallbackCandidate => isRecord(v) && (typeof v.id === 'string' || typeof v.id === 'number')

export type { TransformEndpointConfig } from '../../types'

export interface PrewarmObserveConfig {
  profilesSlug: string
  seedCandidates: RatioCandidate[]
  /** When set, image traffic drains the prewarm queue: at most once a minute per process, a serve
   * also runs a few queued jobs after the response — the backstop that works anywhere, serverless
   * included, for jobs the upload kick missed (cold instance died, CLI backlog, crashed callback). */
  drainQueue?: string
}

// Small on purpose: a drain rides a visitor-facing request, so it works through the queue a few
// jobs at a time rather than all at once — steady progress without turning a page view into a batch run.
const DRAIN_LIMIT = 5
// Rows per stand-in lookup. A width holds one row per ratio × format × quality in use, so this
// spans the few widths nearest the request.
const FALLBACK_LOOKUP_LIMIT = 48

const DRAIN_INTERVAL_MS = 60_000

export const createTransformEndpoint = (cfg: TransformEndpointArgs, prewarmObserve?: PrewarmObserveConfig): Endpoint => {
  const fallback = cfg.fallback !== false
  const cdn = cfg.cdnCacheControl !== false
  const constraints = resolveConstraints(cfg)
  const sourceSlug = asSlug(cfg.sourceSlug || 'images')
  const variantSlug = asSlug(cfg.variantSlug || GENERATED_IMAGES_SLUG)

  setSharpConcurrency(cfg.sharpConcurrency)
  setTransformConcurrency(cfg.maxConcurrency)

  let recorder: ObservationRecorder | undefined
  let nextDrainAt = 0
  const sourceFlight = createSingleFlight<string, SourceDoc | null>()

  return {
    path: '/img/:id',
    method: 'get',
    handler: async (req: PayloadRequest): Promise<Response> => {
      // `serve` defaults to public — image serving must answer anonymous traffic; the source
      // collection's own read access is still enforced below via `readSourceDoc`.
      if (!(await isAllowed(cfg.access, req, publicRequest))) return new Response('Forbidden', { status: 403 })
      const { payload } = req
      const base = payload.config.serverURL || getServerSideURL()

      const id = routeId(req)
      if (!id) return new Response('Missing target collections id', { status: 400 })

      const presetName = req.searchParams?.get('preset') ?? null

      let source = await sourceFlight(id, () => readSourceDoc(payload, sourceSlug, id, null))
      const isPublic = source != null
      if (!source && req.user) source = await readSourceDoc(payload, sourceSlug, id, req.user)
      if (!source || (!source.url && !source.filename)) return new Response('Not found', { status: 404 })
      const src = source

      let p: ParsedParams
      let isPreset = false
      if (presetName) {
        const spec = resolvePreset(src.presets, cfg.presetTemplates, presetName)
        const query = spec && presetQuery(spec)
        if (!query) return new Response('Unknown preset', { status: 404 })
        const parsed = parseTransformParams(query, { ...constraints, dimensionStep: 1 })
        if (!parsed.ok) return new Response(parsed.error, { status: 400 })
        p = parsed.params
        isPreset = true
      } else {
        const parsed = parseTransformParams(req.searchParams ?? new URLSearchParams(), constraints)
        if (!parsed.ok) return new Response(parsed.error, { status: 400 })
        p = parsed.params
      }

      const isAuto = p.fmt === 'auto'
      const format: OutputFormat =
        p.fmt === 'auto' ? negotiateFormat(req.headers.get('accept'), constraints.formats, constraints.preferAvif) : p.fmt

      const engineArgs = {
        payload,
        source: src,
        params: p,
        format,
        sourceSlug,
        variantSlug,
        base,
        maxInputPixels: constraints.maxInputPixels,
      }
      let result = await getCachedVariantBytes(engineArgs)

      let standIn: { data: Buffer; mimeType: string } | null = null
      if (!result && fallback && p.w != null) {
        try {
          const effectiveW = effectiveRequestWidth(p, src)
          // The picker wants the narrowest variant at least as wide as the render, else the widest
          // one below it — so the lookup walks outward from the render width in that order. Sorting
          // by width alone took the widest variants of every ratio and format, and an image with
          // many of them never offered a small one: a 256px request got a full-size stand-in.
          const nearest = async (width: WhereField, sort: 'width' | '-width'): Promise<FallbackCandidate[]> => {
            const rows = await payload.find({
              collection: variantSlug,
              where: {
                and: [
                  { source: { equals: src.id } },
                  { fit: { equals: p.fit } },
                  { width },
                  ...(format !== 'avif' ? [{ format: { not_equals: 'avif' } }] : []),
                ],
              },
              sort,
              limit: FALLBACK_LOOKUP_LIMIT,
              depth: 0,
              select: {
                width: true,
                height: true,
                fit: true,
                format: true,
                quality: true,
                windowed: true,
                mimeType: true,
                focalX: true,
                focalY: true,
                filename: true,
                url: true,
                prefix: true,
              },
            })
            return rows.docs.flatMap((d) => (isFallbackCandidate(d) ? [d] : []))
          }
          const pick =
            pickFallbackVariant(p, format, src, await nearest({ greater_than_equal: effectiveW }, 'width'), constraints) ??
            pickFallbackVariant(
              p,
              format,
              src,
              await nearest({ greater_than_equal: Math.ceil(FALLBACK_MIN_WIDTH_RATIO * effectiveW), less_than: effectiveW }, '-width'),
              constraints,
            )
          if (pick) {
            const bytes = await readBytes(pick, resolveStaticDir(payload, variantSlug), base, { payload, slug: variantSlug })
            if (bytes) {
              standIn = { data: bytes, mimeType: pick.mimeType ?? mimeForFormat(format) }
              const work = (): Promise<unknown> => generateVariantBytes({ ...engineArgs, deferPersist: false }).catch(() => undefined)
              try {
                after(work)
              } catch {
                void work()
              }
            }
          }
        } catch {}
      }
      if (!result && !standIn) {
        const limit = src.variantLimit ?? cfg.variantLimit
        const overCap = !isPreset && limit >= 0 && (await countVariantsForSource(payload, variantSlug, src.id)) >= limit
        result = await generateVariantBytes(overCap ? { ...engineArgs, deferPersist: 'never' } : engineArgs)
      }

      if (result && !result.ok) {
        const headers = result.status === 503 ? { 'Retry-After': '2', 'Cache-Control': 'no-store' } : undefined
        return new Response(result.msg, { status: result.status, headers })
      }

      if (prewarmObserve) {
        recorder ??= createObservationRecorder({
          payload,
          profilesSlug: prewarmObserve.profilesSlug,
          seedCandidates: prewarmObserve.seedCandidates,
        })
        const ratio = classifyRatio({
          w: p.w,
          h: p.h,
          sourceW: src.width,
          sourceH: src.height,
          candidates: recorder.knownRatios(),
          constraints,
        })
        recorder.observe({ parts: { ratio, fit: p.fit, quality: p.q, format: p.fmt }, width: p.w })
      }

      if (prewarmObserve?.drainQueue && Date.now() >= nextDrainAt) {
        nextDrainAt = Date.now() + DRAIN_INTERVAL_MS
        kickPrewarmRunner(payload, { queue: prewarmObserve.drainQueue, limit: DRAIN_LIMIT })
      }

      if (standIn) return new Response(toBody(standIn.data), { headers: buildFallbackHeaders(standIn.mimeType, isAuto, cdn) })
      if (!result) return new Response('Not found', { status: 404 })
      return new Response(toBody(result.data), { headers: buildHeaders(result.mimeType, result.key, isAuto, cdn, isPublic) })
    },
  }
}
