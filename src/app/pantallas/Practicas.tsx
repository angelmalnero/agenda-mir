import { useState } from 'react'
import { Link } from 'react-router'
import { ocurrencias } from '../../compartido/agenda'
import { borrar, poner } from '../../compartido/cambios'
import { hitosDesde } from '../../compartido/mir'
import { diaRelativo, diasEntre, duracion, hoyEn, nombreDia, nombreMes, numeroDia } from '../../compartido/tiempo'
import type { Hito, Inicio, Nota, Perfil, Rotacion } from '../../compartido/valores'
import { guardar, useDatos } from '../datos/cola'
import { celebrarSi } from '../ui/Celebra'
import { Dialogo } from '../ui/Dialogo'
import { CampoDia } from '../ui/Fecha'
import { Casilla, Cruz } from '../ui/iconos'
import { CAMPO, Interruptor, Rotulo } from '../ui/Mir'
import { Pantalla } from '../ui/Pantalla'
import { useAhora } from '../ui/useAhora'

const dia = (f: string) => `${numeroDia(f)} de ${nombreMes(f)}`
const fechaHito = (h: Hito, hoy: string) => !h.fecha ? 'por confirmar' : !h.confirmada ? `${nombreMes(h.fecha)}, por confirmar` : Math.abs(diasEntre(hoy, h.fecha)) < 7 ? `${nombreDia(h.fecha)} ${dia(h.fecha)}` : dia(h.fecha)
const nada = (t: string) => t.trim() || null

export function Practicas() {
  const datos = useDatos()
  return datos ? <Dentro datos={datos} /> : <Pantalla nombre="Prácticas y TFG" titulo="Prácticas y TFG">{null}</Pantalla>
}
type Abierto = { que: 'tfg' } | { que: 'hito'; de?: Hito } | { que: 'rotacion'; de?: Rotacion } | { que: 'nota'; de?: Nota } | null
const porFecha = (a: Hito, b: Hito) => (a.fecha ?? '9').localeCompare(b.fecha ?? '9')

