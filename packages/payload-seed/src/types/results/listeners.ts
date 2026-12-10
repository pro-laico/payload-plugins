import type { Payload, PayloadRequest } from 'payload'
import type { SeedResult } from './seedResult'

/** A callback run after every successful seed; register it with `registerAfterSeedListener`. */
export type AfterSeedListener = (result: SeedResult, ctx: { payload: Payload; req: PayloadRequest }) => void | Promise<void>
