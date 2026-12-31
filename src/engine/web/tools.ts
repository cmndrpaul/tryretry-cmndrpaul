import type { Clock } from '../js/clock.ts'

/** Small tools for the checks of a course. They look at the page as a person would, and use it with clicks and keys. */
export type Hooks = { clock: Clock; idle: () => Promise<void>; drawn: () => Promise<void>; width: (px: number) => Promise<void>; logs: string[]; warnings: string[]; alerts: string[]; left: string[]; source: Record<string, string>; show?: (el: unknown) => void }
type Target = string | Element

const ROLES: Record<string, string> = {
  button: 'button,input[type=button],input[type=submit],input[type=reset],summary', link: 'a[href]', heading: 'h1,h2,h3,h4,h5,h6', img: 'img:not([alt=""])', checkbox: 'input[type=checkbox]', radio: 'input[type=radio]', slider: 'input[type=range]', combobox: 'select',
  textbox: 'textarea,input:not([type]),input[type=text],input[type=email],input[type=tel],input[type=url],input[type=password],input[type=search],input[type=number],input[type=date],input[type=time]',
  list: 'ul,ol', listitem: 'li', navigation: 'nav', main: 'main', banner: 'header', contentinfo: 'footer', dialog: 'dialog', table: 'table', form: 'form', article: 'article', status: 'output', alert: '',
}
const squash = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim()

