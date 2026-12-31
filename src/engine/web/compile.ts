import { Parser } from 'acorn'
import jsx from 'acorn-jsx'
import { transform } from 'sucrase'
import type { Files } from '../../content/files.ts'
import { brokenAt, compile, isBroken, read } from '../js/compile.ts'
import type { RunError } from '../run.ts'

const Jsx = Parser.extend(jsx()), parseJsx = ((code: string, o: never) => Jsx.parse(code, o)) as typeof import('acorn').parse
export class NotReadable extends Error { at: RunError; constructor(at: RunError) { super(at.message); this.at = at } }
const refuse = (e: { message: string; line: number; near: string }, file: string): never => { throw new NotReadable({ code: 'SyntaxError', message: `${e.message}\n${e.near}`, position: e.line, file }) }

/** JSX and modules, turned into plain code that keeps its lines. */
export function react(code: string, file: string, guard = true): string {
  const tree = read(code, 'module', parseJsx)
  if (isBroken(tree)) return refuse(tree, file)
  let out = ''
  try { out = transform(code, { transforms: ['jsx', 'imports'], jsxRuntime: 'automatic', production: true, filePath: file }).code } catch (e) { return refuse(brokenAt(e, code), file) }
  if (!guard) return out
  const c = compile(out, 'script')
  return 'error' in c ? refuse(c.error, file) : c.code
}
export function plain(code: string, file: string, module = false): string {
  const c = module ? { code } : compile(code, 'script')
  return 'error' in c ? refuse(c.error, file) : c.code
}
export const reactFiles = (files: Files, guard = true) => Object.fromEntries(Object.entries(files).filter(([n]) => /\.jsx?$/.test(n)).map(([n, t]) => [n, react(t, n, guard)]))
