// Owns the core child for the whole app: lazy start, handshake, restarts with backoff, the read/write resend rule,
// cancellation, and the one Activity subscription shared by every window. Electron-free (EL-R2).
import { EventEmitter } from 'node:events'
import { CoreSession, RESTARTED } from './session'
import { READ_METHODS, UNLISTED_WRITES, type CoreFailure, type CoreIdentity, type CoreWait } from '../../shared/methods'

export const PROTOCOL_VERSION = 1
const HANDSHAKE_MS = 10_000
const MAX_BACKOFF_MS = 5_000

export const CANCELLED: CoreFailure = { code: -32800, message: 'Cancelled.' }

// A request no live core ever took, or a read that got no answer twice. Unlike RESTARTED, this request changed nothing;
// the message does not say so, because an earlier write may have.
export const NO_ANSWER: CoreFailure = { code: -32000, status: 500, message: 'SpaceVibe could not start its core. Try again.' }

// A change in flight when its core died. Only a write the journal lists can be looked up.
const CHANGE_LOST: CoreFailure = { ...RESTARTED, message: 'SpaceVibe restarted its engine while this was running, so it may or may not have happened. Look at Changes in Settings before you try again.' }

// When a request has waited too long, in seconds. The core answers a probe at once whatever else it does, so one that says
// nothing for SILENT_S is stuck. One that does answer can still have a request that never ends (a folder that does not
// answer, for one): SLOW_S is for those, and LONG_S for the methods that walk or move every log.
const PROBE_S = 5
const SILENT_S = 10
const SLOW_S = 10
const LONG_S = 120
const LONG_METHODS: ReadonlySet<string> = new Set(['usage.scan', 'tokens.scan', 'clean.scan', 'clean.move', 'clean.putBack', 'journal.undo'])

interface Waiting {
  change: boolean
  limit: number
  seconds: number
}

export interface ConnectionOptions {
  binary: string
  env: NodeJS.ProcessEnv
  client: { name: string; version: string }
  secondMs?: number // how long a second of the waits above lasts; a test makes it shorter
}

export class CoreConnection extends EventEmitter {
  private session: CoreSession | null = null
  private starting: Promise<CoreSession> | null = null
  private identity: CoreIdentity | null = null
  private startupProblem: CoreFailure | null = null
  private failures = 0
  private nextId = 1
  private activityParams: Record<string, unknown> | null = null // of the subscription a page wants now
  private activityTurn: Promise<unknown> = Promise.resolve()
  private closed = false
  private readonly waits = new Map<number, Waiting>() // what the live core has not answered yet
  private silent = 0 // seconds since the core last said something
  private ticking: NodeJS.Timeout | null = null
  private said: CoreWait = { waiting: false, change: false }

  constructor(private readonly options: ConnectionOptions) {
    super()
  }

  async coreIdentity(): Promise<CoreIdentity> {
    await this.reach()
    return this.identity as CoreIdentity
  }

  call(method: string, params?: Record<string, unknown>, signal?: AbortSignal): Promise<unknown> {
    if (method === 'activity.subscribe') return this.inTurn(() => this.subscribe(params, signal))
    if (method === 'activity.unsubscribe') return this.inTurn(() => this.unsubscribe())
    return this.send(method, params, signal)
  }

  // Sends one request. A read in flight when the core dies is sent once more on a new core; a write is never sent
  // again and fails with RESTARTED. A request that never reached a live pipe is sent whatever it is.
  private async send(method: string, params?: Record<string, unknown>, signal?: AbortSignal): Promise<unknown> {
    const isRead = READ_METHODS.has(method)
    const change = !isRead && !UNLISTED_WRITES.has(method)
    let resent = false
    for (;;) {
      if (signal?.aborted) throw CANCELLED
      const session = await this.reach()
      if (session.isDead) continue
      const id = this.nextId++
      const reply = session.request(id, method, params)
      this.watch(id, { change, limit: LONG_METHODS.has(method) ? LONG_S : SLOW_S, seconds: 0 })
      try {
        const result = await this.withCancel(reply, session, id, isRead, signal)
        this.failures = 0
        return result
      } catch (failure) {
        if (failure === RESTARTED && isRead && !resent) {
          resent = true
          continue
        }
        if (failure === RESTARTED && isRead) throw NO_ANSWER
        if (failure === RESTARTED && change) throw CHANGE_LOST
        throw failure
      } finally {
        this.waits.delete(id)
        this.tell()
      }
    }
  }

  // Whether something has waited too long for the core. A change is emitted as `wait`.
  get wait(): CoreWait {
    return this.said
  }

  // Ends a core that does not answer. What it had not answered follows the rule of `call`: a read is sent again on a new
  // core, a write is not and fails with RESTARTED.
  restart(): void {
    this.session?.abandon()
  }

  // Counts the seconds the app ran, not the time that passed: a Mac that slept must not wake up to a warning.
  private watch(id: number, waiting: Waiting): void {
    if (this.waits.size === 0) this.silent = 0
    this.waits.set(id, waiting)
    this.ticking ??= setInterval(() => this.tick(), this.options.secondMs ?? 1000)
    this.ticking.unref()
  }

