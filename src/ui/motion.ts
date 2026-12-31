/** Everything that fades up. Items of one screen follow each other. Never list an element inside another listed one. */
const RISE = [
  '.top > .wrap', '.site .wrap', '.empty > *',
  '.hero > div:first-child > *', '.shelf', '.mistake > div:first-child > *', '.mistake > div:last-child',
  '.langs > :is(h2, p)', '.langs h3', '.langs li', '.proof > div:first-child > *', '.proof .paper',
  '.explore > .head', '.finder', '.explore section > .head', '.card', '.blank',
  '.mine > h1', '.switch', '.row', '.suggest > .head',
  '.course aside > div', '.course section', '.certs > h1', '.certs > section', '.gate > div',
  '.stage > div > :not(.options)', '.option',
].join()
const calm = matchMedia('(prefers-reduced-motion: reduce)')

/** Fades new content up when it is on screen: after a reload, on a new page, and while scrolling. */
export function watchRise(root: HTMLElement) {
  const seen = new WeakSet<Element>(), waiting = new Set<Element>()
  const show = (el: Element) => { eye.unobserve(el); waiting.delete(el); el.removeAttribute('data-rise') }
  const eye = new IntersectionObserver((all) => {
    const now = all.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top || a.boundingClientRect.left - b.boundingClientRect.left)
    now.forEach(({ target: el }, i) => {
      show(el)
      if (calm.matches) return
      const quick = !!el.closest('.stage')
      el.animate([{ opacity: 0, translate: `0 ${quick ? 14 : 28}px` }, { opacity: 1, translate: '0 0' }],
        { duration: quick ? 420 : 700, delay: Math.min(i * (quick ? 45 : 65), quick ? 240 : 520), easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards' })
    })
    // A fast scroll can jump over content. It is simply there when the reader comes back.
    if (now.length) for (const el of waiting) if (!el.isConnected || el.getBoundingClientRect().bottom < 0) show(el)
  }, { rootMargin: '0px 0px -32px 0px' })
  const add = (el: Element) => {
    if (seen.has(el)) return
    seen.add(el); waiting.add(el)
    // An attribute, not a class: React rewrites class names, and without this mark the element is simply visible.
    el.setAttribute('data-rise', 'wait'); eye.observe(el)
  }
  new MutationObserver((changes) => {
    if (calm.matches) return
    for (const c of changes) for (const n of c.addedNodes) if (n instanceof Element) { if (n.matches(RISE)) add(n); n.querySelectorAll(RISE).forEach(add) }
  }).observe(root, { childList: true, subtree: true })
}

/** Cross-fades a change of the whole page, such as light to dark. */
export function fadeTo(change: () => void) {
  if (calm.matches || !document.startViewTransition) change()
  else document.startViewTransition(change)
}
