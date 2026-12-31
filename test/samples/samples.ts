import type { Course } from '../../src/content/types.ts'

/** Small courses that only the tests use. Nobody sees them in the app. */
export const samples = ['sample-pandas', 'sample-charts', 'sample-learn', 'web-sample', 'js-sample', 'react-sample', 'api-sample', 'mixed-sample']
export const readSample = async (id: string): Promise<Course> => (await import(/* @vite-ignore */ new URL(`${id}/index.ts`, import.meta.url).href)).default
