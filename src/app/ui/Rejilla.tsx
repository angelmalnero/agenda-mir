import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as PE, type ReactNode } from 'react'
import { calcularDia, HUECO_MINIMO, minutosDe, type Dia, type Ocurrencia } from '../../compartido/agenda'
import { aHora, aInstante, diaSemana, duracion, horaDe, hoyEn, local, mayuscula, nombreDia, numeroDia } from '../../compartido/tiempo'
import type { Inicio } from '../../compartido/valores'
import { useAhora } from './useAhora'

const PASO = 15
const HUECO_VISIBLE = 45

interface Props {
  datos: Inicio
  dias: readonly string[]
  /** Píxeles por hora. */
  alto: number
  cabeceras?: boolean
  alAbrir: (o: Ocurrencia) => void
  alAnadir: (fecha: string, min: number) => void
  alMover: (o: Ocurrencia, inicio: number, minutos: number) => void
}
interface Arrastre { o: Ocurrencia; modo: 'mover' | 'estirar'; dia: number; min: number; minutos: number }

/** Reparte en columnas lo que se pisa. */
function columnas(eventos: readonly Ocurrencia[]): Map<string, [number, number]> {
  const r = new Map<string, [number, number]>()
  let grupo: Ocurrencia[] = [], fin = 0
  const cerrar = () => {
    const finales: number[] = [], col = new Map<string, number>()
    for (const o of grupo) { let i = finales.findIndex((f) => f <= o.inicio); if (i < 0) i = finales.length; finales[i] = o.fin; col.set(o.clave, i) }
    for (const [k, i] of col) r.set(k, [i, finales.length])
    grupo = []
  }
  for (const o of eventos) { if (grupo.length && o.inicio >= fin) { cerrar(); fin = 0 } grupo.push(o); fin = Math.max(fin, o.fin) }
  cerrar()
  return r
}

