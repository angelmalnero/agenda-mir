import { useSyncExternalStore } from 'react'
import { aplicar, type Cambio } from '../../compartido/cambios'
import { estadoVuelta, ORDINALES } from '../../compartido/mir'
import { hoyEn } from '../../compartido/tiempo'
import type { Inicio } from '../../compartido/valores'
import { useAjustes } from '../datos/aspecto'
import { Fonen } from './Fonen'

let texto: string | null = null
let espera: ReturnType<typeof setTimeout> | undefined
const oyentes = new Set<() => void>()
function poner(t: string | null) { texto = t; clearTimeout(espera); if (t) espera = setTimeout(() => poner(null), 3200); oyentes.forEach((f) => f()) }

/** Fonen celebra una vuelta o un hito recién terminados. No tapa nada que se pueda tocar. */
export function celebrarSi(antes: Inicio, cambios: readonly Cambio[]) {
  const n = aplicar(antes, cambios), hoy = hoyEn(Date.now())
  const hito = n.hitos.find((h) => h.hecho && antes.hitos.some((x) => x.id === h.id && !x.hecho))
  if (hito) poner(`${hito.nombre}, hecho`)
  else if (estadoVuelta(n, hoy).ritmo === 'hecha' && estadoVuelta(antes, hoy).ritmo !== 'hecha') poner(`${ORDINALES[n.perfil.vuelta - 1]} vuelta terminada`)
}
export function Celebra() {
  const t = useSyncExternalStore((f) => { oyentes.add(f); return () => oyentes.delete(f) }, () => texto)
  const { mostrar_fonen } = useAjustes()
  return (
    <div role="status" className="pointer-events-none fixed inset-0 z-20 grid place-items-center">
      {t && mostrar_fonen && <div key={t} className="entra verde grid place-items-center gap-2 rounded-[2rem] px-9 pt-6 pb-7 text-center shadow-2xl"><Fonen estado="celebra" className="h-44 w-39.5" /><b className="max-w-64 text-2xl leading-tight font-bold">{t}</b></div>}
    </div>
  )
}
