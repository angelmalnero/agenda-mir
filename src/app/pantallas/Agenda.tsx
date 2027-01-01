import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { buscarHuecos, calcularDia, ocurrencias, type Ocurrencia } from '../../compartido/agenda'
import { moverOcurrencia, type Alcance } from '../../compartido/cambios'
import { diaRelativo, diaSemana, duracion, horaDe, hoyEn, lunesDe, mayuscula, nombreDia, nombreMes, numeroDia, primeroDeMes, sumarDias, sumarMeses } from '../../compartido/tiempo'
import type { Inicio } from '../../compartido/valores'
import { guardar, useDatos } from '../datos/cola'
import { useFuera } from '../datos/consultas'
import { usePermisos } from '../datos/sesion'
import { PreguntarAlcance } from '../ui/Alcance'
import { Consejo } from '../ui/Consejo'
import { Dialogo } from '../ui/Dialogo'
import { letraDia } from '../ui/Fecha'
import { Abajo, Derecha, Izquierda } from '../ui/iconos'
import { Pantalla } from '../ui/Pantalla'
import { Rejilla } from '../ui/Rejilla'
import { useAhora } from '../ui/useAhora'
import { enlaceA } from '../ui/Widgets'

type Vista = 'dia' | 'semana' | 'mes'
const VISTAS: [Vista, string][] = [['dia', 'Día'], ['semana', 'Semana'], ['mes', 'Mes']]
const ANCHA = matchMedia('(width >= 44rem)')

export function Agenda() {
  const datos = useDatos()
  return datos ? <Dentro datos={datos} /> : <Pantalla nombre="Agenda" titulo="Agenda">{null}</Pantalla>
}

