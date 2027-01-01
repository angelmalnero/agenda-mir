import { diaRelativo, duracion, mayuscula, sumarDias } from '../../compartido/tiempo'
import { letraDia } from './Fecha'

const corta = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}:${String(Math.floor(m % 60)).padStart(2, '0')}` : `${Math.floor(m)} min`)

export function BarrasSemana({ dias, lunes, hoy }: { dias: Map<string, number>; lunes: string; hoy: string }) {
  const lista = Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i)).map((d) => ({ d, m: dias.get(d) ?? 0 }))
  const mayor = Math.max(60, ...lista.map((x) => x.m))
  return (
    <ul className="cifras m-0 mt-3 flex h-38 list-none gap-2.5 p-0 text-sm" aria-label="Horas de cada día">
      {lista.map(({ d, m }) => {
        const es = d === hoy
        return (
          <li key={d} className={`flex min-w-0 flex-1 flex-col items-center justify-end gap-[5px] ${es ? 'font-semibold' : ''}`} aria-label={`${mayuscula(diaRelativo(d, hoy))}: ${duracion(Math.floor(m))}`}>
            <span className="whitespace-nowrap">{m >= 1 ? corta(m) : ''}</span>
            <div className={`w-full rounded-t-[10px] rounded-b-[4px] ${es && m >= 1 ? 'bg-(--elegido)' : m >= 1 ? 'bg-[#b9ddd4]' : 'bg-suave'}`} style={{ height: `${Math.max(4, (94 * m) / mayor)}px` }} />
            <span>{es ? 'Hoy' : letraDia(d)}</span>
          </li>
        )
      })}
    </ul>
  )
}
