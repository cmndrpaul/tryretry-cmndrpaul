import { useEffect, useState } from 'react'
import type { Step } from '../content/types.ts'
import { Icon } from './bits.tsx'
import { StepView } from './Step.tsx'

type Props = { title: string; close: string; xp: number; at: number; total: number; id: string; step: Step; onAnswer: (ok: boolean, sql?: string) => void; onNext: () => void; nextLabel: string; onBack?: () => void; onForward?: () => void }
/** The full-screen lesson frame: title, help, progress, then one step at a time. */
export function Player(p: Props) {
  const [stuck, setStuck] = useState(0)
  useEffect(() => { setStuck(0); scrollTo(0, 0) }, [p.id])
  return <main className="player">
    <header>
      <a className="quit" href={p.close} aria-label={`Close ${p.title}`}><Icon name="close" /><span>{p.title}</span></a>
      {p.step.t !== 'read' && <button className="stuck" onClick={() => setStuck(stuck + 1)}><Icon name="bulb" />Stuck?</button>}
      <span className="xp"><span key={p.xp} className="bump">{p.xp} XP</span></span>
      <div className="track"><button aria-label="Previous step" disabled={!p.onBack} onClick={p.onBack}><Icon name="left" size={26} /></button>
        <span role="progressbar" aria-label="Lesson progress" aria-valuemin={1} aria-valuemax={p.total} aria-valuenow={p.at + 1}><i style={{ width: `${((p.at + 1) / p.total) * 100}%` }} /></span>
        <button aria-label="Next step" disabled={!p.onForward} onClick={p.onForward}><Icon name="right" size={26} /></button></div>
    </header>
    <StepView key={p.id} id={p.id} step={p.step} onAnswer={p.onAnswer} onNext={p.onNext} nextLabel={p.nextLabel} stuck={stuck} />
  </main>
}
