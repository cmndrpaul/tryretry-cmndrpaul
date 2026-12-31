/** There is no network here. `fetch` is answered by the practice server that a step brings along, or refused with a clear reason. */
export type Handler = (r: Request) => Response | Promise<Response>
export const NO_NET = 'There is no internet in the practice space'

export function makeFetch(handler: Handler | undefined, home: string) {
  return async function fetch(to: RequestInfo | URL, init?: RequestInit) {
    const req = to instanceof Request ? new Request(to, init) : new Request(new URL(String(to), home), init)
    if (req.signal.aborted) throw req.signal.reason
    if (!handler) throw new TypeError(`${NO_NET}: ${String(to instanceof Request ? to.url : to)}`)
    const gone = new Promise<never>((_, no) => req.signal.addEventListener('abort', () => no(req.signal.reason), { once: true }))
    const got = await Promise.race([Promise.resolve(handler(req)), gone])
    if (!(got instanceof Response)) throw new TypeError(`${NO_NET}: ${req.url}`)
    return got
  }
}

/** Browsers hide cookie headers from page code. A server needs them, so they are kept beside the real headers. */
export function showCookies() {
  const probe = new Headers(); probe.append('set-cookie', 'a=1')
  if (new Response(null, { headers: probe }).headers.getSetCookie().length && new Request('http://a.example/', { headers: { cookie: 'a=1' } }).headers.get('cookie')) return
  type Kept = { cookie?: string; set: string[] }
  const side = new WeakMap<Headers, Kept>(), H = Headers.prototype, has = H.has, get = H.get, sets = H.getSetCookie, append = H.append, set = H.set, del = H.delete
  const kept = (h: Headers) => { let k = side.get(h); if (!k) side.set(h, k = { set: [] }); return k }
  const from = (init: unknown): Kept => { const h = init instanceof Headers ? init : new Headers(init as HeadersInit | undefined), k = side.get(h); return { cookie: k?.cookie ?? get.call(h, 'cookie') ?? undefined, set: [...(k?.set ?? []), ...sets.call(h)] } }
  H.get = function (n) { const k = side.get(this), l = String(n).toLowerCase(); if (k && l === 'cookie' && k.cookie !== undefined) return k.cookie; if (k && l === 'set-cookie' && k.set.length) return k.set.join(', '); return get.call(this, n) }
  H.has = function (n) { const k = side.get(this), l = String(n).toLowerCase(); return !!(k && ((l === 'cookie' && k.cookie !== undefined) || (l === 'set-cookie' && k.set.length))) || has.call(this, n) }
  H.getSetCookie = function () { return side.get(this)?.set.slice() ?? sets.call(this) }
  H.append = function (n, v) { if (side.has(this) && String(n).toLowerCase() === 'set-cookie') { kept(this).set.push(v); return } append.call(this, n, v) }
  H.set = function (n, v) { if (side.has(this) && String(n).toLowerCase() === 'set-cookie') { kept(this).set = [v]; return } set.call(this, n, v) }
  H.delete = function (n) { const k = side.get(this), l = String(n).toLowerCase(); if (k && l === 'set-cookie') k.set = []; if (k && l === 'cookie') k.cookie = undefined; del.call(this, n) }
  const each = H.entries
  H.entries = H[Symbol.iterator] = function* (this: Headers) { yield* each.call(this) as Iterable<[string, string]>; const k = side.get(this); if (k?.cookie !== undefined) yield ['cookie', k.cookie]; for (const s of k?.set ?? []) yield ['set-cookie', s] } as never
  H.forEach = function (f, self) { for (const [k, v] of this) f.call(self, v, k, this) }
  const g = globalThis as unknown as Record<string, unknown>
  for (const name of ['Request', 'Response'] as const) {
    const Real = globalThis[name] as unknown as new (...a: unknown[]) => { headers: Headers }
    g[name] = new Proxy(Real, { construct(t, a, to) {
      const it = Reflect.construct(t, a, to) as { headers: Headers }, init = a[1] as { headers?: unknown } | undefined
      const k = init?.headers ? from(init.headers) : name === 'Request' && a[0] instanceof (Real as never) ? from((a[0] as Request).headers) : { set: [] }
      side.set(it.headers, k); return it
    } })
    const copy = Real.prototype.clone
    Real.prototype.clone = function (this: { headers: Headers }) { const it = copy.call(this), k = side.get(this.headers); if (k) side.set(it.headers, { ...k, set: [...k.set] }); return it }
  }
}
