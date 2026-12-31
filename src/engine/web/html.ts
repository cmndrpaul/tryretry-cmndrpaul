export type Tag = { name: string; close: boolean; self: boolean; start: number; end: number; line: number; attrs: Record<string, string>; /** The text of a script or style. */ body?: string; bodyLine?: number; bodyEnd?: number }
const RAW = /^(script|style|title|textarea)$/

/** The tags of a page with their places. Comments are left out. */
export function tags(html: string): Tag[] {
  const out: Tag[] = [], lineAt = (i: number) => html.slice(0, i).split('\n').length
  for (let i = 0; i < html.length;) {
    const at = html.indexOf('<', i)
    if (at < 0) break
    if (html.startsWith('<!--', at)) { const z = html.indexOf('-->', at + 4); i = z < 0 ? html.length : z + 3; continue }
    const m = /^<(\/?)([a-zA-Z][\w:-]*)/.exec(html.slice(at, at + 60))
    if (!m) { i = at + 1; continue }
    let j = at + m[0].length; const attrs: Record<string, string> = {}
    for (;;) {
      const s = /^[\s/]*/.exec(html.slice(j))![0]; j += s.length
      if (j >= html.length || html[j] === '>') break
      const a = /^([^\s=>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>"']+)|(["'])))?/.exec(html.slice(j))
      if (!a) { j++; continue }
      attrs[a[1].toLowerCase()] ??= a[5] ? `\0${a[5]}` : a[2] ?? a[3] ?? a[4] ?? ''; j += a[0].length || 1
      if (a[5]) break
    }
    const end = Math.min(html.length, j + 1), t: Tag = { name: m[2].toLowerCase(), close: !!m[1], self: html[j - 1] === '/', start: at, end, line: lineAt(at), attrs }
    out.push(t); i = end
    if (!t.close && RAW.test(t.name) && !t.self) { const z = html.slice(end).search(new RegExp(`</${t.name}[\\s>]`, 'i')); t.bodyEnd = z < 0 ? html.length : end + z; t.body = html.slice(end, t.bodyEnd); t.bodyLine = lineAt(end); i = t.bodyEnd }
  }
  return out
}
