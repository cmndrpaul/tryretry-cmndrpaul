import type { Files } from '../../content/files.ts'
import { near1 } from '../grade-js.ts'
import type { Verdict } from '../grade.ts'
import { tags } from './html.ts'

const VOID = /^(area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)$/, OPTIONAL = /^(html|head|body|p|li|dt|dd|option|optgroup|tr|td|th|thead|tbody|tfoot|colgroup)$/
const HTML = 'a abbr address area article aside audio b base blockquote body br button canvas caption cite code col colgroup data datalist dd del details dfn dialog div dl dt em embed fieldset figcaption figure footer form h1 h2 h3 h4 h5 h6 head header hgroup hr html i iframe img input ins kbd label legend li link main map mark menu meta meter nav noscript object ol optgroup option output p param picture pre progress q rp rt ruby s samp script search section select slot small source span strong style sub summary sup svg table tbody td template textarea tfoot th thead time title tr track u ul var video wbr'.split(' ')
const no = (title: string, why: string): Verdict => ({ ok: false, title, why })

/** Mistakes that a browser passes over in silence. They are only shown when a check fails too. */
export function lint(files: Files, all: Files = files): Verdict | undefined {
  for (const [name, text] of Object.entries(files)) { const v = /\.html$/.test(name) ? lintHtml(text, all) : /\.css$/.test(name) ? lintCss(text, name) : undefined; if (v) return v }
}
function lintHtml(html: string, files: Files): Verdict | undefined {
  const open: { name: string; line: number }[] = [], where = Object.keys(files).filter((f) => f !== 'index.html').map((f) => `\`${f}\``).join(' and ')
  let svg = 0
  for (const t of tags(html)) {
    const at = `Line ${t.line}: `
    if (t.name === 'svg') svg += t.close ? -1 : 1
    if (Object.values(t.attrs).some((v) => v[0] === '\0')) return no('A quote is not closed', `${at}inside \`<${t.name}>\`, a value starts with a quote mark that has no partner. Everything after it is swallowed.`)
    if (!svg && !t.name.includes('-') && !HTML.includes(t.name) && t.name !== 'svg') { const near = HTML.find((x) => x.length > 2 && near1(x, t.name)); return no(`There is no <${t.name}> element`, `${at}${near ? `did you mean \`<${near}>\`? ` : ''}The browser shows an unknown element as plain text without any meaning.`) }
    if (t.close) {
      if (VOID.test(t.name)) continue
      const i = open.findLastIndex((o) => o.name === t.name)
      if (i < 0) { if (t.name !== 'p') return no(`</${t.name}> closes nothing`, `${at}there is no open \`<${t.name}>\` for this closing tag. Check the spelling of the opening one, or remove it.`); continue }
      const left = open.slice(i + 1).find((o) => !OPTIONAL.test(o.name))
      if (left) return no(`<${left.name}> is not closed`, `Line ${left.line}: \`<${left.name}>\` has no \`</${left.name}>\` before the \`</${t.name}>\` in line ${t.line}. Elements close in the opposite order in which they were opened.`)
      open.length = i; continue
    }
    if (!VOID.test(t.name) && !(t.self && svg)) open.push(t)
    const src = t.name === 'link' && /stylesheet/i.test(t.attrs.rel ?? '') ? t.attrs.href : t.name === 'script' ? t.attrs.src : undefined
    if (t.name === 'link' && t.attrs.href?.endsWith('.css') && !/stylesheet/i.test(t.attrs.rel ?? '')) return no('The style sheet is not used', `${at}a \`<link>\` for styles needs \`rel="stylesheet"\`.`)
    if (src !== undefined && !(src.replace(/^\.?\//, '') in files)) return /^(https?:)?\/\//.test(src) ? no('There is no internet here', `${at}\`${src}\` cannot be loaded in the practice space. Use the files of this task.`) : no(`There is no file called ${src}`, `${at}${where ? `the other files here are called ${where}. ` : ''}File names must match exactly.`)
  }
  const left = open.find((o) => !OPTIONAL.test(o.name))
  if (left) return no(`<${left.name}> is not closed`, `Line ${left.line}: \`<${left.name}>\` never gets its \`</${left.name}>\`. Everything after it lands inside it.`)
}

/** Rules, declarations and brackets of a style sheet, with the browser itself as the judge of names and values. */
function lintCss(css: string, name: string): Verdict | undefined {
  const s = css.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')), lineAt = (i: number) => s.slice(0, i).split('\n').length, at = (i: number) => `${name}, line ${lineAt(i)}: `
  if (/\/\*/.test(s)) return no('A comment is not closed', `${at(s.indexOf('/*'))}a comment that starts with \`/*\` ends with \`*/\`.`)
  const slash = s.search(/^\s*\/\//m); if (slash >= 0) return no('CSS has no // comments', `${at(s.indexOf('//', slash))}write \`/* like this */\`. With \`//\`, the next rule is lost.`)
  const props = typeof CSS === 'undefined' ? [] : [...getComputedStyle(document.documentElement)], stack: number[] = []
  let from = 0, quote = '', round = 0
  const declaration = (text: string, i: number): Verdict | undefined => {
    const t = text.trim(), pos = i + text.search(/\S/)
    if (!t || t.startsWith('@')) return
    const m = /^([\w-]+)\s*:\s*([\s\S]*)$/.exec(t)
    if (!m) return no('A line cannot be read', `${at(pos)}\`${t.split('\n')[0]}\` is not a declaration. It needs a property, a colon and a value, such as \`color: navy;\`.`)
    const [, p, v] = m
    if (/\n\s*[\w-]+\s*:/.test(v)) return no('A semicolon is missing', `${at(pos)}\`${t.split('\n')[0].trim()}\` needs a \`;\` at the end. Without it, the browser drops this line and the next one.`)
    if (p.startsWith('--') || typeof CSS === 'undefined') return
    if (!CSS.supports(p, 'inherit')) { const near = [...props, 'margin', 'padding', 'border', 'background', 'font', 'flex', 'grid', 'gap', 'border-radius', 'grid-template-columns'].find((x) => near1(x, p)); return no(`CSS has no property ${p}`, `${at(pos)}${near ? `did you mean \`${near}\`? ` : ''}The browser skips a line it does not know, without any message.`) }
    const value = v.replace(/!important/, '').trim()
    if (!value) return no(`${p} has no value`, `${at(pos)}put a value after the colon.`)
    if (!CSS.supports(p, value)) return no(`${p} does not take that value`, `${at(pos)}the browser cannot use \`${value}\` for \`${p}\`, so it skips the line. ${/^-?[\d.]+$/.test(value) ? 'A length needs a unit, such as `px` or `rem`.' : /\d\s+(px|rem|em|%)/.test(value) ? 'Write the number and the unit without a space.' : 'Check the spelling and the unit.'}`)
  }
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (quote) { if (c === '\\') i++; else if (c === quote) quote = ''; else if (c === '\n') return no('A quote is not closed', `${at(i - 1)}text needs the same quote mark at both ends.`); continue }
    if (c === '"' || c === "'") quote = c
    else if (c === '(') round++
    else if (c === ')') round--
    else if (c === '{') {
      const head = s.slice(from, i), dot = head.lastIndexOf('\n', head.trimEnd().length)
      if (stack.length && /^[\s\S]*:[^{};]*\n[^:;]*$/.test(head) && !/^\s*[&@.#:[>+~]/.test(head) && CSS_LINE.test(head.trim().split('\n')[0])) return no('A semicolon or bracket is missing', `${at(from + dot)}something before this rule is not finished. Each line ends with \`;\`, and each rule ends with \`}\`.`)
      if (!head.trim()) return no('A rule has no selector', `${at(i)}write in front of \`{\` what the rule is for, such as \`h1\`.`)
      if (stack.length && !/^\s*@/.test(s.slice(stack.at(-1), stack.at(-1)! + 200)) && !/^\s*[&@.#:[>+~]/.test(head) && /^\s*[\w-]+[^{:]*$/.test(head)) return no('A rule is not closed', `${at(stack.at(-1)! + s.slice(stack.at(-1)).search(/\S/))}this rule has no \`}\` before the next one starts in line ${lineAt(i)}.`)
      stack.push(from); from = i + 1
    } else if (c === '}') { if (!stack.length) return no('One bracket too many', `${at(i)}this \`}\` closes nothing. Remove it, or look for a missing \`{\` above.`); if (s.slice(stack.at(-1), from).trim().startsWith('@') && !s.slice(from, i).includes(':')) { stack.pop(); from = i + 1; continue } const v = declaration(s.slice(from, i), from); if (v) return v; stack.pop(); from = i + 1 }
    else if (c === ';' && !round) { if (stack.length) { const v = declaration(s.slice(from, i), from); if (v) return v } from = i + 1 }
  }
  if (stack.length) return no('A rule is not closed', `${at(stack[0] + Math.max(0, s.slice(stack[0]).search(/\S/)))}this rule never gets its \`}\`, so everything after it is lost.`)
  if (s.slice(from).trim()) return no('Something is left over', `${at(from + s.slice(from).search(/\S/))}\`${s.slice(from).trim().split('\n')[0]}\` stands outside every rule. Check for a missing \`{\`.`)
}
const CSS_LINE = /^[\w-]+\s*:/
