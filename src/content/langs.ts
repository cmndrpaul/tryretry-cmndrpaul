import type { Lang } from './types.ts'

/** What differs between the languages a course can teach. `text` means the answer is what the program prints, not a table. */
export const langs: Record<Lang, { name: string; text: boolean; comment: string; run: string; head: string; take: string }> = {
  postgres: { name: 'SQL', text: false, comment: '--', run: 'on a real PostgreSQL database', head: 'Run this file in an empty PostgreSQL database.', take: 'One file with the SQL you wrote. Paste it into any empty PostgreSQL database to run it, and show it to an employer.' },
  mysql: { name: 'SQL', text: false, comment: '--', run: 'on a practice database that behaves like MySQL', head: 'Run this file in an empty MySQL database.', take: 'One file with the SQL you wrote. Paste it into any empty MySQL database to run it, and show it to an employer.' },
  python: { name: 'Python', text: true, comment: '#', run: 'with real Python', head: 'Run it with Python 3.', take: 'One file with the program you wrote. Run it on any computer with Python 3, and show it to an employer.' },
}
