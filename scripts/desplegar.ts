// Compila con los valores del proyecto real y despliega. Uso: npm run deploy
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'

const SECRETOS = '.env.secretos'
const valores = existsSync('.env.production.local') ? parseEnv(readFileSync('.env.production.local', 'utf8')) : {}
if (!valores.VITE_SUPABASE_URL?.startsWith('https://') || !valores.VITE_SUPABASE_PUBLISHABLE_KEY) {
  console.error('Falta .env.production.local con la URL https y la clave pública de tu proyecto. Mira el README.')
  process.exit(1)
}
// Los secretos solo hacen falta la primera vez y cuando cambian. Después puedes borrar el archivo.
const extra = existsSync(SECRETOS) ? ['--secrets-file', SECRETOS] : []
for (const [orden, args] of [['npm', ['run', 'build']], ['npx', ['--no-install', 'cf', 'deploy', '--prebuilt', ...extra]]] as const) {
  const { status } = spawnSync(orden, args, { stdio: 'inherit', shell: true, env: { ...process.env, ...valores } })
  if (status !== 0) process.exit(status ?? 1)
}
