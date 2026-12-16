'use client'

import type React from 'react'
import { useCallback, useState } from 'react'
import { toast, useConfig } from '@payloadcms/ui'

import { isRecord } from '../_kit'
import type { SeedButtonProps, SeedMode } from '../types'

export type { SeedButtonProps }

const MAX_SHOWN_ISSUES = 5

const summarizeIssues = (issues: string[]): string => {
  const shown = issues.slice(0, MAX_SHOWN_ISSUES)
  const more = issues.length - shown.length
  return shown.join('\n') + (more > 0 ? `\n…and ${more} more` : '')
}

const sum = (counts: unknown): number =>
  isRecord(counts) ? Object.values(counts).reduce<number>((total, n) => total + (typeof n === 'number' ? n : 0), 0) : 0

const summarizeResult = (raw: unknown): string => {
  if (!isRecord(raw)) return ''
  return `${sum(raw.created)} created, ${sum(raw.updated)} updated, ${sum(raw.unchanged)} unchanged, ${sum(raw.deleted)} deleted`
}

const SuccessMessage: React.FC<{ summary: string }> = ({ summary }) => (
  <div>
    Database seeded{summary ? ` (${summary})` : ''}. You can now{' '}
    <a target="_blank" href="/" rel="noreferrer">
      visit your website
    </a>
  </div>
)

type Status = 'idle' | 'confirming' | 'loading' | 'done' | 'failed'

const LABELS: Record<SeedMode, string> = { update: 'Seed your database', reset: 'Reset and reseed' }

const withMode = (url: string, mode: SeedMode): string => `${url}${url.includes('?') ? '&' : '?'}mode=${mode}`

export const SeedButtonClient: React.FC<SeedButtonProps> = ({ endpoint, mode = 'update' }) => {
  const { config } = useConfig()
  const [active, setActive] = useState<SeedMode>(mode)
  const [status, setStatus] = useState<Status>('idle')
  const url = endpoint ?? `${config.serverURL ?? ''}${config.routes.api}/seed`
  const secondary: SeedMode = mode === 'update' ? 'reset' : 'update'

  const run = useCallback(
    (target: SeedMode) => (e: React.MouseEvent<HTMLButtonElement>) => {
      e.preventDefault()

      if (status === 'loading') return toast.info('Seeding already in progress.')
      // Only a reset wipes anything, so only a reset asks for the second click.
      if (target === 'reset' && !(status === 'confirming' && active === 'reset')) {
        setActive('reset')
        return setStatus('confirming')
      }

      setActive(target)
      setStatus('loading')

      const request = fetch(withMode(url, target), { method: 'POST', credentials: 'include' })
        .then(async (res) => {
          const raw: unknown = await res.json().catch(() => ({}))
          const error = isRecord(raw) && typeof raw.error === 'string' ? raw.error : undefined
          const issues = isRecord(raw) && Array.isArray(raw.issues) ? raw.issues.filter((i): i is string => typeof i === 'string') : undefined
          const message = isRecord(raw) && typeof raw.message === 'string' ? raw.message : undefined
          if (!res.ok) {
            const base = error ?? 'An error occurred while seeding.'
            throw new Error(issues?.length ? `${base}\n${summarizeIssues(issues)}` : base)
          }
          setStatus('done')
          return { message, summary: summarizeResult(raw) }
        })
        .catch((err) => {
          setStatus('failed')
          throw err instanceof Error ? err : new Error(String(err))
        })

      toast.promise(request, {
        loading: target === 'reset' ? 'Resetting and reseeding...' : 'Seeding changes...',
        success: (body) => body.message ?? <SuccessMessage summary={body.summary} />,
        error: (err) => (err instanceof Error ? err.message : 'An error occurred while seeding.'),
      })
    },
    [status, active, url],
  )

  const suffix = (target: SeedMode): string => {
    if (active !== target) return ''
    if (status === 'loading') return ' (seeding...)'
    if (status === 'confirming') return ' — click again to confirm: this wipes the seeded collections'
    if (status === 'done') return ' (done — click to run again)'
    if (status === 'failed') return ' (failed — click to retry)'
    return ''
  }

  return (
    <>
      <button type="button" onClick={run(mode)} disabled={status === 'loading'}>
        {LABELS[mode]}
        {suffix(mode)}
      </button>
      <button type="button" onClick={run(secondary)} disabled={status === 'loading'}>
        {LABELS[secondary]}
        {suffix(secondary)}
      </button>
    </>
  )
}

export default SeedButtonClient
