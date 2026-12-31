import { useEffect, useRef } from 'react'

const COLS = 50, ROWS = 27
const SHADE = '.,:;=+*#%@'

/** A stack of database discs, turned in 3D and drawn with characters. Data blocks wrap around each disc. */
function frame(t: number) {
  const out = Array(COLS * ROWS).fill(' '), z = new Float32Array(COLS * ROWS)
  const tilt = -0.5 + 0.08 * Math.sin(t * 0.6), ca = Math.cos(tilt), sa = Math.sin(tilt)
  const plot = (x: number, y: number, w: number, nx: number, ny: number, nz: number, dim: number) => {
    const y2 = y * ca - w * sa, z2 = y * sa + w * ca
    const ny2 = ny * ca - nz * sa, nz2 = ny * sa + nz * ca
    if (nz2 > 0.05) return
    const inv = 1 / (z2 + 6)
    const px = Math.round(COLS / 2 + x * inv * 73), py = Math.round(ROWS / 2 - y2 * inv * 38)
    if (px < 0 || px >= COLS || py < 0 || py >= ROWS) return
    const k = py * COLS + px
    if (inv <= z[k]) return
    z[k] = inv
    const light = Math.max(0, -0.5 * nx + 0.65 * ny2 - 0.6 * nz2) * dim
    out[k] = SHADE[Math.min(SHADE.length - 1, Math.floor(light * SHADE.length))]
  }
  for (let d = -1; d <= 1; d++) {
    const mid = d * 1.08, h = 0.36, turn = t * (0.5 + d * 0.16)
    for (let a = 0; a < 6.283; a += 0.022) {
      const c = Math.cos(a), s = Math.sin(a)
      const block = Math.floor(((a + turn) % 6.283) / 0.3927) % 3
      for (let y = -h; y <= h; y += 0.05) plot(1.55 * c, mid + y, 1.55 * s, c, 0, s, Math.abs(y) < 0.2 && block === 0 ? 0.25 : 1)
      for (let r = 0; r < 1.55; r += 0.055) plot(r * c, mid + h, r * s, 0, 1, 0, r > 1.3 ? 1 : 0.62)
    }
  }
  let text = ''
  for (let r = 0; r < ROWS; r++) text += out.slice(r * COLS, (r + 1) * COLS).join('') + '\n'
  return text
}

export function Database() {
  const ref = useRef<HTMLPreElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.textContent = frame(0.8)
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let id = 0, last = 0, seen = true
    const tick = (now: number) => {
      id = requestAnimationFrame(tick)
      if (!seen || now - last < 60) return
      last = now
      el.textContent = frame(0.8 + now / 1000)
    }
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting })
    io.observe(el)
    id = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(id); io.disconnect() }
  }, [])
  return <pre ref={ref} className="database" role="img" aria-label="A turning database made of text characters" />
}