function Dentro({ datos }: { datos: Inicio }) {
  const hoy = hoyEn(useAhora())
  const [params, ponerParams] = useSearchParams()
  const ir = useNavigate()
  const guardada = sessionStorage.getItem('vista') as Vista | null
  const vista = (params.get('vista') as Vista | null) ?? guardada ?? (ANCHA.matches ? 'semana' : 'dia')
  const dia = /^\d{4}-\d\d-\d\d$/.test(params.get('dia') ?? '') ? params.get('dia')! : hoy
  const ver = (v: { dia?: string; vista?: Vista }) => {
    if (v.vista) sessionStorage.setItem('vista', v.vista)
    ponerParams({ dia: v.dia ?? dia, vista: v.vista ?? vista }, { replace: true })
  }
  const lunes = lunesDe(dia), mes = primeroDeMes(dia)
  const [desde, hasta] = vista === 'mes' ? [lunesDe(mes), sumarDias(lunesDe(sumarDias(sumarMeses(mes, 1), -1)), 6)] : [lunes, sumarDias(lunes, 6)]
  const carga = useFuera(usePermisos().id, desde, hasta)
  const saltar = (n: number) => ver({ dia: vista === 'mes' ? sumarMeses(dia, n) : sumarDias(dia, vista === 'dia' ? n : 7 * n) })

  const [pregunta, preguntar] = useState<{ o: Ocurrencia; inicio: number; minutos: number } | null>(null)
  const [buscando, buscar] = useState(false)
  const mover = (o: Ocurrencia, inicio: number, minutos: number, alcance?: Alcance) => {
    if (o.evento!.regla && !alcance) { preguntar({ o, inicio, minutos }); return }
    preguntar(null)
    guardar(moverOcurrencia(datos.eventos, o, inicio, minutos, alcance), `${o.titulo}, ${diaRelativo(hoyEn(inicio), hoy)} a las ${horaDe(inicio)}`)
  }
  const abrir = (o: Ocurrencia) => void ir(enlaceA(o))
  const anadir = (fecha: string, min: number) => void ir(`/anadir?dia=${fecha}&min=${min}`)

  // Atajos en el PC
  useEffect(() => {
    const t = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest('input, textarea, select, dialog')) return
      const f = ({ ArrowLeft: () => saltar(-1), ArrowRight: () => saltar(1), h: () => ver({ dia: hoy }), d: () => ver({ vista: 'dia' }), s: () => ver({ vista: 'semana' }), m: () => ver({ vista: 'mes' }) } as Record<string, () => void>)[e.key]
      if (f) { e.preventDefault(); f() }
    }
    addEventListener('keydown', t)
    return () => removeEventListener('keydown', t)
  })

  const rejilla = { datos, alAbrir: abrir, alAnadir: anadir, alMover: mover }
  const plantilla = datos.plantillas.find((p) => p.id === ocurrencias(datos, lunes, sumarDias(lunes, 6)).find((o) => o.evento!.plantilla_id)?.evento!.plantilla_id)
  const titulo = vista === 'mes' ? `${mayuscula(nombreMes(mes))} de ${mes.slice(0, 4)}`
    : vista === 'dia' ? `${mayuscula(nombreDia(dia))} ${numeroDia(dia)} de ${nombreMes(dia)}`
    : nombreMes(lunes) === nombreMes(hasta) ? `${numeroDia(lunes)} al ${numeroDia(hasta)} de ${nombreMes(hasta)}` : `${numeroDia(lunes)} de ${nombreMes(lunes)} al ${numeroDia(hasta)} de ${nombreMes(hasta)}`
  const que = vista === 'mes' ? 'Mes' : vista === 'dia' ? 'Día' : 'Semana'

  return (
    <Pantalla nombre="Agenda" className="agenda" titulo={
      <span className="flex items-center justify-between gap-3 tableta:hidden">
        <button className="flex min-h-11 items-center gap-2 border-0 bg-transparent p-0 text-left text-white [font-weight:inherit]" aria-label={vista === 'mes' ? `${titulo}, volver a la semana` : `${mayuscula(nombreMes(dia))}, ver el mes`} onClick={() => ver({ vista: vista === 'mes' ? 'dia' : 'mes' })}>
          {mayuscula(nombreMes(dia))}<Abajo className={`size-4 transition-transform ${vista === 'mes' ? 'rotate-180' : ''}`} />
        </button>
        <span role="radiogroup" aria-label="Vista" className="segmentos bg-(--pozo)! text-base tracking-normal shadow-[inset_0_3px_8px_rgb(0_0_0/.45)]! [text-shadow:none]">
          {VISTAS.slice(0, 2).map(([v, t]) => <button key={v} role="radio" aria-checked={vista === v} onClick={() => ver({ vista: v })} className="px-3.5! aria-checked:bg-white! aria-checked:text-[#0a3f3b]">{t}</button>)}
        </span>
      </span>}
      cabecera={<div className="tableta:hidden">{vista === 'mes' ? null : <Tira datos={datos} dia={dia} hoy={hoy} alElegir={(d) => ver({ dia: d, ...(vista === 'semana' ? { vista: 'dia' as const } : {}) })} alSaltar={(n) => ver({ dia: sumarDias(dia, 7 * n) })} />}</div>}
    >
      <div className="contents tableta:block tableta:rounded-[1.75rem] tableta:bg-tarjeta tableta:px-5.5 tableta:pt-4.5 tableta:pb-5 tableta:shadow-[0_2px_0_var(--tarjeta-canto),0_10px_24px_var(--tarjeta-sombra)]">
        <div className="mb-3.5 hidden flex-wrap items-center gap-x-4.5 gap-y-3 tableta:flex">
          <h2 className="m-0 text-[1.75rem] leading-tight font-bold tracking-[-.02em]">{titulo}</h2>
          <div className="flex gap-1.5">
            <button className="boton plano min-h-11! px-4!" aria-label={`${que} anterior`} onClick={() => saltar(-1)}><Izquierda /></button>
            <button className="boton plano min-h-11! px-4!" aria-label={`${que} siguiente`} onClick={() => saltar(1)}><Derecha /></button>
            {(hoy < desde || hoy > hasta || (vista === 'dia' && dia !== hoy)) && <button className="boton plano min-h-11! px-4!" onClick={() => ver({ dia: hoy })}>Hoy</button>}
          </div>
          <Link to={`/plantillas?semana=${lunes}`} className="enlace text-texto-2!">{plantilla ? `Plantilla: ${plantilla.nombre.toLowerCase()}` : 'Plantillas'}</Link>
          <div className="ml-auto flex flex-wrap items-center gap-2.5">
            <span className="con-consejo"><button className="boton miel min-h-11! px-4!" onClick={() => buscar(true)}>Buscar un hueco</button><Consejo de="agenda" lado="abajo-derecha">Dime cuánto rato necesitas y te enseño los huecos de tu semana.</Consejo></span>
            <div role="radiogroup" aria-label="Vista" className="segmentos">{VISTAS.map(([v, t]) => <button key={v} role="radio" aria-checked={vista === v} onClick={() => ver({ vista: v })}>{t}</button>)}</div>
          </div>
        </div>
        {carga === 'cargando' && <p role="status" className="m-0 mb-3 text-texto-2">Trayendo estas fechas…</p>}
        {carga === 'sin-datos' && <p role="status" className="aviso m-0 mb-3">Estas fechas no están guardadas en este dispositivo. Aparecerán cuando vuelva la red.</p>}
        {vista === 'dia' && <DiaSuelto fecha={dia} hoy={hoy} datos={datos}><Rejilla {...rejilla} dias={[dia]} alto={ANCHA.matches ? 44 : 36} /></DiaSuelto>}
        {vista === 'semana' && <>
          <div className="hidden overflow-x-auto tableta:block"><div className="min-w-[41rem]"><Rejilla {...rejilla} dias={Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i))} alto={39} cabeceras /></div></div>
          <ListaSemana datos={datos} lunes={lunes} hoy={hoy} alVer={(d) => ver({ dia: d, vista: 'dia' })} />
        </>}
        {vista === 'mes' && <Mes datos={datos} desde={desde} hasta={hasta} mes={mes} dia={dia} hoy={hoy} alSaltar={saltar} alElegir={(d) => ver(ANCHA.matches ? { dia: d, vista: 'dia' } : { dia: d })} />}
        <div className="flex flex-wrap justify-center gap-x-6 tableta:hidden">
          <button className="enlace" onClick={() => buscar(true)}>Buscar un hueco</button>
          <Link to={`/plantillas?semana=${lunes}`} className="enlace">Plantillas</Link>
        </div>
      </div>
      <div className="tableta:hidden"><Consejo de="agenda" lado="menu">Toca un hueco libre para apuntar algo ahí. O pulsa el + y escríbelo como hablas.</Consejo></div>
      {pregunta && <PreguntarAlcance verbo="cambiar" alCerrar={() => preguntar(null)} alElegir={(a) => mover(pregunta.o, pregunta.inicio, pregunta.minutos, a)} />}
      {buscando && <Buscador datos={datos} dia={dia > hoy ? dia : hoy} alCerrar={() => buscar(false)} alElegir={(inicio, minutos, categoria) => void ir(`/anadir?inicio=${inicio}&minutos=${minutos}&categoria=${categoria}`)} />}
    </Pantalla>
  )
}

