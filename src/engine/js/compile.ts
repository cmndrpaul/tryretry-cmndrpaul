import { parse, tokenizer, type Node, type Options } from 'acorn'

export type Broken = { message: string; line: number; near: string }
export type Compiled = { code: string } | { error: Broken }
type Any = Node & Record<string, any>
const base: Options = { ecmaVersion: 'latest' }

/** Every node of the tree, parents first. */
export function walk(n: unknown, see: (n: Any, up?: Any) => void, up?: Any) {
  if (Array.isArray(n)) { for (const x of n) walk(x, see, up); return }
  if (!n || typeof n !== 'object' || typeof (n as Any).type !== 'string') return
  const node = n as Any
  see(node, up)
  for (const k in node) if (k !== 'type' && k !== 'loc' && typeof node[k] === 'object') walk(node[k], see, node)
}

export const brokenAt = (e: unknown, code: string): Broken => {
  const x = e as { message: string; loc?: { line: number }; pos?: number }
  return { message: x.message.replace(/ \(\d+:\d+\)$/, ''), line: x.loc?.line ?? 1, near: code.slice(x.pos ?? 0, (x.pos ?? 0) + 40).replace(/(\S)\n[\s\S]*/, '$1') }
}

/** Reads the code, or says where it cannot be read. */
export function read(code: string, sourceType: 'module' | 'script', parser: typeof parse = parse): Any | Broken {
  try { return parser(code, { ...base, sourceType, allowAwaitOutsideFunction: sourceType === 'module' }) as Any } catch (e) { return brokenAt(e, code) }
}
export const isBroken = (x: Any | Broken): x is Broken => !('type' in x)

/**
 * Checks the code and adds two things, without moving any line:
 * a call to `__turn()` in every loop and function, so code that never ends can be stopped;
 * and for modules, imports and exports that work without a server.
 */
export function compile(code: string, sourceType: 'module' | 'script' = 'module'): Compiled {
  const tree = read(code, sourceType)
  if (isBroken(tree)) return { error: tree }
  const edits: [at: number, end: number, text: string, n: number][] = [], tail: string[] = []
  const put = (at: number, text: string, end = at) => edits.push([at, end, text, edits.length])
  const lines = (n: Any) => '\n'.repeat(code.slice(n.start, n.end).split('\n').length - 1)
  walk(tree, (n) => {
    if (/^(For|ForIn|ForOf|While|DoWhile)Statement$/.test(n.type)) {
      if (n.body.type === 'BlockStatement') put(n.body.start + 1, '__turn();')
      else { put(n.body.start, '{__turn();'); put(n.body.end, '}') }
    } else if (/Function/.test(n.type) && n.body) {
      if (n.body.type !== 'BlockStatement') { put(n.body.start, '(__turn(),'); put(n.body.end, ')') }
      else { const rules = n.body.body.filter((s: Any) => s.directive), last = rules.at(-1); put(last ? last.end : n.body.start + 1, last ? ';__turn();' : '__turn();') }
    }
  })
  for (const n of tree.body as Any[]) {
    if (n.type === 'ImportDeclaration') {
      const from = `__need(${JSON.stringify(n.source.value)})`, all = n.specifiers.find((s: Any) => s.type === 'ImportNamespaceSpecifier')
      const named = n.specifiers.filter((s: Any) => s !== all).map((s: Any) => `${s.type === 'ImportDefaultSpecifier' ? 'default' : s.imported.name ?? JSON.stringify(s.imported.value)}: ${s.local.name}`)
      put(n.start, `${[all && `const ${all.local.name} = ${from};`, (named.length || !all) && (named.length ? `const { ${named.join(', ')} } = ${from};` : `${from};`)].filter(Boolean).join(' ')}${lines(n)}`, n.end)
    } else if (n.type === 'ExportDefaultDeclaration') {
      const d = n.declaration
      if (/Declaration$/.test(d.type) && d.id) { put(n.start, '', d.start); tail.push(`__out.default = ${d.id.name};`) } else put(n.start, '__out.default = ', d.start)
    } else if (n.type === 'ExportNamedDeclaration') {
      const d = n.declaration
      if (d) { put(n.start, '', d.start); const names: string[] = d.id ? [d.id.name] : []; if (!d.id) for (const v of d.declarations) walk(v.id, (x, up) => { if (x.type === 'Identifier' && !(up?.type === 'Property' && up.key === x && up.value !== x)) names.push(x.name) }); for (const x of names) tail.push(`__out.${x} = ${x};`) }
      else { const from = n.source && `__need(${JSON.stringify(n.source.value)})`; put(n.start, `${from ? `Object.assign(__out, (({ ${n.specifiers.map((s: Any) => `${s.local.name}: a_${s.exported.name}`)} }) => ({ ${n.specifiers.map((s: Any) => `${s.exported.name}: a_${s.exported.name}`)} }))(${from}));` : ''}${lines(n)}`, n.end); if (!from) for (const s of n.specifiers) tail.push(`__out.${s.exported.name} = ${s.local.name};`) }
    } else if (n.type === 'ExportAllDeclaration') put(n.start, `Object.assign(__out, __need(${JSON.stringify(n.source.value)}));`, n.end)
  }
  // Edits at the same place keep the order that nests them correctly: closing marks first, inner ones before outer ones.
  edits.sort((a, b) => a[0] - b[0] || (closes(a[2]) && closes(b[2]) ? b[3] - a[3] : +closes(b[2]) - +closes(a[2])) || a[3] - b[3])
  let out = '', at = 0
  for (const [from, end, text] of edits) { if (from < at) continue; out += code.slice(at, from) + text; at = Math.max(at, end) }
  return { code: out + code.slice(at) + (tail.length ? `\n;${tail.join('')}` : '') }
}
const closes = (t: string) => t === ')' || t === '}'

/** Code without comments, and with empty text values, so a rule never matches a word inside quotes. */
export function bareJs(code: string): string {
  let out = '', at = 0
  try {
    for (const t of tokenizer(code, { ...base, sourceType: 'module' })) {
      const gap = code.slice(at, t.start)
      out += gap.includes('\n') ? '\n' : gap ? ' ' : ''
      out += t.type.label === 'string' ? '""' : t.type.label === 'template' ? '' : code.slice(t.start, t.end)
      at = t.end
    }
    return out
  } catch { return code.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '') }
}
