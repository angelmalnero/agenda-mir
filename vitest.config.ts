import { defineConfig } from 'vitest/config'
export default defineConfig({ test: { include: ['tests/unidad/**/*.test.ts', 'tests/permisos/**/*.test.ts'], testTimeout: 15_000 } })
