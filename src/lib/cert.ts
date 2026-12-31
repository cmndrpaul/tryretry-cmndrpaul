import { brand } from '../brand.ts'
import { courses, lessonsOf } from '../content/catalog.ts'
import type { Cert } from './progress.ts'

const W = 1600, H = 1131 // A4, landscape

/** Always the light colors, so it prints well. */
const paper: Record<string, string> = { '--bg': '#fbfbf7', '--ink': '#0b1e3f', '--dim': '#58627a', '--accent': '#805a14' }
const col = (n: string) => paper[n]

export async function drawCert(c: Cert): Promise<HTMLCanvasElement> {
  const mono = '"JetBrains Mono Variable", monospace', sans = '"IBM Plex Sans Variable", sans-serif'
  await Promise.all([document.fonts.load(`700 40px ${mono}`, 'A'), document.fonts.load(`400 24px ${mono}`, 'A+|'), document.fonts.load(`400 26px ${sans}`, 'A')]).catch(() => {})
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H
  const g = cv.getContext('2d')!
  g.fillStyle = col('--bg'); g.fillRect(0, 0, W, H)

  // Character frame
  g.font = `400 24px ${mono}`; g.textBaseline = 'middle'; g.fillStyle = col('--accent')
  const cw = g.measureText('-').width, n = Math.floor((W - 110) / cw), left = (W - n * cw) / 2
  const bar = '+' + '-'.repeat(n - 2) + '+'
  g.fillText(bar, left, 62); g.fillText(bar, left, H - 62)
  for (let y = 92; y < H - 74; y += 30) { g.fillText('|', left, y); g.fillText('|', left + (n - 1) * cw, y) }

  const x = 150
  const text = (s: string, y: number, font: string, color: string, max = W - 2 * x) => {
    let size = +font.match(/(\d+)px/)![1]
    do { g.font = font.replace(/\d+px/, `${size}px`); size -= 2 } while (g.measureText(s).width > max && size > 18)
    g.fillStyle = col(color); g.fillText(s, x, y)
  }
  const course = courses[c.course]
  text(`${brand.mark} ${brand.name}`, 165, `700 34px ${mono}`, '--accent')
  text('This certifies that', 315, `400 28px ${sans}`, '--dim')
  text(c.name, 390, `700 72px ${mono}`, '--ink')
  text('completed every lesson and the final project of', 480, `400 28px ${sans}`, '--dim')
  text(course.title, 560, `700 60px ${mono}`, '--accent')
  const steps = lessonsOf(course).flatMap((l) => l.steps).filter((s) => s.t !== 'read').length
  text(`${lessonsOf(course).length - 1} lessons, ${steps} exercises, 1 final project`, 640, `400 28px ${sans}`, '--ink')

  const art = ['   .-----------.   ', '  (             )  ', '  |`-----------\'|  ', '  |   SELECT    |  ', '  |`-----------\'|  ', '  |    done;    |  ', '   `-----------\'   ']
  g.font = `400 26px ${mono}`; g.fillStyle = col('--dim')
  art.forEach((l, i) => g.fillText(l, W - x - g.measureText(l).width + 20, 770 + i * 32))
  const [yy, mm, dd] = c.date.split('-').map(Number)
  text(new Date(yy, mm - 1, dd).toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' }), 880, `600 30px ${mono}`, '--ink', 800)
  text(`No. ${c.id}`, 930, `400 26px ${mono}`, '--dim', 800)
  return cv
}

type Downloads = { save?: (f: { filename: string; data: Blob }) => Promise<unknown> }
async function save(blob: Blob, name: string) {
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
