// Descifra una copia en este equipo y la restaura.
//   npm run copias:comprobar -- copia-2027-01-13-0317.age   la monta en memoria, sin tocar nada
//   npm run copias:restaurar -- copia-2027-01-13-0317.age   la pone en un Supabase
import { existsSync, readFileSync } from 'node:fs'
import { createInterface } from 'node:readline/promises'
import { Writable } from 'node:stream'
import { parseEnv } from 'node:util'
import postgres from 'postgres'
import { ensayar } from './ensayo.ts'
import { abrirCopia, DestinoOcupado, restaurar, type Destino } from './formato.ts'

const args = process.argv.slice(2), soloProbar = args.includes('--comprobar'), archivo = args.find((a) => !a.startsWith('--'))
if (!archivo || !existsSync(archivo)) { console.error('Falta el archivo .age. Descárgalo de Releases, en tu repositorio de copias.'); process.exit(1) }

let callar = false
const salida = new Writable({ write(t, _c, listo) { if (!callar) process.stdout.write(t as Buffer); listo() } })
const rl = createInterface({ input: process.stdin, output: salida, terminal: true })
async function secreto(texto: string) { process.stdout.write(texto); callar = true; const r = await rl.question(''); callar = false; process.stdout.write('\n'); return r.trim() }

try {
  const copia = await abrirCopia(readFileSync(archivo), await secreto('Clave privada de age (no se verá al pegarla): '))
  console.log(`Copia del ${copia.creada}, con ${copia.cuentas} cuentas.`)
  if (soloProbar) {
    const r = await ensayar(copia)
    console.log(`\nSe ha restaurado bien en memoria: ${r.cuentas} cuentas.`)
    console.table(r.tablas)
    await r.bd.close(); rl.close(); process.exit(0)
  }
  const url = (await secreto('Conexión del destino (Intro para el Supabase de este equipo): ')) || 'postgresql://postgres:postgres@127.0.0.1:54322/postgres'
  const destino = new URL(url), donde = `${decodeURIComponent(destino.username)}@${destino.hostname}`
  const real = existsSync('.env.production.local') ? new URL(parseEnv(readFileSync('.env.production.local', 'utf8')).VITE_SUPABASE_URL ?? 'http://ninguno').hostname.split('.')[0]! : ''
  if (real && donde.includes(real)) console.log('\nATENCIÓN: ese es el proyecto que se está usando de verdad. Lo que haya cambiado desde la copia se perderá.')

  const local = ['127.0.0.1', 'localhost'].includes(destino.hostname)
  const sql = postgres(url, { max: 1, onnotice: () => {}, ssl: local ? false : { ca: readFileSync(new URL('../../plantilla-copias/supabase-ca.crt', import.meta.url), 'utf8') } })
  const bd: Destino = { ejecutar: (q) => sql.unsafe(q).simple(), filas: async <T,>(q: string, p: unknown[] = []) => (await sql.unsafe(q, p as never[])) as unknown as T[] }
  try {
    const dicho = (r: Awaited<ReturnType<typeof restaurar>>) => { console.log(`\nRestaurada en ${donde}: ${r.cuentas} cuentas.`); console.table(r.tablas) }
    try { dicho(await restaurar(bd, copia)) } catch (e) {
      if (!(e instanceof DestinoOcupado)) throw e
      const frase = `borrar ${real && donde.includes(real) ? real : destino.hostname}`
      console.log(`\nEse destino ya tiene datos (${e.cuentas} cuentas). Para borrarlos y poner la copia, escribe exactamente: ${frase}`)
      if ((await rl.question('> ')).trim() !== frase) { console.log('No se ha tocado nada.'); process.exitCode = 1 } else dicho(await restaurar(bd, copia, { vaciar: true }))
    }
  } finally { await sql.end() }
} catch (e) {
  console.error(`No se ha restaurado nada: ${e instanceof Error ? e.message : 'error'}`)
  process.exitCode = 1
} finally { rl.close() }