function DiaSuelto({ fecha, hoy, datos, children }: { fecha: string; hoy: string; datos: Inicio; children: React.ReactNode }) {
  const ahora = useAhora().getTime()
  const pausa = datos.pausas.find((p) => fecha >= p.desde && fecha <= p.hasta)
  const d = calcularDia(datos, fecha, fecha === hoy ? ahora : undefined)
  return (
    <>
      {pausa && <p className="aviso m-0 mb-3">{pausa.nombre}</p>}
      {fecha >= hoy && <p className="m-0 -mt-1 mb-1 text-texto-2 tableta:mb-3">{d.libre ? <><b className="font-semibold text-texto">{duracion(d.libre)} libres</b>{d.mayor && `, lo más largo a las ${horaDe(d.mayor.inicio)}`}</> : 'Este día está completo'}</p>}
      {children}
    </>
  )
}

/** Los siete días, en móvil. Se cambia de semana deslizando. */
function Tira({ datos, dia, hoy, alElegir, alSaltar }: { datos: Inicio; dia: string; hoy: string; alElegir: (d: string) => void; alSaltar: (n: number) => void }) {
  const de = useRef<number | null>(null)
  const lunes = lunesDe(dia)
  return (
    <div className="mt-3 flex touch-pan-y gap-0.5" onPointerDown={(e) => { de.current = e.clientX }} onPointerUp={(e) => { const d = e.clientX - (de.current ?? e.clientX); de.current = null; if (Math.abs(d) > 50) alSaltar(d < 0 ? 1 : -1) }} onPointerCancel={() => { de.current = null }}>
      <button className="sr-only focus:not-sr-only" onClick={() => alSaltar(-1)}>Semana anterior</button>
      {Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i)).map((f) => (
        <button key={f} aria-pressed={f === dia} aria-label={`${mayuscula(nombreDia(f))} ${numeroDia(f)} de ${nombreMes(f)}${f === hoy ? ', hoy' : ''}`} onClick={() => alElegir(f)}
          className="relative flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center rounded-[15px] border-0 bg-transparent p-0 font-medium text-white aria-pressed:bg-white aria-pressed:text-[#0a3f3b] aria-pressed:shadow-[0_3px_0_#a9cfc6,0_8px_16px_rgb(0_0_0/.2)]">
          <span className="text-[.8125rem]">{letraDia(f)}</span><b className="text-lg leading-snug font-semibold">{numeroDia(f)}</b>
          {f === hoy && f !== dia && <i aria-hidden="true" className="absolute bottom-1 size-1.5 rounded-full bg-miel" />}
          {f !== hoy && f !== dia && datos.pausas.some((p) => f >= p.desde && f <= p.hasta) && <i aria-hidden="true" className="absolute bottom-1.5 h-0.5 w-4 rounded bg-white/60" />}
        </button>
      ))}
      <button className="sr-only focus:not-sr-only" onClick={() => alSaltar(1)}>Semana siguiente</button>
    </div>
  )
}