export function Rejilla({ datos, dias, alto, cabeceras = false, alAbrir, alAnadir, alMover }: Props) {
  const ahora = useAhora().getTime(), hoy = hoyEn(ahora)
  const calculados = dias.map((f) => calcularDia(datos, f, f === hoy ? ahora : undefined))
  const desdeMin = (d: Dia, ms: number) => { const l = local(ms); return l.fecha < d.fecha ? 0 : l.fecha > d.fecha ? 1440 : l.min }
  const primera = Math.floor(Math.min(480, ...calculados.flatMap((d) => d.eventos.map((o) => desdeMin(d, o.inicio)))) / 60) * 60
  const px = (min: number) => (min * alto) / 60
  const cuerpo = useRef<HTMLDivElement>(null)
  const [arrastre, ponerArrastre] = useState<Arrastre | null>(null)
  const vivo = useRef<Arrastre | null>(null)
  const poner = (a: Arrastre | null) => { vivo.current = a; ponerArrastre(a) }
  const recien = useRef(false)

  // Con el dedo, mientras se arrastra, la página no se desplaza.
  useEffect(() => {
    const c = cuerpo.current
    const parar = (e: TouchEvent) => { if (vivo.current) e.preventDefault() }
    c?.addEventListener('touchmove', parar, { passive: false })
    return () => c?.removeEventListener('touchmove', parar)
  }, [])

  function agarrar(e: PE<HTMLElement>, o: Ocurrencia, dia: number) {
    if (e.button !== 0 || !o.evento) return
    const caja = e.currentTarget.getBoundingClientRect()
    const modo = caja.bottom - e.clientY < (e.pointerType === 'mouse' ? 9 : 14) && caja.height > 26 ? 'estirar' : 'mover'
    const de = { x: e.clientX, y: e.clientY }, base = local(o.inicio).min, minutos = o.evento.minutos
    const pagina = scrollY
    const columnasX = [...cuerpo.current!.querySelectorAll('[data-dia]')].map((n) => n.getBoundingClientRect())
    const dedo = e.pointerType === 'touch'
    const empezar = () => { poner({ o, modo, dia, min: base, minutos }); if (dedo) navigator.vibrate?.(12) }
    const espera = dedo ? setTimeout(empezar, 380) : undefined

    const mover = (m: PointerEvent) => {
      const dx = m.clientX - de.x, dy = m.clientY - de.y + scrollY - pagina
      if (!vivo.current) {
        if (Math.hypot(dx, dy) < (dedo ? 9 : 5)) return
        if (dedo) { soltar(); return }
        empezar()
      }
      const salto = Math.round((dy / alto) * 60 / PASO) * PASO
      const i = columnasX.findIndex((c) => m.clientX >= c.left && m.clientX < c.right)
      poner(modo === 'estirar'
        ? { o, modo, dia, min: base, minutos: Math.max(PASO, minutos + salto) }
        : { o, modo, dia: i < 0 ? vivo.current!.dia : i, min: Math.min(1440 - PASO, Math.max(0, base + salto)), minutos })
      if (m.clientY > innerHeight - 90) scrollBy(0, 12)
      else if (m.clientY < 70) scrollBy(0, -12)
    }
    const soltar = (m?: PointerEvent) => {
      clearTimeout(espera)
      removeEventListener('pointermove', mover); removeEventListener('pointerup', soltar); removeEventListener('pointercancel', cancelar); removeEventListener('keydown', tecla)
      const v = vivo.current
      poner(null)
      if (!v) return
      recien.current = true
      setTimeout(() => { recien.current = false }, 60)
      if (m && (v.dia !== dia || v.min !== base || v.minutos !== minutos)) alMover(o, aInstante(dias[v.dia]!, v.min), v.minutos)
    }
    const cancelar = () => soltar()
    const tecla = (k: globalThis.KeyboardEvent) => { if (k.key === 'Escape') soltar() }
    addEventListener('pointermove', mover); addEventListener('pointerup', soltar); addEventListener('pointercancel', cancelar); addEventListener('keydown', tecla)
  }
  /** Alt y flechas mueven; con Mayúsculas, cambian la duración. */
  function conTeclas(e: KeyboardEvent, o: Ocurrencia) {
    if (!e.altKey || !o.evento || !e.key.startsWith('Arrow')) return
    e.preventDefault()
    const v = e.key === 'ArrowUp' ? -PASO : e.key === 'ArrowDown' ? PASO : 0, l = local(o.inicio)
    if (e.shiftKey) { if (v) alMover(o, o.inicio, Math.max(PASO, o.evento.minutos + v)); return }
    alMover(o, aInstante(l.fecha, l.min + v + (e.key === 'ArrowLeft' ? -1440 : e.key === 'ArrowRight' ? 1440 : 0)), o.evento.minutos)
  }

  const caja = (min: number, minutos: number) => ({ top: px(min - primera), height: Math.max(18, px(Math.min(minutos, 1440 - min)) - 3) })
  const horas = Array.from({ length: Math.ceil((1440 - primera) / 120) }, (_, i) => primera + i * 120)
  const total = px(1440 - primera)

  const bloque = (o: Ocurrencia, i: number, d: Dia, [col, de]: [number, number]): ReactNode => {
    const a = desdeMin(d, o.inicio), b = desdeMin(d, o.fin), m = caja(a, Math.max(5, b - a))
    const enMarcha = o.inicio <= ahora && o.fin > ahora
    const cabeHora = m.height >= (dias.length > 1 ? 44 : 40)
    const estilo = { ...m, left: `calc(${(col / de) * 100}% + 4px)`, width: `calc(${100 / de}% - 8px)` }
    if (!o.evento) {
      return <div key={o.clave} className="bloque c-gris absolute" style={estilo}><b className="block truncate font-semibold">{o.titulo}</b></div>
    }
    return (
      <button key={o.clave} className={`bloque absolute flex flex-col justify-start c-${o.categoria.color} ${arrastre?.o.clave === o.clave ? 'opacity-35' : ''} ${enMarcha ? 'outline-3 outline-solid outline-coral' : ''} ${o.movible ? 'cursor-grab' : ''} touch-manipulation select-none [-webkit-touch-callout:none]`} style={estilo}
        aria-label={`${o.titulo}, ${horaDe(o.inicio)} a ${horaDe(o.fin)}${enMarcha ? ', ahora' : ''}`} aria-describedby="ayuda-rejilla"
        onPointerDown={(e) => agarrar(e, o, i)} onKeyDown={(e) => conTeclas(e, o)} onContextMenu={(e) => e.preventDefault()}
        onClick={() => { if (!recien.current) alAbrir(o) }}>
        <b className={`block w-full font-semibold ${cabeHora ? 'line-clamp-2' : 'truncate'}`}>{o.titulo}</b>
        {cabeHora && <span className="block w-full truncate">{horaDe(o.inicio)} a {horaDe(o.fin)}{o.evento.lugar && dias.length === 1 ? `, ${o.evento.lugar}` : ''}</span>}
        <i aria-hidden="true" className="absolute inset-x-0 bottom-0 h-2 cursor-ns-resize" />
      </button>
    )
  }

  return (
    <div className="flex gap-1.5">
      <p id="ayuda-rejilla" className="sr-only">Con Alt y las flechas lo mueves. Con Alt, Mayúsculas y las flechas cambias cuánto dura.</p>
      <div aria-hidden="true" className={`cifras relative w-11 flex-none text-[.8125rem] text-texto-2 ${cabeceras ? 'mt-12 pc:w-13 pc:text-sm' : ''}`}>
        {horas.map((h, i) => <span key={h} className={`absolute ${cabeceras ? 'right-2' : 'left-0'}`} style={{ top: i ? px(h - primera) - 9 : 0 }}>{aHora(h)}</span>)}
      </div>
      <div ref={cuerpo} className="flex min-w-0 flex-1 gap-0 tableta:gap-1.5">
        {calculados.map((d, i) => {
          const cols = columnas(d.eventos)
          const libre = datos.ajustes.dias_libres.includes(diaSemana(d.fecha))
          const huecos = d.fecha < hoy ? [] : d.huecos.filter((h) => minutosDe(h) >= HUECO_VISIBLE)
          return (
            <section key={d.fecha} className="min-w-0 flex-1" aria-label={`${mayuscula(nombreDia(d.fecha))} ${numeroDia(d.fecha)}`}>
              {cabeceras && <h2 className={`m-0 mb-2 flex h-10 items-center justify-center rounded-xl text-base font-semibold ${d.fecha === hoy ? 'bg-(--elegido) text-white' : ''}`}>{mayuscula(nombreDia(d.fecha)).slice(0, 3)} {numeroDia(d.fecha)}</h2>}
              <div data-dia={d.fecha} className={`relative bg-[linear-gradient(var(--rejilla)_1px,transparent_1px)] ${cabeceras ? 'border-l-[1.5px] border-solid border-(--rejilla) text-sm' : ''}`}
                style={{ height: total, backgroundSize: `100% ${alto * 2}px` }}
                onClick={(e) => {
                  if (e.target !== e.currentTarget || recien.current) return
                  alAnadir(d.fecha, primera + Math.floor((e.nativeEvent.offsetY / alto) * 60 / 30) * 30)
                }}>
                {libre && !d.eventos.length
                  ? <div className="libre pointer-events-none absolute inset-x-1 text-base" style={caja(600, 780)}>Día libre</div>
                  : !cabeceras && huecos.map((h) => {
                    const a = desdeMin(d, h.inicio)
                    return <button key={h.inicio} className="libre absolute inset-x-1 font-medium" style={caja(a + 1, minutosDe(h) - 1)} onClick={() => alAnadir(d.fecha, a)}
                      aria-label={`${duracion(minutosDe(h))} libres desde las ${horaDe(h.inicio)}. Añadir algo aquí`}>{duracion(minutosDe(h))} libre{minutosDe(h) >= 120 ? 's' : ''}</button>
                  })}
                {!cabeceras && d.todo.filter((o) => !o.evento && minutosDe(o) >= HUECO_MINIMO).map((o) => bloque(o, i, d, [0, 1]))}
                {d.eventos.map((o) => bloque(o, i, d, cols.get(o.clave)!))}
                {d.fecha === hoy && local(ahora).min >= primera && (
                  <i aria-hidden="true" className="pointer-events-none absolute -left-[7px] size-3.5 rounded-full border-2 border-solid border-white bg-[#ff7a5e]" style={{ top: px(local(ahora).min - primera) - 7 }} />
                )}
                {arrastre?.dia === i && (
                  <div className={`bloque c-${arrastre.o.categoria.color} pointer-events-none absolute inset-x-1 z-10 shadow-xl!`} style={caja(arrastre.min, arrastre.minutos)}>
                    <b className="block truncate font-semibold">{arrastre.o.titulo}</b>
                    <span className="cifras block">{aHora(arrastre.min)} a {aHora((arrastre.min + arrastre.minutos) % 1440)}</span>
                  </div>
                )}
              </div>
            </section>
          )
        })}
      </div>
    </div>
  )
}
