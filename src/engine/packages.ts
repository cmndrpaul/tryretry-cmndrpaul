import { useSyncExternalStore } from 'react'
import type { Package } from './run.ts'
import { closure, packages } from './wheels.ts'

/** What the lesson shows while Python packages arrive. `total` is 0 when nothing has to be downloaded. */
export type Loading = { names: readonly Package[]; done: number; total: number; failed?: string }
let now: Loading | undefined
const subs = new Set<() => void>()
const tell = (l?: Loading) => { now = l; subs.forEach((f) => f()) }
export const useLoading = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, () => now)

/** Kept, so that a restart after an endless loop needs no new download. */
const wheels = new Map<string, Blob>()
/** The browser's own storage for downloads. It keeps large files that the normal cache would drop. Not there in some private windows. */
const shelf = async () => { try { return await caches.open('python-packages') } catch { /* then the normal cache has to do */ } }
const place = (name: string) => `./py/${packages[name].file}`
/** Takes a package from an earlier visit. */
async function kept(name: string) {
  try { const b = await (await (await shelf())?.match(place(name)))?.blob(); if (b?.size === packages[name].size) { wheels.set(name, b); return true } } catch { /* download it again */ }
  return false
}
async function keep(name: string, wheel: Blob) {
  try {
    const s = await shelf(); if (!s) return
    await s.put(place(name), new Response(wheel))
    // Files of older versions go.
    const now = new Set(Object.keys(packages).map((n) => new URL(place(n), location.href).href))
    for (const k of await s.keys()) if (!now.has(k.url)) await s.delete(k)
  } catch { /* no room: the next visit downloads it again */ }
}
/** One file from our own site. */
async function download(name: string, onPart: (bytes: number) => void) {
  const { size } = packages[name], quit = new AbortController(), parts: BlobPart[] = []
  let timer = 0, got = 0
  const alive = () => { clearTimeout(timer); timer = window.setTimeout(() => quit.abort(), 30000) }
  try {
    alive()
    const r = await fetch(place(name), { signal: quit.signal })
    if (!r.ok || !r.body) throw new Error(`${name} did not download (${r.status}).`)
    for (const reader = r.body.getReader(); ;) {
      const { done, value } = await reader.read()
      if (done) break
      alive(); parts.push(value); got += value.length; onPart(value.length)
    }
    if (got !== size) throw new Error(`${name} did not download completely.`)
    const wheel = new Blob(parts)
    wheels.set(name, wheel)
    void keep(name, wheel)
  } catch (e) { onPart(-got); throw quit.signal.aborted ? new Error(`${name} stopped downloading.`) : e }
  finally { clearTimeout(timer) }
}

type Host = { booted: Promise<string | undefined>; has: Set<string> }
let busy: { key: string; host: Host; done: Promise<string | undefined> } | undefined
/** Downloads what is missing, then installs it. One request at a time, and the same request is never made twice. `open` tells whether the engine is still the one in use. */
export async function getPackages(e: Host, names: readonly Package[], open: () => boolean, add: (files: Blob[]) => Promise<string | undefined>): Promise<string | undefined> {
  const key = names.join(), files = closure(names)
  while (!files.every((n) => e.has.has(n))) {
    if (!open()) return 'It was closed.'
    if (!busy) break
    const same = busy.key === key && busy.host === e, last = await busy.done
    if (same) return last
  }
  const need = files.filter((n) => !e.has.has(n))
  if (!need.length) return e.booted
  const work = async () => {
    tell({ names, done: 0, total: 0 })
    await Promise.all(need.map(async (n) => wheels.has(n) || kept(n)))
    const miss = need.filter((n) => !wheels.has(n)), total = miss.reduce((s, n) => s + packages[n].size, 0)
    let done = 0
    tell({ names, done, total })
    try {
      // The largest file goes first, and three at a time keep a slow connection busy.
      const queue = [...miss].sort((a, b) => packages[b].size - packages[a].size)
      const line = async () => { for (let n = queue.shift(); n && open(); n = queue.shift()) await download(n, (b) => { done += b; tell({ names, done, total }) }) }
      const bad = (await Promise.allSettled([line(), line(), line()])).find((r) => r.status === 'rejected')
      if (bad) throw bad.reason
      const failed = await e.booted ?? (open() ? await add(need.map((n) => wheels.get(n)!)) : 'It was closed.')
      if (failed) throw new Error(failed)
      need.forEach((n) => e.has.add(n))
      tell()
    } catch (x) {
      const failed = (x as Error)?.message || 'The packages did not load.'
      // Leaving for another course is not a failure that anybody has to read about.
      tell(open() ? { names, done, total, failed } : undefined)
      return failed
    }
  }
  const mine = busy = { key, host: e, done: work() }
  try { return await mine.done } finally { if (busy === mine) busy = undefined }
}
