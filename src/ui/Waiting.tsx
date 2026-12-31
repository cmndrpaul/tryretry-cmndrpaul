import type { Course } from '../content/types.ts'
import { Empty } from './bits.tsx'

/** Shown for a moment while the lessons of a course load, or longer when they cannot. */
export function Waiting({ close, error }: { close: string; error?: Course | Error }) {
  return <main className="wrap empty">{error ? <Empty page icon="book" title="This course did not load" text="Check your internet connection, then try again. Your progress is saved."><div className="actions"><button className="btn" onClick={() => location.reload()}>Try again</button><a className="link" href={close}>Go back</a></div></Empty> : <span className="sr" role="status">Loading the lesson</span>}</main>
}
