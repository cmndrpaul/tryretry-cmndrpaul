import { transform } from 'sucrase'
import type { Files } from '../../content/files.ts'
import type { RunError } from '../run.ts'
import { compile } from '../js/compile.ts'
import { NotReadable, plain, reactFiles } from './compile.ts'
import type { FromFrame, Setup, ToFrame } from './frame.ts'
import { tags } from './html.ts'
import { TOOLS } from './tools.ts'

/** One page to show or to check. `probe` is the body of an async function that uses the tools in tools.ts. `reload` runs after the page was loaded again. */
export type PageJob = { files: Files; lang: 'web' | 'react'; server?: string; inputs?: string[]; probe?: string; reload?: string; /** React: what to show in place of `App`. */ demo?: string }
export type PageDone = { error?: RunError; text: string; logs: string[]; noApp?: boolean; value?: string; /** Why a probe stopped. */ bad?: string }

const LIMIT = 8000
const EMPTY = '<!DOCTYPE html>\n<html lang="en">\n<head><meta name="viewport" content="width=device-width, initial-scale=1"></head>\n<body><div id="root"></div></body>\n</html>'
const texts: Record<string, Promise<string> | undefined> = {}
const text = (name: string, get: () => Promise<{ default: string }>) => texts[name] ??= get().then((m) => m.default, (e) => { texts[name] = undefined; throw e })
export const frameText = () => text('frame', () => import('../gen/frame.txt?raw')), reactText = () => text('react', () => import('../gen/react.txt?raw'))