  private tick(): void {
    if (this.waits.size === 0) {
      if (this.ticking) clearInterval(this.ticking)
      this.ticking = null
      return
    }
    this.silent += 1
    for (const waiting of this.waits.values()) waiting.seconds += 1
    if (this.silent === PROBE_S) this.session?.probe(this.nextId++)
    this.tell()
  }

  private tell(): void {
    const all = [...this.waits.values()]
    const waiting = all.length > 0 && (this.silent >= SILENT_S || all.some((w) => w.seconds >= w.limit))
    const change = waiting && all.some((w) => w.change)
    if (waiting === this.said.waiting && change === this.said.change) return
    this.said = { waiting, change }
    this.emit('wait', this.said)
  }

  close(): void {
    this.closed = true
    this.session?.close()
  }

  // A cancelled read answers at once and ignores the late reply. A cancelled write sends $/cancelRequest and keeps
  // waiting, because once the core is inside the write lock the real result and its Undo entry must not be hidden.
  private withCancel(reply: Promise<unknown>, session: CoreSession, id: number, isRead: boolean, signal?: AbortSignal): Promise<unknown> {
    if (!signal) return reply
    return new Promise((resolve, reject) => {
      const onAbort = () => {
        session.cancel(id)
        if (isRead) reject(CANCELLED)
      }
      signal.addEventListener('abort', onAbort, { once: true })
      reply.then(resolve, reject).finally(() => signal.removeEventListener('abort', onAbort))
    })
  }

  // One Activity request after the other: the core answers side by side, so an unsubscribe could overtake the subscribe
  // before it and leave the core reading the logs for nobody.
  private inTurn<T>(request: () => Promise<T>): Promise<T> {
    const result = this.activityTurn.then(request)
    this.activityTurn = result.catch(() => {})
    return result
  }

  // Remembers the Activity subscription, so a restarted core gets it back and the window keeps getting reports.
  private async subscribe(params?: Record<string, unknown>, signal?: AbortSignal): Promise<unknown> {
    const report = await this.send('activity.subscribe', params, signal)
    this.activityParams = params ?? {}
    return report
  }

  // Forgotten first, so a core that dies on this request is not given the subscription back. No core is started for it: a core
  // that died took the subscription with it.
  private async unsubscribe(): Promise<unknown> {
    this.activityParams = null
    const running = this.starting !== null || (this.session !== null && !this.session.isDead)
    if (this.closed || !running) return {}
    try {
      return await this.send('activity.unsubscribe')
    } catch (failure) {
      if (failure === RESTARTED) return {}
      throw failure
    }
  }

  private async reach(): Promise<CoreSession> {
    try {
      return await this.liveSession()
    } catch (failure) {
      throw failure === RESTARTED ? NO_ANSWER : failure
    }
  }

  private async liveSession(): Promise<CoreSession> {
    if (this.closed) throw RESTARTED
    if (this.startupProblem) throw this.startupProblem
    if (this.session && !this.session.isDead) return this.session
    if (!this.starting) {
      this.starting = this.start().finally(() => {
        this.starting = null
      })
    }
    return this.starting
  }

  private async start(): Promise<CoreSession> {
    if (this.failures > 0) {
      const delay = Math.min(250 * 2 ** (this.failures - 1), MAX_BACKOFF_MS)
      await new Promise((r) => setTimeout(r, delay))
    }
    this.failures += 1
    const session = new CoreSession(
      this.options.binary,
      this.options.env,
      (method, params) => {
        // Progress names its request: one that still moves is not waited for in vain.
        const moving = this.waits.get((params as { id?: number } | undefined)?.id ?? -1)
        if (moving) moving.seconds = 0
        this.emit('notification', method, params)
      },
      (dead) => {
        if (this.session !== dead) return // it never came up: asking again here would start one core after the other for ever
        this.session = null
        if (!this.closed && this.activityParams) void this.resubscribe()
      },
      () => {
        this.silent = 0
      },
    )
    let timer: NodeJS.Timeout | undefined
    try {
      const handshake = session.request(this.nextId++, 'initialize', {
        protocolVersion: PROTOCOL_VERSION,
        client: this.options.client,
      })
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(RESTARTED), HANDSHAKE_MS)
      })
      this.identity = (await Promise.race([handshake, timeout])) as CoreIdentity
    } catch (failure) {
      session.kill()
      const f = failure as CoreFailure
      // A protocol-version mismatch is a stored startup problem, never a restart loop.
      if (f.code === -32001) {
        this.startupProblem = { code: f.code, message: 'This SpaceVibe engine speaks another protocol version. Reinstall SpaceVibe.' }
        throw this.startupProblem
      }
      throw f
    } finally {
      clearTimeout(timer)
    }
    this.session = session
    return session
  }

  // Gives a new core the subscription, so every window keeps getting reports.
  private async resubscribe(): Promise<void> {
    try {
      await this.inTurn(async () => {
        if (!this.activityParams) return // given up while this waited its turn
        this.emit('notification', 'activity/report', await this.send('activity.subscribe', this.activityParams))
      })
    } catch {
      // The next request or subscribe starts the core again.
    }
  }
}