function ListaSemana({ datos, lunes, hoy, alVer }: { datos: Inicio; lunes: string; hoy: string; alVer: (d: string) => void }) {
  const ahora = useAhora().getTime()
  return (
    <div className="grid gap-3 tableta:hidden">
      {Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i)).map((f) => {
        const d = calcularDia(datos, f, f === hoy ? ahora : undefined)
        return (
          <section key={f} className={`tarjeta ${f < hoy ? 'opacity-70' : ''}`} aria-label={`${mayuscula(nombreDia(f))} ${numeroDia(f)}`}>
            <button className="flex min-h-11 w-full items-center justify-between border-0 bg-transparent p-0 text-left" onClick={() => alVer(f)}>
              <b className="text-[1.0625rem] font-semibold">{mayuscula(nombreDia(f))} {numeroDia(f)}{f === hoy && ', hoy'}</b>
              <span className="text-sm text-texto-2">{f < hoy ? '' : d.libre ? `${duracion(d.libre)} libres` : 'completo'}</span>
            </button>
            {d.eventos.map((o) => <FilaEvento key={o.clave} o={o} />)}
            {!d.eventos.length && <p className="m-0 pb-1 text-texto-2">{datos.ajustes.dias_libres.includes(diaSemana(f)) ? 'Día libre' : 'Nada apuntado'}</p>}
          </section>
        )
      })}
    </div>
  )
}
const FilaEvento = ({ o }: { o: Ocurrencia }) => (
  <Link to={enlaceA(o)} className={`c-${o.categoria.color} cifras grid min-h-11 grid-cols-[6px_48px_1fr_auto] items-center gap-x-2.5 border-0 border-t-[1.5px] border-solid border-linea text-inherit no-underline`}>
    <i aria-hidden="true" className="barra" /><b className="font-semibold">{horaDe(o.inicio)}</b><span className="truncate">{o.titulo}</span><span className="text-sm text-texto-2">{horaDe(o.fin)}</span>
  </Link>
)

function Mes({ datos, desde, hasta, mes, dia, hoy, alElegir, alSaltar }: { datos: Inicio; desde: string; hasta: string; mes: string; dia: string; hoy: string; alElegir: (d: string) => void; alSaltar: (n: number) => void }) {
  const todas = ocurrencias(datos, desde, hasta)
  const de = (f: string) => todas.filter((o) => hoyEn(o.inicio) === f)
  const dias: string[] = []
  for (let f = desde; f <= hasta; f = sumarDias(f, 1)) dias.push(f)
  const suyas = de(dia)
  return (
    <>
      <div className="flex items-center justify-between tableta:hidden">
        <button className="boton plano size-11 px-0!" aria-label="Mes anterior" onClick={() => alSaltar(-1)}><Izquierda /></button>
        <b className="text-[1.0625rem] font-semibold">{mayuscula(nombreMes(mes))} de {mes.slice(0, 4)}</b>
        <button className="boton plano size-11 px-0!" aria-label="Mes siguiente" onClick={() => alSaltar(1)}><Derecha /></button>
      </div>
      <div className="grid grid-cols-7 gap-0.5 max-tableta:rounded-[1.375rem] max-tableta:bg-tarjeta max-tableta:p-2 max-tableta:shadow-[0_2px_0_var(--tarjeta-canto),0_10px_24px_var(--tarjeta-sombra)] tableta:gap-1.5">
        {dias.slice(0, 7).map((f) => <div key={f} aria-hidden="true" className="pb-1 text-center text-sm font-medium text-texto-2 tableta:text-base tableta:font-semibold tableta:text-texto"><span className="tableta:hidden">{letraDia(f)}</span><span className="hidden tableta:inline">{mayuscula(nombreDia(f)).slice(0, 3)}</span></div>)}
        {dias.map((f) => {
          const l = de(f), fuera = f.slice(0, 7) !== mes.slice(0, 7), pausa = datos.pausas.find((p) => f >= p.desde && f <= p.hasta)
          return (
            <button key={f} onClick={() => alElegir(f)} aria-pressed={f === dia} aria-label={`${mayuscula(nombreDia(f))} ${numeroDia(f)} de ${nombreMes(f)}, ${l.length ? `${l.length} ${l.length === 1 ? 'cosa' : 'cosas'}` : 'nada'}${pausa ? `, ${pausa.nombre}` : ''}`}
              className={`flex min-h-12.5 min-w-0 flex-col items-center gap-1 rounded-xl border-0 bg-transparent p-1 text-left aria-pressed:bg-suave tableta:min-h-26 tableta:items-stretch tableta:border-[1.5px] tableta:border-solid tableta:border-linea tableta:p-1.5 tableta:aria-pressed:border-(--foco) tableta:aria-pressed:bg-transparent ${fuera ? 'opacity-45' : ''}`}>
              <span className={`cifras grid size-7 place-items-center rounded-full text-[.9375rem] font-medium ${f === hoy ? 'bg-(--elegido) text-white' : ''}`}>{numeroDia(f)}</span>
              <span aria-hidden="true" className="flex h-1.5 gap-0.5 tableta:hidden">{l.slice(0, 4).map((o) => <i key={o.clave} className={`c-${o.categoria.color} size-1.5 rounded-full bg-(--cb)`} />)}</span>
              <span aria-hidden="true" className="hidden gap-0.5 text-[.8125rem] leading-tight tableta:grid">
                {pausa && <span className="truncate text-texto-2">{pausa.nombre}</span>}
                {l.slice(0, 3).map((o) => <span key={o.clave} className={`c-${o.categoria.color} truncate rounded-md bg-(--c) px-1.5 py-0.5 text-(--ct)`}>{o.titulo}</span>)}
                {l.length > 3 && <span className="px-1.5 text-texto-2">{l.length - 3} más</span>}
              </span>
            </button>
          )
        })}
      </div>
      <section className="tarjeta tableta:hidden" aria-label={`${mayuscula(nombreDia(dia))} ${numeroDia(dia)}`}>
        <h2 className="mb-1!">{mayuscula(nombreDia(dia))} {numeroDia(dia)}</h2>
        {suyas.map((o) => <FilaEvento key={o.clave} o={o} />)}
        {!suyas.length && <p className="m-0 text-texto-2">Nada apuntado</p>}
      </section>
    </>
  )
}

