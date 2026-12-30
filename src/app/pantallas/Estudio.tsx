import { useState } from 'react'
import { Link } from 'react-router'
import { borrar, poner } from '../../compartido/cambios'
import { minutosDeSesion, resumenEstudio } from '../../compartido/concentracion'
import { diaRelativo, duracion, horaDe, hoyEn, lunesDe, mayuscula, nombreMes, numeroDia, sumarDias } from '../../compartido/tiempo'
import type { Inicio, Sesion } from '../../compartido/valores'
import { guardar, useDatos } from '../datos/cola'
import { Dialogo } from '../ui/Dialogo'
import { letraDia } from '../ui/Fecha'
import { pantallaCompleta } from '../ui/foco'
import { Casilla, Cruz, Derecha, Izquierda } from '../ui/iconos'
import { Pantalla } from '../ui/Pantalla'
import { useAhora } from '../ui/useAhora'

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

export function Estudio() {
  const datos = useDatos()
  return <Pantalla nombre="Estudio" titulo="Tus horas de estudio">{datos && <Dentro datos={datos} />}</Pantalla>
}

function Dentro({ datos }: { datos: Inicio }) {
  const ahora = useAhora().getTime(), hoy = hoyEn(ahora), esta = lunesDe(hoy)
  const [lunes, ver] = useState(esta)
  const [corrigiendo, corregir] = useState<Sesion | null>(null)
  const domingo = sumarDias(lunes, 6)
  const r = resumenEstudio(datos.sesiones, lunes, domingo, ahora)
  const suyas = datos.sesiones.filter((s) => { const d = hoyEn(Date.parse(s.empezada)); return d >= lunes && d <= domingo }).reverse()
  return (<>
    <div className="grid items-start gap-3 tableta:grid-cols-2 tableta:gap-6">
      <section className="tarjeta" aria-labelledby="t-horas">
        <div className="flex items-center justify-between gap-2">
          <h2 id="t-horas" className="m-0 text-[1.0625rem] font-semibold tableta:text-[1.3125rem]">{lunes === esta ? 'Esta semana' : `Del ${numeroDia(lunes)} al ${numeroDia(domingo)} de ${nombreMes(domingo)}`}</h2>
          <div className="flex">
            <button className="grid size-11 place-items-center border-0 bg-transparent disabled:opacity-35" aria-label="Semana anterior" disabled={sumarDias(lunes, -7) < datos.desde} onClick={() => ver(sumarDias(lunes, -7))}><Izquierda /></button>
            <button className="grid size-11 place-items-center border-0 bg-transparent disabled:opacity-35" aria-label="Semana siguiente" disabled={lunes >= esta} onClick={() => ver(sumarDias(lunes, 7))}><Derecha /></button>
          </div>
        </div>
        <p className="cifras m-0 text-2xl font-semibold">{duracion(Math.floor(r.total))}</p>
        <BarrasSemana dias={r.dias} lunes={lunes} hoy={hoy} />
        {r.asignaturas.length > 0 && <dl className="cifras m-0 mt-4">{r.asignaturas.map(([a, m]) => <div key={a} className="fila"><dt>{a}</dt><dd className="m-0 font-semibold">{duracion(Math.floor(m))}</dd></div>)}</dl>}
        <Link to="/concentracion" onClick={pantallaCompleta} className="boton coral mt-4">Concentrarme</Link>
      </section>
      <div className="grid gap-3 tableta:gap-6">
        <section className="tarjeta" aria-labelledby="t-sesiones">
          <h2 id="t-sesiones">Sesiones</h2>
          {!suyas.length && <p className="mt-1.5 mb-1">Aún no hay ninguna. Cuando uses el modo concentración, las verás aquí.</p>}
          <ul className="cifras m-0 mt-1.5 list-none p-0">
            {suyas.map((s) => (
              <li key={s.id} className="fila py-1.5">
                <span className="min-w-0"><span className="block truncate">{s.titulo}</span><span className="text-sm text-texto-2">{mayuscula(diaRelativo(hoyEn(Date.parse(s.empezada)), hoy))}, {horaDe(Date.parse(s.empezada))}{s.correccion !== null && ', corregida'}</span></span>
                <span className="flex flex-none items-center gap-3"><b className="font-semibold">{duracion(Math.floor(minutosDeSesion(s, ahora)))}</b>
                  {s.acabada ? <button className="enlace" aria-label={`Corregir ${s.titulo}`} onClick={() => corregir(s)}>Corregir</button> : <Link to="/concentracion" className="enlace">En marcha</Link>}</span>
              </li>
            ))}
          </ul>
        </section>
        <ParaLuego datos={datos} />
      </div>
    </div>
    {corrigiendo && <Corregir s={corrigiendo} ahora={ahora} alCerrar={() => corregir(null)} />}
  </>)
}

function ParaLuego({ datos }: { datos: Inicio }) {
  const lista = [...datos.apuntes].sort((a, b) => Number(a.hecho) - Number(b.hecho))
  return (
    <section className="tarjeta" aria-labelledby="t-luego">
      <h2 id="t-luego">Notas para luego</h2>
      {!lista.length && <p className="mt-1.5 mb-1">Lo que apuntes mientras estudias te espera aquí.</p>}
      {lista.slice(0, 30).map((a) => (
        <div key={a.id} className="fila">
          <button aria-pressed={a.hecho} className="flex min-h-11 min-w-0 flex-1 items-center gap-3 border-0 bg-transparent p-0 text-left" onClick={() => guardar([poner('apuntes', { ...a, hecho: !a.hecho })])}><Casilla puesta={a.hecho} /><span className={`min-w-0 [overflow-wrap:anywhere] ${a.hecho ? 'line-through' : ''}`}>{a.texto}</span></button>
          <button className="grid size-11 flex-none place-items-center border-0 bg-transparent" aria-label={`Quitar ${a.texto}`} onClick={() => guardar([borrar('apuntes', a)], 'Quitada')}><Cruz /></button>
        </div>
      ))}
    </section>
  )
}

function Corregir({ s, ahora, alCerrar }: { s: Sesion; ahora: number; alCerrar: () => void }) {
  const [min, escribir] = useState(String(Math.floor(minutosDeSesion(s, ahora))))
  const n = Number(min), vale = min.trim() !== '' && Number.isInteger(n) && n >= 0 && n <= 1440
  return (
    <Dialogo titulo="Corregir la sesión" alCerrar={alCerrar}>
      <form onSubmit={(e) => { e.preventDefault(); if (vale) { guardar([poner('sesiones', { ...s, correccion: n })], 'Corregida'); alCerrar() } }}>
        <p className="mt-0">{s.titulo}. ¿Cuántos minutos estudiaste de verdad?</p>
        <input aria-label="Minutos estudiados" autoFocus inputMode="numeric" className="campo cifras" value={min} onChange={(e) => escribir(e.target.value)} />
        <div className="mt-4 flex flex-wrap gap-3">
          <button className="boton coral" disabled={!vale}>Guardar</button>
          {s.correccion !== null && <button type="button" className="boton plano" onClick={() => { guardar([poner('sesiones', { ...s, correccion: null })], 'Con lo medido'); alCerrar() }}>Usar lo medido</button>}
          <button type="button" className="boton plano" onClick={() => { guardar([borrar('sesiones', s)], 'Sesión borrada'); alCerrar() }}>Borrarla</button>
        </div>
      </form>
    </Dialogo>
  )
}
