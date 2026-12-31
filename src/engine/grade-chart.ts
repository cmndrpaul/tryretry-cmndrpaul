import type { Axis, Chart, Panel } from './run.ts'

type Told = { title: string; why: string }
type Mark = string | number | null
const say = (v: Mark) => (v === null ? 'nothing' : typeof v === 'string' ? v : String(+v.toPrecision(6)))
const clip = (l: Mark[], n = 6) => l.slice(0, n).map(say).join(', ') + (l.length > n ? ' and so on' : '')
const tidy = (t: string) => t.replace(/\s+/g, ' ').trim()
const near = (a: number, b: number) => Math.abs(a - b) <= 1e-4 * Math.max(1e-9, Math.abs(a), Math.abs(b))
/** pandas writes a run of months as 2026-01, and other code writes the first or last day of it. */
const same = (a: Mark | undefined, b: Mark | undefined) => a === b || (typeof a === 'number' && typeof b === 'number' ? near(a, b) : typeof a === 'string' && typeof b === 'string' && (tidy(a) === tidy(b) || (/^\d{4}-\d\d(-\d\d)?$/.test(a) && /^\d{4}-\d\d(-\d\d)?$/.test(b) && a.length !== b.length && a.slice(0, 7) === b.slice(0, 7))))
const all = (a: Mark[], b: Mark[]) => a.length === b.length && a.every((v, i) => same(v, b[i]))
const count = (n: number, w: string) => `${n || 'no'} ${w}${n === 1 ? '' : 's'}`
const th = (i: number) => ['first', 'second', 'third', 'fourth', 'fifth'][i] ?? `${i + 1}th`

/** Which end of an axis is wrong, if any. An end that nobody chose may differ a little, as long as no data is cut off. */
function ends(got: Axis, want: Axis, name: string): Told | undefined {
  if (want.names.length || got.names.length) return
  if (got.scale !== want.scale) return { title: `Look at the ${name} axis`, why: want.scale === 'linear' ? `The ${name} axis uses a ${got.scale} scale, and it should use a normal one.` : `The ${name} axis should use a ${want.scale} scale.` }
  const span = Math.abs((want.hi ?? 0) - (want.lo ?? 0)), show = (a: Axis, i: 0 | 1) => a.dates?.[i] ?? say(a.zero && !i ? 0 : i ? a.hi : a.lo)
  for (const i of [0, 1] as const) {
    const a = i ? got.hi : got.lo, b = i ? want.hi : want.lo, does = i ? 'ends' : 'starts', should = i ? 'end' : 'start'
    if (a === null || b === null || !!got.dates !== !!want.dates) continue
    if (want.set[i] || (want.zero && !i)) { if (Math.abs(a - b) > span * .02) return { title: `Look at the ${name} axis`, why: `The ${name} axis ${does} at ${show(got, i)}, and it should ${should} at ${show(want, i)}.` } }
    else if (got.set[i] && (i ? b - a : a - b) > span * .06) return { title: `Look at the ${name} axis`, why: `The ${name} axis ${does} at ${show(got, i)}, so part of the data does not fit in the chart.` }
  }
  if (got.flipped !== want.flipped) return { title: `Look at the ${name} axis`, why: `The ${name} axis runs in the other direction.` }
}

