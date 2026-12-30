import { defineConfig } from '@playwright/test'

const PUERTO = 4173
const pantalla = (name: string, width: number, height: number, tactil: boolean) =>
  ({ name, use: { viewport: { width, height }, hasTouch: tactil, isMobile: width < 500 } })

export default defineConfig({
  testDir: 'tests/e2e', outputDir: 'test-results', fullyParallel: true, workers: 3, timeout: 20_000, reporter: 'list',
  use: { baseURL: `http://localhost:${PUERTO}`, locale: 'es-ES', timezoneId: 'Europe/Madrid' },
  projects: [pantalla('movil', 390, 844, true), pantalla('tablet', 820, 1180, true), pantalla('tablet-horizontal', 1180, 820, true), pantalla('pc', 1440, 900, false)],
  // Compila aparte y con valores falsos: las pruebas nunca tocan el proyecto real.
  webServer: {
    command: `npx vite build --mode prueba && npx vite preview --port ${PUERTO} --strictPort`, port: PUERTO, reuseExistingServer: false, timeout: 60_000,
    env: { VITE_SUPABASE_URL: 'http://127.0.0.1:54321', VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_prueba' },
  },
})
