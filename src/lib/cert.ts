import { brand } from '../brand.ts'
import { courses, lessonsOf } from '../content/catalog.ts'
import type { Cert } from './progress.ts'

const W = 1600, H = 1131 // A4, landscape

/** Always the light colors, so it prints well. */
export async function drawCert(c: Cert): Promise<HTMLCanvasElement> {
  const head = '"Gabarito Variable", sans-serif', body = '"Figtree Variable", sans-serif', mono = '"JetBrains Mono Variable", monospace'
  await Promise.all([[`700 60px ${head}`], [`500 28px ${body}`], [`500 24px ${mono}`]].map(([f]) => document.fonts.load(f, 'Aa+·'))).catch(() => {})
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H
  const g = cv.getContext('2d')!, side = 430, x = side + 90
  g.fillStyle = '#fffffb'; g.fillRect(0, 0, W, H)
  g.fillStyle = '#0b1e3f'; g.fillRect(0, 0, side, H)
  g.textBaseline = 'middle'; g.textAlign = 'center'; g.font = `500 22px ${mono}`; g.fillStyle = '#f6d673'
  // The same dot field as the site, thinning toward the middle
  for (let py = 20; py < H; py += 34) for (let px = 22; px < side; px += 34) {
    const v = (Math.sin(px * 0.011 + 1) + Math.sin(py * 0.008) + Math.sin((px + py) * 0.007 + 2) + 3) / 6
    g.globalAlpha = Math.min(0.75, Math.hypot(px - side / 2, py - H / 2) / 620) * (0.35 + v * 0.65)
    g.fillText('··:+=*#'[Math.floor(v * 6.99)], px, py)
  }
  g.globalAlpha = 1; g.lineCap = g.lineJoin = 'round'
  g.beginPath(); g.arc(side / 2, H / 2, 112, 0, 7); g.fill()
  g.strokeStyle = '#0b1e3f'; g.lineWidth = 24; g.beginPath(); g.moveTo(side / 2 - 52, H / 2 + 26); g.lineTo(side / 2, H / 2 - 28); g.lineTo(side / 2 + 52, H / 2 + 26); g.stroke()

  g.textAlign = 'left'
  const text = (s: string, y: number, weight: number, size: number, font: string, color: string, max = W - x - 80) => {
    do { g.font = `${weight} ${size}px ${font}`; size -= 2 } while (g.measureText(s).width > max && size > 18)
    g.fillStyle = color; g.fillText(s, x, y)
  }
  const ink = '#0b1e3f', dim = '#525d75', ochre = '#805a14', course = courses[c.course]
  text(brand.name, 130, 700, 46, head, ink)
  text('This certifies that', 330, 500, 32, body, dim)
  text(c.name, 410, 700, 92, head, ink)
  text('completed every lesson and project of', 505, 500, 32, body, dim)
  text(course.title, 590, 700, 72, head, ochre)
  const projects = lessonsOf(course).filter((l) => l.project).length
  const steps = lessonsOf(course).flatMap((l) => l.steps).filter((s) => s.t !== 'read').length
  text(`${lessonsOf(course).filter((l) => !l.project).length} lessons, ${steps} exercises and ${projects} ${projects === 1 ? 'project' : 'projects'}`, 680, 500, 30, body, ink)
  if (c.date) {
    const [yy, mm, dd] = c.date.split('-').map(Number)
    text(new Date(yy, mm - 1, dd).toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' }), 950, 600, 32, body, ink)
    text(`Certificate ${c.id}`, 1000, 500, 26, body, dim)
  } else text('Sample', 975, 600, 32, body, dim)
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
  pdf.addImage((await drawCert(c)).toDataURL('image/png'), 'PNG', 0, 0, 297, 210)
  await save(pdf.output('blob'), `${courses[c.course].title.replace(/\s+/g, '-').toLowerCase()}-certificate.pdf`)
}
