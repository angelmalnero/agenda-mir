import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { borrar, poner } from '../../compartido/cambios'
import { MOTIVO, paraHoy, repasado } from '../../compartido/mir'
import { hoyEn, sumarDias } from '../../compartido/tiempo'
import { MOTIVOS, type ErrorMir, type Inicio, type Motivo } from '../../compartido/valores'
import { guardar, useDatos } from '../datos/cola'
import { Dialogo } from '../ui/Dialogo'
import { CampoDia } from '../ui/Fecha'
import { CAMPO, ElegirAsignatura, Numero, Rotulo } from '../ui/Mir'
import { Pantalla } from '../ui/Pantalla'
import { useAhora } from '../ui/useAhora'
import { cuando } from './Mir'

export function NuevoError({ datos, error, simulacro = null, test = null, asignatura = null, alCerrar }: { datos: Inicio; error?: ErrorMir; simulacro?: string | null; test?: string | null; asignatura?: string | null; alCerrar: () => void }) {
  const hoy = hoyEn(useAhora()), { intervalos } = datos.ajustes
  const [e, cambiar_] = useState<ErrorMir>(() => error ?? { id: crypto.randomUUID(), version: 0, asignatura, concepto: '', motivo: 'no-sabia', nota: null, veces: 1, simulacro_id: simulacro, test_id: test, fecha: hoy, repaso: sumarDias(hoy, intervalos[0]!), repasos: 0 })
  const [eligiendo, elegir] = useState(false)
  const cambiar = (v: Partial<ErrorMir>) => cambiar_({ ...e, ...v })
  if (eligiendo) return <ElegirAsignatura valor={e.asignatura} lista={datos.asignaturas} alCerrar={() => elegir(false)} alElegir={(a) => { cambiar({ asignatura: a }); elegir(false) }} />
  return (
    <Dialogo titulo={error ? 'Cambiar' : 'Para repasar'} alCerrar={alCerrar}>
      <form className="grid gap-3" onSubmit={(x) => { x.preventDefault(); const concepto = e.concepto.trim(); if (!concepto) return; guardar([poner('errores', { ...e, concepto, nota: e.nota?.trim() || null })], error ? 'Cambiado' : 'Al cuaderno'); alCerrar() }}>
        <Rotulo de="Concepto"><input autoFocus={!error} className={CAMPO} maxLength={200} autoComplete="off" value={e.concepto} onChange={(x) => cambiar({ concepto: x.target.value })} /></Rotulo>
        <div><div className="mb-1 text-sm text-texto-2">Asignatura</div><button type="button" className="boton plano min-h-11!" onClick={() => elegir(true)}>{e.asignatura ?? 'Elegir'}</button></div>
        <div><div id="r-motivo" className="mb-1 text-sm text-texto-2">¿Qué pasó?</div><div role="radiogroup" aria-labelledby="r-motivo" className="flex flex-wrap gap-2">{MOTIVOS.map((m: Motivo) => <button key={m} type="button" role="radio" aria-checked={e.motivo === m} className="boton plano min-h-11! px-3.5! aria-checked:bg-(--elegido) aria-checked:text-white" onClick={() => cambiar({ motivo: m })}>{MOTIVO[m]}</button>)}</div></div>
        <Rotulo de="Nota, si quieres"><textarea rows={2} maxLength={1000} className={`${CAMPO} py-2.5!`} value={e.nota ?? ''} onChange={(x) => cambiar({ nota: x.target.value || null })} /></Rotulo>
        <div className="grid grid-cols-2 items-end gap-2.5"><Numero de="Veces" valor={e.veces} min={1} max={200} alCambiar={(n) => n && cambiar({ veces: n })} /><CampoDia corto rotulo="Repasar" valor={e.repaso ?? ''} alCambiar={(f) => cambiar({ repaso: f || null })} /></div>
        <div className="mt-1 flex flex-wrap gap-3"><button className="boton coral" disabled={!e.concepto.trim()}>Guardar</button><button type="button" className="boton plano" onClick={alCerrar}>Cancelar</button>{error && <button type="button" className="enlace" onClick={() => { guardar([borrar('errores', error)], 'Quitado'); alCerrar() }}>Quitar</button>}</div>
      </form>
    </Dialogo>
  )
}

export function Errores() {
  const datos = useDatos(), [q] = useSearchParams()
  if (!datos) return <Pantalla nombre="Cuaderno de errores" titulo="Cuaderno de errores">{null}</Pantalla>
  return q.get('repasar') ? <Repasar datos={datos} /> : <Cuaderno datos={datos} />
}

