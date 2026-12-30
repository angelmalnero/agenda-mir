import { useId, useRef, useState, type ReactNode } from 'react'
import { aHora, hoyEn, aMinutos, diaSemana, mayuscula, nombreDia, nombreMes, numeroDia } from '../../compartido/tiempo'

const Rotulo = ({ id, children }: { id: string; children: ReactNode }) => <label htmlFor={id} className="mb-[3px] block text-sm text-texto-2">{children}</label>

/** Se lee "Jueves 14" y se cambia con el calendario del dispositivo. */
export function CampoDia({ rotulo, valor, min, alCambiar, corto = false }: { rotulo: string; valor: string; min?: string; alCambiar: (v: string) => void; /** "7 enero", para fechas lejanas. Admite no tener ninguna. */ corto?: boolean }) {
  const id = useId()
  const ref = useRef<HTMLInputElement>(null)
  const texto = !valor ? 'Sin fecha' : corto ? `${numeroDia(valor)} ${nombreMes(valor)}${valor.slice(0, 4) === hoyEn(new Date()).slice(0, 4) ? '' : ` ${valor.slice(0, 4)}`}` : `${mayuscula(nombreDia(valor))} ${numeroDia(valor)}`
  return (
    <div className="min-w-0">
      <Rotulo id={id}>{rotulo}</Rotulo>
      <div className="relative rounded-[13px] focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-(--foco)">
        <span aria-hidden="true" className="campo flex min-h-11.5! items-center truncate rounded-[13px]! px-3!">{texto}{!corto && <span className="hidden text-texto-2 tableta:inline">&nbsp;de {nombreMes(valor)}</span>}</span>
        <input ref={ref} id={id} type="date" value={valor} {...(min ? { min } : {})} className="absolute inset-0 h-full w-full opacity-0" title={texto}
          onClick={() => { try { ref.current?.showPicker() } catch { /* el navegador ya lo abre solo */ } }}
          onChange={(e) => (e.target.value || corto) && alCambiar(e.target.value)} />
      </div>
    </div>
  )
}

/** Siempre en 24 h, diga lo que diga el navegador. Vale escribir 1945, 19:45, 19.45 o 19. */
function leerHora(t: string): number | null {
  const m = /^\s*(\d{1,2})(?:\s*[:.,h ]\s*(\d{1,2})?|(\d{2}))?\s*$/.exec(t)
  if (!m) return null
  const h = Number(m[1]), min = Number(m[2] ?? m[3] ?? 0)
  return h <= 24 && min < 60 ? (h % 24) * 60 + min : null
}
export function CampoHora({ rotulo, valor, alCambiar, oculto = false }: { rotulo: string; valor: number | null; alCambiar: (min: number) => void; oculto?: boolean }) {
  const id = useId()
  const [borrador, poner] = useState<string | null>(null)
  const mal = borrador !== null && borrador.length > 3 && leerHora(borrador) === null
  return (
    <div className="min-w-0">
      {!oculto && <Rotulo id={id}>{rotulo}</Rotulo>}
      <input id={id} aria-label={oculto ? rotulo : undefined} inputMode="numeric" autoComplete="off" maxLength={5} placeholder="--:--" aria-invalid={mal} className="campo cifras min-h-11.5! rounded-[13px]! px-3!"
        value={borrador ?? (valor === null ? '' : aHora(valor))}
        onFocus={(e) => e.target.select()}
        onChange={(e) => {
          poner(e.target.value)
          const v = leerHora(e.target.value)
          if (v !== null && e.target.value.replace(/\D/g, '').length >= 3) alCambiar(v)
        }}
        onKeyDown={(e) => {
          const d = e.key === 'ArrowUp' ? 15 : e.key === 'ArrowDown' ? -15 : 0
          if (d && valor !== null) { e.preventDefault(); poner(null); alCambiar((valor + d + 1440) % 1440) }
        }}
        onBlur={() => { const v = borrador === null ? null : leerHora(borrador); if (v !== null) alCambiar(v); poner(null) }} />
    </div>
  )
}
/** La misma, para horas guardadas como "23:30". */
export const CampoHoraTexto = ({ rotulo, valor, alCambiar, oculto }: { rotulo: string; valor: string; alCambiar: (v: string) => void; oculto?: boolean }) =>
  <CampoHora rotulo={rotulo} valor={aMinutos(valor)} oculto={oculto ?? false} alCambiar={(m) => alCambiar(aHora(m).padStart(5, '0'))} />

const LETRAS = ['L', 'M', 'X', 'J', 'V', 'S', 'D']
const NOMBRES = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']
export const letraDia = (fecha: string) => LETRAS[diaSemana(fecha) - 1]!
export function DiasSemana({ rotulo, valor, alCambiar }: { rotulo: string; valor: readonly number[]; alCambiar: (v: number[]) => void }) {
  return (
    <div role="group" aria-label={rotulo} className="flex gap-1.5">
      {LETRAS.map((l, i) => {
        const d = i + 1, esta = valor.includes(d)
        return <button key={d} type="button" aria-label={NOMBRES[i]} aria-pressed={esta} onClick={() => alCambiar(esta ? valor.filter((x) => x !== d) : [...valor, d].sort())}
          className="min-h-11 min-w-0 flex-1 rounded-xl border-0 bg-suave p-0 font-medium aria-pressed:bg-(--elegido) aria-pressed:text-white">{l}</button>
      })}
    </div>
  )
}