const base64 = (s: string) => { let out = ''; for (const b of new TextEncoder().encode(s)) out += String.fromCharCode(b); return btoa(out) }
const url = (code: string, name: string) => `data:text/javascript;charset=utf-8;name=${name};base64,${base64(code)}`
const quote = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;'), unquote = (s: string) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
const own = (src: string | undefined) => src?.replace(/^\.?\//, '').replace(/[?#].*$/, '') ?? ''

/** Puts the other files into the page. Scripts get their guards here, and keep their lines. */
export function fillPage(html: string, files: Files): string {
  let out = '', at = 0
  for (const t of tags(html)) {
    if (t.close) continue
    const raw = html.slice(t.start, t.end)
    if (t.name === 'link' && /stylesheet/i.test(t.attrs.rel ?? '') && own(t.attrs.href) in files) { out += `${html.slice(at, t.start)}<style${t.attrs.media ? ` media="${quote(t.attrs.media)}"` : ''}>${files[own(t.attrs.href)].replace(/<\/style/gi, '<\\/style')}</style>`; at = t.end; continue }
    if (t.name === 'link' && t.attrs.href && !t.attrs.href.startsWith('data:')) { out += html.slice(at, t.start); at = t.end; continue }
    if (t.name === 'script' && /^(|module|(text|application)\/javascript)$/.test(t.attrs.type ?? '')) {
      const src = t.attrs.src, file = own(src), module = t.attrs.type === 'module'
      // A file that is not there, or not there yet, is left out. lint.ts explains a wrong name.
      if (src !== undefined && !(file in files)) { out += html.slice(at, t.start); at = html.indexOf('>', t.bodyEnd!) + 1 || t.bodyEnd!; continue }
      const name = src === undefined ? 'index.html' : file, code = src === undefined ? `${'\n'.repeat(t.bodyLine! - 1)}${t.body}` : files[file]
      let done = ''
      if (module) { const c = compile(code); if ('error' in c) throw new NotReadable({ code: 'SyntaxError', message: `${c.error.message}\n${c.error.near}`, position: c.error.line, file: name }); done = `(async (__need, __out) => {"use strict"; ${c.code}\n})((n) => { throw Object.assign(new Error(n), { code: 'MODULE' }) }, {})` } else done = plain(code, name)
      out += `${html.slice(at, t.start)}<script src="${url(done, name)}"${module || (src !== undefined && 'defer' in t.attrs) ? ' defer' : ''}${t.attrs.id ? ` id="${quote(t.attrs.id)}"` : ''}>`; at = t.bodyEnd!; continue
    }
    if (/\son\w+\s*=/i.test(raw)) {
      const safe = raw.replace(/(\son\w+\s*=\s*)("[^"]*"|'[^']*')/gi, (m, a: string, v: string) => { const c = compile(`(function () {${unquote(v.slice(1, -1))}\n})`, 'script'); return 'error' in c ? m : `${a}"${quote(c.code.replace(/^\(function \(\) \{/, '').replace(/\n\}\)\s*;?$/, ''))}"` })
      out += html.slice(at, t.start) + safe; at = t.end
    }
  }
  return out + html.slice(at)
}

/** A short example may be only a part of a page. It then uses the style sheet and the script that come with it. */
function whole({ 'index.html': html, 'style.css': css, 'script.js': js }: Files) {
  if (html === undefined || /<(!doctype|html|head|link|script)\b/i.test(html)) return html
  return html + (js === undefined ? '' : '\n<script src="script.js"></script>') + (css === undefined ? '' : '\n<link rel="stylesheet" href="style.css">')
}
const rule = () => `default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' data:; style-src 'unsafe-inline'; img-src ${new URL("images/", document.baseURI).href} data: blob:; font-src data:; media-src data: blob:; form-action 'none'; base-uri 'none'`
async function source(job: PageJob, live: boolean, saved: Record<string, string>): Promise<string> {
  const isReact = job.lang === 'react', [frame, react] = await Promise.all([frameText(), isReact ? reactText() : ''])
  const files = isReact && job.demo ? { ...job.files, 'App.jsx': `${job.files['App.jsx'] ?? ''}\nexport const __demo = () => <>${job.demo}</>` } : job.files
  const setup: Setup = { live, server: undefined, inputs: job.inputs ?? [], saved, source: job.files, modules: isReact ? reactFiles(files) : undefined }
  if (job.server) { const c = compile(job.server); if ('error' in c) throw new Error(`Practice server: ${c.error.message}`); setup.server = c.code }
  const html = whole(job.files) ?? (isReact ? EMPTY.replace('</head>', job.files['style.css'] ? '<link rel="stylesheet" href="style.css"></head>' : '</head>') : ''), page = fillPage(html, job.files)
  const doctype = /^\s*<!doctype[^>]*>/i.exec(page)?.[0] ?? ''
  return `${doctype}<meta http-equiv="Content-Security-Policy" content="${rule()}">${react && `<script>${react}</script>`}<script>window.__setup=${JSON.stringify(setup).replace(/</g, '\\u003c')}</script><script>${frame}</script>${page.slice(doctype.length)}`
}

export type Open = { el: HTMLIFrameElement; send: (m: ToFrame) => void; close: () => void }
/** Puts a page into a sandboxed frame. It has no access to this app: no shared storage, no network, no way to open or change other pages. */
export function openFrame(srcdoc: string, on: (m: FromFrame) => void, place: (el: HTMLIFrameElement) => void): Open {
  const el = document.createElement('iframe')
  let port: MessagePort | undefined, loads = 0
  const hello = (e: MessageEvent) => {
    // Only the first message counts. It comes from our own code, which runs before the learner's.
    if (e.source !== el.contentWindow || e.data !== 'hello' || port || !e.ports[0]) return
    port = e.ports[0]; port.onmessage = ({ data }) => on(data); removeEventListener('message', hello)
  }
  addEventListener('message', hello)
  el.onload = () => { if (++loads > 1) on({ gone: true }) }
  el.setAttribute('sandbox', 'allow-scripts allow-forms'); el.setAttribute('allow', 'focus-without-user-activation'); el.referrerPolicy = 'no-referrer'
  el.srcdoc = srcdoc; place(el)
  return { el, send: (m) => port?.postMessage(m), close: () => { removeEventListener('message', hello); port?.close(); el.remove() } }
}
/** The page as a text for a live frame, or the reason it cannot be read. */
export async function readyPage(job: PageJob, saved: Record<string, string> = {}): Promise<{ srcdoc: string } | { error: RunError }> {
  try { return { srcdoc: await source(job, true, saved) } } catch (e) { return { error: e instanceof NotReadable ? e.at : { code: 'ENGINE', message: String((e as Error)?.message ?? e) } } }
}

const wrap = (probe: string, react: boolean) => {
  const code = `(__t) => { const { ${TOOLS.join(', ')} } = __t; return (async () => {${probe}\n})() }`
  return react ? transform(code, { transforms: ['jsx', 'imports'], jsxRuntime: 'automatic', production: true }).code : code
}
/** Is the connection to blame for a picture that did not load? A picture that does not exist is the learner's own mistake. */
const lostOnTheWay = async (src: string) => {
  if (!src.startsWith(new URL('images/', document.baseURI).href)) return false
  try { const r = await fetch(src, { cache: 'reload' }); return r.ok ? /^image\//.test(r.headers.get('content-type') ?? '') : r.status !== 404 } catch { return true }
}
const TRIES = 4
/** Loads a page out of sight, at the size of a computer screen, and looks at it with a probe. */
export async function runPage(job: PageJob, saved: Record<string, string> = {}, round = 1): Promise<PageDone> {
  const done: PageDone = { text: '', logs: [] }
  let srcdoc: string, probe = ''
  try { srcdoc = await source(job, false, saved); if (job.probe) probe = wrap(job.probe, job.lang === 'react') } catch (e) { return { ...done, error: e instanceof NotReadable ? e.at : { code: 'ENGINE', message: String((e as Error)?.message ?? e) } } }
  let kept = saved, again = false
  await new Promise<void>((finish) => {
    const stop = () => { clearTimeout(late); frame.close(); finish() }, late = setTimeout(() => { done.error ??= { code: 'TIMEOUT', message: 'Stopped after 8 seconds.' }; stop() }, LIMIT)
    const frame = openFrame(srcdoc, (m) => {
      if ('gone' in m) { done.bad = 'The page was left'; done.error ??= { code: 'LEFT', message: '' }; stop() }
      else if ('log' in m) done.logs.push(m.log)
      else if ('saved' in m) kept = m.saved
      else if ('error' in m) { done.error ??= m.error; if (m.error.code === 'TIMEOUT') stop() }
      else if ('ready' in m) {
        done.text = m.ready.text; done.noApp = m.ready.noApp
        const go = () => { if (probe && !done.error) frame.send({ probe, id: 1 }); else stop() }
        // Without its pictures, a correct page has the wrong size. So it is not judged, but loaded again.
        if (probe && !done.error && m.ready.lost.length) Promise.all(m.ready.lost.map(lostOnTheWay)).then((l) => { if (l.includes(true)) { again = true; stop() } else go() }); else go()
      }
      else if ('width' in m) { frame.el.style.width = `${m.width}px`; frame.send({ ok: m.id }) }
      else if ('id' in m) { done.value = m.value; done.bad = m.bad; setTimeout(stop) }
    }, (el) => { el.className = 'practice-frame'; el.style.cssText = 'position:fixed;left:0;top:0;width:1280px;height:800px;border:0;opacity:0;pointer-events:none;z-index:-1;color-scheme:light'; el.tabIndex = -1; el.setAttribute('aria-hidden', 'true'); document.body.append(el) })
  })
  if (again) {
    if (round === TRIES) return { ...done, error: { code: 'ENGINE', message: 'A picture did not load.' } }
    await new Promise((r) => setTimeout(r, 500 * 2 ** round))
    return runPage(job, saved, round + 1)
  }
  if (!job.reload || done.bad || done.error || done.value === 'false') return done
  const second = await runPage({ ...job, probe: job.reload, reload: undefined }, kept)
  return { ...second, value: done.value === undefined || done.value === 'true' ? second.value : JSON.stringify([done.value, second.value]) }
}
