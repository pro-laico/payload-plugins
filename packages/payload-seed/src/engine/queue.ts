// A Symbol.for slot on globalThis, like the after-seed listeners: one queue per process even when a
// bundler loads this module more than once.
const QUEUE_SLOT = Symbol.for('pro-laico.payload-seed.queue')

type Queue = { tail: Promise<void>; waiting: number }

const isQueue = (value: unknown): value is Queue => typeof value === 'object' && value !== null && 'tail' in value && 'waiting' in value

function queue(): Queue {
  const existing = Reflect.get(globalThis, QUEUE_SLOT)
  if (isQueue(existing)) return existing
  const created: Queue = { tail: Promise.resolve(), waiting: 0 }
  Reflect.set(globalThis, QUEUE_SLOT, created)
  return created
}

/** Run `task` once every seed already in flight in this process has finished. Two runs at once would
 * each find the other's docs missing and create them twice (a double click, a button press during a
 * script). It covers one process only: a CLI run next to a running server is still two runs.
 * `onWait` is called when the task has to wait. */
export function queued<T>(task: () => Promise<T>, onWait?: () => void): Promise<T> {
  const state = queue()
  if (state.waiting > 0) onWait?.()
  state.waiting += 1
  const run = state.tail.then(task)
  state.tail = run.then(
    () => undefined,
    () => undefined,
  )
  return run.finally(() => {
    state.waiting -= 1
  })
}
