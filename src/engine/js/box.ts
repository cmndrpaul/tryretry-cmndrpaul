import type { Out } from './worker.ts'

/** Runs in a sandboxed frame without a page of its own. It starts one fresh worker for each program, passes messages on, and signs things for them. */
export type ToBox = { text: string } | { job: unknown } | { answer: number; value?: unknown; error?: unknown }
const line = new MessageChannel(), port = line.port1
parent.postMessage('hello', '*', [line.port2])
let url = '', next: Worker | undefined, now: Worker | undefined
const keys: CryptoKey[] = []
const show = (k: unknown): unknown => (k instanceof CryptoKey ? { isKey: true, id: keys.push(k) - 1, type: k.type, algorithm: k.algorithm, usages: k.usages, extractable: k.extractable } : k && typeof k === 'object' && 'privateKey' in k && 'publicKey' in k ? { publicKey: show(k.publicKey), privateKey: show(k.privateKey) } : k)
const real = (v: unknown): unknown => { const k = v as { isKey?: boolean; id: number; public?: unknown }; return k?.isKey ? keys[k.id] : k?.public ? { ...k, public: real(k.public) } : v }
port.onmessage = ({ data }: MessageEvent<ToBox>) => {
  if ('text' in data) { url = URL.createObjectURL(new Blob([data.text], { type: 'text/javascript' })); next = new Worker(url); return }
  if (!('job' in data)) { now?.postMessage(data); return }
  const w = now = next ?? new Worker(url); next = undefined
  w.onerror = (e) => { port.postMessage({ failed: e.message || 'It could not start.' }); w.terminate() }
  w.onmessage = async ({ data: m }: MessageEvent<Out>) => {
    if ('done' in m) { w.terminate(); keys.length = 0; next = new Worker(url); port.postMessage(m); return }
    if (m.what !== 'crypto') { port.postMessage(m); return }
    const [name, args] = m.args as [string, unknown[]]
    try { w.postMessage({ answer: m.ask, value: show(await (crypto.subtle as unknown as Record<string, (...a: unknown[]) => Promise<unknown>>)[name](...args.map(real))) }) } catch (e) { w.postMessage({ answer: m.ask, error: { name: (e as Error).name, message: (e as Error).message } }) }
  }
  w.postMessage(data)
}
