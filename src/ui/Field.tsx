import { useEffect, useRef } from 'react'

const GAP = 24
const GLYPHS = ['·', '·', ':', '+', '=', '*', '#']

/** The site background: a sheet of dots that swells into characters in slow waves and around the pointer. */
export function Field() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const cv = ref.current!, g = cv.getContext('2d')!
    const still = matchMedia('(prefers-reduced-motion: reduce)')
    let w = 0, h = 0, id = 0, last = -1e9, px = -999, py = -999, heat = 0
    const size = () => {
      const d = Math.min(devicePixelRatio || 1, 2)
      w = innerWidth; h = innerHeight; cv.width = w * d; cv.height = h * d
      g.setTransform(d, 0, 0, d, 0, 0); last = -1e9
    }
    const draw = (t: number) => {
      g.clearRect(0, 0, w, h)
      g.fillStyle = getComputedStyle(cv).color
      g.font = '500 13px "JetBrains Mono Variable", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'
      for (let y = GAP / 2; y < h; y += GAP) for (let x = GAP / 2; x < w; x += GAP) {
        const wave = Math.sin(x * 0.0052 + t * 0.22) + Math.sin(y * 0.0071 - t * 0.17) + Math.sin((x + y) * 0.0043 + t * 0.12)
        const near = heat * Math.exp(-((x - px) ** 2 + (y - py) ** 2) / 14000)
        const v = Math.min(1, Math.max(0, (wave + 0.4) / 3.4) + near * 0.8)
        g.globalAlpha = 0.16 + v * 0.3
        g.fillText(GLYPHS[Math.min(GLYPHS.length - 1, Math.floor(v * GLYPHS.length))], x, y)
      }
    }
    const tick = (now: number) => {
      id = requestAnimationFrame(tick)
      if (now - last < 90) return
      last = now; heat *= 0.94; draw(now / 1000)
    }
    const start = () => { cancelAnimationFrame(id); if (still.matches) draw(4); else id = requestAnimationFrame(tick) }
    const move = (e: PointerEvent) => { px = e.clientX; py = e.clientY; heat = 1 }
    const resize = () => { size(); if (still.matches) draw(4) }
    size(); start()
    document.fonts?.load('500 13px "JetBrains Mono Variable"').then(() => still.matches && draw(4)).catch(() => {})
    addEventListener('resize', resize); addEventListener('pointermove', move, { passive: true }); still.addEventListener('change', start)
    const theme = new MutationObserver(() => still.matches && draw(4))
    theme.observe(document.documentElement, { attributes: true })
    return () => { cancelAnimationFrame(id); removeEventListener('resize', resize); removeEventListener('pointermove', move); still.removeEventListener('change', start); theme.disconnect() }
  }, [])
  return <canvas ref={ref} className="field" aria-hidden="true" />
}
