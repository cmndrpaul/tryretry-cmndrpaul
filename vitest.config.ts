import { defineConfig } from 'vitest/config'
// Each file starts its own engines, so only a few run at once.
export default defineConfig({ test: { maxWorkers: 3, testTimeout: 20000, globalSetup: './test/setup.ts' } })