function Cuaderno({ datos }: { datos: Inicio }) {
  const hoy = hoyEn(useAhora()), ir = useNavigate(), [q] = useSearchParams()
  const [abierto, abrir] = useState<ErrorMir | 'nuevo' | null>(q.get('nuevo') ? 'nuevo' : null), [de, filtrar] = useState('')
  const nombres = [...new Set(datos.errores.flatMap((e) => e.asignatura ?? []))].sort((a, b) => a.localeCompare(b, 'es'))
  const l = datos.errores.filter((e) => !de || e.asignatura === de).sort((a, b) => ((a.repaso ?? '9') < (b.repaso ?? '9') ? -1 : 1)), tocan = paraHoy(datos.errores, hoy).length
  const cerrar = () => { abrir(null); if (q.get('nuevo')) void ir('/mir/errores', { replace: true }) }
  return (
    <Pantalla nombre="Cuaderno de errores" titulo="Cuaderno de errores" subtitulo={tocan ? `Hoy tocan ${tocan}` : 'Hoy no toca repasar ninguno'}>
      <div className="flex flex-wrap items-center gap-2.5 tableta:tarjeta">
        <button className="boton coral" onClick={() => abrir('nuevo')}>Apuntar uno</button>
        {tocan > 0 && <button className="boton miel" onClick={() => void ir('/mir/errores?repasar=1')}>Repasar {tocan}</button>}
        {nombres.length > 1 && <select aria-label="Filtrar por asignatura" className="campo min-h-11.5! w-auto! max-tableta:bg-tarjeta!" value={de} onChange={(e) => filtrar(e.target.value)}><option value="">Todas</option>{nombres.map((n) => <option key={n}>{n}</option>)}</select>}
      </div>
      <section className="tarjeta" aria-label="Errores">
        {l.map((e) => <button key={e.id} className="fila w-full border-x-0 border-b-0 border-solid bg-transparent py-2.5 text-left first:border-t-0" onClick={() => abrir(e)}><span className="min-w-0"><b className="block [overflow-wrap:anywhere] font-semibold">{e.concepto}</b><span>{[e.asignatura, e.nota ?? MOTIVO[e.motivo]].filter(Boolean).join('. ')}</span></span><span className="flex-none text-right text-texto-2">{e.repaso ? cuando(e.repaso, hoy) : 'aprendido'}{e.veces > 1 && <span className="block text-sm">{e.veces} veces</span>}</span></button>)}
        {!l.length && <p className="m-0">Apunta aquí lo que falles en los tests y simulacros. Te lo iré poniendo para repasar.</p>}
      </section>
      {abierto && <NuevoError datos={datos} {...(abierto === 'nuevo' ? { test: q.get('test'), asignatura: q.get('asignatura') } : { error: abierto })} alCerrar={cerrar} />}
    </Pantalla>
  )
}

/** De uno en uno: primero el concepto, y la nota cuando la pida. */
function Repasar({ datos }: { datos: Inicio }) {
  const hoy = hoyEn(useAhora()), ir = useNavigate(), { intervalos } = datos.ajustes
  // La lista se fija al entrar, para que no baile mientras repasa.
  const [ids] = useState(() => paraHoy(datos.errores, hoy).map((e) => e.id)), [i, pasar] = useState(0), [vista, ver] = useState(false)
  const e = datos.errores.find((x) => x.id === ids[i])
  const siguiente = () => { ver(false); pasar(i + 1) }
  return (
    <Pantalla nombre="Repasar errores" enfocada titulo={<span className="flex items-center justify-between gap-4">{i < ids.length ? `${i + 1} de ${ids.length}` : 'Repaso hecho'}<button className="enlace enlace-claro text-[.9375rem] font-normal tracking-normal [text-shadow:none]" onClick={() => void ir('/mir/errores', { replace: true })}>Salir</button></span>}>
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-3">
        {i >= ids.length ? <section className="tarjeta"><p className="m-0">{ids.length ? 'Por hoy no queda ninguno. Descansa.' : 'Hoy no toca ninguno.'}</p><button className="boton coral mt-4" onClick={() => void ir('/mir', { replace: true })}>Volver a MIR</button></section>
          : !e ? <section className="tarjeta"><p className="mt-0">Este ya no está.</p><button className="boton plano" onClick={siguiente}>Seguir</button></section> : <>
            <section className="tarjeta py-6!"><p className="m-0 text-texto-2">{e.asignatura ?? 'Sin asignatura'}</p><h2 className="mt-1! text-[1.5rem]! [overflow-wrap:anywhere]">{e.concepto}</h2>
              {vista ? <p className="mt-3 mb-0 whitespace-pre-wrap">{MOTIVO[e.motivo]}.{e.nota && ` ${e.nota}`}</p> : <button className="enlace mt-2" onClick={() => ver(true)}>Ver qué pasó</button>}</section>
            <div className="mt-auto grid grid-cols-2 gap-2.5">
              <button className="boton min-h-14! bg-tarjeta" onClick={() => { guardar([poner('errores', { ...e, repasos: 0, repaso: sumarDias(hoy, intervalos[0]!) })]); siguiente() }}>Aún no</button>
              <button className="boton coral min-h-14!" onClick={() => { guardar([poner('errores', repasado(e, hoy, intervalos))]); siguiente() }}>Lo tengo</button>
            </div></>}
      </div>
    </Pantalla>
  )
}
