import type { AuthError, Session, SupabaseClient } from '@supabase/supabase-js'
import { useSyncExternalStore } from 'react'
import { merge, same } from './merge.ts'
import { emptyProgress, getProgress, onProgress, setProgress, tidy, type Progress } from './progress.ts'

/** Both are public by design. The rules in supabase/setup.sql protect the data. Never put a secret key here. */
const PROJECT = 'https://vkohkdbrxjynpofjgeex.supabase.co', KEY = 'sb_publishable_Dt_kXkn2PzPag62KqYklng_8kffifRA'
/** Email and password are hidden until the app can send email to everyone. VITE_EMAIL_LOGIN=on brings them back. */
export const EMAIL = import.meta.env.VITE_EMAIL_LOGIN === 'on'
const SESSION = 'learn.auth', SYNC = 'learn.sync', KEPT = 'learn.kept.'

export type Account = {
  status: 'starting' | 'out' | 'in'; id: string; email: string; /** As Google sends it. The learner can choose another one. */ name: string
  sync: 'saving' | 'saved' | 'waiting'
  /** The learner opened the link for a new password. */
  reset: boolean; google: boolean; notice: string
}
let state: Account = { status: 'out', id: '', email: '', name: '', sync: 'saving', reset: false, google: false, notice: '' }
const subs = new Set<() => void>()
const set = (next: Partial<Account>) => { if (Object.entries(next).some(([k, v]) => state[k as keyof Account] !== v)) { state = { ...state, ...next }; subs.forEach((s) => s()) } }
export const useAccount = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, () => state)

const read = (key: string) => { try { return JSON.parse(localStorage.getItem(key) ?? 'null') } catch { return null } }
const write = (key: string, value: unknown) => { try { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(value)) } catch { /* storage is off */ } }
const home = () => location.origin + location.pathname

/** Loaded only for people who log in, so the app stays light for everyone else. */
let client: Promise<SupabaseClient> | undefined
const connect = () => client ??= import('@supabase/supabase-js').then(({ createClient }) => {
  // We try again ourselves. The library's own retries would make people wait seconds to hear that they are offline.
  const c = createClient(PROJECT, KEY, { db: { retry: false }, auth: { flowType: 'pkce', storageKey: SESSION } })
  c.auth.onAuthStateChange((event, session) => { if (event === 'PASSWORD_RECOVERY') { set({ reset: true }); location.hash = 'account' } welcome(session) })
  return c
}).catch((e) => { client = undefined; throw e })

function welcome(session: Session | null) {
  if (!session) return set({ status: 'out', id: '', email: '', name: '', reset: false })
  const isNew = state.id !== session.user.id
  set({ status: 'in', id: session.user.id, email: session.user.email ?? '', name: String(session.user.user_metadata?.full_name ?? '').trim().slice(0, 60), notice: '' })
  if (isNew) { set({ sync: 'saving' }); void sync(true) }
}

/* Saving. The browser always has the newest progress. The account gets a copy shortly after each change. */

type Synced = { owner: string; version: number; base: Progress }
/** Progress that belongs to someone else on this browser is put aside for them, never mixed in. */
function claim(id: string): Synced {
  let synced = read(SYNC) as Synced | null
  if (synced && synced.owner !== id) {
    if (!same(getProgress(), synced.base)) write(KEPT + synced.owner, { ...synced, progress: getProgress() })
    setProgress(emptyProgress()); synced = null
  }
  const kept = read(KEPT + id) as (Synced & { progress: Progress }) | null
  if (kept && !synced) { setProgress(merge(emptyProgress(), getProgress(), tidy(kept.progress)!)); synced = { owner: id, version: kept.version, base: kept.base } }
  synced ??= { owner: id, version: 0, base: emptyProgress() }
  write(SYNC, synced); write(KEPT + id, null)
  return synced
}

async function exchange(id: string, pull: boolean) {
  const db = (await connect()).from('progress')
  for (let turn = 0; turn < 5; turn++) {
    if (state.id !== id) return
    let { version, base } = claim(id)
    if (pull || !version) {
      const { data, error } = await db.select('data, version').eq('user_id', id).maybeSingle()
      if (error) throw error
      if (state.id !== id) return
      const there = data ? tidy(data.data) : emptyProgress()
      if (!there) throw new Error('This progress was saved by a newer version of the app.')
      const now = claim(id)
      setProgress(merge(now.base, getProgress(), there))
      version = data?.version ?? 0; base = there
      write(SYNC, { owner: id, version, base })
    }
    const mine = getProgress()
    if (version && same(mine, base)) return
    const next = { data: mine, version: version + 1 }
    const { data, error } = version ? await db.update(next).eq('user_id', id).eq('version', version).select('version') : await db.insert({ user_id: id, ...next }).select('version')
    if (error && error.code !== '23505') throw error
    if (state.id !== id) return
    if (data?.length) { write(SYNC, { owner: id, version: version + 1, base: mine }); if (same(getProgress(), mine)) return; pull = false }
    // Another device saved first: read that, join both and try again.
    else pull = true
  }
  throw new Error('The account kept changing.')
}

