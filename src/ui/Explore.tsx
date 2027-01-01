import { useState } from 'react'
import { cardsOf, careers, courses, languages, levels, type Card, type Career } from '../content/catalog.ts'
import { useProgress } from '../lib/progress.ts'
import { Empty, Icon } from './bits.tsx'
import { begin, CourseCard, pathProgress } from './Cards.tsx'
import { Pick } from './Pick.tsx'

type Group = { id: string; name: string; about: string; cards: Card[]; career?: Career }
const groups: Record<'courses' | 'jobs', Group[]> = {
  courses: languages.map((l) => ({ id: l.id, name: l.name, about: l.about, cards: cardsOf(l) })),
  jobs: careers.map((k) => ({ id: k.id, name: k.name, about: k.does, cards: k.path, career: k })),
}

/** Search and a dropdown over course cards. Used for courses by language and for job paths. */
export function Explore({ kind, start, title }: { kind: 'courses' | 'jobs'; start?: string; title: string }) {
  const p = useProgress(), all = groups[kind]
  const [tab, setTab] = useState(start ?? all[0].id)
  const [find, setFind] = useState('')
  const q = find.trim().toLowerCase()
  const shown = all.filter((g) => q || g.id === tab).map((g) => ({ g, cards: g.cards.map((card, i) => ({ card, n: i + 1 })).filter(({ card: c }) => (!q || `${c.title} ${c.about}`.toLowerCase().includes(q))) })).filter((x) => x.cards.length)
  return <section className="wrap explore"><div className="head"><h1>{title}</h1><span>{kind === 'jobs' ? `${all.length} job paths` : `${all.length * levels.length} courses`}</span></div>
    <div className="finder"><label><Icon name="search" size={18} /><input type="search" aria-label="Search courses" placeholder="Search" value={find} onChange={(e) => setFind(e.target.value)} /></label>
      <Pick label={kind === 'jobs' ? 'Job path' : 'Course language'} value={q ? undefined : tab} options={all.map((g) => ({ id: g.id, name: g.name, count: g.cards.length }))} onPick={(id) => { setTab(id); setFind('') }} /></div>
    {shown.map(({ g, cards }) => { const on = g.career && g.id in p.paths, c = g.career && pathProgress(p, g.career), ready = g.cards.filter((x) => courses[x.id]).length
      return <section key={g.id} aria-label={g.name}><div className="head"><div><h2>{g.name} <i>{cards.length}</i></h2><p>{g.about}{c && ready < c.total && ` ${ready} of ${c.total} steps are ready now.`}</p></div>
        {g.career && c!.next && <a className="btn" href={`#course-${c!.next.id}`} onClick={() => { if (!on) begin(g.career!) }}>{on ? 'Continue this path' : 'Start this path'}</a>}</div>
        <div className="cards">{cards.map(({ card, n }) => <CourseCard key={card.id} card={card} n={g.career && n} />)}</div></section> })}
    {!shown.length && <div className="blank"><Empty icon="search" title={`Nothing matches "${find.trim()}"`} text="Try a shorter word, or a language such as Python."><button className="btn quiet" onClick={() => setFind('')}>Show everything</button></Empty></div>}
  </section>
}
