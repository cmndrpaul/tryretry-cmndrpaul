/** A clock that jumps ahead instead of waiting. A program with setTimeout(f, 5000) is done at once, and in the right order. */
type Job = { id: number; at: number; f: (...a: any[]) => unknown; args: unknown[]; every?: number }
export type Clock = ReturnType<typeof makeClock>

const channel = new MessageChannel(), turns: (() => void)[] = []
channel.port1.onmessage = () => turns.shift()?.()
/** Lets everything that is ready run first: promises, events and messages. */
export const turn = () => new Promise<void>((r) => { turns.push(r); channel.port2.postMessage(0) })

export function makeClock() {
  let ahead = 0, n = 0, fired = 0
  const jobs = new Map<number, Job>(), Real = Date, perf = performance.now.bind(performance)
  const now = () => Real.now() + Math.round(ahead)
  const add = (f: Job['f'], ms: unknown, args: unknown[], every?: boolean) => {
    if (typeof f !== 'function') throw new TypeError(`The "callback" argument must be of type function. Received ${String(f)}`)
    const wait = Math.max(1, Math.trunc(Number(ms)) || 0), id = ++n
    jobs.set(id, { id, at: ahead + wait, f, args, every: every ? wait : undefined })
    return id
  }
  const drop = (id: unknown) => { jobs.delete(Number(id)) }
  const next = (until: number) => { let best: Job | undefined; for (const j of jobs.values()) if (j.at <= until && (!best || j.at < best.at || (j.at === best.at && j.id < best.id))) best = j; return best }
  return {
    get waiting() { return jobs.size }, get fired() { return fired }, get time() { return ahead },
    globals: {
      setTimeout: (f: Job['f'], ms?: number, ...a: unknown[]) => add(f, ms, a),
      setInterval: (f: Job['f'], ms?: number, ...a: unknown[]) => add(f, ms, a, true),
      clearTimeout: drop, clearInterval: drop,
      Date: new Proxy(Real, { construct: (_, a, to) => a.length ? Reflect.construct(Real, a, to) : Reflect.construct(Real, [now()], to), apply: () => new Real(now()).toString(), get: (t, k) => (k === 'now' ? now : Reflect.get(t, k)) }),
    },
    now: () => perf() + ahead,
    /** Runs the next job that is due before `until`. False when there is none. */
    step(until = Infinity) {
      const j = next(until)
      if (!j) return false
      ahead = Math.max(ahead, j.at); fired++
      if (j.every) { j.at = ahead + j.every; jobs.delete(j.id); jobs.set(j.id, j) } else jobs.delete(j.id)
      j.f(...j.args)
      return true
    },
    skip(to: number) { ahead = Math.max(ahead, to) },
  }
}
