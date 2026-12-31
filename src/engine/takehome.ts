import { join, mainFile, parts, readFiles, type Files } from '../content/files.ts'
import { langs } from '../content/langs.ts'
import { note } from '../content/script.ts'
import type { Lang, Lesson, Step } from '../content/types.ts'
import { compile } from './js/compile.ts'
import { reactFiles } from './web/compile.ts'
import { tags } from './web/html.ts'

/** What the finished file needs from outside: pictures as data addresses, and the small React. */
export type Fetch = { picture: (path: string) => Promise<string>; react: () => Promise<string> }
type Made = { step: Step; mine: string }

/** Turns the learner's accepted answers into one file that works without this app. */
export async function takeHome(lesson: Lesson, work: Record<string, string>, lang: Lang, seed: string, get: Fetch): Promise<string> {
  const made = lesson.steps.flatMap((step, i): Made[] => { const mine = work[`${lesson.id}:${i}`]?.trimEnd(); return mine?.trim() && (step.t === 'build' || step.t === 'write') && (step.lang ?? lang) === lang ? [{ step, mine }] : [] })
  const head = langs[lang].head.replace(/FILE/g, lesson.file ?? 'main.mjs')
  if (lang === 'js' || lang === 'api') return program(lesson, made, lang, seed, head)
  const all: Files = {}, main = langs[lang].main
  let server: string | undefined
  for (const [i, { step, mine }] of made.entries()) {
    const file = mainFile(step as { file?: string; start?: string }, main); server = step.server ?? server
    for (const p of parts(step.page ?? '', file)) if (!all[p.name]?.trim()) all[p.name] = p.text
    // The first step brings the project as it was handed over. Later ones only add to it.
    if (!i && step.t === 'build') Object.assign(all, Object.fromEntries(Object.entries(readFiles(step.setup, file)).filter(([, t]) => t.trim())))
    const fresh = new Set<string>()
    for (const p of [...(i && step.t === 'build' && step.given ? parts(step.given, file) : []), ...parts(mine, file)]) { all[p.name] = step.t === 'build' || fresh.has(p.name) ? join(p.name, all[p.name] ?? '', p.text) : p.text; fresh.add(p.name) }
  }
  const named = lang === 'react' ? Object.entries(all).filter(([k]) => /\.jsx?$/.test(k)).flatMap(([, t]) => found(t)) : [], pictures: Record<string, string> = {}
  for (const path of new Set([...named, ...(lesson.pictures ?? [])])) pictures[path] = await get.picture(path)
  // React gets its pictures by name, so the code stays readable.
  for (const [k, t] of Object.entries(all)) if (lang === 'web' || !/\.jsx?$/.test(k)) all[k] = await inline(t, get)
  return lang === 'web' ? page(lesson, all, server, head, pictures) : app(lesson, all, server, head, pictures, await get.react())
}