type Series = { of: string; at: [Mark, Mark][] }
const order = (l: [Mark, Mark][]) => [...l].sort((a, b) => JSON.stringify(a.map(say)).localeCompare(JSON.stringify(b.map(say))))
const equal = (a: Series, b: Series, free: boolean) => { const [x, y] = free ? [order(a.at), order(b.at)] : [a.at, b.at]; return x.length === y.length && x.every((p, i) => all(p, y[i])) }
function series(got: Series[], want: Series[], what: 'line' | 'group of points', free: boolean): Told | undefined {
  // Points drawn in one go or group by group look the same, unless a legend names the groups.
  if (free && got.length !== want.length && !want.some((w) => w.of) && equal({ of: '', at: got.flatMap((g) => g.at) }, { of: '', at: want.flatMap((g) => g.at) }, true)) return
  if (got.length !== want.length) return { title: `Count the ${what}s`.replace('group of pointss', 'groups of points'), why: `Your chart has ${count(got.length, what).replace('group of pointss', 'groups of points')}, and it should have ${count(want.length, what).replace('group of pointss', 'groups of points')}.` }
  for (const [i, w] of want.entries()) {
    const twin = got.find((g) => equal(g, w, free) && (!w.of || g.of === w.of)) ?? got.find((g) => equal(g, w, free))
    if (twin) { if (w.of && twin.of && tidy(twin.of) !== tidy(w.of)) return { title: 'Look at the names in the legend', why: `One ${what} is called "${twin.of}", and it should be called "${w.of}".` }; continue }
    const g = (w.of && got.find((x) => x.of === w.of)) || got[i], me = got.length > 1 ? (w.of ? `The ${what} for ${w.of}` : `The ${th(i)} ${what}`) : `The ${what}`
    if (g.at.length !== w.at.length) return { title: 'The data is not the same', why: free ? `${me} has ${count(g.at.length, 'point')}, and it should have ${w.at.length}.` : `${me} goes through ${count(g.at.length, 'point')}, and it should go through ${w.at.length}.` }
    if (!free && equal(g, w, true)) return { title: 'The points are in a different order', why: `${me} should go through ${clip(w.at.map((p) => p[0]))}, in that order. Sort the data before you draw it.` }
    const [x, y] = free ? [order(g.at), order(w.at)] : [g.at, w.at], k = y.findIndex((p, j) => !all(p, x[j])), [a, b] = [x[k], y[k]]
    if (same(a[0], b[0])) return { title: 'A value is different', why: `At ${say(b[0])}, ${me[0].toLowerCase()}${me.slice(1)} is at ${say(a[1])}, and it should be at ${say(b[1])}.` }
    return { title: 'The data is not the same', why: `${me} has a point at (${a.map(say).join(', ')}), and it should be at (${b.map(say).join(', ')}).` }
  }
}

function bars(got: Panel['bars'], want: Panel['bars']): Told | undefined {
  if (got.length !== want.length) return { title: 'Count the groups of bars', why: `Your chart has ${count(got.length, 'set')} of bars, and it should have ${want.length}.` }
  for (const [i, w] of want.entries()) {
    const g = (w.of && got.find((x) => x.of === w.of)) || got[i], me = want.length > 1 && w.of ? ` of ${w.of}` : ''
    if (w.bins && g.bins) {
      if (g.bins.length !== w.bins.length) return { title: 'Count the bars', why: `Your histogram has ${count(g.bins.length, 'bar')}, and it should have ${w.bins.length}. The \`bins\` setting decides this.` }
      const k = w.bins.findIndex((b, j) => !all(b, g.bins![j]))
      if (k < 0) continue
      const [a, b] = [g.bins[k], w.bins[k]]
      return { title: 'The histogram is not the same', why: same(a[0], b[0]) && same(a[1], b[1]) ? `The bar from ${say(b[0])} to ${say(b[1])} counts ${say(a[2])}, and it should count ${say(b[2])}.` : `The ${th(k)} bar goes from ${say(a[0])} to ${say(a[1])}, and it should go from ${say(b[0])} to ${say(b[1])}.` }
    }
    const a = g.items ?? [], b = w.items ?? [], names = (l: typeof a) => l.map((x) => x[0])
    if (a.length !== b.length) return { title: 'Count the bars', why: `Your chart has ${count(a.length, 'bar')}${me}, and it should have ${b.length}.` }
    if (b.every((x, k) => all(x, a[k]))) { if (w.of && g.of && tidy(g.of) !== tidy(w.of)) return { title: 'Look at the names in the legend', why: `One set of bars is called "${g.of}", and it should be called "${w.of}".` }; continue }
    if (!all(names(a), names(b))) {
      if (names(b).every((n) => names(a).some((x) => same(x, n)))) return { title: 'The bars are in a different order', why: `From ${w.way === 'up' ? 'left to right' : 'top to bottom'}, they should be ${clip(names(b))}.` }
      const k = b.findIndex((x, j) => !same(x[0], a[j][0]))
      return { title: 'The bars have other names', why: `The ${th(k)} bar is for ${say(a[k][0])}, and it should be for ${say(b[k][0])}.` }
    }
    const k = b.findIndex((x, j) => !all(x, a[j]))
    if (!same(a[k][1], b[k][1])) return { title: 'A bar has the wrong size', why: `The bar${me} for ${say(b[k][0])} shows ${say(a[k][1])}, and it should show ${say(b[k][1])}.` }
    return { title: 'The bars start in another place', why: `The bar${me} for ${say(b[k][0])} starts at ${say(a[k][2])}, and it should start at ${say(b[k][2])}.${b[k][2] ? ' Stacked bars stand on top of each other.' : ''}` }
  }
}

