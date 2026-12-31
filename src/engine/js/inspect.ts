/** Shows values the way Node.js prints them, so what a learner sees here is what they see on their own computer. Compared with Node itself in test/web-engine.test.ts. */
type Ctx = { indent: number; seen: object[]; depth: number; limit: number; circular?: Map<object, number> }
const WIDTH = 80, has = Object.prototype.hasOwnProperty
const NAMES: Record<string, string> = { '\b': '\\b', '\t': '\\t', '\n': '\\n', '\f': '\\f', '\r': '\\r', '\\': '\\\\' }
const wide = (s: string) => { let n = 0; for (const c of s.normalize('NFC')) { const p = c.codePointAt(0)!; if (p < 32 || (p >= 0x300 && p <= 0x36f) || (p >= 0x200b && p <= 0x200f) || (p >= 0xfe00 && p <= 0xfe0f)) continue; n += p >= 0x1100 && (p <= 0x115f || (p >= 0x2e80 && p <= 0xa4cf) || (p >= 0xac00 && p <= 0xd7a3) || (p >= 0xf900 && p <= 0xfaff) || (p >= 0xfe30 && p <= 0xfe6f) || (p >= 0xff00 && p <= 0xff60) || (p >= 0x1f300 && p <= 0x1faff) || (p >= 0x20000 && p <= 0x3fffd)) ? 2 : 1 } return n }

