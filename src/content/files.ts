/** Web and React steps can hold several files. They travel as one text, with a line such as `=== style.css ===` above each file, so hints, mistakes and saved work are the same as in every other course. */
export type Files = Record<string, string>
const MARK = /^=== ([\w./-]+) ===[ \t]*$/m
const trim = (s: string) => s.replace(/^(?:[ \t]*\r?\n)+/, '').trimEnd()

export const hasFiles = (text: string) => MARK.test(text)
export const files = (all: Files) => Object.entries(all).map(([name, text]) => `=== ${name} ===\n${trim(text)}`).join('\n')
export const html = (text: string) => files({ 'index.html': text }), css = (text: string) => files({ 'style.css': text }), script = (text: string) => files({ 'script.js': text }), jsx = (text: string) => files({ 'App.jsx': text })

/** The parts of a text, in order. Text above the first file line belongs to `main`. The same file may come more than once. */
export function parts(text: string, main: string): { name: string; text: string }[] {
  const out: { name: string; text: string }[] = [], s = text.split(new RegExp(MARK, 'gm'))
  if (s[0].trim() || s.length === 1) out.push({ name: main, text: s[0] })
  for (let i = 1; i < s.length; i += 2) out.push({ name: s[i], text: s[i + 1].replace(/^\n/, '').replace(/\n$/, '') })
  return out
}
/** All files, with later parts added to the end of earlier ones. */
export function readFiles(text: string, main: string): Files {
  const out: Files = {}
  for (const p of parts(text, main)) out[p.name] = p.name in out ? join(p.name, out[p.name], p.text) : p.text
  return out
}
export const join = (name: string, a: string, b: string) => (!a.trim() ? b : !b.trim() ? a : /\.html$/.test(name) ? addHtml(a, b) : `${a.trimEnd()}\n\n${trim(b)}\n`)

/** Puts a new part into a page: at `<!-- next part -->`, or before the end of the body. A header goes before `<main>` and a footer after it. */
function addHtml(page: string, part: string) {
  const slot = page.lastIndexOf('<!-- next part -->'), main = page.search(/<main[\s>]/), end = page.search(/(\s*<script\b[^>]*>[^<]*<\/script>)*\s*<\/body>/), kind = /^\s*(?:<!--[\s\S]*?-->\s*)*<(header|footer)\b/.exec(part)?.[1], text = trim(part)
  const inside = slot > main && main >= 0
  const at = inside && kind === 'header' ? page.lastIndexOf('\n', main) + 1 : slot >= 0 && !(inside && kind === 'footer') ? page.lastIndexOf('\n', slot) + 1 : end < 0 ? page.length : end
  if (at === end && end >= 0) return `${page.slice(0, at)}\n${text}${page.slice(at)}`
  return `${page.slice(0, at)}${at && page[at - 1] !== '\n' ? '\n' : ''}${text}\n${page.slice(at)}`
}

/** The file that unmarked code of a step belongs to. */
export const mainFile = (s: { file?: string; start?: string }, fallback: string) => s.file ?? MARK.exec(s.start ?? '')?.[1] ?? fallback