const words = (what: string, got: string, want: string, how: string): Told | undefined => {
  if (!want || tidy(got) === tidy(want)) return
  if (!got) return { title: `The ${what} is missing`, why: `Your chart needs the ${what} "${want}". ${how}` }
  return { title: `Check the ${what}`, why: tidy(got).toLowerCase() === tidy(want).toLowerCase() ? `Small and capital letters count: the ${what} is "${got}", and it should be "${want}".` : `The ${what} is "${got}", and it should be "${want}".` }
}

function panel(g: Panel, w: Panel): Told | undefined {
  const a = w.kinds.filter((k) => !g.kinds.includes(k)), b = g.kinds.filter((k) => !w.kinds.includes(k))
  const an = (k: string) => `${/^[aeiou]/.test(k) ? 'an' : 'a'} ${k}`
  if (a.length) return { title: g.kinds.length ? 'That is another kind of chart' : 'The chart is empty', why: g.kinds.length ? `You drew ${g.kinds.map(an).join(' and ')}, and the task asks for ${w.kinds.map(an).join(' and ')}.` : 'There are axes, but nothing is drawn on them. Check that you pass your data to the chart.' }
  if (b.length) return { title: 'There is something extra', why: `Your chart also has ${b.map(an).join(' and ')}, and the task does not ask for it.` }
  const cut = g.slices, pie = w.slices, k = pie.findIndex((s, i) => !cut[i] || !all(s, cut[i]))
  const parts = !pie.length ? undefined : cut.length !== pie.length ? { title: 'Count the slices', why: `Your pie has ${count(cut.length, 'slice')}, and it should have ${pie.length}.` }
    : k >= 0 ? { title: 'A slice is different', why: `The ${th(k)} slice is ${cut[k][0] || 'one without a name'} with ${say(cut[k][1])}%, and it should be ${pie[k][0] || 'one without a name'} with ${say(pie[k][1])}%.` } : undefined
  const boxes = w.boxes.length !== g.boxes.length ? { title: 'Count the boxes', why: `Your chart has ${count(g.boxes.length, 'box').replace('boxs', 'boxes')}, and it should have ${w.boxes.length}.` }
    : w.boxes.map((x, i) => { const y = g.boxes[i]; return x.name !== y.name ? { title: 'The boxes have other names', why: `The ${th(i)} box is called "${y.name}", and it should be "${x.name}".` } : same(x.middle, y.middle) && same(x.q1, y.q1) && same(x.q3, y.q3) && same(x.low, y.low) && same(x.high, y.high) ? undefined : { title: 'A box shows other data', why: `The middle line of the box for ${x.name} is at ${say(y.middle)}, and its box goes from ${say(y.q1)} to ${say(y.q3)}. It should be at ${say(x.middle)}, with a box from ${say(x.q1)} to ${say(x.q3)}.` } }).find(Boolean)
  const flat = (v: Panel['grid']) => (v ?? []).flat() as Mark[]
  const grid = w.grid && (JSON.stringify([w.grid.length, flat(w.grid).length]) !== JSON.stringify([g.grid?.length, flat(g.grid).length]) ? { title: 'The table of colors has another size', why: `It has ${count(g.grid?.length ?? 0, 'row')}, and it should have ${w.grid.length}, with ${flat(w.grid).length} squares in total.` }
    : !all(flat(g.grid), flat(w.grid)) ? { title: 'The colors show other numbers', why: `One square stands for ${say(flat(g.grid)[flat(w.grid).findIndex((v, i) => !same(v, flat(g.grid)[i]))])}, and it should be ${say(flat(w.grid)[flat(w.grid).findIndex((v, i) => !same(v, flat(g.grid)[i]))])}. Check the rows and the columns.` } : undefined)
  const guides = w.across.map(([d, v]) => g.across.some(([e, u]) => d === e && same(u, v)) ? undefined : { title: 'A guide line is missing', why: `There should be a straight line ${d === 'across' ? 'across' : 'going up'} at ${say(v)}.${g.across.length ? ` Yours is at ${clip(g.across.map((x) => x[1]))}.` : ''}` }).find(Boolean)
  const say1000 = (['x', 'y'] as const).map((d) => w[d].sample && w[d].sample !== g[d].sample ? { title: `Look at the numbers on the ${d} axis`, why: `On the ${d} axis, 1000 is written as ${g[d].sample ?? '1000'}, and it should be ${w[d].sample}.` } : undefined).find(Boolean)
  const ticks = (['x', 'y'] as const).map((d) => w[d].ticks && !w.slices.length && !all(g[d].ticks ?? [], w[d].ticks) && (g[d].ticks || w[d].ticks!.length) ? { title: `Look at the marks on the ${d} axis`, why: w[d].ticks!.length ? `The marks on the ${d} axis should be at ${clip(w[d].ticks!)}.` : `The ${d} axis should have no marks.` } : undefined).find(Boolean)
  const names = w.grid ? (['x', 'y'] as const).map((d) => w[d].names.length && !all(g[d].names, w[d].names) ? { title: `Look at the names on the ${d} axis`, why: `The names on the ${d} axis are ${clip(g[d].names) || 'missing'}, and they should be ${clip(w[d].names)}.` } : undefined).find(Boolean) : undefined
  const legend = !w.legend.length || !w.legendOwn ? undefined : !g.legend.length ? { title: 'The legend is missing', why: `Without a legend, nobody knows what each color means. Give every part a \`label\` and call \`legend()\`.` }
    : w.legend.every((t) => g.legend.some((x) => tidy(x) === tidy(t))) && w.legend.length === g.legend.length ? undefined : { title: 'Look at the legend', why: `The legend says ${clip(g.legend)}, and it should say ${clip(w.legend)}.` }
  const text = w.text.find((t) => !g.text.some((x) => tidy(x) === tidy(t)))
  return parts ?? bars(g.bars, w.bars) ?? series(g.lines, w.lines, 'line', false) ?? series(g.points, w.points, 'group of points', true) ?? boxes ?? (grid || undefined)
    ?? (g.areas !== w.areas ? { title: 'Count the filled areas', why: `Your chart has ${count(g.areas, 'filled area')}, and it should have ${w.areas}.` } : undefined)
    ?? words('title', g.title, w.title, 'Use `plt.title(...)`, or `ax.set_title(...)` when you have an `ax`.')
    ?? words('x label', g.x.label, w.x.own ? w.x.label : '', 'Use `plt.xlabel(...)`, or `ax.set_xlabel(...)`.') ?? words('y label', g.y.label, w.y.own ? w.y.label : '', 'Use `plt.ylabel(...)`, or `ax.set_ylabel(...)`.')
    ?? (w.slices.length || w.grid ? undefined : ends(g.x, w.x, 'x') ?? ends(g.y, w.y, 'y')) ?? legend ?? guides ?? say1000 ?? ticks ?? names
    ?? (text ? { title: 'A piece of text is missing', why: `The chart should have the text "${text}" on it.${g.text.length ? ` Yours has ${clip(g.text)}.` : ''}` } : undefined)
}