function quote(s: string) {
  const q = !s.includes("'") ? "'" : !s.includes('"') ? '"' : !s.includes('`') && !s.includes('${') ? '`' : "'"
  // eslint-disable-next-line no-control-regex
  return q + s.replace(q === "'" ? /[\x00-\x1f\x7f-\x9f\\']/g : /[\x00-\x1f\x7f-\x9f\\]/g, (c) => NAMES[c] ?? (c === "'" ? "\\'" : `\\x${c.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')}`)) + q
}
const num = (n: number) => (Object.is(n, -0) ? '-0' : `${n}`)
function simple(v: unknown, c: Ctx): string {
  if (typeof v === 'string') return v.length > 16 && v.length > WIDTH - c.indent - 4 && v.includes('\n') ? v.split(/(?<=\n)/).map(quote).join(` +\n${' '.repeat(c.indent + 2)}`) : quote(v)
  return typeof v === 'number' ? num(v) : typeof v === 'bigint' ? `${v}n` : typeof v === 'symbol' ? v.toString() : String(v)
}
/** The class a value belongs to, or null when it has none. */
function maker(o: object): string | null {
  for (let p: object | null = o; p; p = Object.getPrototypeOf(p)) { const d = Object.getOwnPropertyDescriptor(p, 'constructor'); if (typeof d?.value === 'function' && d.value.name) return d.value.name }
  return null
}
const front = (name: string | null, tag: string, fallback: string, size = '') => name === null ? `[${fallback}${size}: null prototype] ${tag && fallback !== tag ? `[${tag}] ` : ''}` : `${name}${size} ${tag && name !== tag ? `[${tag}] ` : ''}`
const key = (k: string | symbol) => typeof k === 'symbol' ? `[${k.toString()}]` : /^[a-zA-Z_][a-zA-Z_0-9]*$/.test(k) ? k : quote(k)
const isA = (v: object, type: string) => Object.prototype.toString.call(v) === `[object ${type}]`

function fn(f: Function, name: string | null, tag: string) {
  const src = Function.prototype.toString.call(f)
  if (/^class\b/.test(src)) { const up = Object.getPrototypeOf(f)?.name; return `[class ${has.call(f, 'name') && f.name || '(anonymous)'}${up ? ` extends ${up}` : ''}]` }
  const kind = /^(Async)?(Generator)?Function$/.test(tag) || tag === 'AsyncGeneratorFunction' ? tag : 'Function'
  return `[${kind}${f.name ? `: ${f.name}` : ' (anonymous)'}]${name !== kind && name !== null ? ` ${name}` : ''}`
}
export const errorLine = (e: Error) => { const name = String(e.name ?? 'Error'), m = String(e.message ?? ''); return m ? `${name}: ${m}` : name }

function show(v: unknown, c: Ctx, at: number): string {
  if ((typeof v !== 'object' && typeof v !== 'function') || v === null) return simple(v, c)
  if (c.seen.includes(v)) { c.circular ??= new Map(); if (!c.circular.has(v)) c.circular.set(v, c.circular.size + 1); return `[Circular *${c.circular.get(v)}]` }
  const name = maker(v), own = (v as { [Symbol.toStringTag]?: unknown })[Symbol.toStringTag]
  const tag = typeof own === 'string' && !Object.prototype.propertyIsEnumerable.call(v, Symbol.toStringTag) ? own : ''
  let keys: (string | symbol)[] = [...Object.keys(v), ...Object.getOwnPropertySymbols(v).filter((s) => Object.prototype.propertyIsEnumerable.call(v, s))]
  let open = '{', close = '}', base = '', list = false, items: () => string[] = () => []
  const inner = (x: unknown) => { c.indent += 2; const s = show(x, c, at + 1); c.indent -= 2; return s }
  if (Array.isArray(v) || ArrayBuffer.isView(v) && !(v instanceof DataView)) {
    const a = v as unknown[], plain = Array.isArray(v); list = true
    keys = keys.filter((k) => typeof k === 'symbol' || !/^(0|[1-9]\d*)$/.test(k))
    open = `${!plain || name !== 'Array' || tag ? front(name, plain ? tag : '', 'Array', `(${a.length})`) : ''}[`; close = ']'
    if (!a.length && !keys.length) return `${open}]`
    items = () => {
      const out: string[] = []
      for (let i = 0; i < a.length && out.length < 100; i++) {
        if (plain && !has.call(a, i)) { let n = 1; while (i + n < a.length && !has.call(a, i + n)) n++; out.push(`<${n} empty item${n > 1 ? 's' : ''}>`); i += n - 1 }
        else out.push(prop(a, String(i), true))
      }
      if (a.length > 100) out.push(`... ${a.length - 100} more item${a.length > 101 ? 's' : ''}`)
      return out
    }
  } else if (v instanceof Set) { open = `${front(name, tag === 'Set' ? '' : tag, 'Set', `(${v.size})`)}{`; if (!v.size && !keys.length) return `${open}}`; items = () => [...v].map(inner) }
  else if (v instanceof Map) { open = `${front(name, tag === 'Map' ? '' : tag, 'Map', `(${v.size})`)}{`; if (!v.size && !keys.length) return `${open}}`; items = () => [...v].map(([k, x]) => `${inner(k)} => ${inner(x)}`) }
  else if (typeof v === 'function') { base = fn(v, name, tag); if (!keys.length) return base }
  else if (v instanceof Error || isA(v, 'Error')) { base = errorLine(v as Error); if (at) base = `[${base}]`; keys = keys.filter((k) => k !== 'name' && k !== 'message' && k !== 'stack'); if (has.call(v, 'cause') && !keys.includes('cause')) keys.push('cause'); if (!keys.length) return base }
  else if (v instanceof RegExp) { base = String(v); if (!keys.length) return base }
  else if (v instanceof Date) { base = Number.isNaN(v.getTime()) ? 'Invalid Date' : v.toISOString(); if (!keys.length) return base }
  else if (v instanceof Promise) { open = 'Promise {'; const s = states.get(v); items = () => [!s ? '<pending>' : s.bad ? `<rejected> ${inner(s.v)}` : inner(s.v)] }
  else if (v instanceof WeakMap || v instanceof WeakSet) { open = `${name} {`; items = () => ['<items unknown>'] }
  else if (v instanceof Number || v instanceof String || v instanceof Boolean) { const raw = v.valueOf(); base = `[${isA(v, 'Number') ? 'Number' : isA(v, 'String') ? 'String' : 'Boolean'}: ${simple(raw, c)}]`; if (typeof raw === 'string') keys = keys.slice(raw.length); if (!keys.length) return base }
  else if (typeof URL === 'function' && v instanceof URL) { open = 'URL {'; items = () => ['href', 'origin', 'protocol', 'username', 'password', 'host', 'hostname', 'port', 'pathname', 'search', 'searchParams', 'hash'].map((k) => `${k}: ${inner(v[k as 'href'])}`) }
  else if (typeof URLSearchParams === 'function' && v instanceof URLSearchParams) { open = 'URLSearchParams {'; if (!v.size) return `${open}}`; items = () => [...v].map(([k, x]) => `${quote(k)} => ${quote(x)}`) }
  else if (typeof (v as Iterator<unknown>).next === 'function' && / Iterator$/.test(tag)) { open = `[${tag}] {`; items = () => ['<items unknown>'] }
  else { if (name !== 'Object' || tag) open = `${front(name, tag, 'Object')}{`; if (!keys.length) return `${open}}` }
  if (at > c.limit) return open.startsWith('[') && list ? '[Array]' : `[${(open.slice(0, -1).replace(/\(\d+\)/, '').trim() || name) ?? 'Object'}]`

  function prop(o: object, k: string | symbol, bare?: boolean): string {
    const d = Object.getOwnPropertyDescriptor(o, k)
    const s = !d || !('value' in d) ? (d?.get ? (d.set ? '[Getter/Setter]' : '[Getter]') : d?.set ? '[Setter]' : 'undefined') : inner(d.value)
    return bare ? s : `${d?.enumerable === false ? `[${String(k)}]` : key(k)}: ${s}`
  }
  c.seen.push(v); c.depth = at + 1
  let out = [...items(), ...keys.map((k) => prop(v, k))]
  const ref = c.circular?.get(v); if (ref) base = base ? `<ref *${ref}> ${base}` : `<ref *${ref}>`
  c.seen.pop()
  const entries = out.length, lead = base ? `${base} ` : ''
  if (list && entries > 6) out = columns(out, v as unknown[], c)
  // Short things go on one line, unless they hold more than two levels.
  if (c.depth - (at + 1) < 3 && entries === out.length) {
    const start = out.length + c.indent + open.length + base.length + 10
    if (out.reduce((n, s) => n + s.length, out.length + start) <= WIDTH && !base.includes('\n')) { const one = out.join(', '); if (!one.includes('\n')) return `${lead}${open} ${one} ${close}` }
  }
  const pad = `\n${' '.repeat(c.indent)}`
  return `${lead}${open}${pad}  ${out.join(`,${pad}  `)}${pad}${close}`
}

/** Long lists are printed in columns. */
function columns(out: string[], value: unknown[], c: Ctx) {
  const n = value.length > 100 ? out.length - 1 : out.length, len = out.slice(0, n).map(wide)
  const total = len.reduce((a, b) => a + b + 2, 0), max = Math.max(...len) + 2
  if (!(max * 3 + c.indent < WIDTH && (total / max > 5 || max <= 8))) return out
  const side = Math.max(max - 3 - Math.sqrt(max - total / out.length), 1)
  const cols = Math.min(Math.round(Math.sqrt(2.5 * side * n) / side), Math.floor((WIDTH - c.indent) / max), 12, 15)
  if (cols <= 1) return out
  const width = Array.from({ length: cols }, (_, i) => { let m = 0; for (let j = i; j < out.length; j += cols) if (len[j] > m) m = len[j]; return m + 2 })
  const right = out.every((_, i) => typeof value[i] === 'number' || typeof value[i] === 'bigint'), rows: string[] = []
  for (let i = 0; i < n; i += cols) {
    let row = ''; const end = Math.min(i + cols, n)
    for (let j = i; j < end; j++) { const last = j === end - 1, s = last ? out[j] : `${out[j]}, `, w = width[j - i] + out[j].length - len[j] - (last ? 2 : 0); row += right ? s.padStart(w) : last ? s : s.padEnd(w) }
    rows.push(row)
  }
  if (n < out.length) rows.push(out[n])
  return rows
}

/** A program cannot look inside a promise, so the ones we saw settle are remembered here. */
const states = new WeakMap<Promise<unknown>, { v: unknown; bad?: boolean }>()
/** Watches the promises about to be printed. Takes a few turns, so only call it where waiting is fine. */
export const settle = (args: unknown[]) => Promise.all(args.map(async (p) => {
  if (!(p instanceof Promise) || states.has(p)) return
  const mark = {}, r = await Promise.race([p.then((v) => ({ v }), (v) => ({ v, bad: true })), Promise.resolve().then(() => mark)])
  if (r !== mark) states.set(p, r as { v: unknown })
}))

export const inspect = (v: unknown, limit = 2) => show(v, { indent: 0, seen: [], depth: 0, limit }, 0)
/** What console.log prints for these values. */
export function format(args: unknown[]): string {
  let i = 0, text = ''
  if (typeof args[0] === 'string' && args.length > 1 && args[0].includes('%')) {
    i = 1
    text = args[0].replace(/%[sdifjoOc%]/g, (m) => {
      if (m === '%%') return '%'
      if (i >= args.length) return m
      const a = args[i++]
      if (m === '%c') return ''
      if (m === '%s') return typeof a === 'number' ? num(a) : typeof a === 'bigint' ? `${a}n` : typeof a === 'object' && a !== null && !(a instanceof Error || a instanceof Date) && (a.toString === Object.prototype.toString || a.toString === Array.prototype.toString) ? inspect(a, 0) : String(a)
      if (m === '%d') return typeof a === 'bigint' ? `${a}n` : num(Number(a))
      if (m === '%i') return num(parseInt(String(a))); if (m === '%f') return num(parseFloat(String(a)))
      if (m === '%j') try { return JSON.stringify(a) } catch { return '[Circular]' }
      return inspect(a, 4)
    })
    if (i >= args.length) return text
    text += ' '
  }
  return text + args.slice(i).map((a) => (typeof a === 'string' ? a : inspect(a))).join(' ')
}

export function table(rows: unknown, only?: string[]): string | undefined {
  if (typeof rows !== 'object' || rows === null) return
  const cell = (v: unknown) => show(v, { indent: 0, seen: [], depth: 0, limit: typeof v === 'object' && v !== null && !Array.isArray(v) && Object.keys(v).length > 2 ? -1 : 0 }, 0)
  const isMap = rows instanceof Map, pairs: [unknown, unknown][] = isMap ? [...rows].map(([k, v], i) => [i, [k, v]]) : rows instanceof Set ? [...rows].map((v, i) => [i, v]) : Object.entries(rows), names: string[] = only ? [...only] : []
  if (isMap) return draw(['(iteration index)', 'Key', 'Values'], pairs.map(([i, e]) => [String(i), ...(e as unknown[]).map(cell)]))
  let loose = false
  for (const [, r] of pairs) if (typeof r === 'object' && r !== null) { if (!only) for (const k of Object.keys(r)) if (!names.includes(k)) names.push(k) } else loose = true
  const head = [rows instanceof Set ? '(iteration index)' : '(index)', ...names, ...(loose ? ['Values'] : [])]
  const body = pairs.map(([k, r]) => { const o = typeof r === 'object' && r !== null; return [String(k), ...names.map((n) => (o && has.call(r, n) ? cell((r as Record<string, unknown>)[n]) : '')), ...(loose ? [o ? '' : cell(r)] : [])] })
  return draw(head, body)
}
function draw(head: string[], body: string[][]) {
  const w = head.map((h, i) => Math.max(wide(h), ...body.map((r) => wide(r[i])))), line = (a: string, b: string, z: string) => a + w.map((n) => '─'.repeat(n + 2)).join(b) + z
  const row = (r: string[]) => `│ ${r.map((s, i) => s + ' '.repeat(w[i] - wide(s))).join(' │ ')} │`
  return [line('┌', '┬', '┐'), row(head), line('├', '┼', '┤'), ...body.map(row), line('└', '┴', '┘')].join('\n')
}