let running: Promise<boolean> | undefined, again = false, timer: ReturnType<typeof setTimeout> | undefined, seen = 0
/** True when the account has everything. */
function sync(pull = false): Promise<boolean> {
  if (state.status !== 'in') return Promise.resolve(false)
  if (running) { again ||= pull; return running.then(() => sync(again)) }
  clearTimeout(timer); again = false
  const id = state.id, work = () => exchange(id, pull)
  if (pull) seen = Date.now()
  // One tab at a time.
  running = Promise.resolve(navigator.locks ? navigator.locks.request('learn.sync', work) : work())
    .then(() => { set({ sync: 'saved' }); return true }, () => { set({ sync: 'waiting' }); later(30000, true); return false })
    .finally(() => { running = undefined })
  return running
}
function later(ms: number, pull = false) { clearTimeout(timer); timer = setTimeout(() => void sync(pull), ms) }
onProgress(() => { if (state.status === 'in' && !same(getProgress(), read(SYNC)?.base)) { set({ sync: 'saving' }); later(1500) } })
addEventListener('online', () => void sync(true))
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (state.sync !== 'saved') void sync() } else if (Date.now() - seen > 60000) void sync(true) })

/* Logging in. Each function returns what went wrong, or an empty text. */

const reasons: Record<string, string> = {
  invalid_credentials: 'That email and password do not match. Check both, or choose "Forgot password".',
  email_not_confirmed: 'Confirm your email first. Open the link we sent you, then log in.',
  user_already_exists: 'This email already has an account. Log in instead.', email_exists: 'This email already has an account. Log in instead.',
  weak_password: 'That password is too easy to guess. Use at least 8 characters, and avoid common words.',
  same_password: 'That is already your password. Choose a different one.',
  email_address_invalid: 'That email address does not look right. Check the spelling.', validation_failed: 'That email address does not look right. Check the spelling.',
  email_address_not_authorized: 'We cannot send email to that address yet.',
  over_email_send_rate_limit: 'Too many emails were sent. Wait an hour, then try again.', over_request_rate_limit: 'Too many tries. Wait a few minutes, then try again.',
  signup_disabled: 'New accounts are closed for now.', session_not_found: 'Your login has ended. Log in again.',
}
const offline = 'We could not reach the login service. Check your connection and try again. Your progress is still saved in this browser.'
async function attempt(f: (c: SupabaseClient) => Promise<{ error: AuthError | null }>) {
  try {
    const { error } = await f(await connect())
    return !error ? '' : reasons[error.code ?? ''] ?? (error.name === 'AuthRetryableFetchError' ? offline : `Something went wrong: ${error.message}`)
  } catch { return offline }
}
export const logIn = (email: string, password: string) => attempt((c) => c.auth.signInWithPassword({ email, password }))
export const signUp = (email: string, password: string) => attempt((c) => c.auth.signUp({ email, password, options: { emailRedirectTo: home() } }))
export const withGoogle = () => attempt((c) => c.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: home() } }))
export const forgot = (email: string) => attempt((c) => c.auth.resetPasswordForEmail(email, { redirectTo: home() }))
export const newPassword = async (password: string) => { const wrong = await attempt((c) => c.auth.updateUser({ password })); if (!wrong) set({ reset: false }); return wrong }

/** Takes the progress off this browser, because the next person here may be someone else. It stays in the account. */
export async function logOut(anyway = false) {
  if (!anyway && !await sync()) return 'Your latest progress is not in your account yet, so you are still logged in. Check your connection and try again.'
  await attempt((c) => c.auth.signOut({ scope: 'local' }))
  set({ status: 'out', id: '', email: '', name: '' })
  write(SYNC, null); write(SESSION, null); setProgress(emptyProgress())
  return ''
}

/** The Google button appears by itself once Google is turned on in Supabase. */
export async function askGoogle() {
  try { const r = await fetch(`${PROJECT}/auth/v1/settings`, { headers: { apikey: KEY } }); set({ google: !!(await r.json()).external?.google }) } catch { /* no button */ }
}

/** Continues an earlier login, or finishes one that came back from an email or from Google. */
export function startAccount() {
  const query = new URLSearchParams(location.search), hash = new URLSearchParams(location.hash.slice(1)), failed = query.get('error_description') ?? hash.get('error_description')
  if (failed) { history.replaceState(null, '', `${location.pathname}#account`); set({ notice: !EMAIL ? 'The login did not finish. Try again.' : /expired|invalid/i.test(failed) ? 'That link has expired or was already used. Log in, or ask for a new link.' : `The login did not work: ${failed}` }) }
  const back = query.has('code')
  if (!back && !read(SESSION)) return
  set({ status: 'starting' })
  if (back) location.hash = 'my-courses'
  connect().then((c) => c.auth.getSession()).then(({ data }) => {
    if (!back || data.session) return
    history.replaceState(null, '', location.pathname + location.hash); location.hash = 'account'
    set({ status: 'out', notice: !EMAIL ? 'The login did not finish. Try again in this same browser.' : 'Now log in with your email and password. If you wanted a new password, ask for the link again and open it in this same browser.' })
  }).catch(() => set({ status: 'out', notice: back ? offline : '' }))
}
