import { useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router'
import { minutosDe, ocurrencias, type Dia, type Ocurrencia } from '../../compartido/agenda'
import { borrar, poner } from '../../compartido/cambios'
import { nombreRitmo, resumenEstudio, sesionActiva } from '../../compartido/concentracion'
import { conComa, estadoVuelta, netasDe, ORDINALES, paraHoy } from '../../compartido/mir'
import { ANIMOS, faltaPara, gimnasioDe, habitosDe, haceDe, idDeAnimo, marcarHabito, semanaDe, testDeHoy } from '../../compartido/panel'
import { diaRelativo, duracion, duracionCorta, horaDe, hoyEn, lunesDe, mayuscula, nombreMes, sumarDias } from '../../compartido/tiempo'
import type { Inicio, Medida, Prioridad, Widget as Cual } from '../../compartido/valores'
import { guardar } from '../datos/cola'
import { BarrasSemana } from './BarrasSemana'
import { letraDia } from './Fecha'
import { pantallaCompleta } from './foco'
import { Casilla, Cruz } from './iconos'
import { Barra, BarrasNetas, delMismoTamano } from './Mir'

interface P { datos: Inicio; hoy: string; ahora: number; dia: Dia; t: Medida }
export const enlaceA = (o: Ocurrencia) => `/evento/${o.evento!.id}/${o.fecha}`
const conEl = (f: string, hoy: string) => diaRelativo(f, hoy).replace(/^(?!hoy|mañana)/, 'el ')

/** Una tarjeta con una sola cosa que mirar. */
const Dato = ({ titulo, cifra, children }: { titulo: string; cifra?: ReactNode; children?: ReactNode }) => (
  <section className="tarjeta" aria-label={titulo}><h2>{titulo}</h2>{cifra !== undefined && <p className="cifra">{cifra}</p>}{children}</section>
)
const Nada = ({ children, a, enlace }: { children: ReactNode; a?: string; enlace?: string }) => <><p className="mt-1.5 mb-1">{children}</p>{a && <Link to={a} className="enlace">{enlace}</Link>}</>

function Siguientes({ datos, hoy, ahora, t }: P) {
  const luego = ocurrencias(datos, hoy, hoy).filter((o) => o.inicio > ahora), cuantas = t === 'L' ? 9 : 5
  if (!luego.length) return (
    <section className="tarjeta"><h2>Después</h2><p className="mt-1.5 mb-2">Nada más por hoy. Descansa.</p><Link to={`/agenda?dia=${sumarDias(hoy, 1)}`} className="enlace">Ver mañana</Link></section>
  )
  return (
    <section className="tarjeta max-tableta:py-1! max-tableta:[&>h2]:sr-only" aria-label="Después">
      <h2 className="tableta:mb-2">Después</h2>
      <ul className="cifras m-0 list-none p-0">
        {luego.slice(0, cuantas).map((o) => (
          <li key={o.clave} className="border-0 border-t-[1.5px] border-solid border-linea first:border-t-0">
            <Link to={enlaceA(o)} className={`c-${o.categoria.color} grid min-h-11 grid-cols-[6px_1fr] items-center gap-x-2.5 py-1 @3xs:grid-cols-[6px_54px_1fr_auto] @3xs:py-0 text-inherit no-underline tableta:min-h-13`}>
              <i aria-hidden="true" className="barra" /><b className="font-semibold">{horaDe(o.inicio)}</b><span className="truncate @max-3xs:col-start-2">{o.titulo}</span><span className="hidden text-sm text-texto-2 @3xs:block">{duracionCorta(minutosDe(o))}</span>
            </Link>
          </li>
        ))}
      </ul>
      {luego.length > cuantas && <Link to="/agenda" className="enlace">Ver {luego.length - cuantas} más</Link>}
    </section>
  )
}

/** Las tres prioridades del día. */
export function Importante({ datos, hoy, noLlego = false }: { datos: Inicio; hoy: string; noLlego?: boolean }) {
  const suyas = datos.prioridades.filter((p) => p.fecha === hoy).sort((a, b) => a.orden - b.orden)
  const [texto, poner_] = useState('')
  const [editando, editar] = useState(false)
  const cambiar = (p: Prioridad, v: Partial<Prioridad>) => guardar([poner('prioridades', { ...p, ...v })])
  return (
    <section className="tarjeta max-tableta:pt-2.5! max-tableta:pb-1.5!" aria-labelledby="t-importante">
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-3">
        <h2 id="t-importante" className="m-0 text-[1.0625rem] font-semibold tableta:text-[1.3125rem]">Lo importante</h2>
        <div className="flex items-center gap-4">
          {suyas.length > 0 && <button className={`enlace text-sm ${noLlego ? 'tableta:hidden' : ''}`} onClick={() => editar(!editando)}>{editando ? 'Listo' : 'Cambiar'}</button>}
          {noLlego && <Link to="/no-llego" className="boton miel hidden! min-h-11.5! rounded-[14px]! px-4.5! whitespace-nowrap tableta:inline-flex!">Hoy no llego</Link>}
        </div>
      </div>
      {suyas.map((p) => editando ? (
        <div key={p.id} className="flex items-center gap-2 py-1">
          <input aria-label="Prioridad" className="campo min-h-11!" defaultValue={p.texto} maxLength={200} onBlur={(e) => { const t = e.target.value.trim(); if (t && t !== p.texto) cambiar(p, { texto: t }) }} />
          <button className="boton plano size-11 min-h-11! flex-none px-0!" aria-label={`Quitar ${p.texto}`} onClick={() => guardar([borrar('prioridades', p)], 'Quitada')}><Cruz /></button>
        </div>
      ) : (
        <button key={p.id} aria-pressed={p.hecha} onClick={() => cambiar(p, { hecha: !p.hecha })} className="flex min-h-11 w-full items-center gap-3 border-0 bg-transparent px-0 py-1 text-left text-base tableta:min-h-14 tableta:text-[1.0625rem]">
          <Casilla puesta={p.hecha} /><span className={p.hecha ? 'line-through' : ''}>{p.texto}</span>
        </button>
      ))}
      {noLlego && suyas.length > 0 && <button className="enlace mt-1 hidden text-sm tableta:block" onClick={() => editar(!editando)}>{editando ? 'Listo' : 'Cambiar'}</button>}
      {suyas.length < 3 && !editando && (
        <form className="flex items-center gap-2 pt-1 pb-2" onSubmit={(e) => {
          e.preventDefault()
          const t = texto.trim()
          if (!t) return
          guardar([poner('prioridades', { id: crypto.randomUUID(), version: 0, fecha: hoy, texto: t, hecha: false, orden: (suyas.at(-1)?.orden ?? -1) + 1 })])
          poner_('')
        }}>
          <input aria-label="Añadir algo importante" className="campo min-h-11!" value={texto} maxLength={200} enterKeyHint="done" placeholder={suyas.length ? 'Algo más' : '¿Qué es lo importante hoy?'} onChange={(e) => poner_(e.target.value)} />
          {texto.trim() && <button className="boton plano min-h-11!">Añadir</button>}
        </form>
      )}
    </section>
  )
}

function Semana({ datos, hoy, ahora, t }: P) {
  const l = semanaDe(datos, hoy, ahora).slice(0, t === 'L' ? 8 : 4), lunes = lunesDe(hoy)
  const { total } = resumenEstudio(datos.sesiones, lunes, sumarDias(lunes, 6), ahora)
  return (
    <section className="tarjeta" aria-labelledby="t-semana">
      <h2 id="t-semana" className="mb-2!">Esta semana</h2>
      {total >= 1 && <Link to="/estudio" className="fila min-h-13! @max-[13rem]:flex-col @max-[13rem]:items-start @max-[13rem]:justify-center @max-[13rem]:gap-0 border-t-[1.5px]! text-inherit no-underline"><span className="max-w-full truncate">Horas de estudio</span><b className="cifras flex-none font-semibold">{duracion(Math.floor(total))}</b></Link>}
      {l.map((x) => <Link key={x.clave} to={x.o ? enlaceA(x.o) : '/practicas'} className="fila min-h-13! @max-[13rem]:flex-col @max-[13rem]:items-start @max-[13rem]:justify-center @max-[13rem]:gap-0 text-inherit no-underline first-of-type:border-t-[1.5px]"><span className="max-w-full truncate">{x.texto}</span><b className="cifras flex-none font-semibold">{diaRelativo(x.fecha, hoy)}{x.o && `, ${horaDe(x.o.inicio)}`}</b></Link>)}
      {!l.length && <Nada a="/agenda" enlace="Ver la agenda">Sin nada fuera de lo normal.</Nada>}
    </section>
  )
}

function Libre({ dia, t }: P) {
  const huecos = t === 'S' ? [] : dia.huecos.slice(0, t === 'L' ? 6 : 3)
  return <Dato titulo="Tiempo libre" cifra={dia.libre ? duracion(dia.libre) : 'Completo'}>
    <p className="m-0">{dia.mayor ? `Mejor hueco, a las ${horaDe(dia.mayor.inicio)}` : 'Hoy no queda ningún hueco'}</p>
    {huecos.length > 1 && <ul className="cifras m-0 mt-2 flex list-none flex-wrap gap-2 p-0">{huecos.map((h) => <li key={h.inicio} className="rounded-xl bg-suave px-3 py-1.5">{horaDe(h.inicio)} a {horaDe(h.fin)}</li>)}</ul>}
  </Dato>
}
function Test({ datos, hoy, ahora }: P) {
  const x = testDeHoy(datos, hoy, ahora)
  if (!x.total) return <Dato titulo="Test de hoy"><Nada a="/mir/test" enlace="Apuntar uno">Hoy no hay ninguno previsto.</Nada></Dato>
  return <Dato titulo="Test de hoy" cifra={`${x.llevas} de ${x.total}`}>
    <p className="m-0 truncate">{x.asignatura}</p><Barra parte={x.llevas / x.total} className="mt-2.5 h-3" />
    {x.llevas < x.total && <Link to={x.siguiente ? `/mir/test?evento=${x.siguiente.evento!.id}&fecha=${x.siguiente.fecha}` : '/mir/test'} className="enlace mt-1">Apuntar</Link>}
  </Dato>
}
function Vuelta({ datos, hoy, t }: P) {
  const e = estadoVuelta(datos, hoy), titulo = `${ORDINALES[e.numero - 1]} vuelta`
  if (!e.asignaturas) return <Dato titulo={titulo}><Nada a="/mir/asignaturas" enlace="Poner asignaturas">Con tus asignaturas verás por dónde vas.</Nada></Dato>
  return <Dato titulo={titulo} cifra={`${e.hechas} de ${e.asignaturas}`}>
    <p className="m-0">{e.ritmo === 'hecha' ? 'Vuelta terminada' : e.ritmo === 'a-tiempo' ? 'Asignaturas. Vas a tiempo' : e.ritmo === 'justo' ? 'Asignaturas. Va algo justa' : 'Asignaturas'}</p>
    <Barra parte={e.parte} className="mt-2.5 h-3" />
    {t !== 'S' && e.necesario !== null && e.ritmo !== 'hecha' && <p className="cifras mt-2.5 mb-0">Llevas {conComa(e.real)} temas a la semana. Para llegar hacen falta {conComa(e.necesario)}.</p>}
    <Link to="/mir" className="enlace mt-1">Ver asignaturas</Link>
  </Dato>
}
function Netas({ datos, hoy, t }: P) {
  const l = delMismoTamano(datos.simulacros), u = l.at(-1), r = datos.ajustes.fallos_restan
  const mejor = !!u && l.length > 1 && l.slice(0, -1).every((s) => netasDe(s, r) < netasDe(u, r))
  return <Dato titulo={!u ? 'Netas' : u.preguntas <= 120 ? 'Netas en minisimulacros' : 'Netas en simulacros'}>
    {u ? <><BarrasNetas lista={l} restan={r} alto={t === 'L' ? 200 : 128} /><p className="mt-2 mb-0">{mejor ? 'Tu mejor resultado' : 'El último'}, {haceDe(u.fecha, hoy)}</p></>
      : <Nada a="/mir/simulacros" enlace="Apuntar uno">Cuando cierres tu primer simulacro, verás aquí cómo evolucionas.</Nada>}
  </Dato>
}
function Repasos({ datos, hoy, t }: P) {
  const e = paraHoy(datos.errores, hoy).length, l = paraHoy(datos.asignaturas, hoy), n = e + l.length
  if (!n) return <Dato titulo="Repasos"><Nada a="/mir/errores" enlace="Ver los errores">Hoy no toca ninguno.</Nada></Dato>
  return <Dato titulo="Repasos" cifra={n}>
    <p className="m-0">{n === 1 ? 'Toca hoy' : 'Tocan hoy'}</p>
    {e > 0 && <Link to="/mir/errores?repasar=1" className="enlace mr-5">Repasar {e} {e === 1 ? 'error' : 'errores'}</Link>}
    {l.slice(0, t === 'S' ? 1 : 4).map((a) => <Link key={a.id} to={`/mir/asignatura/${a.id}`} className="enlace mr-5">{a.nombre}</Link>)}
  </Dato>
}
function Horas({ datos, hoy, ahora, t }: P) {
  const lunes = lunesDe(hoy), r = resumenEstudio(datos.sesiones, lunes, sumarDias(lunes, 6), ahora)
  return <Dato titulo="Horas de estudio" cifra={duracion(Math.floor(r.dias.get(hoy) ?? 0))}>
    <p className="cifras m-0">Hoy. Esta semana, {duracion(Math.floor(r.total))}</p>
    {t !== 'S' && <BarrasSemana dias={r.dias} lunes={lunes} hoy={hoy} />}
    <Link to="/estudio" className="enlace mt-1">Ver la semana</Link>
  </Dato>
}
function Tfg({ datos, hoy, t }: P) {
  const h = datos.hitos.filter((x) => !x.hecho && x.fecha && x.fecha >= hoy).sort((a, b) => a.fecha!.localeCompare(b.fecha!))[0], tareas = datos.tareas.filter((x) => !x.hecha)
  if (!h) return <Dato titulo="TFG"><Nada a="/practicas" enlace="Poner los pasos">{datos.hitos.length ? 'No queda ningún hito con fecha.' : 'Con la fecha de entrega te propongo los pasos.'}</Nada></Dato>
  return <Dato titulo="TFG" cifra={h.nombre}>
    <p className="m-0">{h.confirmada ? mayuscula(conEl(h.fecha!, hoy)) : `En ${nombreMes(h.fecha!)}, por confirmar`}</p>
    {t !== 'S' && tareas.slice(0, t === 'L' ? 6 : 3).map((x) => <button key={x.id} className="flex min-h-11 w-full items-center gap-3 border-0 bg-transparent p-0 text-left" aria-pressed={x.hecha} onClick={() => guardar([poner('tareas', { ...x, hecha: true })], 'Hecha')}><Casilla puesta={x.hecha} /><span className="max-w-full truncate">{x.texto}</span></button>)}
    <Link to="/practicas" className="enlace mt-1">Ver el TFG</Link>
  </Dato>
}
function Examen({ datos, hoy }: P) {
  const f = datos.perfil.examen
  return <Dato titulo="Examen MIR" {...(f ? { cifra: faltaPara(f, hoy) } : {})}>
    {f ? <p className="m-0">{mayuscula(`${Number(f.slice(8))} de ${nombreMes(f)} de ${f.slice(0, 4)}`)}</p> : <Nada a="/mas" enlace="Poner la fecha">Con la fecha te digo cuánto falta.</Nada>}
  </Dato>
}
function Gimnasio({ datos, hoy, t }: P) {
  const { veces, frase } = gimnasioDe(datos, hoy)
  if (!veces.length) return <Dato titulo="Gimnasio"><Nada a="/anadir?categoria=gimnasio" enlace="Reservar un rato">Esta semana no hay ningún día puesto.</Nada></Dato>
  return <Dato titulo="Gimnasio">
    <div className="mt-2.5 flex flex-wrap gap-2 font-semibold">{veces.map(({ o, hecho }) => (
      <button key={o.clave} disabled={o.fecha > hoy} aria-pressed={!!hecho} aria-label={`${mayuscula(diaRelativo(o.fecha, hoy))}, ${o.titulo}`} className={`grid size-11 place-items-center rounded-[13px] border-3 border-solid p-0 ${hecho ? 'border-(--elegido) bg-(--elegido) text-white' : o.fecha === hoy ? 'border-(--elegido) bg-transparent' : 'border-transparent bg-suave'}`}
        onClick={() => guardar([hecho ? borrar('hechos', hecho) : poner('hechos', { id: crypto.randomUUID(), version: 0, evento_id: o.evento!.id, fecha: o.fecha })])}>{letraDia(o.fecha)}</button>
    ))}</div>
    <p className="mt-2.5 mb-0">{frase}</p>
    {t !== 'S' && <ul className="cifras m-0 mt-1.5 list-none p-0">{veces.filter((v) => v.o.fecha >= hoy).map(({ o }) => <li key={o.clave}><Link to={enlaceA(o)} className="flex min-h-11 items-center justify-between gap-3 text-inherit no-underline"><span className="truncate">{o.titulo}</span><span className="flex-none text-texto-2">{diaRelativo(o.fecha, hoy)}, {horaDe(o.inicio)}</span></Link></li>)}</ul>}
  </Dato>
}
function Quedada({ datos, hoy, ahora, t }: P) {
  const l = ocurrencias(datos, hoy, sumarDias(hoy, 60)).filter((o) => o.categoria.id === 'quedada' && o.fin > ahora), o = l[0]
  if (!o) return <Dato titulo="Próxima quedada"><Nada a="/anadir?categoria=quedada" enlace="Quedar con alguien">No hay nada a la vista.</Nada></Dato>
  return <Dato titulo="Próxima quedada" cifra={<Link to={enlaceA(o)} className="text-inherit no-underline">{o.evento!.con ?? o.titulo}</Link>}>
    <p className="cifras m-0">{mayuscula(conEl(hoyEn(o.inicio), hoy))} a las {horaDe(o.inicio)}</p>
    {t !== 'S' && l.slice(1, t === 'L' ? 6 : 3).map((x) => <Link key={x.clave} to={enlaceA(x)} className="cifras flex min-h-11 items-center justify-between gap-3 text-inherit no-underline"><span className="truncate">{x.titulo}</span><span className="flex-none text-texto-2">{diaRelativo(hoyEn(x.inicio), hoy)}, {horaDe(x.inicio)}</span></Link>)}
  </Dato>
}
function Temporizador({ datos }: P) {
  const s = sesionActiva(datos.sesiones)
  return <Dato titulo="Temporizador">
    <p className="mt-1.5 mb-3">{s ? s.titulo : datos.ajustes.ritmo === 'libre' ? 'Sin límite de tiempo' : `A ritmo de ${nombreRitmo(datos.ajustes.ritmo)}`}</p>
    <Link to="/concentracion" onClick={pantallaCompleta} className="boton miel">{s ? 'Seguir' : 'Empezar'}</Link>
  </Dato>
}
function NotaRapida({ datos, t }: P) {
  const { nota_rapida: n } = datos.perfil
  return <Dato titulo="Nota rápida">
    <textarea key={n} aria-label="Nota rápida" rows={t === 'L' ? 7 : t === 'M' ? 2 : 3} maxLength={2000} placeholder="Apunta algo" defaultValue={n ?? ''} className="papelito"
      onBlur={(e) => { const x = e.target.value.trim() || null; if (x !== n) guardar([{ tabla: 'perfiles', tipo: 'poner', datos: { nota_rapida: x } }]) }} />
  </Dato>
}
/** Compra y recados. */
export function Lista({ datos, cual, max = 200 }: { datos: Inicio; cual: 'compra' | 'recados'; max?: number }) {
  const [texto, escribir] = useState('')
  const caja = useRef<HTMLInputElement>(null)
  const l = datos.pendientes.filter((p) => p.lista === cual).sort((a, b) => Number(a.hecho) - Number(b.hecho) || a.orden - b.orden), hechos = l.filter((p) => p.hecho), a = l.slice(0, max)
  function anadir(e: FormEvent) {
    e.preventDefault()
    // «leche, pan y huevos» son tres cosas.
    const cosas = (cual === 'compra' ? texto.split(/,|\s+y\s+/) : [texto]).map((x) => x.trim().slice(0, 200)).filter(Boolean).slice(0, 50)
    if (!cosas.length) return
    const orden = Math.max(-1, ...l.map((p) => p.orden))
    guardar(cosas.map((x, i) => poner('pendientes', { id: crypto.randomUUID(), version: 0, lista: cual, texto: mayuscula(x), hecho: false, orden: Math.min(9999, orden + 1 + i) })))
    escribir(''); caja.current?.focus()
  }
  return (<>
    {a.map((p) => <button key={p.id} aria-pressed={p.hecho} className="flex min-h-11 w-full items-center gap-3 border-0 bg-transparent p-0 text-left" onClick={() => guardar([poner('pendientes', { ...p, hecho: !p.hecho })])}><Casilla puesta={p.hecho} /><span className={`min-w-0 [overflow-wrap:anywhere] ${p.hecho ? 'line-through' : ''}`}>{p.texto}</span></button>)}
    {l.length > a.length && <Link to="/vida" className="enlace">Ver {l.length - a.length} más</Link>}
    <form className="mt-1.5 flex gap-2" onSubmit={anadir}><input ref={caja} aria-label={cual === 'compra' ? 'Añadir a la compra' : 'Añadir recado'} placeholder={cual === 'compra' ? 'Leche, pan...' : 'Añadir recado'} className="campo min-h-11!" maxLength={400} enterKeyHint="done" value={texto} onChange={(e) => escribir(e.target.value)} />{texto.trim() && <button className="boton plano min-h-11!">Añadir</button>}</form>
    {hechos.length > 0 && <button className="enlace mt-1" onClick={() => guardar(hechos.map((p) => borrar('pendientes', p)), 'Quitado lo hecho')}>Quitar lo hecho</button>}
  </>)
}
const cuantas = (t: Medida) => (t === 'S' ? 3 : t === 'M' ? 5 : 12)

export function HabitosDeHoy({ datos, hoy, semana }: { datos: Inicio; hoy: string; semana: boolean }) {
  const l = habitosDe(datos.habitos, hoy), lunes = lunesDe(hoy)
  return <>{l.map((h) => (
    <button key={h.id} aria-pressed={h.hechas.includes(hoy)} className="flex min-h-11 w-full items-center gap-3 border-0 bg-transparent p-0 text-left" onClick={() => guardar([poner('habitos', marcarHabito(h, hoy))])}>
      <Casilla puesta={h.hechas.includes(hoy)} /><span className="min-w-0 flex-1 truncate">{h.nombre}</span>
      {semana && <span aria-hidden="true" className="flex flex-none gap-1.5">{Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i)).map((f, i) => <i key={f} className={`size-2.5 rounded-full ${h.hechas.includes(f) ? 'bg-(--elegido)' : h.dias.includes(i + 1) ? 'bg-suave' : ''}`} />)}</span>}
    </button>
  ))}</>
}
function Habitos(p: P) {
  const hay = p.datos.habitos.length
  return <Dato titulo="Hábitos">{habitosDe(p.datos.habitos, p.hoy).length ? <div className="mt-1"><HabitosDeHoy {...p} semana={p.t !== 'S'} /></div> : <Nada a="/vida" enlace={hay ? 'Ver todos' : 'Elegir uno'}>{hay ? 'Hoy no toca ninguno.' : 'Algo pequeño que te siente bien.'}</Nada>}</Dato>
}

