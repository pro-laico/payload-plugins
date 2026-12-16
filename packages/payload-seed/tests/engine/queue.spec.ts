import { describe, expect, it } from 'vitest'
import { queued } from '../../src/engine/queue'

const tick = (ms = 5): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

describe('queued', () => {
  it('runs tasks one after the other, in the order they were started', async () => {
    const log: string[] = []
    const task = (name: string) => async () => {
      log.push(`${name} start`)
      await tick()
      log.push(`${name} end`)
      return name
    }
    const results = await Promise.all([queued(task('a')), queued(task('b')), queued(task('c'))])
    expect(results).toEqual(['a', 'b', 'c'])
    expect(log).toEqual(['a start', 'a end', 'b start', 'b end', 'c start', 'c end'])
  })

  it('a failed task rejects its own caller and does not block the next', async () => {
    const first = queued(async () => {
      await tick()
      throw new Error('boom')
    })
    const second = queued(async () => 'ran')
    await expect(first).rejects.toThrow('boom')
    await expect(second).resolves.toBe('ran')
  })

  it('tells a task when it has to wait', async () => {
    const waited: string[] = []
    const first = queued(
      () => tick(),
      () => waited.push('first'),
    )
    const second = queued(
      () => tick(),
      () => waited.push('second'),
    )
    await Promise.all([first, second])
    expect(waited).toEqual(['second'])
  })
})
