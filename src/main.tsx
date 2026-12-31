import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/jetbrains-mono/index.css'
import '@fontsource-variable/figtree/index.css'
import '@fontsource-variable/gabarito/index.css'
import './theme.css'
import './style.css'
import { Icon, Logo } from './ui/bits.tsx'
import { Field } from './ui/Field.tsx'
import { fadeTo, watchRise } from './ui/motion.ts'
import { brand } from './brand.ts'
import { careers, courses, findLesson } from './content/catalog.ts'
import { startAccount, useAccount } from './lib/account.ts'
import { reviewIds, streak, useProgress } from './lib/progress.ts'
import { AccountPage } from './pages/Account.tsx'
import { Certificates } from './pages/Certificates.tsx'
import { CoursePage } from './pages/Course.tsx'
import { Home } from './pages/Home.tsx'
import { MyCourses } from './pages/MyCourses.tsx'
import { Explore } from './ui/Explore.tsx'
import { Waiting } from './ui/Waiting.tsx'

const useRoute = () => useSyncExternalStore((f) => { addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, () => location.hash.slice(1))

/** The editor and the graders are large, so they only load when a lesson or the review opens. */
const later = { lesson: () => import('./pages/Lesson.tsx').then((m) => m.LessonPage), review: () => import('./pages/Review.tsx').then((m) => () => <m.Review />) }
const here: { [K in keyof typeof later]?: Awaited<ReturnType<(typeof later)[K]>> } = {}
function Later({ page, id }: { page: keyof typeof later; id: string }) {
  const [error, fail] = useState<Error>(), [, show] = useState(0)
  useEffect(() => { let on = true; if (!here[page]) later[page]().then((p) => { Object.assign(here, { [page]: p }); if (on) show(1) }, () => { if (on) fail(new Error('page')) }); return () => { on = false } }, [page])
  const Found = here[page]
  return Found ? <Found id={id} /> : <Waiting close="#my-courses" error={error} />
}

function Page({ route }: { route: string }) {
  if (findLesson(route)) return <Later key={route} page="lesson" id={route} />
  if (courses[route.replace(/^course-/, '')]) return <CoursePage id={route.replace(/^course-/, '')} />
  if (route === 'my-courses') return <MyCourses />
  if (route === 'courses') return <main><Explore kind="courses" title="Explore all courses" /></main>
  const job = careers.find((k) => route === `job-${k.id}`)
  if (job || route === 'jobs') return <main><Explore key={route} kind="jobs" title="Job paths" start={job?.id} /></main>
  if (route === 'account') return <AccountPage />
  if (route === 'review') return <Later page="review" id="" />
  if (route === 'certificates') return <Certificates />
  return <Home />
}

const MODE = 'learn.mode'
const root = document.documentElement
try { root.dataset.mode = [MODE, 'tryloop.mode', 'caret.mode'].map((k) => localStorage.getItem(k)).find(Boolean) ?? '' } catch { /* follow the device */ }
function ModeButton() {
  const [dark, setDark] = useState(() => getComputedStyle(root).colorScheme === 'dark' || (getComputedStyle(root).colorScheme !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches))
  const to = dark ? 'light' : 'dark'
  return <button className="mode" aria-label={`Switch to ${to} mode`} onClick={() => { fadeTo(() => { root.dataset.mode = to }); setDark(!dark); try { localStorage.setItem(MODE, to) } catch { /* lasts for this visit */ } }}><Icon name={dark ? 'sun' : 'moon'} size={20} /></button>
}

/** Tells the header whether the page has moved, and how far through it the reader is. */
function useScrolled(on: boolean) {
  const bar = useRef<HTMLElement>(null)
  useEffect(() => {
    if (!on) return
    let frame = 0
    const look = () => {
      frame = 0
      const el = bar.current, max = root.scrollHeight - innerHeight; if (!el) return
      el.toggleAttribute('data-scrolled', scrollY > 4)
      el.style.setProperty('--read', String(max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0))
    }
    const ask = () => { frame ||= requestAnimationFrame(look) }, size = new ResizeObserver(ask)
    look(); size.observe(app); addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask)
    return () => { cancelAnimationFrame(frame); size.disconnect(); removeEventListener('scroll', ask); removeEventListener('resize', ask) }
  }, [on])
  return bar
}

function App() {
  const route = useRoute(), p = useProgress(), me = useAccount(), bar = useScrolled(!findLesson(route))
  useEffect(() => { if (!findLesson(route)) scrollTo(0, 0) }, [route])
  // Whoever looks at a course will probably open a lesson next.
  useEffect(() => { if (route.startsWith('course-')) later.lesson().catch(() => {}) }, [route])
  const due = reviewIds(p).length, days = streak(p.days)
  if (findLesson(route)) return <Page route={route} />
  return <><Field />
    <nav className="top" ref={bar}><div className="wrap">
      <a className="logo" href="#home" aria-label={`${brand.name} home`}><Logo /><span>{brand.name}</span></a>
      <div>{[['my-courses', 'My courses'], ['courses', 'Courses'], ['jobs', 'Job paths'], ['review', 'Review'], ['certificates', 'Certificates']].map(([to, name]) => <a key={to} href={`#${to}`} aria-current={route === to || (to === 'jobs' && route.startsWith('job-')) || (to === 'my-courses' && route.startsWith('course-')) ? 'page' : undefined}>{name}{to === 'review' && due > 0 && <b>{due}</b>}</a>)}</div>
      <span className="stats">{days > 0 && <span>{days} day streak</span>}<span key={p.xp} className="bump">{p.xp} XP</span></span>
      {me.status === 'in' ? <a className="me" href="#account" aria-label="Settings" title="Settings"><span className="avatar">{(p.name || me.name || me.email)[0]?.toUpperCase()}</span></a> : <a className="me" href="#account" aria-current={route === 'account' ? 'page' : undefined}>Log in</a>}<ModeButton />
    </div></nav>
    <Page route={route} />
    <footer className="site"><div className="wrap">
      <span>© {new Date().getFullYear()} {brand.name} by <a className="by" href="https://johnpaulgonzaga.vercel.app" target="_blank" rel="noopener">John Paul Gonzaga</a></span>
      <nav aria-label="Policies"><a href="privacy">Privacy</a><a href="cookies">Cookies</a><a href="terms">Terms</a></nav>
    </div></footer>
  </>
}
const app = document.getElementById('root')!
watchRise(app)
startAccount()
createRoot(app).render(<App />)
