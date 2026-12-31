import type { ReactNode } from 'react'
import { cards, courses, levels, type Card, type Career } from '../content/catalog.ts'
import { courseProgress, finished, missing, startCourse, startPath, useProgress, type Progress } from '../lib/progress.ts'
import { Bar, Icon } from './bits.tsx'

/** A course badge: short name, and one dot per level. */
export const Badge = ({ mark, level, path }: { mark: string; level?: string; path?: boolean }) => <span className={`mark ${path ? 'path-mark' : ''}`} aria-hidden="true"><b>{mark}</b>
  {level && <i>{levels.map((l, i) => <u key={l} className={i <= levels.indexOf(level as never) ? 'on' : ''} />)}</i>}</span>

export const pathProgress = (p: Progress, k: Career) => ({ done: k.path.filter((c) => finished(p, c.id)).length, total: k.path.length, next: k.path.find((c) => courses[c.id] && !finished(p, c.id) && !missing(p, c.id).length) })

const Frame = ({ badge, title, about, meta, n, children, off }: { badge: ReactNode; title: string; about: string; meta: ReactNode; n?: number; children: ReactNode; off?: boolean }) => <article className={`card ${off ? 'off' : ''}`}>
  <header>{badge}<h3>{title}</h3>{n && <span className="nth">Step {n}</span>}</header><p>{about}</p><small>{meta}</small>{children}</article>

export const names = (ids: string[]) => ids.length > 2 ? `the ${ids.length} steps before it` : ids.map((x) => cards[x].title).join(' and ')
/** Says what has to be finished before a course opens, and leads there. */
export function Locked({ id }: { id: string }) {
  const p = useProgress(), first = missing(p, id), next = first.find((x) => courses[x] && !missing(p, x).length), c = next && courseProgress(p, next)
  return <div className="locked"><p><Icon name="lock" size={18} /><span>This course opens when every lesson and project of {names(first)} is finished.</span></p>
    {next && c && <><p className="where"><Bar done={c.done} total={c.total} /><span>{c.done} of {c.total} finished</span></p><a className="btn" href={c.next ? `#${c.next.id}` : `#course-${next}`} onClick={() => startCourse(next)}>{c.done ? 'Continue' : 'Start'} {cards[next].title}</a></>}</div>
}

export function CourseCard({ card, n }: { card: Card; n?: number }) {
  const p = useProgress(), course = courses[card.id], badge = <Badge mark={card.mark} level={card.level} />
  if (!course) return <Frame badge={badge} title={card.title} about={card.about} n={n} off meta={<b>{card.level}</b>}><span className="soon"><Icon name="lock" size={17} />Coming later</span></Frame>
  const first = missing(p, card.id)
  if (first.length) return <Frame badge={badge} title={card.title} about={card.about} n={n} off meta={<><b>{card.level}</b> · {courseProgress(p, card.id).total} lessons, free</>}><a className="soon" href={`#course-${card.id}`}><Icon name="lock" size={17} /><span>Finish {names(first)} first</span></a></Frame>
  const c = courseProgress(p, card.id), on = card.id in p.started || c.done > 0
  return <Frame badge={badge} title={card.title} about={card.about} n={n} meta={<><b>{card.level}</b> · {c.total} lessons, free</>}>
    {on && <Bar done={c.done} total={c.total} />}
    <a className={`btn ${on ? '' : 'quiet'}`} href={`#course-${card.id}`} onClick={() => { if (!on) startCourse(card.id) }}>{!on ? 'Start learning' : c.done === c.total ? 'Look back' : 'Continue'}</a></Frame>
}

export function PathCard({ career: k }: { career: Career }) {
  return <Frame badge={<Badge mark={k.mark} path />} title={k.name} about={`${k.does} Starts with ${k.path[0].title}.`} meta={<><b>Job path</b> · {k.path.length} steps</>}>
    <a className="btn quiet" href={`#job-${k.id}`}>See the path</a></Frame>
}
export const begin = (k: Career) => { startPath(k.id); startCourse(k.path[0].id) }
