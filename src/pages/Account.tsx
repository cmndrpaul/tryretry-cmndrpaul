import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { EMAIL, askGoogle, forgot, logIn, logOut, newPassword, signUp, useAccount, withGoogle } from '../lib/account.ts'
import { setName, useProgress } from '../lib/progress.ts'
import { Icon } from '../ui/bits.tsx'

type Mode = 'in' | 'up' | 'forgot'
const Google = () => <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285f4" d="M22.500 12.200c0-.7-.1-1.400-.2-2H12v3.900h5.900a5 5 0 0 1-2.200 3.300v2.700h3.500c2.100-1.900 3.300-4.700 3.300-7.900z" /><path fill="#34a853" d="M12 23c3 0 5.500-1 7.300-2.700l-3.500-2.700c-1 .7-2.300 1.100-3.800 1.100-2.900 0-5.300-1.900-6.200-4.500H2.200v2.800A11 11 0 0 0 12 23z" /><path fill="#fbbc05" d="M5.800 14.100a6.600 6.600 0 0 1 0-4.200V7.100H2.200a11 11 0 0 0 0 9.800l3.600-2.800z" /><path fill="#ea4335" d="M12 5.400c1.600 0 3.100.6 4.200 1.600l3.200-3.100A11 11 0 0 0 2.200 7.100l3.600 2.800C6.700 7.300 9.100 5.400 12 5.400z" /></svg>

/** Runs one request at a time and shows what went wrong. */
function useSend() {
  const [busy, setBusy] = useState(false), [wrong, setWrong] = useState('')
  return { busy, wrong, setWrong, send: async (f: () => Promise<string>) => { setBusy(true); setWrong(''); const w = await f(); setBusy(false); setWrong(w); return !w } }
}
const Wrong = ({ text }: { text: string }) => <div role="alert">{text && <p className="note bad swap">{text}</p>}</div>
const Gate = ({ children }: { children: ReactNode }) => <main className="wrap gate"><div>{children}</div></main>
const Password = ({ value, set, fresh }: { value: string; set: (v: string) => void; fresh: boolean }) => <label>{fresh ? 'New password' : 'Password'}
  <input type="password" required minLength={fresh ? 8 : undefined} value={value} onChange={(e) => set(e.target.value)} autoComplete={fresh ? 'new-password' : 'current-password'} />{fresh && <small>At least 8 characters</small>}</label>

export function AccountPage() {
  const a = useAccount()
  if (a.status === 'starting') return <Gate><p role="status">Opening your account...</p></Gate>
  return a.status === 'out' ? !EMAIL ? <GoogleDoor notice={a.notice} /> : <Door notice={a.notice} google={a.google} /> : a.reset ? <Choose /> : <Mine />
}

const Agree = () => <small>By continuing, you agree to our <a className="link" href="terms">Terms</a> and <a className="link" href="privacy">Privacy</a>.</small>
function GoogleDoor({ notice }: { notice: string }) {
  const { busy, wrong, send } = useSend(), p = useProgress()
  return <Gate><h1>Log in</h1>
    <p>{p.xp ? `Your ${p.xp} XP and everything you finished here will move into your account.` : 'Your courses, XP and certificates on every device.'}</p>
    {notice && <p className="note">{notice}</p>}
    <button className="btn quiet google" disabled={busy} onClick={() => void send(withGoogle)}><Google />{busy ? 'One moment...' : 'Continue with Google'}</button>
    <Wrong text={wrong} /><small>New here? The same button creates your account.</small><Agree /></Gate>
}

