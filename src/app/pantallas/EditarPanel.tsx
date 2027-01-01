import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { calcularDia } from '../../compartido/agenda'
import { CATALOGO, claveDe, fichaDe, medir, moverPieza, ocupa, panelDe, ponerPieza, quitarPieza, seVe } from '../../compartido/panel'
import { hoyEn } from '../../compartido/tiempo'
import { MEDIDAS, type Inicio, type Pieza, type Widget as Cual } from '../../compartido/valores'
import { guardar } from '../datos/cola'
import { Consejo } from '../ui/Consejo'
import { Dibujo } from '../ui/iconos'
import { Pantalla } from '../ui/Pantalla'
import { useAhora } from '../ui/useAhora'
import { useTamano } from '../ui/useTamano'
import { Widget } from '../ui/Widgets'
import { Pulso } from './Hoy'

const TAMANO = { S: 'pequeño', M: 'mediano', L: 'grande' } as const
const DONDE = { movil: 'en el móvil', tablet: 'en la tablet', pc: 'en el ordenador' } as const

export function EditarPanel({ datos }: { datos: Inicio }) {
  const ahora = useAhora().getTime(), hoy = hoyEn(ahora), tamano = useTamano()
  const dia = useMemo(() => calcularDia(datos, hoy, ahora), [datos, hoy, ahora])
  const [elegido, elegir] = useState<Cual | null>(null)
  const [borrador, probar] = useState<readonly Pieza[] | null>(null)
  const suyo = panelDe(datos.ajustes, tamano), lista = borrador ?? suyo, clave = claveDe(tamano)
  // Lo que está oculto en ese momento no se pierde al cambiar lo demás.
  const escondidas = (datos.ajustes[clave] ?? []).filter((p) => !seVe(p.w, datos.ajustes))
  const poner = (l: readonly Pieza[] | null, texto: string | null = null) => guardar([{ tabla: 'ajustes', tipo: 'poner', datos: { [clave]: l && [...l, ...escondidas] } }], texto)
  const faltan = CATALOGO.filter((c) => seVe(c.w, datos.ajustes) && !lista.some((p) => p.w === c.w))
  const i = lista.findIndex((p) => p.w === elegido), pieza = lista[i]

  // Arrastrar: con el ratón, siempre; con el dedo, la que está elegida, para poder desplazar la página con las demás.
  const arrastre = useRef<{ w: Cual; x: number; y: number; lista: readonly Pieza[]; sobre: string | null; movido: boolean } | null>(null)
  const alSoltar = useRef<(l: readonly Pieza[]) => void>(() => {})
  useEffect(() => { alSoltar.current = (l) => poner(l) })
  const [moviendo, mover] = useState<Cual | null>(null)
  useEffect(() => {
    const alMover = (e: PointerEvent) => {
      const a = arrastre.current
      if (!a || (!a.movido && Math.hypot(e.clientX - a.x, e.clientY - a.y) < 8)) return
      if (!a.movido) { a.movido = true; mover(a.w); elegir(a.w) }
      const w = document.elementsFromPoint(e.clientX, e.clientY).map((x) => x.closest<HTMLElement>('[data-pieza]')?.dataset.pieza).find(Boolean) ?? null
      if (w === a.sobre) return
      a.sobre = w
      if (w && w !== a.w) { a.lista = moverPieza(a.lista, a.w, w as Cual); probar(a.lista) }
    }
    const soltar = (e: PointerEvent) => {
      const a = arrastre.current
      arrastre.current = null
      if (!a?.movido) return
      if (e.type === 'pointerup') alSoltar.current(a.lista)
      probar(null); mover(null)
    }
    window.addEventListener('pointermove', alMover); window.addEventListener('pointerup', soltar); window.addEventListener('pointercancel', soltar)
    return () => { window.removeEventListener('pointermove', alMover); window.removeEventListener('pointerup', soltar); window.removeEventListener('pointercancel', soltar) }
  }, [])

  const mandos = pieza && (
    <div role="toolbar" aria-label={`Cambiar ${fichaDe(pieza.w).nombre}`} className="mandos">
      <button aria-label="Subir" disabled={i === 0} onClick={() => poner(moverPieza(lista, pieza.w, -1))}><Dibujo d={tamano === 'movil' ? 'M5 15l7-7 7 7' : 'M15 5l-7 7 7 7'} grosor={3} className="size-4.5" /></button>
      {MEDIDAS.map((t) => <button key={t} aria-label={`Tamaño ${TAMANO[t]}`} aria-pressed={pieza.t === t} onClick={() => poner(medir(lista, pieza.w, t))}>{t}</button>)}
      <button aria-label="Bajar" disabled={i === lista.length - 1} onClick={() => poner(moverPieza(lista, pieza.w, 1))}><Dibujo d={tamano === 'movil' ? 'M5 9l7 7 7-7' : 'M9 5l7 7-7 7'} grosor={3} className="size-4.5" /></button>
    </div>
  )
  return (
    <Pantalla nombre="Edita tu panel" titulo="Edita tu panel" subtitulo="El pulso se queda arriba. Lo demás, como tú quieras." className="editando" cabecera={<>
      <div className="mt-3 mb-4 flex flex-wrap gap-3 tableta:-mt-13 tableta:mb-5 tableta:justify-end">
        <button className="boton plano min-h-12.5! px-4!" disabled={datos.ajustes[clave] === null} onClick={() => { elegir(null); poner(null, 'Panel original') }}>Volver al original</button>
        <span className="con-consejo"><Link to="/" replace className="boton coral min-h-12.5!">Listo</Link><Consejo de="panel" lado="abajo-derecha">Toca una tarjeta para moverla o cambiar su tamaño. Lo que hagas aquí solo cambia {DONDE[tamano]}.</Consejo></span>
      </div>
      <Pulso dia={dia} ahora={ahora} dormir={datos.ajustes.dormir} />
    </>}>
      <div className="editor">
        <div className="panel">
          {lista.map((p) => {
            const f = fichaDe(p.w), es = p.w === elegido
            return (
              <div key={p.w} data-pieza={p.w} className={`pieza ${es ? 'pieza-elegida' : ''} ${moviendo === p.w ? 'opacity-60' : ''}`} style={{ gridColumn: `span ${ocupa(p.t, tamano)}` }}>
                <div inert className="contents"><Widget w={p.w} t={p.t} datos={datos} hoy={hoy} ahora={ahora} dia={dia} /></div>
                <button className={`absolute inset-0 rounded-[inherit] border-0 bg-transparent ${es ? 'cursor-grab touch-none' : ''}`} aria-pressed={es} aria-label={`${f.nombre}, ${TAMANO[p.t]}`}
                  onPointerDown={(e) => { if (e.button === 0 && (e.pointerType === 'mouse' || es)) arrastre.current = { w: p.w, x: e.clientX, y: e.clientY, lista, sobre: p.w, movido: false } }} onClick={() => elegir(p.w)} />
                <button className="quitar" aria-label={`Quitar ${f.nombre}`} onClick={() => { if (es) elegir(null); poner(quitarPieza(lista, p.w), `${f.nombre}, fuera`) }}><svg viewBox="0 0 28 28" aria-hidden="true"><circle cx="14" cy="14" r="13" fill="#0A3F3B" stroke="#FFF" strokeWidth="2" /><path d="M8.500 14h11" stroke="#FFF" strokeWidth="3" strokeLinecap="round" /></svg></button>
                {es && tamano !== 'movil' && mandos}
              </div>
            )
          })}
          {!lista.length && <p className="col-span-full m-0 rounded-3xl border-2 border-dashed border-[#5fa79b] bg-fondo px-5 py-10 text-center">Tu panel está vacío. Pon lo que quieras ver al abrir la app.</p>}
        </div>
        {faltan.length > 0 && <section className="tarjeta" aria-labelledby="t-poner">
          <h2 id="t-poner">Añadir widgets</h2>
          <ul className="m-0 mt-2 grid list-none gap-x-8 p-0 tableta:max-pc:grid-cols-2">{faltan.map((c) => (
            <li key={c.w} className="flex items-center justify-between gap-3 border-0 border-t-[1.5px] border-solid border-linea py-2.5"><span className="min-w-0"><b className="block font-semibold">{c.nombre}</b><span className="text-[.9375rem] text-texto-2">{c.que}</span></span>
              <button className="boton miel min-h-11! flex-none rounded-[14px]! px-4!" aria-label={`Poner ${c.nombre}`} onClick={() => { poner(ponerPieza(lista, c.w, tamano)); elegir(c.w) }}>Poner</button></li>
          ))}</ul>
        </section>}
      </div>
      {tamano === 'movil' && mandos}
    </Pantalla>
  )
}
