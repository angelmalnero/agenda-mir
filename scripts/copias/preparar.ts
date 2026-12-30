// Crea el repositorio privado de copias con sus secretos. Uso:
//   npm run copias:preparar -- <clave pública de age> <host del pooler de sesión> <dirección de la app>
// Se puede repetir para cambiar las claves.
import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parseEnv } from 'node:util'
import { aleatoria, ordenes } from './claves.ts'

const REPO = 'agenda-mir-backups'
const [age, pooler, app] = process.argv.slice(2)
const mal = (t: string): never => { console.error(t); process.exit(1) }
if (!age || !/^age1[02-9ac-hj-np-z]{58}$/.test(age)) mal('La clave pública de age empieza por age1. La privada no se usa aquí: no la pegues.')
if (!pooler || !/^[\w-]+\.pooler\.supabase\.com$/.test(pooler)) mal('Falta el host del pooler de sesión, acabado en .pooler.supabase.com. Está en Supabase, en Connect.')
if (!app || !/^https:\/\/[\w.-]+\/?$/.test(app)) mal('Falta la dirección https de la app.')
const url = existsSync('.env.production.local') ? parseEnv(readFileSync('.env.production.local', 'utf8')).VITE_SUPABASE_URL : undefined
if (!url) mal('Falta .env.production.local con la dirección de tu proyecto.')
const proyecto = new URL(url!).hostname.split('.')[0]!

function correr(orden: string, args: string[], o: { cwd?: string; entrada?: string } = {}) {
  const r = spawnSync(orden, args, { cwd: o.cwd, input: o.entrada, encoding: 'utf8' })
  if (r.status !== 0) mal(`Ha fallado ${orden} ${args.slice(0, 2).join(' ')}: ${(r.stderr || r.error?.message || '').trim()}`)
  return r.stdout.trim()
}
const usuario = correr('gh', ['api', 'user', '--jq', '.login']), repo = `${usuario}/${REPO}`
const hay = spawnSync('gh', ['repo', 'view', repo, '--json', 'visibility', '--jq', '.visibility'], { encoding: 'utf8' })
if (hay.status === 0 && hay.stdout.trim() !== 'PRIVATE') mal(`${repo} ya existe y no es privado. No sigo.`)

if (hay.status !== 0) {
  const dir = mkdtempSync(join(tmpdir(), 'copias-'))
  try {
    cpSync(new URL('../../plantilla-copias/', import.meta.url), dir, { recursive: true })
    const id = correr('gh', ['api', 'user', '--jq', '.id'])
    const git = (...a: string[]) => correr('git', ['-c', `user.name=${usuario}`, '-c', `user.email=${id}+${usuario}@users.noreply.github.com`, '-c', 'core.autocrlf=false', ...a], { cwd: dir })
    git('init', '-q', '-b', 'main'); git('add', '-A'); git('commit', '-q', '-m', 'Copias diarias cifradas')
    correr('gh', ['repo', 'create', repo, '--private', '--source', dir, '--push', '--disable-wiki', '--description', 'Copias cifradas'])
  } finally { rmSync(dir, { recursive: true, force: true }) }
}
const contrasena = aleatoria(), aviso = aleatoria()
const secretos = { PGHOST: pooler!, PGUSER: `copias.${proyecto}`, PGPASSWORD: contrasena, CLAVE_PUBLICA_AGE: age!, AVISO_URL: `${app!.replace(/\/$/, '')}/api/copia`, AVISO_CLAVE: aviso }
for (const [nombre, valor] of Object.entries(secretos)) correr('gh', ['secret', 'set', nombre, '--repo', repo], { entrada: valor })

console.log(`Listo: ${repo}, privado y con sus secretos.
Falta activar el rol de copias. Pega esto en el editor de SQL de Supabase; solo lleva resúmenes, no contraseñas:

${ordenes(contrasena, aviso)}

Después lanza la primera copia: gh workflow run copia.yml --repo ${repo}`)