function Door({ notice, google }: { notice: string; google: boolean }) {
  const [mode, setMode] = useState<Mode>('in'), [email, setEmail] = useState(''), [password, setPassword] = useState(''), [sent, setSent] = useState(false)
  const { busy, wrong, setWrong, send } = useSend(), p = useProgress()
  useEffect(() => { void askGoogle() }, [])
  const go = (m: Mode) => { setMode(m); setWrong(''); setSent(false) }
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const to = email.trim()
    if (await send(() => mode === 'in' ? logIn(to, password) : mode === 'up' ? signUp(to, password) : forgot(to))) { setPassword(''); if (mode === 'in') location.hash = 'my-courses'; else setSent(true) }
  }
  if (sent) return <Gate><span className="empty-icon"><Icon name="mail" size={30} /></span><h1>Check your email</h1>
    <p>{mode === 'up' ? <>We sent a link to <b>{email}</b>. Open it in this browser to finish your account.</> : <>If <b>{email}</b> has an account, a link for a new password is on its way. Open it in this browser.</>}</p>
    <p><small>Nothing there? Look in your spam folder.{mode === 'up' && ' If you already have an account, just log in.'}</small></p><button className="btn" onClick={() => go('in')}>Back to log in</button></Gate>
  return <Gate>
    <h1>{mode === 'in' ? 'Welcome back' : mode === 'up' ? 'Create your account' : 'Get a new password'}</h1>
    <p>{mode === 'forgot' ? 'Enter your email and we will send you a link.' : p.xp && mode === 'up' ? `Your ${p.xp} XP and everything you finished here will move into your account.` : 'Your courses, XP and certificates on every device.'}</p>
    {notice && <p className="note">{notice}</p>}
    {mode !== 'forgot' && <div className="switch" role="tablist" aria-label="Account">{([['in', 'Log in'], ['up', 'Create account']] as const).map(([m, name]) => <button key={m} role="tab" aria-selected={mode === m} onClick={() => go(m)}>{name}</button>)}</div>}
    {google && mode !== 'forgot' && <><button className="btn quiet google" disabled={busy} onClick={() => void send(withGoogle)}><Google />Continue with Google</button><span className="or">or</span></>}
    <form onSubmit={submit}>
      <label>Email<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></label>
      {mode !== 'forgot' && <Password key={mode} value={password} set={setPassword} fresh={mode === 'up'} />}
      <Wrong text={wrong} />
      <button className="btn" disabled={busy}>{busy ? 'One moment...' : mode === 'in' ? 'Log in' : mode === 'up' ? 'Create account' : 'Send the link'}</button>
    </form>
    {mode !== 'up' && <button className="link" onClick={() => go(mode === 'in' ? 'forgot' : 'in')}>{mode === 'in' ? 'Forgot password?' : 'Back to log in'}</button>}
    {mode !== 'forgot' && <Agree />}
  </Gate>
}

function Choose() {
  const [password, setPassword] = useState(''), { busy, wrong, send } = useSend()
  return <Gate><h1>Choose a new password</h1><form onSubmit={(e) => { e.preventDefault(); void send(() => newPassword(password)) }}>
    <Password value={password} set={setPassword} fresh /><Wrong text={wrong} /><button className="btn" disabled={busy}>{busy ? 'One moment...' : 'Save password'}</button></form></Gate>
}

/** One name for every certificate, also the ones already earned. */
function NameForm({ start }: { start: string }) {
  const [typed, change] = useState<string>(), name = typed ?? start, [said, setSaid] = useState(''), certs = Object.keys(useProgress().certs).length
  return <form className="name" onSubmit={(e) => { e.preventDefault(); const n = name.trim(); if (!n) return; setName(n); change(undefined); setSaid(certs ? 'Saved. Your certificates show this name now.' : 'Saved. Your certificates will show this name.') }}>
    <label htmlFor="my-name">Name on your certificates</label>
    <div><input id="my-name" value={name} maxLength={60} autoComplete="name" placeholder="Your full name" onChange={(e) => { change(e.target.value); setSaid('') }} /><button className="btn" disabled={!name.trim()}>Save</button></div>
    <small role="status">{said || 'Write it the way an employer should read it.'}</small></form>
}

function Mine() {
  const a = useAccount(), p = useProgress(), { busy, wrong: failed, send } = useSend(), wrong = a.sync === 'saved' ? '' : failed
  return <Gate><span className="avatar big">{(p.name || a.name || a.email)[0]?.toUpperCase()}</span><h1>Settings</h1><p className="who">{a.email}</p>
    <NameForm start={p.name || a.name} />
    <dl><div><dt>XP</dt><dd>{p.xp}</dd></div><div><dt>Lessons done</dt><dd>{Object.keys(p.lessons).length}</dd></div><div><dt>Certificates</dt><dd>{Object.keys(p.certs).length}</dd></div></dl>
    {!wrong && <p className={`note ${a.sync === 'saved' ? 'good' : ''}`} role="status">{a.sync === 'saved' ? 'All your progress is saved to your account.' : a.sync === 'saving' ? 'Saving your progress...' : 'Your newest progress is saved in this browser only. We will keep trying to add it to your account.'}</p>}
    <Wrong text={wrong} />
    <button className="btn quiet" disabled={busy} onClick={() => void send(() => logOut())}>{busy ? 'One moment...' : 'Log out'}</button>
    {wrong && <button className="link" onClick={() => void send(() => logOut(true))}>Log out and lose the unsaved progress</button>}
  </Gate>
}
