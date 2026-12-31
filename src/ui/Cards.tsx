import type { ReactNode } from 'react'
import { courses, levels, type Card, type Career } from '../content/catalog.ts'
import { courseProgress, startCourse, startPath, useProgress, type Progress } from '../lib/progress.ts'
import { Bar, Icon } from './bits.tsx'

/** A course badge: short name, and one dot per level. */
export const Badge = ({ mark, level, path }: { mark: string; level?: string; path?: boolean }) => <span className={`mark ${path ? 'path-mark' : ''}`} aria-hidden="true"><b>{mark}</b>
  {level && <i>{levels.map((l, i) => <u key={l} className={i <= levels.indexOf(level as never) ? 'on' : ''} />)}</i>}</span>

export const finished = (p: Progress, id: string) => { if (!courses[id]) return false; const c = courseProgress(p, id); return c.done === c.total }
export const pathProgress = (p: Progress, k: Career) => ({ done: k.path.filter((c) => finished(p, c.id)).length, total: k.path.length, next: k.path.find((c) => courses[c.id] && !finished(p, c.id)) })

const Frame = ({ badge, title, about, meta, n, children, off }: { badge: ReactNode; title: string; about: string; meta: ReactNode; n?: number; children: ReactNode; off?: boolean }) => <article className={`card ${off ? 'off' : ''}`}>
  <header>{badge}<h3>{title}</h3>{n && <span className="nth">Step {n}</span>}</header><p>{about}</p><small>{meta}</small>{children}</article>

export function CourseCard({ card, n }: { card: Card; n?: number }) {
  const p = useProgress(), course = courses[card.id], badge = <Badge mark={card.mark} level={card.level} />
  if (!course) return <Frame badge={badge} title={card.title} about={card.about} n={n} off meta={<b>{card.level}</b>}><span className="soon"><Icon name="lock" size={17} />Coming later</span></Frame>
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
