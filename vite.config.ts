import { cloudflare } from '@cloudflare/vite-plugin'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

/** Cabeceras de los archivos estáticos. Se generan al compilar para no subir al repositorio la URL del proyecto. */
function cabeceras(supabase: string): Plugin {
  const csp = [
    "default-src 'none'", "script-src 'self'", "style-src 'self'", "img-src 'self' data:", "font-src 'self'",
    `connect-src 'self' ${supabase}`, "manifest-src 'self'", "worker-src 'self'", "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'",
  ].join('; ')
  const texto = `/*
  Content-Security-Policy: ${csp}
  Strict-Transport-Security: max-age=31536000; includeSubDomains
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  Cross-Origin-Opener-Policy: same-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()
/assets/*
  Cache-Control: public, max-age=31536000, immutable
/fuentes/*
  Cache-Control: public, max-age=31536000, immutable
`
  return {
    name: 'cabeceras', apply: 'build',
    generateBundle() {
      if (this.environment.name === 'client') this.emitFile({ type: 'asset', fileName: '_headers', source: texto })
    },
  }
}

export default defineConfig(({ mode, command }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const supabase = env.VITE_SUPABASE_URL ?? ''
  if (command === 'build' && (!/^https?:\/\/[\w.:-]+$/.test(supabase) || !env.VITE_SUPABASE_PUBLISHABLE_KEY)) {
    throw new Error('Faltan VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY. Mira .env.example.')
  }
  if (/^sb_secret_|service_role/.test(env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '')) throw new Error('Esa es la clave secreta: no puede ir en el cliente.')
  return {
    plugins: [
      react(), tailwindcss(), cloudflare(), cabeceras(supabase),
      VitePWA({
        registerType: 'prompt', injectRegister: null,
        manifest: {
          name: 'Agenda', short_name: 'Agenda', description: 'Tu agenda para 6º y el MIR', lang: 'es-ES',
          start_url: '/', display: 'standalone', background_color: '#0C4F49', theme_color: '#0C4F49',
          icons: [
            { src: '/iconos/icono-192.png', sizes: '192x192', type: 'image/png' },
            { src: '/iconos/icono-512.png', sizes: '512x512', type: 'image/png' },
            { src: '/iconos/icono-adaptable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: { globPatterns: ['**/*.{js,css,html,woff2,svg}'], navigateFallback: '/index.html', navigateFallbackDenylist: [/^\/api\//], cleanupOutdatedCaches: true },
      }),
    ],
    // rrule se publica de dos formas y agenda.ts admite ambas; TypeScript ya comprueba los nombres.
    build: { rolldownOptions: { checks: { importIsUndefined: false } } },
    server: { port: 5173, strictPort: true },
  }
})
