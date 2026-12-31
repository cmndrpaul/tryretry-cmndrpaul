import { useEffect, useRef, useState } from 'react'
import { courses, lessonsOf } from '../content/catalog.ts'
import { downloadPdf, drawCert } from '../lib/cert.ts'
import { useAccount } from '../lib/account.ts'
import { courseProgress, issueCert, setName, useProgress, type Cert } from '../lib/progress.ts'
import { Bar, Empty } from '../ui/bits.tsx'
import { TakeHome } from '../ui/TakeHome.tsx'

export function Certificates() {
  const p = useProgress(), me = useAccount(), mine = Object.values(courses).filter((c) => c.id in p.started || p.certs[c.id] || courseProgress(p, c.id).done > 0)
  if (!mine.length) return <main className="wrap empty"><Empty page icon="award" title="No certificates yet" text="Finish any course and its certificate appears here, with your name on it."><a className="btn" href="#courses">Choose a course</a></Empty></main>
  return <main className="wrap certs"><h1>Certificates</h1>
    {mine.map((course) => {
      const c = courseProgress(p, course.id), cert = p.certs[course.id]
      return <section key={course.id}>{cert ? <><Issued cert={cert} />{lessonsOf(course).filter((l) => l.file).map((l) => <TakeHome key={l.id} lesson={l} lang={course.lang} />)}</> : c.done === c.total ? <><h2>{course.title}</h2><p>You finished the course. What name should go on the certificate?</p><NameForm start={p.name || me.name} label="Create certificate" onSave={(n) => issueCert(course.id, n)} /></>
        : <><h2>{course.title}</h2><p>Finish every lesson and project to get this certificate.</p><p className="where"><Bar done={c.done} total={c.total} /><span>{c.done} of {c.total} lessons</span></p><div className="actions"><a className="btn" href={`#${c.next!.id}`}>Continue</a></div></>}</section>
    })}</main>
}

function NameForm({ start, label, onSave }: { start: string; label: string; onSave: (n: string) => void }) {
  const [typed, change] = useState<string>(), name = typed ?? start
  return <form className="actions" onSubmit={(e) => { e.preventDefault(); if (name.trim()) onSave(name.trim()) }}>
    <label htmlFor="cert-name" className="sr">Your full name</label>
    <input id="cert-name" value={name} maxLength={60} autoComplete="name" placeholder="Your full name" onChange={(e) => change(e.target.value)} />
    <button className="btn" disabled={!name.trim()}>{label}</button></form>
}

function Issued({ cert }: { cert: Cert }) {
  const box = useRef<HTMLDivElement>(null)
  const [edit, setEdit] = useState(false)
  const [msg, setMsg] = useState('')
  useEffect(() => {
    let live = true
    drawCert(cert).then((cv) => { if (!live) return; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', `Certificate: ${cert.name} completed ${courses[cert.course].title}, number ${cert.id}`); box.current?.replaceChildren(cv) })
    return () => { live = false }
  }, [cert])
  const save = async () => { setMsg('Making your PDF...'); try { await downloadPdf(cert); setMsg('') } catch (e) { setMsg(`The PDF was not saved. ${(e as Error)?.message ?? ''}`) } }
  return <><div ref={box} className="paper" />
    <div className="actions"><button className="btn" onClick={save}>Download PDF</button><button className="link" onClick={() => setEdit(!edit)}>Fix the name</button><small role="status">{msg}</small></div>
    {edit && <NameForm start={cert.name} label="Save name" onSave={(n) => { setName(n); setEdit(false) }} />}</>
}
