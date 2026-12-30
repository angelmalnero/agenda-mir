import { trazarPulso, type Latido } from '../../compartido/pulso'
import { aHora, minutosDelDia } from '../../compartido/tiempo'
import { useAhora } from './useAhora'

export interface Pico { minuto: number; esfuerzo: number }
/** Lo que se lee debajo de cada latido, en tablet y PC. */
export interface Letrero { minuto: number; texto: string; hora: string }
interface Props { picos: readonly Pico[]; letreros?: readonly Letrero[]; ahoraTexto?: string; desde?: number; hasta?: number; etiqueta: string }

/** Quita los que se montarían unos sobre otros y deja a cada uno el ancho que hay hasta el siguiente. El de ahora siempre se ve. */
function repartir(l: readonly Letrero[], x: (m: number) => number, ahora: number) {
  const puestos: { l: Letrero; x: number }[] = []
  for (const y of l) {
    const p = x(y.minuto) / 13.6
    if (Math.abs(p - ahora) >= (p < ahora ? 9.2 : 8.4) && puestos.every((q) => Math.abs(q.x - p) >= 7.6)) puestos.push({ l: y, x: p })
  }
  return puestos.map((q, i) => ({ ...q, ancho: Math.min(puestos[i + 1]?.x ?? 100, (puestos[i + 1]?.x ?? 0) > 91 ? 90.5 : 100, ahora > q.x ? ahora : 100) - q.x - .8 }))
}

const enX = (a: number, b: number, desde: number, hasta: number) => (m: number) => a + ((b - a) * (m - desde)) / (hasta - desde)

/** El pulso del día. La línea encendida es lo vivido, la apagada lo que queda y el punto amarillo es ahora. */
export function Monitor({ picos, letreros = [], ahoraTexto = 'Ahora', desde = 480, hasta = 1440, etiqueta }: Props) {
  const minuto = minutosDelDia(useAhora())
  const ahora = Math.min(hasta, Math.max(desde, minuto))
  const hora = aHora(minuto)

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
        {picos.length > 0 && <div className="absolute top-3.5 right-7 text-sm text-sobre-verde-2">Cuanto más alto, más te exige</div>}
        <svg viewBox="-10 0 1380 140" width="100%" className="block">
          <path d={p.futuro} stroke="#5FA79B" strokeWidth="3" {...trazo} />
          <path className="luz" d={p.pasado} stroke="#EFFFFB" strokeWidth="3.5" {...trazo} />
          <circle className="late" cx={p.ahora.x} cy={p.ahora.y} r="8" fill="#FFDF8A" />
        </svg>
        <div className="cifras relative h-11 text-[.9375rem] leading-[1.35]">
          {repartir(letreros, xp, xp(ahora) / 13.6).map(({ l, x, ancho }) => (
            <div key={l.minuto} className={`absolute truncate ${x > 91 ? 'right-0 text-right' : ''}`} style={x > 91 ? {} : { left: `${x}%`, maxWidth: `${ancho}%` }}>{l.texto}<br /><span className="text-sobre-verde-2">{l.hora}</span></div>
          ))}
          <div className={`absolute font-semibold whitespace-nowrap text-miel ${xp(ahora) > 1180 ? '-translate-x-full' : ''}`} style={{ left: `${xp(ahora) / 13.6}%` }}>
            {ahoraTexto}<br />{ahoraTexto !== 'Ahora' && <span className="hidden pc:inline">ahora, </span>}{hora}
          </div>
          {!letreros.length && <><span className="absolute bottom-0 left-0 text-sobre-verde-2">{xp(ahora) > 90 ? aHora(desde) : ''}</span><span className="absolute right-0 bottom-0 text-sobre-verde-2">{xp(ahora) < 1180 ? aHora(hasta) : ''}</span></>}
        </div>
      </div>
    </div>
  )
}