const BOCAS = ['M9 21q6-6 12 0', 'M9.500 20.500q5.500-3.500 11 0', 'M10 19.500h10', 'M9.500 18.500q5.500 4 11 0', 'M8.500 17.500q6.500 8 13 0']
export const Cara = ({ valor, className = 'size-7.5' }: { valor: number; className?: string }) => <svg viewBox="0 0 30 30" className={className} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><circle cx="15" cy="15" r="12.500" /><path d="M11 11.500v1M19 11.500v1" strokeWidth="3" /><path d={BOCAS[valor - 1]!} /></svg>
/** En un toque. Volver a tocarlo lo quita. */
export function ElegirAnimo({ datos, hoy }: { datos: Inicio; hoy: string }) {
  const a = datos.animos.find((x) => x.fecha === hoy)
  return <div role="group" aria-label="¿Cómo estás hoy?" className="mt-2.5 flex flex-wrap gap-1.5">{ANIMOS.map((n, i) => (
    <button key={n} aria-pressed={a?.valor === i + 1} aria-label={n} title={n} className="grid h-12 min-w-11 flex-1 place-items-center rounded-2xl border-0 bg-suave p-0 aria-pressed:bg-miel aria-pressed:text-[#0a3f3b]"
      onClick={() => guardar([a?.valor === i + 1 ? borrar('animos', a) : poner('animos', { id: a?.id ?? idDeAnimo(hoy), version: a?.version ?? 0, fecha: hoy, valor: i + 1 })])}><Cara valor={i + 1} /></button>
  ))}</div>
}

