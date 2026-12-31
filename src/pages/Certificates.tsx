import { useEffect, useRef, useState } from 'react'
import { courses } from '../content/catalog.ts'
import { downloadPdf, drawCert } from '../lib/cert.ts'
import { courseProgress, issueCert, renameCert, useProgress, type Cert } from '../lib/progress.ts'
import { Bar } from '../ui/bits.tsx'

export function Certificates() {
  const p = useProgress()
  return <div className="wrap certs"><h1>Certificates</h1>
    {Object.values(courses).map((course) => {
      const c = courseProgress(p, course.id), cert = p.certs[course.id]
      return <section key={course.id}>{cert ? <Issued cert={cert} /> : c.done === c.total ? <><h2>{course.title}</h2><p>You finished the course. What name should go on the certificate?</p><NameForm start={p.name} label="Create certificate" onSave={(n) => issueCert(course.id, n)} /></>
        : <><h2>{course.title}</h2><p><Bar done={c.done} total={c.total} /> {c.done} of {c.total} lessons done. Finish them all, including the final project, to get this certificate.</p><div className="actions"><a className="btn" href={`#${c.next!.id}`}>Continue</a></div></>}</section>
    })}</div>
}

function NameForm({ start, label, onSave }: { start: string; label: string; onSave: (n: string) => void }) {
  const [name, setName] = useState(start)
  return <form className="actions" onSubmit={(e) => { e.preventDefault(); if (name.trim()) onSave(name.trim()) }}>
    <label htmlFor="cert-name" className="sr">Your full name</label>
    <input id="cert-name" value={name} maxLength={60} autoComplete="name" placeholder="Your full name" onChange={(e) => setName(e.target.value)} />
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
    <div className="actions"><button className="btn" onClick={save}>Download PDF</button><button className="btn quiet" onClick={() => setEdit(!edit)}>Fix the name</button><small role="status">{msg}</small></div>
    {edit && <NameForm start={cert.name} label="Save name" onSave={(n) => { renameCert(cert.course, n); setEdit(false) }} />}</>
}
