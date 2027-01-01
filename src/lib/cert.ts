import { brand } from '../brand.ts'
import { courses, lessonsOf } from '../content/catalog.ts'
import type { Cert } from './progress.ts'

const W = 1600, H = 1131 // A4, landscape
const ink = '#0b1e3f', dim = '#525d75', ochre = '#805a14', gold = '#f6d673', cream = '#fffffb'
const head = '"Gabarito Variable", sans-serif', body = '"Figtree Variable", sans-serif', mono = '"JetBrains Mono Variable", monospace'

/** Always the light colors, so it prints well. A larger scale gives a sharper picture for paper. */
export async function drawCert(c: Cert, scale = 1): Promise<HTMLCanvasElement> {
  await Promise.all([[`700 60px ${head}`], [`500 28px ${body}`], [`700 28px ${body}`], [`500 24px ${mono}`]].map(([f]) => document.fonts.load(f, 'Aa+·'))).catch(() => {})
  const cv = document.createElement('canvas'); cv.width = W * scale; cv.height = H * scale
  const g = cv.getContext('2d')!; g.scale(scale, scale); g.lineCap = g.lineJoin = 'round'; g.textBaseline = 'alphabetic'
  const metal = (x0: number, y0: number, x1: number, y1: number) => {
    const m = g.createLinearGradient(x0, y0, x1, y1)
    ;['#c9952c', gold, '#fbe9b0', '#e3b93f', '#b9852a', gold, '#c9952c'].forEach((color, i, all) => m.addColorStop(i / (all.length - 1), color))
    return m
  }
  const shade = (blur: number, y: number, draw: () => void) => { g.save(); g.shadowColor = 'rgba(11,30,63,.38)'; g.shadowBlur = blur * scale; g.shadowOffsetY = y * scale; draw(); g.restore() }

  // Paper, with fine lines like a banknote
  g.fillStyle = cream; g.fillRect(0, 0, W, H)
  const tint = g.createLinearGradient(0, 200, 900, H); tint.addColorStop(0, '#e6e8e6'); tint.addColorStop(1, 'rgba(255,255,251,0)')
  g.fillStyle = tint; g.fillRect(0, 0, W, H)
  const fade = g.createLinearGradient(420, 0, W, 0); fade.addColorStop(0, 'rgba(201,149,44,0)'); fade.addColorStop(1, 'rgba(201,149,44,.42)')
  g.strokeStyle = fade; g.lineWidth = 1.2
  for (let i = 0; i < 50; i++) { g.beginPath(); g.moveTo(380, 1180 + i * 6 - i * 21); g.bezierCurveTo(820, 1230 - i * 30, 1080, 560 + i * 17, W + 20, 900 - i * 19 + 160); g.stroke() }

  // The ribbon hangs from behind the wave
  const mx = 1324, my = 742
  g.fillStyle = ink; g.fillRect(mx - 127, 380, 254, H - 380)
  g.fillStyle = metal(0, 380, 0, H); g.fillRect(mx - 109, 380, 5, H - 380); g.fillRect(mx + 104, 380, 5, H - 380)

  // Gold under navy, as one wave
  shade(18, 6, () => { g.fillStyle = metal(0, 180, 620, 300); g.beginPath(); g.moveTo(0, 190); g.bezierCurveTo(190, 168, 420, 196, 620, 258); g.bezierCurveTo(400, 236, 130, 250, 0, 342); g.fill() })
  const wave = new Path2D('M0 0H1600V578C1440 592 1300 540 1160 462C930 334 720 222 470 176C290 144 130 158 0 182Z')
  const navy = g.createLinearGradient(0, 0, W, 420); navy.addColorStop(0, '#1d3560'); navy.addColorStop(1, ink)
  shade(30, 12, () => { g.fillStyle = navy; g.fill(wave) })
  g.save(); g.clip(wave)
  g.fillStyle = 'rgba(7,11,20,.34)'; g.fill(new Path2D('M520 0C720 64 850 190 1020 290C1210 402 1410 452 1600 440V0Z'))
  // The same dot field as the site
  g.font = `500 20px ${mono}`; g.textAlign = 'center'; g.fillStyle = gold
  for (let y = 16; y < 600; y += 30) for (let x = 12; x < W; x += 30) {
    const v = (Math.sin(x * 0.011 + 1) + Math.sin(y * 0.008) + Math.sin((x + y) * 0.007 + 2) + 3) / 6
    g.globalAlpha = 0.03 + v * 0.1; g.fillText('··:+=*'[Math.floor(v * 5.99)], x, y + 7)
  }
  g.restore()

  const arrow = (x: number, y: number, size: number, color: string, width: number) => { g.save(); g.translate(x, y); g.scale(size, size); g.translate(-15, -13.7); g.strokeStyle = color; g.lineWidth = width; g.stroke(new Path2D(brand.mark)); g.restore() }
  const x = 105, room = 1010
  arrow(x + 24, 84, 3.1, gold, 2.8)
  g.textAlign = 'left'; g.fillStyle = cream; g.font = `700 48px ${head}`; g.fillText(brand.name, x + 64, 100)

  // Letters with space between them, ending at a right edge
  const spaced = (s: string, right: number, y: number, gap: number) => { const w = [...s].map((l) => g.measureText(l).width + gap); let at = right - w.reduce((a, b) => a + b, -gap); [...s].forEach((l, i) => { g.fillText(l, at, y); at += w[i] }) }
  g.font = `700 124px ${head}`; g.fillStyle = metal(880, 70, 1500, 170); spaced('CERTIFICATE', W - 80, 158, 3)
  g.font = `700 46px ${head}`; g.fillStyle = cream; spaced('OF COMPLETION', W - 84, 224, 7)

  const fit = (s: string, weight: number, size: number, font: string, max = room) => { do { g.font = `${weight} ${size}px ${font}`; size -= 2 } while (g.measureText(s).width > max && size > 14) }
  const text = (s: string, y: number, weight: number, size: number, font: string, color: string, at = x, max = room) => { fit(s, weight, size, font, max); g.fillStyle = color; g.fillText(s, at, y) }
  const course = courses[c.course], lessons = lessonsOf(course)
  const projects = lessons.filter((l) => l.project).length, steps = lessons.flatMap((l) => l.steps).filter((s) => s.t !== 'read').length
  text(`${brand.name} recognizes the hard work`, 410, 500, 36, body, ink, x, 800)
  text('and dedication of', 458, 500, 36, body, ink)
  text(c.name, 556, 700, 78, head, ink)
  g.fillStyle = metal(x, 0, x + room, 0); g.fillRect(x, 584, room, 4)
  text('for completing every lesson and project of the course', 644, 500, 34, body, ink)
  text(course.title, 728, 700, 68, head, ochre)
  text(`${lessons.length - projects} lessons, ${steps} exercises and ${projects} ${projects === 1 ? 'project' : 'projects'}`, 786, 500, 32, body, dim)

  // Date and number, each on its own line
  const [yy, mm, dd] = (c.date || '').split('-').map(Number)
  const date = c.date ? new Date(yy, mm - 1, dd).toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' }) : 'Sample'
  for (const [i, [value, label]] of [[date, 'Date completed'], [c.date ? c.id : 'Sample', 'Certificate number']].entries()) {
    const at = x + i * 500
    text(value, 938, 700, 32, body, ink, at, 440)
    g.fillStyle = ink; g.fillRect(at, 958, 440, 2)
    text(label, 994, 500, 25, body, dim, at, 440)
  }
  text('tryretry-cmndrpaul.vercel.app', 1062, 500, 25, body, dim)

  // The seal
  const tail = (side: number) => { g.beginPath(); ([[22, 90], [134, 50], [212, 232], [146, 218], [112, 276]] as const).forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](mx + side * a, my + b)); g.closePath(); g.fillStyle = metal(mx + side * 20, my + 80, mx + side * 200, my + 260); g.fill() }
  shade(14, 6, () => { tail(-1); tail(1) })
  shade(22, 8, () => { g.beginPath(); for (let i = 0; i <= 720; i++) { const a = i * Math.PI / 360, r = 161 + 5 * Math.cos(a * 32); g.lineTo(mx + r * Math.cos(a), my + r * Math.sin(a)) } g.closePath(); g.fillStyle = metal(mx - 120, my - 120, mx + 120, my + 120); g.fill() })
  const disc = (r: number, color: string | CanvasGradient) => { g.beginPath(); g.arc(mx, my, r, 0, 7); g.fillStyle = color; g.fill() }
  disc(143, ink); disc(98, metal(mx - 80, my + 80, mx + 80, my - 80)); disc(93, ink)
  g.strokeStyle = gold; g.lineWidth = 2; g.beginPath(); g.arc(mx, my, 136, 0, 7); g.stroke()
  arrow(mx, my, 7.6, gold, 2.7)
  g.font = `700 23px ${head}`; g.fillStyle = gold; g.textAlign = 'center'
  const around = (s: string, top: boolean) => {
    const r = top ? 109 : 125, turn = [...s].map((l) => (g.measureText(l).width + 4) / 117), all = turn.reduce((a, b) => a + b, 0)
    let a = -all / 2
    ;[...s].forEach((l, i) => { g.save(); g.translate(mx, my); g.rotate((a + turn[i] / 2) * (top ? 1 : -1)); g.fillText(l, 0, top ? -r : r); g.restore(); a += turn[i] })
  }
  around(brand.name.toUpperCase(), true); around('COURSE COMPLETED', false)
  for (const side of [-1, 1]) { g.beginPath(); g.arc(mx + side * 117, my - 12, 4.5, 0, 7); g.fill() }
  return cv
}

type Downloads = { save?: (f: { filename: string; data: Blob }) => Promise<unknown> }
export async function save(blob: Blob, name: string) {
  const host = (window as unknown as { claude?: { use?: (n: string) => Promise<Downloads | null> } }).claude
  if (host?.use) {
    const d = await host.use('downloads').catch(() => null)
    if (d?.save) { await d.save({ filename: name, data: blob }); return }
    throw new Error('Downloads are not available in this preview.')
  }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name })
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 10000)
}
export async function downloadPdf(c: Cert) {
  const { jsPDF } = await import('jspdf')
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true })
  pdf.setProperties({ title: `${courses[c.course].title} certificate`, author: brand.name })
  pdf.addImage((await drawCert(c, 2)).toDataURL('image/png'), 'PNG', 0, 0, 297, 210)
  await save(pdf.output('blob'), `${courses[c.course].title.replace(/\s+/g, '-').toLowerCase()}-certificate.pdf`)
}