const DURACIONES = [30, 45, 60, 90, 120, 180]
function Buscador({ datos, dia, alCerrar, alElegir }: { datos: Inicio; dia: string; alCerrar: () => void; alElegir: (inicio: number, minutos: number, categoria: string) => void }) {
  const ahora = useAhora().getTime(), hoy = hoyEn(ahora)
  const cats = datos.categorias.filter((c) => !c.oculta && c.movible)
  const [cat, ponerCat] = useState(cats[0]?.id ?? 'otro')
  const [minutos, ponerMin] = useState(60)
  const esfuerzo = datos.categorias.find((c) => c.id === cat)?.esfuerzo ?? 2
  const huecos = buscarHuecos(datos, { minutos, esfuerzo, desde: dia, dias: 7, ahora, respetarLibres: esfuerzo >= 3 }).slice(0, 5).sort((a, b) => a.inicio - b.inicio)
  return (
    <Dialogo titulo="Buscar un hueco" alCerrar={alCerrar}>
      <div role="radiogroup" aria-label="Para qué" className="mt-3 flex flex-wrap gap-2">{cats.map((c) => <button key={c.id} role="radio" aria-checked={cat === c.id} className={`chapa c-${c.color}`} onClick={() => ponerCat(c.id)}>{c.nombre}</button>)}</div>
      <div role="radiogroup" aria-label="Cuánto rato" className="mt-3.5 flex flex-wrap gap-2">{DURACIONES.map((m) => <button key={m} role="radio" aria-checked={minutos === m} className="boton plano min-h-11! px-3! aria-checked:bg-(--elegido)! aria-checked:text-white" onClick={() => ponerMin(m)}>{duracion(m)}</button>)}</div>
      <div className="mt-4" aria-live="polite">
        {huecos.map((h) => <button key={h.inicio} className="fila cifras w-full border-x-0 border-b-0 border-solid bg-transparent p-0 text-left" onClick={() => alElegir(h.inicio, minutos, cat)}><span>{mayuscula(diaRelativo(h.fecha, hoy))}</span><b className="font-semibold">{horaDe(h.inicio)} a {horaDe(h.fin)}</b></button>)}
        {!huecos.length && <p className="m-0">No hay un hueco de {duracion(minutos)} en siete días. Prueba con menos rato.</p>}
      </div>
      <button className="enlace mt-2" onClick={alCerrar}>Cerrar</button>
    </Dialogo>
  )
}