export function makeTools(h: Hooks) {
  const $$ = (t: Target, inside: ParentNode = document): HTMLElement[] => (typeof t === 'string' ? [...inside.querySelectorAll<HTMLElement>(t)] : [t as HTMLElement])
  const $ = (t: Target, inside?: ParentNode): HTMLElement => { const e = $$(t, inside)[0]; if (!e) throw new Error(`Not found: ${t}`); return e }
  const visible = (t: Target) => { const e = $$(t)[0]; if (!e) return false; const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 && getComputedStyle(e).visibility === 'visible' && e.checkVisibility({ opacityProperty: true }) }
  const text = (t: Target = document.body) => { const e = $(t); return squash(e.innerText ?? e.textContent) }
  const words = (e: Element): string => [...e.childNodes].map((n) => (n.nodeType === 3 ? n.textContent : n instanceof HTMLImageElement ? n.alt : n instanceof Element && n.getAttribute('aria-hidden') !== 'true' && getComputedStyle(n).display !== 'none' ? n.getAttribute('aria-label') ?? words(n) : '')).join(' ')
  /** The name a screen reader says. A placeholder does not count, because it disappears. */
  const name = (t: Target): string => {
    const e = $(t) as HTMLInputElement, by = e.getAttribute('aria-labelledby')
    if (by) return squash(by.split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? '').join(' '))
    return squash(e.getAttribute('aria-label') || (e.labels?.length ? [...e.labels].map(words).join(' ') : '') || (e instanceof HTMLImageElement ? e.alt : '') || (/^(button|submit|reset)$/.test(e.type) && e.tagName === 'INPUT' ? e.value : '') || words(e) || e.title)
  }
  const role = (kind: string, called?: string | RegExp) => [...document.querySelectorAll<HTMLElement>([ROLES[kind] && ROLES[kind].split(',').map((s) => `${s}:not([role])`).join(','), `[role=${kind}]`].filter(Boolean).join(','))]
    .filter((e) => visible(e) && !e.closest('[aria-hidden=true]') && (called === undefined || (called instanceof RegExp ? called.test(name(e)) : name(e).toLowerCase() === called.toLowerCase())))
  const one = (kind: string, called: string | RegExp) => { const e = role(kind, called)[0]; if (!e) throw new Error(`No ${kind} called ${called}`); return e }
  const field = (called: string | RegExp) => { for (const k of ['textbox', 'combobox', 'checkbox', 'radio', 'slider']) { const e = role(k, called)[0]; if (e) return e } throw new Error(`No field called ${called}`) }

  const enabled = (t: Target) => { const e = $(t) as HTMLButtonElement; if (!visible(e)) throw new Error(`Not visible: ${typeof t === 'string' ? t : t.tagName}`); if (e.matches(':disabled')) throw new Error(`Disabled: ${typeof t === 'string' ? t : t.tagName}`); return e }
  const fire = (e: Element, type: string, C: new (type: string, o?: never) => Event = Event as never, more: object = {}) => e.dispatchEvent(new C(type, { bubbles: true, cancelable: true, composed: true, ...more } as never))
  const focusOn = (e: HTMLElement) => { const f = e.closest<HTMLElement>('a[href],button,input,select,textarea,summary,[tabindex],label'); if (f && f !== document.activeElement) f.focus() }
  const click = async (t: Target) => { const e = enabled(t); fire(e, 'pointerdown', PointerEvent); if (fire(e, 'mousedown', MouseEvent)) focusOn(e); fire(e, 'pointerup', PointerEvent); fire(e, 'mouseup', MouseEvent); e.click(); await h.idle() }
  const put = (e: HTMLInputElement, v: string) => { const P = e instanceof HTMLTextAreaElement ? HTMLTextAreaElement : e instanceof HTMLSelectElement ? HTMLSelectElement : HTMLInputElement; Object.getOwnPropertyDescriptor(P.prototype, 'value')!.set!.call(e, v) }
  const type = async (t: Target, s: string) => {
    const e = enabled(t) as unknown as HTMLInputElement; e.focus()
    if (/^(date|time|month|week|range|color|datetime-local)$/.test(e.type)) { put(e, s); fire(e, 'input', InputEvent); fire(e, 'change') }
    else for (const c of s) { if (c === '\n' && !(e instanceof HTMLTextAreaElement)) { await press('Enter', e); continue } if (!fire(e, 'keydown', KeyboardEvent, { key: c })) continue; if (e.maxLength >= 0 && e.value.length >= e.maxLength) continue; put(e, e.value + c); fire(e, 'input', InputEvent, { data: c, inputType: 'insertText' }); fire(e, 'keyup', KeyboardEvent, { key: c }) }
    await h.idle()
  }
  const clear = async (t: Target) => { const e = enabled(t) as unknown as HTMLInputElement; e.focus(); put(e, ''); fire(e, 'input', InputEvent, { inputType: 'deleteContentBackward' }); await h.idle() }
  const fill = async (t: Target, s: string) => { await clear(t); await type(t, s) }
  const choose = async (t: Target, what: string) => { const e = enabled(t) as unknown as HTMLSelectElement, o = [...e.options].find((x) => squash(x.text) === what || x.value === what); if (!o) throw new Error(`No option called ${what}`); e.focus(); put(e as never, o.value); fire(e, 'input'); fire(e, 'change'); await h.idle() }
  const stops = () => [...document.querySelectorAll<HTMLElement>('a[href],button,input,select,textarea,summary,[tabindex]')].filter((e) => e.tabIndex >= 0 && !e.matches(':disabled') && visible(e) && !e.closest('[inert]') && (!document.querySelector('dialog:modal') || e.closest('dialog:modal')))
  const press = async (key: string, t: Target = document.activeElement ?? document.body) => {
    const k = key.split('+').at(-1)!, e = $(t), more = { key: k === 'Space' ? ' ' : k, shiftKey: key.includes('Shift+'), ctrlKey: key.includes('Control+'), altKey: key.includes('Alt+'), metaKey: key.includes('Meta+') }
    if (t !== document.activeElement && e !== document.body) e.focus()
    if (fire(e, 'keydown', KeyboardEvent, more)) {
      if (k === 'Tab') { const all = stops(), i = all.indexOf(e); (all[(i + (more.shiftKey ? -1 : 1) + all.length) % all.length] ?? all[0])?.focus() }
      else if (k === 'Escape') { const d = document.querySelector<HTMLDialogElement>('dialog:modal'); if (d && fire(d, 'cancel')) d.close() }
      else if ((k === 'Enter' && e.matches('button,a[href],summary,input[type=submit],input[type=button]')) || (more.key === ' ' && e.matches('button,summary,input[type=checkbox],input[type=radio],input[type=submit],input[type=button]'))) e.click()
      else if (k === 'Enter' && e instanceof HTMLInputElement && e.form) { const go = e.form.querySelector<HTMLButtonElement>('button:not([type]),button[type=submit],input[type=submit]'); if (go) { if (!go.disabled) go.click() } else e.form.requestSubmit() }
    }
    fire(e, 'keyup', KeyboardEvent, more); await h.idle()
  }

  const wait = async (ms: number) => { const end = h.clock.time + ms; await h.idle(); while (h.clock.step(end)) await h.idle(); h.clock.skip(end); await h.idle(); await h.drawn(); await h.idle() }
  const until = async (ok: () => unknown, ms = 5000) => { const end = h.clock.time + ms; let late = false; for (;;) { await h.idle(); let r: unknown; try { r = ok() } catch { /* not yet */ } if (r) return r; if (!h.clock.step(end)) { if (late) return false; late = true; await h.drawn() } } }

  const style = (t: Target, prop: string, part?: string) => getComputedStyle($(t), part).getPropertyValue(prop.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`))
  const box = (t: Target) => { const { left, top, right, bottom, width, height } = $(t).getBoundingClientRect(); return { left, top, right, bottom, width, height } }
  const rules = (part: string) => { const out: { selector: string; media: string; style: CSSStyleDeclaration }[] = []; const go = (list: CSSRuleList, media: string) => { for (const r of list) { if (r instanceof CSSStyleRule && r.selectorText.includes(part)) out.push({ selector: r.selectorText, media, style: r.style }); const more = (r as CSSMediaRule).cssRules; if (more) go(more, r instanceof CSSMediaRule ? r.conditionText : media) } }; for (const s of document.styleSheets) go(s.cssRules, ''); return out }
  const paint = (c: string) => { const g = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })!; g.fillStyle = c; g.fillRect(0, 0, 1, 1); const [r, gr, b, a] = g.getImageData(0, 0, 1, 1).data; return [r, gr, b, a / 255] }
  /** How well text stands out from its background, from 1 to 21. Small text needs 4.5. */
  const contrast = (t: Target) => {
    const e = $(t), layers: number[][] = []
    for (let p: Element | null = e; p; p = p.parentElement) { const c = paint(getComputedStyle(p).backgroundColor); if (c[3] > 0) layers.push(c); if (c[3] === 1) break }
    const over = (top: number[], under: number[]) => [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3])), back = layers.reduceRight((under, l) => over(l, under), [255, 255, 255])
    const light = (c: number[]) => { const [r, g, b] = c.map((x) => { x /= 255; return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4 }); return .2126 * r + .7152 * g + .0722 * b }
    const a = light(over(paint(getComputedStyle(e).color), back)), b = light(back); return Math.round((Math.max(a, b) + .05) / (Math.min(a, b) + .05) * 100) / 100
  }
  return {
    $, $$, text, visible, name, role, button: (n: string | RegExp) => one('button', n), link: (n: string | RegExp) => one('link', n), field, style, box, rules, contrast,
    click, type, clear, fill, choose, press, wait, until,
    width: async (px: number) => { await h.width(px); await h.idle() }, phone: async () => { await h.width(375); await h.idle() }, computer: async () => { await h.width(1280); await h.idle() },
    fits: () => document.documentElement.scrollWidth <= innerWidth, logs: () => [...h.logs], warnings: () => [...h.warnings], alerts: () => [...h.alerts], leaves: () => [...h.left], source: h.source,
    show: async (el: unknown) => { h.show?.(el); await h.idle() },
  }
}
export type Tools = ReturnType<typeof makeTools>
/** Names the checks can use. */
export const TOOLS = ['$', '$$', 'text', 'visible', 'name', 'role', 'button', 'link', 'field', 'style', 'box', 'rules', 'contrast', 'click', 'type', 'clear', 'fill', 'choose', 'press', 'wait', 'until', 'width', 'phone', 'computer', 'fits', 'logs', 'warnings', 'alerts', 'leaves', 'source', 'show']