const PICTURE = /(?<=["'(`])\.?\/?(images\/[\w./-]+\.(?:webp|png|jpe?g|svg|gif|avif))/g, found = (t: string) => [...t.matchAll(PICTURE)].map((m) => m[1])
/** Pictures of the course travel inside the file. */
async function inline(text: string, get: Fetch) {
  let out = text
  for (const path of new Set(found(text))) { const data = await get.picture(path); out = out.replace(new RegExp(`(["'(\`])\\.?/?${path.replace(/[.]/g, '\\.')}`, 'g'), (_, q: string) => q + data) }
  return out
}
const safe = (code: string) => code.replace(/<\/(script|style)/gi, '<\\/$1').replace(/<!--/g, '<\\!--')
/** Answers `fetch` as in the lesson, so that a finished page works without a server. */
const helper = (server?: string) => { if (!server) return ''; const c = compile(server); if ('error' in c) throw new Error(c.error.message); return `\n<script>
// The practice server of the lesson. Remove this block when you have a real server.
{
  const __turn = () => {}, __need = () => ({}), __out = {}, real = window.fetch;
${safe(c.code)}
  window.fetch = async (to, init) => { const at = new URL(String(to.url ?? to), 'http://localhost:3000/'); return at.origin === 'http://localhost:3000' ? __out.default(new Request(at, init)) : real(to, init) };
}
</script>` }
const comment = (lesson: Lesson, more: string) => `<!--\n${lesson.title}\n${note(more, ' ').replace(/^ {2}/gm, '')}\n-->`

const swap = (pictures: Record<string, string>) => (Object.keys(pictures).length ? `
<script>
// Pictures that the script asks for by name
{
  const pictures = ${JSON.stringify(pictures)};
  addEventListener('error', (e) => { const p = pictures[e.target.getAttribute?.('src')]; if (p) e.target.src = p }, true);
}
</script>` : '')

function page(lesson: Lesson, all: Files, server: string | undefined, head: string, pictures: Record<string, string> = {}) {
  let html = (all['index.html'] ?? '').replace(/^[ \t]*<!-- next part -->[ \t]*\n?/gm, ''), late = ''
  const own = (s?: string) => s?.replace(/^\.?\//, '') ?? ''
  for (const t of tags(html).reverse()) {
    if (t.close) continue
    if (t.name === 'link' && own(t.attrs.href) in all) html = `${html.slice(0, t.start)}<style>\n${safe(all[own(t.attrs.href)].trim())}\n</style>${html.slice(t.end)}`
    if (t.name === 'script' && own(t.attrs.src) in all) {
      const tag = `<script${t.attrs.type === 'module' ? ' type="module"' : ''}>\n${safe(all[own(t.attrs.src)].trim())}\n</script>`, end = html.indexOf('>', t.bodyEnd!) + 1
      // A script with defer waits for the page, so inside one file it goes to the end.
      if ('defer' in t.attrs) { late = `${tag}\n${late}`; html = html.slice(0, t.start).replace(/[ \t]*$/, '') + html.slice(end).replace(/^[ \t]*\n/, '') } else html = html.slice(0, t.start) + tag + html.slice(end)
    }
  }
  if (late) html = /<\/body>/i.test(html) ? html.replace(/[ \t]*<\/body>/i, () => `${late}</body>`) : `${html.trimEnd()}\n${late}`
  const doctype = /^\s*<!doctype[^>]*>\s*/i.exec(html)?.[0] ?? '<!DOCTYPE html>\n', rest = html.replace(/^\s*<!doctype[^>]*>\s*/i, ''), first = helper(server) + swap(pictures)
  return `${doctype.trim()}\n${comment(lesson, head)}\n${first ? rest.replace(/<head[^>]*>/i, (m) => m + first) : rest}\n`.replace(/\n+$/, '\n')
}

function app(lesson: Lesson, all: Files, server: string | undefined, head: string, pictures: Record<string, string>, react: string) {
  const code = Object.entries(reactFiles(all, false)).map(([n, t]) => `${JSON.stringify(n)}: function (require, exports) {${t}\n}`).join(',\n')
  const source = Object.entries(all).filter(([n]) => /\.jsx?$/.test(n)).map(([n, t]) => `// ${n}\n${t.trim()}`).join('\n\n')
  const html = all['index.html'], title = lesson.title.replace(/[<&]/g, ''), css = all['style.css'] ? `\n<style>\n${safe(all['style.css'].trim())}\n</style>` : ''
  const body = html ? page(lesson, { 'index.html': html, 'style.css': all['style.css'] ?? '' }, undefined, '').replace(/^[\s\S]*?<body[^>]*>|<\/body>[\s\S]*$/gi, '').trim() : '<div id="root"></div>'
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
${comment(lesson, `${head} Your code comes first, as you wrote it. Browsers cannot read JSX, so the same code follows in plain JavaScript, together with React. To keep working on it, make a project with: npm create vite@latest my-app -- --template react and paste your code into src/App.jsx.`)}${css}
<script type="text/plain">
${safe(source)}
</script>${helper(server)}
</head>
<body>
${body}
<script>${react}</script>
<script>
{
const packages = window.__react, ready = {}, pictures = ${JSON.stringify(pictures)};
const runtime = packages['react/jsx-runtime'], picture = (make) => (type, props, key) => make(type, type === 'img' && pictures[props.src] ? { ...props, src: pictures[props.src] } : props, key);
packages['react/jsx-runtime'] = { ...runtime, jsx: picture(runtime.jsx), jsxs: picture(runtime.jsxs) };
const files = {
${safe(code)}
};
const require = (name) => {
  if (packages[name]) return packages[name];
  if (/\\.css$/.test(name)) return {};
  const file = Object.keys(files).find((f) => [f, f.replace(/\\.jsx?$/, '')].includes(name.replace('./', '')));
  if (!ready[file]) files[file](require, ready[file] = {});
  return ready[file];
};
if (files['main.jsx']) require('main.jsx');
else packages['react-dom/client'].createRoot(document.getElementById('root')).render(packages.react.createElement(require('App.jsx').default));
}
</script>
</body>
</html>
`
}

const PROMPT = `// Asks a question in the terminal, like prompt in a browser.
import { readSync } from 'node:fs'
function prompt(question = '') {
  process.stdout.write(question + ' ')
  const bytes = [], one = Buffer.alloc(1)
  while (true) {
    try { if (!readSync(0, one) || one[0] === 10) break } catch (e) { if (e.code === 'EAGAIN') continue; break }
    bytes.push(one[0])
  }
  return Buffer.from(bytes).toString().trimEnd()
}`
function program(lesson: Lesson, made: Made[], lang: 'js' | 'api', seed: string, head: string) {
  const own = made.flatMap(({ step, mine }, i) => [...[step.t === 'build' ? (i ? step.given : step.setup) : ''].flatMap((t) => (t?.trim() ? [`// Typed for you\n${t.trim()}`] : [])), `${note('q' in step ? step.q : '', '//')}\n${mine.trim()}`]), text = own.join('\n'), needsDb = lang === 'api' && /\bdb\b/.test(text)
  const out = [`// ${lesson.title}\n${note(head, '//')}`]
  if (lang === 'api') out.push(`${needsDb ? "import { PGlite } from '@electric-sql/pglite'\n" : ''}import { serve } from '@hono/node-server'`)
  if (needsDb) out.push(`// A real PostgreSQL inside your program. It lives in memory, so every start begins with these rows.
const asText = (value) => value
const db = new PGlite({ parsers: { 1082: asText, 1114: asText, 1184: asText } })${seed.trim() ? `\nawait db.exec(\`\n${seed.trim().replace(/[\\`]|\$\{/g, '\\$&')}\n\`)` : ''}`)
  if (lang === 'js' && /\bprompt\s*\(/.test(text + (lesson.ending ?? ''))) out.push(PROMPT)
  out.push(...own)
  if (lesson.ending) out.push(lesson.ending)
  if (lang === 'api') out.push("// Starts the server\nserve({ fetch: app.fetch, port: +(process.env.PORT ?? 3000) }, (info) => console.log(`Your server answers at http://localhost:${info.port}. Press Ctrl and C to stop it.`))")
  return out.join('\n\n') + '\n'
}