/** The first thing that differs between two charts, in plain words. Extra titles, labels and legends are fine. */
export function chartDiff(got: Chart[], want: Chart[]): Told | undefined {
  if (!want.length) return
  if (!got.length) return { title: 'No chart was drawn', why: 'Your program ran, but it left no chart behind. Check that you call a drawing function such as `plt.bar(...)` or `df.plot(...)`.' }
  if (got.length !== want.length) return { title: `${got.length} charts instead of ${want.length}`.replace(/^1 charts/, '1 chart'), why: got.length > want.length ? 'Each `plt.subplots()`, `plt.figure()` or `df.plot()` can start a new chart. After `plt.show()`, the next drawing starts a new one too. Put everything that belongs together before `plt.show()`.' : 'Start each new chart with `plt.subplots()` or `plt.figure()`. Otherwise everything is drawn on top of the last one.' }
  for (const [i, w] of want.entries()) {
    const g = got[i], tell = (t: Told | undefined, k: number): Told | undefined => t && (want.length > 1 || w.parts.length > 1 ? { ...t, why: `${want.length > 1 ? `In the ${th(i)} chart` : `In the ${th(k)} part`}: ${t.why}` } : t)
    if (g.parts.length !== w.parts.length) return tell({ title: 'Count the parts', why: `Your figure has ${count(g.parts.length, 'part')}, and it should have ${w.parts.length}. The numbers in \`plt.subplots(rows, columns)\` decide this.` }, 0)
    const bad = w.parts.map((p, k) => tell(panel(g.parts[k], p), k)).find(Boolean) ?? tell(words('title', g.title, w.title, 'Use `fig.suptitle(...)` for the title above all parts.'), 0)
    if (bad) return bad
  }
}
