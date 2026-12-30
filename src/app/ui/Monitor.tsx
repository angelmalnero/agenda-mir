import { trazarPulso, type Latido } from '../../compartido/pulso'
import { aHora, minutosDelDia } from '../../compartido/tiempo'
import { useAhora } from './useAhora'

export interface Pico { minuto: number; esfuerzo: number }
interface Props { picos: readonly Pico[]; desde?: number; hasta?: number; etiqueta: string }

const enX = (a: number, b: number, desde: number, hasta: number) => (m: number) => a + ((b - a) * (m - desde)) / (hasta - desde)

/** El pulso del día. La línea encendida es lo vivido, la apagada lo que queda y el punto amarillo es ahora. */
export function Monitor({ picos, desde = 480, hasta = 1440, etiqueta }: Props) {
  const ahora = Math.min(hasta, Math.max(desde, minutosDelDia(useAhora())))
  const hora = aHora(minutosDelDia(useAhora()))

  const xm = enX(14, 332, desde, hasta), xp = enX(0, 1360, desde, hasta)
  const latidos = (x: (m: number) => number): Latido[] => picos.map((p) => ({ x: x(p.minuto), esfuerzo: p.esfuerzo }))
  const m = trazarPulso(latidos(xm), 14, 332, xm(ahora), { base: 68, estilo: 'movil' })
  const p = trazarPulso(latidos(xp), 0, 1360, xp(ahora), { base: 100, estilo: 'pc' })
  const trazo = { fill: 'none', strokeLinejoin: 'round', strokeLinecap: 'round' } as const

  return (
    <div className="monitor overflow-hidden" role="img" aria-label={`${etiqueta} Son las ${hora}.`}>
      <svg viewBox="0 0 346 114" width="100%" className="block tableta:hidden" aria-hidden="true">
        <path d={m.futuro} stroke="#5FA79B" strokeWidth="2.5" {...trazo} />
        <path className="luz" d={m.pasado} stroke="#EFFFFB" strokeWidth="3" {...trazo} />
        <circle className="late" cx={m.ahora.x} cy={m.ahora.y} r="6" fill="#FFDF8A" />
        <g fill="#CDEBE3" fontSize="13" className="cifras">
          {m.ahora.x > 75 && <text x="14" y="105">{aHora(desde)}</text>}
          <text x={Math.min(312, Math.max(32, m.ahora.x))} y="105" textAnchor="middle" fill="#FFDF8A" fontWeight="600">{hora}</text>
          {m.ahora.x < 268 && <text x="332" y="105" textAnchor="end">{aHora(hasta)}</text>}
        </g>
      </svg>
      <div className="relative hidden px-7 pt-1.5 pb-4 tableta:block" aria-hidden="true">
        <svg viewBox="-10 0 1380 140" width="100%" className="block">
          <path d={p.futuro} stroke="#5FA79B" strokeWidth="3" {...trazo} />
          <path className="luz" d={p.pasado} stroke="#EFFFFB" strokeWidth="3.5" {...trazo} />
          <circle className="late" cx={p.ahora.x} cy={p.ahora.y} r="8" fill="#FFDF8A" />
        </svg>
        <div className="cifras flex justify-between text-[.9375rem] text-sobre-verde-2">
          <span>{aHora(desde)}</span><span className="font-semibold text-miel">ahora, {hora}</span><span>{aHora(hasta)}</span>
        </div>
      </div>
    </div>
  )
}
