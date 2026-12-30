// Conserva las 30 últimas diarias y la primera de cada uno de los 12 últimos meses.
import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'

/** @param {string[]} marcas "copia-2027-01-13-0317" */
export function caducadas(marcas) {
  const copias = marcas.filter((m) => /^copia-\d{4}-\d\d-\d\d-\d{4}$/.test(m)).sort().reverse()
  const guardar = new Set(), dias = new Set(), meses = new Map()
  for (const m of copias) {
    const dia = m.slice(6, 16)
    // Si un día hay varias, vale la última.
    if (!dias.has(dia) && dias.size < 30) { dias.add(dia); guardar.add(m) }
    meses.set(m.slice(6, 13), m)
  }
  for (const m of [...meses.values()].slice(0, 12)) guardar.add(m)
  return copias.filter((m) => !guardar.has(m))
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const gh = (...a) => execFileSync('gh', a, { encoding: 'utf8' })
  const marcas = JSON.parse(gh('release', 'list', '--limit', '1000', '--json', 'tagName')).map((r) => r.tagName)
  for (const m of caducadas(marcas)) { gh('release', 'delete', m, '--cleanup-tag', '--yes'); console.log(`Quitada ${m}`) }
}
