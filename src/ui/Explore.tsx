import { useState } from 'react'
import { cardsOf, careers, courses, languages, levels, type Card, type Career } from '../content/catalog.ts'
import { useProgress } from '../lib/progress.ts'
import { Empty, Icon } from './bits.tsx'
import { begin, CourseCard, pathProgress } from './Cards.tsx'

type Group = { id: string; name: string; about: string; cards: Card[]; career?: Career }
const groups: Record<'courses' | 'jobs', Group[]> = {
  courses: languages.map((l) => ({ id: l.id, name: l.name, about: l.about, cards: cardsOf(l) })),
  jobs: careers.map((k) => ({ id: k.id, name: k.name, about: k.does, cards: k.path, career: k })),
}

/** Tabs, level filter and search over course cards. Used for courses by language and for job paths. */
export function Explore({ kind, start, title }: { kind: 'courses' | 'jobs'; start?: string; title: string }) {
  const p = useProgress(), all = groups[kind]
  const [tab, setTab] = useState(start ?? all[0].id)
  const [level, setLevel] = useState('')
  const [find, setFind] = useState('')
  const q = find.trim().toLowerCase()
  const shown = all.filter((g) => q || g.id === tab).map((g) => ({ g, cards: g.cards.map((card, i) => ({ card, n: i + 1 })).filter(({ card: c }) => (!level || c.level === level) && (!q || `${c.title} ${c.about}`.toLowerCase().includes(q))) })).filter((x) => x.cards.length)
  return <section className="wrap explore"><div className="head"><h1>{title}</h1><span>{kind === 'jobs' ? `${all.length} job paths` : `${all.length * levels.length} courses`}</span></div>
    <div className="finder"><div role="tablist" aria-label={title}>{all.map((g) => <button key={g.id} role="tab" aria-selected={!q && g.id === tab} onClick={() => { setTab(g.id); setFind('') }}>{g.name}</button>)}</div>
      <div><div role="group" aria-label="Level">{['', ...levels].map((l) => <button key={l} aria-pressed={level === l} onClick={() => setLevel(l)}>{l || 'All levels'}</button>)}</div>
        <label><Icon name="search" size={18} /><input type="search" aria-label="Search courses" placeholder="Search courses" value={find} onChange={(e) => setFind(e.target.value)} /></label></div></div>
    {shown.map(({ g, cards }) => { const on = g.career && g.id in p.paths, c = g.career && pathProgress(p, g.career)
      return <section key={g.id} role="tabpanel" aria-label={g.name}><div className="head"><div><h2>{g.name} <i>{cards.length}</i></h2><p>{g.about}{c && ` ${g.cards.filter((x) => courses[x.id]).length} of ${c.total} steps are open now.`}</p></div>
        {g.career && c!.next && <a className="btn" href={`#course-${c!.next.id}`} onClick={() => { if (!on) begin(g.career!) }}>{on ? 'Continue this path' : 'Start this path'}</a>}</div>
        <div className="cards">{cards.map(({ card, n }) => <CourseCard key={card.id} card={card} n={g.career && n} />)}</div></section> })}
    {!shown.length && <div className="blank"><Empty icon="search" title={q ? `Nothing matches "${find.trim()}"` : `No ${level} courses here`} text={level ? `You are only looking at ${level} level.` : 'Try a shorter word, or a language such as Python.'}><button className="btn quiet" onClick={() => { setFind(''); setLevel('') }}>Show everything</button></Empty></div>}
  </section>
}
