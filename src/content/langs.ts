import type { Course, Lang, Lesson, Step } from './types.ts'

/** What differs between the languages a course can teach. `text` means the answer is what the program prints, not a table. */
export const langs: Record<Lang, { name: string; text: boolean; comment: string; run: string; head: string; take: string; /** The file that code belongs to. */ main: string }> = {
  postgres: { name: 'SQL', text: false, comment: '--', run: 'on a real PostgreSQL database', head: 'Run this file in an empty PostgreSQL database.', take: 'One file with the SQL you wrote. Paste it into any empty PostgreSQL database to run it, and show it to an employer.', main: 'main.sql' },
  mysql: { name: 'SQL', text: false, comment: '--', run: 'on a practice database that behaves like MySQL', head: 'Run this file in an empty MySQL database.', take: 'One file with the SQL you wrote. Paste it into any empty MySQL database to run it, and show it to an employer.', main: 'main.sql' },
  python: { name: 'Python', text: true, comment: '#', run: 'with real Python', head: 'Run it with Python 3.', take: 'One file with the program you wrote. Run it on any computer with Python 3, and show it to an employer.', main: 'main.py' },
  js: { name: 'JavaScript', text: true, comment: '//', run: 'with real JavaScript', head: 'Run it with Node.js 22 or newer: node FILE', take: 'One file with the program you wrote. Install Node.js from nodejs.org, open a terminal in the folder of the file, and type `node FILE`.', main: 'main.js' },
  web: { name: 'HTML and CSS', text: true, comment: '//', run: 'in a real browser page', head: 'Open this file in any browser.', take: 'One file with the page you made, pictures included. Double-click it to open it in your browser, on any computer and without internet.', main: 'index.html' },
  react: { name: 'React', text: true, comment: '//', run: 'with real React', head: 'Open this file in any browser.', take: 'One file with the app you made, React included. Double-click it to open it in your browser. Your own code is at the top of the file, ready to be read.', main: 'App.jsx' },
  api: { name: 'JavaScript', text: true, comment: '//', run: 'with real Hono and a real PostgreSQL database', head: 'It needs Node.js 22 or newer. In the folder of this file, type once: npm install hono @hono/node-server @electric-sql/pglite and then: node FILE', take: 'One file with the server you wrote. It needs Node.js 22 or newer. In the folder of the file, type `npm install hono @hono/node-server @electric-sql/pglite` once, then `node FILE`. It answers at http://localhost:3000.', main: 'main.js' },
}
export const isPage = (lang: Lang): lang is 'web' | 'react' => lang === 'web' || lang === 'react'
/** JavaScript in all its places. These steps have their own screen and their own rules in engine/mark.ts. */
export const isWeb = (lang: Lang): lang is 'js' | 'web' | 'react' | 'api' => isPage(lang) || lang === 'js' || lang === 'api'
/** A lesson or a single step can use another language than its course. */
export const langOf = (c: Pick<Course, 'lang'>, l?: Pick<Lesson, 'lang'>, s?: Pick<Step, 'lang'>): Lang => s?.lang ?? l?.lang ?? c.lang