export function Widget({ w, ...p }: P & { w: Cual }) {
  switch (w) {
    case 'despues': return <Siguientes {...p} />
    case 'importante': return <Importante datos={p.datos} hoy={p.hoy} noLlego />
    case 'semana': return <Semana {...p} />
    case 'libre': return <Libre {...p} />
    case 'test': return <Test {...p} />
    case 'vuelta': return <Vuelta {...p} />
    case 'netas': return <Netas {...p} />
    case 'repasos': return <Repasos {...p} />
    case 'horas': return <Horas {...p} />
    case 'tfg': return <Tfg {...p} />
    case 'examen': return <Examen {...p} />
    case 'gimnasio': return <Gimnasio {...p} />
    case 'quedada': return <Quedada {...p} />
    case 'temporizador': return <Temporizador {...p} />
    case 'nota': return <NotaRapida {...p} />
    case 'compra': return <Dato titulo="Lista de la compra"><div className="mt-1"><Lista datos={p.datos} cual="compra" max={cuantas(p.t)} /></div></Dato>
    case 'recados': return <Dato titulo="Recados"><div className="mt-1"><Lista datos={p.datos} cual="recados" max={cuantas(p.t)} /></div></Dato>
    case 'habitos': return <Habitos {...p} />
    case 'animo': return <Dato titulo="¿Cómo estás hoy?"><ElegirAnimo datos={p.datos} hoy={p.hoy} /></Dato>
  }
}