function Dentro({ datos }: { datos: Inicio }) {
  const ahora = useAhora().getTime(), hoy = hoyEn(ahora)
  const [abierto, abrir] = useState<Abierto>(null), [tarea, escribir] = useState('')
  const { perfil } = datos, hitos = [...datos.hitos].sort(porFecha), sig = hitos.find((h) => !h.hecho && h.fecha && h.fecha >= hoy)
  const reservado = sig ? ocurrencias(datos, hoy, sig.fecha!).filter((o) => o.categoria.id === 'tfg' && o.inicio > ahora).reduce((n, o) => n + o.evento!.minutos, 0) : 0
  const rot = [...datos.rotaciones].sort((a, b) => (a.desde < b.desde ? -1 : 1)), vivas = rot.filter((r) => r.hasta >= hoy), actual = vivas.find((r) => r.desde <= hoy)
  const [pasadas, verPasadas] = useState(false)
  const tareas = [...datos.tareas].sort((a, b) => Number(b.hecha) - Number(a.hecha) || a.orden - b.orden).filter((t, i, l) => !t.hecha || i >= l.filter((x) => x.hecha).length - 5)
  const cuando = sig && diaRelativo(sig.fecha!, hoy), titulo = sig ? `${sig.nombre} del TFG, ${/^(hoy|mañana)/.test(cuando!) ? cuando : `el ${cuando}`}` : actual ? actual.servicio : 'Prácticas y TFG'
  const detalle = sig ? (reservado ? `Tienes ${duracion(reservado)} en la agenda antes de esa fecha.` : 'Aún no has reservado ningún rato en la agenda.') : actual ? `Hasta el ${dia(actual.hasta)}` : ''
  const hechos = hitos.filter((h) => h.hecho).length
  return (
    <Pantalla nombre="Prácticas y TFG" titulo={titulo} subtitulo={detalle}>
      <section className="tarjeta" aria-labelledby="t-tfg">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4"><h2 id="t-tfg" className="m-0 text-[1.0625rem] font-semibold tableta:text-[1.3125rem]">{perfil.tfg_titulo ? `TFG: ${perfil.tfg_titulo}` : 'Tu TFG'}</h2><span className="flex items-baseline gap-4">{perfil.tfg_tutor && <span>Con {perfil.tfg_tutor}</span>}<button className="enlace" onClick={() => abrir({ que: 'tfg' })}>{perfil.tfg_titulo ? 'Cambiar' : 'Poner título'}</button></span></div>
        {hitos.length ? (<>
          <ol className="m-0 mt-2 grid list-none p-0 tableta:mt-3 tableta:auto-cols-fr tableta:grid-flow-col" aria-label={`${hechos} de ${hitos.length} hitos hechos`}>
            {hitos.map((h, i) => <li key={h.id} className="relative flex gap-3 pb-3 tableta:block tableta:pb-0">
              {i < hitos.length - 1 && <i aria-hidden="true" className="absolute top-8 bottom-[-.4rem] left-[21px] w-1 bg-[#ccd5f3] tableta:top-5 tableta:right-[-.375rem] tableta:bottom-auto tableta:left-9 tableta:h-1 tableta:w-auto" />}
              <button className="relative grid size-11 flex-none place-items-center border-0 bg-transparent p-0" aria-pressed={h.hecho} aria-label={`${h.nombre}, ${h.hecho ? 'hecho' : 'sin hacer'}`} onClick={() => { const c = [poner('hitos', { ...h, hecho: !h.hecho })]; celebrarSi(datos, c); guardar(c) }}><span className={`grid size-8 place-items-center rounded-full border-4 border-solid ${h.hecho ? 'border-(--elegido) bg-(--elegido) text-white' : h.id === sig?.id ? 'border-coral bg-coral shadow-[0_0_0_5px_rgb(255_155_133/.3)]' : 'border-[#aab8e8] bg-tarjeta'}`}>{h.hecho && <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 8.500l3.200 3.200L13 5" /></svg>}</span></button>
              <button className="min-w-0 border-0 bg-transparent p-0 pr-2 text-left tableta:mt-1.5 tableta:min-h-11 tableta:pl-1.5" onClick={() => abrir({ que: 'hito', de: h })}><b className="block truncate font-semibold">{h.nombre}</b><span className="text-[.9375rem] text-texto-2">{fechaHito(h, hoy)}</span></button>
            </li>)}
          </ol>
          <div className="flex flex-wrap gap-x-6 tableta:mt-2"><button className="enlace" onClick={() => abrir({ que: 'hito' })}>Añadir hito</button><Link to="/anadir?categoria=tfg" className="enlace">Reservar un rato o una tutoría</Link></div>
        </>) : <SinHitos hoy={hoy} alSuelto={() => abrir({ que: 'hito' })} />}
      </section>
      <div className="grid items-stretch gap-3 tableta:grid-cols-2 tableta:gap-6 pc:grid-cols-[1.2fr_1.05fr_1fr]">
        <section className="tarjeta" aria-labelledby="t-rot"><h2 id="t-rot" className="mb-2.5!">Rotaciones</h2>
          <div className="grid gap-2.5">{(pasadas ? rot : vivas).map((r) => { const es = r.id === actual?.id; return <button key={r.id} aria-current={es || undefined} className={`flex min-h-18 items-center justify-between gap-3 rounded-2xl border-0 px-4 py-2.5 text-left ${es ? 'bg-(--elegido) text-white shadow-[0_8px_16px_rgb(10_63_59/.22),inset_0_2px_0_rgb(255_255_255/.2)]' : 'bg-[var(--campo)]'}`} onClick={() => abrir({ que: 'rotacion', de: r })}><span className="min-w-0"><b className="block [overflow-wrap:anywhere] font-semibold">{r.servicio}</b><span className="block text-[.9375rem]">{[r.lugar, r.tutor && `con ${r.tutor}`].filter(Boolean).join(', ') || r.horario}</span></span><span className="flex-none text-right text-[.9375rem]">{es ? `hasta el ${dia(r.hasta)}` : <>{dia(r.desde)}<br />al {dia(r.hasta)}</>}</span></button> })}</div>
          {!vivas.length && <p className="mt-0 mb-1">Pon tu servicio, las fechas y con quién estás.</p>}
          <div className="mt-1 flex flex-wrap gap-x-6"><button className="enlace" onClick={() => abrir({ que: 'rotacion' })}>Añadir rotación</button>{rot.length > vivas.length && <button className="enlace" onClick={() => verPasadas(!pasadas)}>{pasadas ? 'Ocultar las pasadas' : 'Ver las pasadas'}</button>}</div>
        </section>
        <section className="tarjeta" aria-labelledby="t-tar"><h2 id="t-tar">Tareas</h2>
          {tareas.map((t) => <div key={t.id} className="flex items-center"><button aria-pressed={t.hecha} className="flex min-h-12 min-w-0 flex-1 items-center gap-3 border-0 bg-transparent p-0 text-left" onClick={() => guardar([poner('tareas', { ...t, hecha: !t.hecha })])}><Casilla puesta={t.hecha} /><span className={`min-w-0 [overflow-wrap:anywhere] ${t.hecha ? 'line-through' : ''}`}>{t.texto}</span></button><button className="-mr-2 grid size-11 flex-none place-items-center border-0 bg-transparent" aria-label={`Quitar ${t.texto}`} onClick={() => guardar([borrar('tareas', t)], 'Quitada')}><Cruz /></button></div>)}
          <form className="mt-1.5 flex gap-2" onSubmit={(e) => { e.preventDefault(); const t = tarea.trim(); if (!t) return; guardar([poner('tareas', { id: crypto.randomUUID(), version: 0, texto: t, hecha: false, orden: Math.min(9999, Math.max(-1, ...datos.tareas.map((x) => x.orden)) + 1) })]); escribir('') }}><input aria-label="Añadir tarea" placeholder="Añadir tarea" className="campo min-h-11!" maxLength={200} enterKeyHint="done" value={tarea} onChange={(e) => escribir(e.target.value)} />{tarea.trim() && <button className="boton plano min-h-11!">Añadir</button>}</form>
        </section>
        <section className="tarjeta" aria-labelledby="t-not"><h2 id="t-not">Notas de prácticas</h2>
          {[...datos.notas].reverse().slice(0, 20).map((n) => <button key={n.id} className="mt-1.5 block w-full border-0 border-t-[1.5px] border-solid border-linea bg-transparent px-0 py-2 text-left leading-relaxed [overflow-wrap:anywhere] whitespace-pre-wrap first-of-type:border-t-0" onClick={() => abrir({ que: 'nota', de: n })}><span className="line-clamp-6">{n.texto}</span></button>)}
          <button className="boton plano mt-2" onClick={() => abrir({ que: 'nota' })}>Escribir nota</button>
          <p className="mt-3 mb-0 text-[.9375rem] text-texto-2">No escribas aquí datos de pacientes.</p>
        </section>
      </div>
      {abierto?.que === 'tfg' && <Tfg perfil={perfil} alCerrar={() => abrir(null)} />}
      {abierto?.que === 'hito' && <EditarHito {...(abierto.de ? { de: abierto.de } : {})} alCerrar={() => abrir(null)} />}
      {abierto?.que === 'rotacion' && <EditarRotacion hoy={hoy} {...(abierto.de ? { de: abierto.de } : {})} alCerrar={() => abrir(null)} />}
      {abierto?.que === 'nota' && <EditarNota hoy={hoy} {...(abierto.de ? { de: abierto.de } : {})} alCerrar={() => abrir(null)} />}
    </Pantalla>
  )
}

function SinHitos({ hoy, alSuelto }: { hoy: string; alSuelto: () => void }) {
  const [entrega, poner_] = useState('')
  return (
    <div className="mt-1.5"><p className="mt-0">Dime cuándo lo entregas y te propongo los pasos hacia atrás. Luego los cambias.</p>
      <div className="flex flex-wrap items-end gap-3"><div className="w-44"><CampoDia corto rotulo="Entrega" valor={entrega} min={hoy} alCambiar={poner_} /></div>
        <button className="boton coral min-h-11.5!" disabled={!entrega} onClick={() => guardar(hitosDesde(entrega, hoy).map((h) => poner('hitos', { id: crypto.randomUUID(), version: 0, hecho: false, ...h })), 'Pasos propuestos')}>Proponer pasos</button><button className="enlace min-h-11.5!" onClick={alSuelto}>Ponerlos yo</button></div></div>
  )
}
const Botones = ({ listo, alQuitar, alCerrar }: { listo: boolean; alQuitar?: (() => void) | undefined; alCerrar: () => void }) => <div className="mt-1 flex flex-wrap gap-3"><button className="boton coral" disabled={!listo}>Guardar</button><button type="button" className="boton plano" onClick={alCerrar}>Cancelar</button>{alQuitar && <button type="button" className="enlace" onClick={() => { alQuitar(); alCerrar() }}>Quitar</button>}</div>

function Tfg({ perfil, alCerrar }: { perfil: Perfil; alCerrar: () => void }) {
  const [t, titulo] = useState(perfil.tfg_titulo ?? ''), [q, tutor] = useState(perfil.tfg_tutor ?? '')
  return <Dialogo titulo="Tu TFG" alCerrar={alCerrar}><form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); guardar([{ tabla: 'perfiles', tipo: 'poner', datos: { tfg_titulo: nada(t), tfg_tutor: nada(q) } }], 'Guardado'); alCerrar() }}>
    <Rotulo de="Título"><input className={CAMPO} maxLength={200} value={t} onChange={(e) => titulo(e.target.value)} /></Rotulo><Rotulo de="Quién te lo tutoriza"><input className={CAMPO} maxLength={100} value={q} onChange={(e) => tutor(e.target.value)} /></Rotulo><Botones listo alCerrar={alCerrar} /></form></Dialogo>
}
function EditarHito({ de, alCerrar }: { de?: Hito; alCerrar: () => void }) {
  const [h, cambiar] = useState<Hito>(() => de ?? { id: crypto.randomUUID(), version: 0, nombre: '', fecha: null, confirmada: true, hecho: false })
  return <Dialogo titulo={de ? 'Cambiar hito' : 'Nuevo hito'} alCerrar={alCerrar}><form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); const nombre = h.nombre.trim(); if (nombre) { guardar([poner('hitos', { ...h, nombre })], 'Guardado'); alCerrar() } }}>
    <Rotulo de="Qué"><input className={CAMPO} maxLength={100} value={h.nombre} onChange={(e) => cambiar({ ...h, nombre: e.target.value })} /></Rotulo><CampoDia corto rotulo="Fecha" valor={h.fecha ?? ''} alCambiar={(f) => cambiar({ ...h, fecha: f || null })} />
    <Interruptor texto="Fecha confirmada" nota="Si no, solo enseño el mes." puesto={h.confirmada} alCambiar={(v) => cambiar({ ...h, confirmada: v })} /><Botones listo={!!h.nombre.trim()} alCerrar={alCerrar} alQuitar={de && (() => guardar([borrar('hitos', de)], 'Quitado'))} /></form></Dialogo>
}
function EditarRotacion({ de, hoy, alCerrar }: { de?: Rotacion; hoy: string; alCerrar: () => void }) {
  const [r, cambiar] = useState(() => ({ servicio: de?.servicio ?? '', lugar: de?.lugar ?? '', tutor: de?.tutor ?? '', horario: de?.horario ?? '', desde: de?.desde ?? hoy, hasta: de?.hasta ?? '' }))
  const listo = !!r.servicio.trim() && !!r.desde && r.hasta >= r.desde
  const texto = (k: 'servicio' | 'lugar' | 'tutor' | 'horario', rotulo: string, max = 100) => <Rotulo de={rotulo}><input className={CAMPO} maxLength={max} value={r[k]} onChange={(e) => cambiar({ ...r, [k]: e.target.value })} /></Rotulo>
  return <Dialogo titulo={de ? 'Cambiar rotación' : 'Nueva rotación'} alCerrar={alCerrar}><form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); if (!listo) return; guardar([poner('rotaciones', { id: de?.id ?? crypto.randomUUID(), version: de?.version ?? 0, servicio: r.servicio.trim(), lugar: nada(r.lugar), tutor: nada(r.tutor), horario: nada(r.horario), desde: r.desde, hasta: r.hasta })], 'Guardado'); alCerrar() }}>
    {texto('servicio', 'Servicio')}{texto('lugar', 'Hospital y sitio', 200)}{texto('tutor', 'Con quién')}{texto('horario', 'Horario')}
    <div className="grid grid-cols-2 gap-2.5"><CampoDia corto rotulo="Desde" valor={r.desde} alCambiar={(f) => cambiar({ ...r, desde: f })} /><CampoDia corto rotulo="Hasta" valor={r.hasta} min={r.desde} alCambiar={(f) => cambiar({ ...r, hasta: f })} /></div>
    <p className="m-0 text-sm text-texto-2">Las horas que ocupa se ponen en la agenda.</p><Botones listo={listo} alCerrar={alCerrar} alQuitar={de && (() => guardar([borrar('rotaciones', de)], 'Quitada'))} /></form></Dialogo>
}
function EditarNota({ de, hoy, alCerrar }: { de?: Nota; hoy: string; alCerrar: () => void }) {
  const [t, escribir] = useState(de?.texto ?? '')
  return <Dialogo titulo="Nota de prácticas" alCerrar={alCerrar}><form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); const texto = t.trim(); if (texto) { guardar([poner('notas', { id: de?.id ?? crypto.randomUUID(), version: de?.version ?? 0, fecha: de?.fecha ?? hoy, texto })], 'Guardada'); alCerrar() } }}>
    <textarea aria-label="Nota" autoFocus rows={6} maxLength={5000} className="campo py-2.5!" value={t} onChange={(e) => escribir(e.target.value)} /><p className="m-0 text-sm text-texto-2">Sin datos de pacientes, por favor.</p><Botones listo={!!t.trim()} alCerrar={alCerrar} alQuitar={de && (() => guardar([borrar('notas', de)], 'Quitada'))} /></form></Dialogo>
}
