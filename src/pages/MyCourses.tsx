import { useEffect, useRef, useState, type ReactNode } from 'react'
import { cards, careers, courses } from '../content/catalog.ts'
import { courseProgress, finished, hide, missing, startOver, startPath, useProgress } from '../lib/progress.ts'
import { Bar, Empty, Icon } from '../ui/bits.tsx'
import { Badge, CourseCard, names, PathCard, pathProgress } from '../ui/Cards.tsx'

export function MyCourses() {
  const p = useProgress(), [tab, setTab] = useState<'now' | 'done'>('now')
  const shut = (id: string) => +!!missing(p, id).length
  const mine = [...Object.keys(p.started).filter((id) => courses[id]).map((id) => ({ id, when: p.started[id], done: finished(p, id), path: false })),
    ...careers.filter((k) => k.id in p.paths).map((k) => { const c = pathProgress(p, k); return { id: k.id, when: p.paths[k.id], done: c.done === c.total, path: true } })].sort((a, b) => +a.path - +b.path || shut(a.id) - shut(b.id) || b.when - a.when)
  const now = mine.filter((m) => !m.done), done = mine.filter((m) => m.done), list = tab === 'now' ? now : done
  // Next open courses of the learner's paths come first.
  const wanted = careers.filter((k) => k.id in p.paths).flatMap((k) => k.path.map((c) => c.id))
  const next = [...new Set([...wanted, ...Object.keys(courses)])].filter((id) => courses[id] && !(id in p.started) && !finished(p, id) && !missing(p, id).length)
  const paths = careers.filter((k) => !(k.id in p.paths))
  return <main className="wrap mine"><h1>My courses</h1>
    <div className="switch" role="tablist" aria-label="My courses">{([['now', 'In progress', now.length], ['done', 'Complete', done.length]] as const).map(([id, name, n]) => <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>{name}<b>{n}</b></button>)}</div>
    {list.map((m) => (m.path ? <PathRow key={m.id} id={m.id} /> : <CourseRow key={m.id} id={m.id} first={m === now[0]} />))}
    {!list.length && <div className="blank" key={tab}>{tab === 'now'
      ? <Empty icon="book" title="Nothing started yet" text="Pick any Beginner course or a job path, and it will wait for you here."><div className="actions"><a className="btn" href="#courses">Choose a course</a><a className="link" href="#jobs">See job paths</a></div></Empty>
      : <Empty icon="award" title="Nothing finished yet" text="Courses you finish are kept here, with their certificates." />}</div>}
    {next.length + paths.length > 0 && <Carousel title="Recommended for you">{next.map((id) => <CourseCard key={id} card={cards[id]} />)}{paths.map((k) => <PathCard key={k.id} career={k} />)}</Carousel>}
  </main>
}

function Row({ badge, over, title, go, label, menu, onGo, done, total, unit, extra }: { badge: ReactNode; over: string; title: string; go: string; label: string; menu: ReactNode; onGo?: () => void; done: number; total: number; unit: string; extra?: string }) {
  return <article className="row"><div>{badge}<div><small>{over}</small><h2>{title}</h2></div><a className={`btn ${label === 'Locked' ? 'quiet' : ''}`} href={go} onClick={onGo} aria-label={`${label}: ${title}`}>{label}{label === 'Resume' && <Icon name="right" size={18} />}</a>{menu}</div>
    <p><b>{Math.floor((done / total) * 100)}%</b>{done} of {total} {unit}{extra && <span>{extra}</span>}</p><Bar done={done} total={total} /></article>
}
function CourseRow({ id, first }: { id: string; first: boolean }) {
  const p = useProgress(), c = courseProgress(p, id), card = cards[id], done = finished(p, id), locked = missing(p, id)
  return <Row badge={<Badge mark={card.mark} level={card.level} />} over={done ? 'Complete' : first && !locked.length ? 'Continue' : card.level} title={card.title} go={`#course-${id}`} label={locked.length ? 'Locked' : done ? 'Look back' : 'Resume'} done={c.done} total={c.total} unit="lessons" extra={locked.length ? `Finish ${names(locked)} first` : c.next && `Next: ${c.next.title}`}
    menu={<Menu name={card.title} items={[...(done ? [{ label: 'See certificate', on: () => { location.hash = 'certificates' } }] : []), { label: 'Remove from my courses', on: () => hide(id) }, { label: 'Start over', sure: 'Yes, clear my progress', on: () => startOver(id) }]} />} />
}
function PathRow({ id }: { id: string }) {
  const p = useProgress(), k = careers.find((x) => x.id === id)!, c = pathProgress(p, k)
  return <Row badge={<Badge mark={k.mark} path />} over="Job path" title={k.name} go={c.next ? `#course-${c.next.id}` : `#job-${id}`} label={c.next ? 'Resume' : 'See the path'} onGo={() => startPath(id)} done={c.done} total={c.total} unit="steps" extra={c.next ? `Next: ${c.next.title}` : 'You finished every step that is open'}
    menu={<Menu name={k.name} items={[{ label: 'See the whole path', on: () => { location.hash = `job-${id}` } }, { label: 'Remove from my courses', on: () => hide(id) }]} />} />
}

function Menu({ name, items }: { name: string; items: { label: string; sure?: string; on: () => void }[] }) {
  const [open, setOpen] = useState(false), [ask, setAsk] = useState(''), box = useRef<HTMLDivElement>(null)
  const shut = () => { setOpen(false); setAsk('') }
  useEffect(() => {
    if (!open) return
    const out = (e: Event) => { if (e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current?.contains(e.target as Node)) shut() }
    addEventListener('pointerdown', out); addEventListener('keydown', out)
    return () => { removeEventListener('pointerdown', out); removeEventListener('keydown', out) }
  }, [open])
  return <div className="menu" ref={box}><button aria-label={`More for ${name}`} aria-expanded={open} onClick={() => (open ? shut() : setOpen(true))}><Icon name="dots" /></button>
    {open && <div>{items.map((i) => <button key={i.label} className={ask === i.label ? 'sure' : ''} onClick={() => { if (i.sure && ask !== i.label) return setAsk(i.label); shut(); i.on() }}>{ask === i.label ? i.sure : i.label}</button>)}</div>}</div>
}

function Carousel({ title, children }: { title: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null), [end, setEnd] = useState({ l: true, r: true })
  const look = () => { const b = box.current; if (b) setEnd({ l: b.scrollLeft < 4, r: b.scrollLeft + b.clientWidth > b.scrollWidth - 4 }) }
  useEffect(() => { look(); const ro = new ResizeObserver(look); ro.observe(box.current!); return () => ro.disconnect() }, [children])
  const move = (d: number) => box.current!.scrollBy({ left: d * (box.current!.firstElementChild!.clientWidth + 16), behavior: 'smooth' })
  return <section className="suggest"><div className="head"><h2>{title}</h2>{!(end.l && end.r) && <span className="arrows"><button aria-label="Back" disabled={end.l} onClick={() => move(-1)}><Icon name="left" /></button><button aria-label="More" disabled={end.r} onClick={() => move(1)}><Icon name="right" /></button></span>}</div>
    <div className="cards slide" ref={box} onScroll={look}>{children}</div></section>
}
