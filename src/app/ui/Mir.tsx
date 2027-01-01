import { useId, useState, type ReactNode } from 'react'
import { campana, cerrados, conComa, netasDe, nombresAsignaturas } from '../../compartido/mir'
import type { Asignatura, Simulacro } from '../../compartido/valores'
import { Dialogo } from './Dialogo'

const CHAPA = 'boton plano min-h-11! px-3! aria-pressed:bg-(--elegido) aria-pressed:text-white'

export function ElegirAsignatura({ valor, lista, alElegir, alCerrar }: { valor: string | null; lista: readonly Asignatura[]; alElegir: (a: string | null) => void; alCerrar: () => void }) {
  const nombres = nombresAsignaturas(lista)
  const [otra, escribir] = useState(valor && !nombres.includes(valor) ? valor : '')
  return (
    <Dialogo titulo="¿De qué asignatura?" alCerrar={alCerrar}>
      <div className="mt-3 flex flex-wrap gap-2">
        {nombres.map((a) => <button key={a} type="button" aria-pressed={a === valor} onClick={() => alElegir(a)} className={CHAPA}>{a}</button>)}
        <button type="button" aria-pressed={valor === null} onClick={() => alElegir(null)} className={CHAPA}>Ninguna</button>
      </div>
      <form className="mt-4 flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); if (otra.trim()) alElegir(otra.trim()) }}>
        <label className="min-w-0 flex-1 text-sm text-texto-2">Otra<input className="campo mt-1 min-h-11.5! text-base text-texto" maxLength={60} value={otra} onChange={(e) => escribir(e.target.value)} /></label>
        <button className="boton miel min-h-11.5!">Poner</button>
      </form>
    </Dialogo>
  )
}

export const Rotulo = ({ de, children }: { de: string; children: ReactNode }) => <label className="block min-w-0 text-sm text-texto-2">{de}{children}</label>
export const CAMPO = 'campo mt-1 min-h-11.5! rounded-[13px]! text-base text-texto'
/** Un número entero opcional. Mientras no valga, no se manda nada. */
export function Numero({ de, valor, max, min = 0, grande = false, decimales = false, alCambiar }: { de: string; valor: number | null; max: number; min?: number; grande?: boolean; decimales?: boolean; alCambiar: (n: number | null) => void }) {
  const [texto, escribir] = useState(valor === null ? '' : String(valor).replace('.', ','))
  const n = Number(texto.replace(',', '.')), vale = texto.trim() === '' || ((decimales || Number.isInteger(n)) && n >= min && n <= max)
  return (
    <Rotulo de={de}><input inputMode={decimales ? 'decimal' : 'numeric'} autoComplete="off" maxLength={7} aria-invalid={!vale} value={texto}
      className={grande ? 'campo cifras mt-1 min-h-15.5! rounded-2xl! text-center text-[1.625rem] font-semibold text-texto' : `cifras ${CAMPO}`}
      onChange={(e) => {
        const t = e.target.value, m = Number(t.replace(',', '.'))
        escribir(t)
        if (t.trim() === '') alCambiar(null); else if ((decimales || Number.isInteger(m)) && m >= min && m <= max) alCambiar(decimales ? Math.round(m * 10) / 10 : m)
      }} />{!vale && <span role="alert">Entre {min} y {max}</span>}</Rotulo>
  )
}

export function Barra({ parte, className = 'h-2', color = 'bg-(--elegido)' }: { parte: number; className?: string; color?: string }) {
  return <span aria-hidden="true" className={`block overflow-hidden rounded-full bg-suave shadow-[inset_0_1.5px_3px_rgb(10_63_59/.22)] ${className}`}><i className={`block h-full rounded-full ${color}`} style={{ width: `${Math.min(100, Math.round(parte * 100))}%` }} /></span>
}

/** Las netas de los últimos con las mismas preguntas. Nunca mezcla los de distinto tamaño. */
export function BarrasNetas({ lista, restan, alto = 88 }: { lista: readonly Simulacro[]; restan: number; alto?: number }) {
  const l = lista.slice(-4), mayor = Math.max(1, ...l.map((s) => netasDe(s, restan)))
  return (
    <ul className="cifras m-0 mt-2.5 flex list-none items-end gap-2.5 p-0 @max-[13rem]:gap-1.5" style={{ height: alto }} aria-label="Netas de los últimos">
      {l.map((s, i) => {
        const n = netasDe(s, restan), ultimo = i === l.length - 1
        return <li key={s.id} aria-label={`${conComa(n)} netas`} className={`min-w-0 flex-1 rounded-t-[13px] rounded-b-[5px] px-2.5 pt-1.5 leading-tight @max-[13rem]:px-0 @max-[13rem]:text-center @max-[13rem]:text-sm ${ultimo ? 'bg-(--elegido) text-xl font-semibold text-white' : 'bg-[#b9ddd4] text-[#0a3f3b]'}`} style={{ height: `${Math.max(36, Math.round((100 * Math.max(0, n)) / mayor))}%` }}>{conComa(n)}</li>
      })}
    </ul>
  )
}
/** El grupo de simulacros del mismo tamaño que el último. */
export const delMismoTamano = (l: readonly Simulacro[]) => { const c = cerrados(l), u = c.at(-1); return u ? c.filter((s) => s.preguntas === u.preguntas) : [] }

/** La curva es ilustrativa: sitúa su percentil en una campana. */
export function Campana({ percentil, className = '' }: { percentil: number; className?: string }) {
  const id = useId(), A = 314, H = 84, c = campana(percentil, A, H), [x, y] = c.punto, fin = x > A - 40
  return (
    <svg viewBox={`-6 -26 ${A + 12} ${H + 34}`} className={`block w-full ${className}`} role="img" aria-label={`Tu percentil, ${conComa(percentil)}, situado en una campana`}>
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2C958A" stopOpacity=".75" /><stop offset="1" stopColor="#2C958A" stopOpacity=".5" /></linearGradient></defs>
      <path d={c.relleno} fill={`url(#${id})`} />
      <path d={c.desde} fill="none" stroke="#5FA79B" strokeWidth="2.2" strokeLinecap="round" />
      <path d={c.hasta} className="luz" fill="none" stroke="#EFFFFB" strokeWidth="3" strokeLinecap="round" />
      <path d={`M${x} ${y}V${H}`} stroke="#FFDF8A" strokeWidth="2" strokeDasharray="4 4" />
      <circle cx={x} cy={y} r="8" fill="#FFDF8A" />
      <text x={x + (fin ? -14 : 13)} y={y - 8} fill="#FFDF8A" fontSize="14" fontWeight="600" textAnchor={fin ? 'end' : 'start'}>Tú</text>
    </svg>
  )
}

export function Interruptor({ texto, nota, puesto, alCambiar }: { texto: string; nota?: string; puesto: boolean; alCambiar: (v: boolean) => void }) {
  const id = useId()
  return <div className="flex min-h-11 items-center justify-between gap-4"><span id={id}><b className="font-semibold">{texto}</b>{nota && <><br /><span className="text-sm text-texto-2">{nota}</span></>}</span><button type="button" role="switch" aria-labelledby={id} aria-checked={puesto} className="interruptor" onClick={() => alCambiar(!puesto)} /></div>
}
