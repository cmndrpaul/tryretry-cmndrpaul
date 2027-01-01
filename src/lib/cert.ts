import { brand } from '../brand.ts'
import { courses, lessonsOf } from '../content/catalog.ts'
import type { Cert } from './progress.ts'

const W = 1600, H = 1131 // A4, landscape
const ink = '#0b1e3f', dim = '#525d75', ochre = '#805a14', gold = '#f6d673', deep = '#c9952c', cream = '#fffffb'
const head = '"Gabarito Variable", sans-serif', body = '"Figtree Variable", sans-serif', mono = '"JetBrains Mono Variable", monospace'

/** Our own design: the arrow of the logo, drawn with one mark for every exercise of the course. Always the light colors, so it prints well. A larger scale gives a sharper picture for paper. */
export async function drawCert(c: Cert, scale = 1): Promise<HTMLCanvasElement> {
  await Promise.all([[`700 60px ${head}`], [`500 28px ${body}`], [`700 28px ${body}`], [`500 24px ${mono}`]].map(([f]) => document.fonts.load(f, 'Aa+·'))).catch(() => {})
  const cv = document.createElement('canvas'); cv.width = W * scale; cv.height = H * scale
  const g = cv.getContext('2d')!; g.scale(scale, scale); g.lineCap = g.lineJoin = 'round'
  const arrow = (x: number, y: number, size: number, color: string) => { g.save(); g.translate(x, y); g.scale(size, size); g.translate(-15, -13.7); g.strokeStyle = color; g.lineWidth = 2.8; g.stroke(new Path2D(brand.mark)); g.restore() }
  const fits = (s: string, weight: number, size: number, font: string, max: number) => { g.font = `${weight} ${size}px ${font}`; return g.measureText(s).width <= max }
  const text = (s: string, x: number, y: number, weight: number, size: number, font: string, color: string, max = 770) => { while (!fits(s, weight, size, font, max) && size > 16) size -= 2; g.fillStyle = color; g.fillText(s, x, y) }
  const course = courses[c.course], lessons = lessonsOf(course), x = 100, base = 951
  const projects = lessons.filter((l) => l.project).length, marks = lessons.map((l) => l.steps.filter((s) => s.t !== 'read').length), all = marks.reduce((a, b) => a + b, 0)

  g.fillStyle = cream; g.fillRect(0, 0, W, H)
  g.fillStyle = ink; g.fillRect(0, base, W, H - base)
  // The loop: lessons are groups of marks, and projects are gold
  const cx = 1212, cy = 494, size = 39, from = 12, to = 311, gap = 1.3, unit = (to - from) / (all + gap * (lessons.length - 1))
  let at = from + unit / 2
  g.lineWidth = Math.min(7, unit * Math.PI / 180 * 228 * 0.56); g.lineCap = 'butt'
  lessons.forEach((l, i) => {
    g.strokeStyle = l.project ? deep : ink
    for (let k = 0; k < marks[i]; k++, at += unit) { const a = at * Math.PI / 180, far = l.project ? 314 : 300; g.beginPath(); g.moveTo(cx + 228 * Math.cos(a), cy + 228 * Math.sin(a)); g.lineTo(cx + far * Math.cos(a), cy + far * Math.sin(a)); g.stroke() }
    at += unit * gap
  })
  g.strokeStyle = deep; g.lineWidth = 48; g.lineCap = 'round'
  g.beginPath(); g.moveTo(cx + 5.3 * size, cy - 8.5 * size); g.lineTo(cx + 5.3 * size, cy - 4.4 * size); g.lineTo(cx + 1.2 * size, cy - 4.4 * size); g.stroke()
  g.textAlign = 'center'
  text(String(all), cx, cy + 52, 700, 150, head, ink, 330)
  text('exercises solved', cx, cy + 102, 500, 32, body, dim, 330)

  g.textAlign = 'left'
  arrow(x + 24, 102, 3.1, ochre)
  text(brand.name, x + 64, 118, 700, 48, head, ink)
  text('Certificate of completion', x, 262, 700, 44, head, ochre)
  // A long name takes two lines
  const words = c.name.split(' '), lines = [c.name]
  if (words.length > 1 && !fits(c.name, 700, 62, head, 770)) {
    const cut = words.map((_, i) => [words.slice(0, i).join(' '), words.slice(i).join(' ')]).slice(1).sort((a, b) => Math.max(...a.map((t) => g.measureText(t).width)) - Math.max(...b.map((t) => g.measureText(t).width)))[0]
    lines.splice(0, 1, ...cut)
  }
  if (lines.length > 1) { const same = lines.every((l) => fits(l, 700, 66, head, 770)) ? 66 : 50; lines.forEach((l, i) => text(l, x, 346 + i * 70, 700, same, head, ink)) }
  else text(c.name, x, 384, 700, 92, head, ink)
  text('finished every lesson and project of the course', x, 486, 500, 34, body, dim)
  text(course.title, x, 580, 700, 68, head, ink)
  text(`${lessons.length - projects} lessons and ${projects} ${projects === 1 ? 'project' : 'projects'}`, x, 640, 500, 32, body, dim)
  text('Each mark in the loop is one exercise.', x, 852, 500, 25, body, dim)
  text('The gold marks are from the projects.', x, 886, 500, 25, body, dim)

  const [yy, mm, dd] = (c.date || '').split('-').map(Number)
  const date = c.date ? new Date(yy, mm - 1, dd).toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' }) : 'Sample'
  const facts = [[x, 'Completed on', date], [520, 'Certificate number', c.date ? c.id : 'Sample'], [1062, 'Earned at', 'tryretry-cmndrpaul.vercel.app']] as const
  // The same dot field as the site, clear of the words
  g.font = `700 32px ${body}`; const ends = facts.map(([px, , value]) => [px - 30, px + g.measureText(value).width + 30])
  g.save(); g.beginPath(); g.rect(0, base, W, H - base); g.clip(); g.font = `500 20px ${mono}`; g.textAlign = 'center'; g.fillStyle = gold
  for (let y = base + 14; y < H + 20; y += 30) for (let px = 12; px < W; px += 30) {
    if (y > base + 40 && y < base + 142 && ends.some(([l, r]) => px > l && px < r)) continue
    const v = (Math.sin(px * 0.011 + 1) + Math.sin(y * 0.008) + Math.sin((px + y) * 0.007 + 2) + 3) / 6
    g.globalAlpha = 0.04 + v * 0.12; g.fillText('··:+=*'[Math.floor(v * 5.99)], px, y)
  }
  g.restore(); g.textAlign = 'left'
  for (const [px, label, value] of facts) {
    text(label, px, base + 74, 500, 25, body, '#c6d0e2'); text(value, px, base + 116, 700, 32, body, cream, 460)
  }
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
