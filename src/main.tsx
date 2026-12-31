import { useState, useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/jetbrains-mono/index.css'
import '@fontsource-variable/ibm-plex-sans/index.css'
import './theme.css'
import './style.css'
import { brand } from './brand.ts'
import { courses, findLesson } from './content/catalog.ts'
import { reviewIds, streak, useProgress } from './lib/progress.ts'
import { Certificates } from './pages/Certificates.tsx'
import { CoursePage } from './pages/Course.tsx'
import { Home } from './pages/Home.tsx'
import { LessonPage } from './pages/Lesson.tsx'
import { Review } from './pages/Review.tsx'

const useRoute = () => useSyncExternalStore((f) => { addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, () => location.hash.slice(1))

function Page({ route }: { route: string }) {
  if (findLesson(route)) return <LessonPage key={route} id={route} />
  if (courses[route.replace(/^course-/, '')]) return <CoursePage id={route.replace(/^course-/, '')} />
  if (route === 'review') return <Review />
  if (route === 'certificates') return <Certificates />
  return <Home />
}

const MODE = 'caret.mode'
const root = document.documentElement
try { root.dataset.mode = localStorage.getItem(MODE) ?? '' } catch { /* follow the device */ }
function ModeButton() {
  const [dark, setDark] = useState(() => getComputedStyle(root).colorScheme === 'dark' || (getComputedStyle(root).colorScheme !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches))
  const to = dark ? 'light' : 'dark'
  return <button className="mode" aria-label={`Switch to ${to} mode`} onClick={() => { root.dataset.mode = to; setDark(!dark); try { localStorage.setItem(MODE, to) } catch { /* lasts for this visit */ } }}>[{to}]</button>
}

function App() {
  const route = useRoute(), p = useProgress()
  const due = reviewIds(p).length, days = streak(p.days)
  return <>
    <nav><div className="wrap">
      <a className="logo" href="#home" aria-label={`${brand.name} home`}><b aria-hidden="true">{brand.mark}</b><span>{brand.name}</span></a>
      <a href="#course-sql-1">Course</a><a href="#review">Review{due > 0 && ` (${due})`}</a><a href="#certificates">Certificates</a>
      <span className="stats"><span title="Days in a row">{days} day streak</span><span>{p.xp} XP</span></span><ModeButton />
    </div></nav>
    <Page route={route} />
    {!findLesson(route) && route !== 'review' && <footer><div className="wrap">Lesson data is made up. Your code runs in your own browser, and your progress is saved there too.</div></footer>}
  </>
}
createRoot(document.getElementById('root')!).render(<App />)
