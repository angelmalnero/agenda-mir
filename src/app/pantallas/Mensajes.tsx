import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { ORDINALES } from '../../compartido/mir'
import { hoyEn, mayuscula, nombreMes, numeroDia, sumarDias } from '../../compartido/tiempo'
import type { Cuando, Cuenta, MensajeAdmin } from '../../compartido/valores'
import { api, mensajeDe } from '../datos/api'
import { usePermisos } from '../datos/sesion'
import { Problema } from '../ui/Campo'
import { CampoDia, CampoHoraTexto } from '../ui/Fecha'
import { Fonen } from '../ui/Fonen'
import { CAMPO, Rotulo } from '../ui/Mir'
import { Papel } from '../ui/Sobre'

type Borrador = Omit<MensajeAdmin, 'id' | 'abierto' | 'para'>
const OPCIONES: readonly [Cuando, string][] = [['dia', 'Un día concreto'], ['examen', 'El día del examen'], ['vuelta', 'Al acabar una vuelta'], ['simulacro', 'Con su primer simulacro'], ['tfg', 'Al entregar el TFG']]
const nuevo = (): Borrador => ({ texto: '', cuando: 'dia', fecha: sumarDias(hoyEn(new Date()), 1), hora: '09:00', vuelta: null })
/** Cada momento lleva solo sus datos. */
const conMomento = (b: Borrador, cuando: Cuando): Borrador => ({
  ...b, cuando, fecha: cuando === 'dia' ? b.fecha ?? sumarDias(hoyEn(new Date()), 1) : null,
  hora: cuando === 'dia' || cuando === 'examen' ? b.hora ?? '09:00' : null, vuelta: cuando === 'vuelta' ? b.vuelta ?? 1 : null,
})
const sinCero = (h: string) => h.replace(/^0/, '')
function momento(m: Borrador): string {
  switch (m.cuando) {
    case 'dia': return `${numeroDia(m.fecha!)} de ${nombreMes(m.fecha!)}${m.fecha!.slice(0, 4) === hoyEn(new Date()).slice(0, 4) ? '' : ` de ${m.fecha!.slice(0, 4)}`}, ${sinCero(m.hora!)}`
    case 'examen': return `El día del examen, ${sinCero(m.hora!)}`
    case 'vuelta': return `Cuando acabe la ${ORDINALES[m.vuelta! - 1]!.toLowerCase()} vuelta`
    case 'simulacro': return 'Cuando cierre su primer simulacro'
    case 'tfg': return 'Cuando entregue el TFG'
  }
}

export function Mensajes({ cuentas, children }: { cuentas: readonly Cuenta[]; children: ReactNode }) {
  const { id: yo } = usePermisos(), qc = useQueryClient(), clave = ['mensajes', yo]
  const lista = useQuery({ queryKey: clave, queryFn: () => api<MensajeAdmin[]>('/admin/mensajes'), meta: { noGuardar: true } })
  const [b, cambiar] = useState<Borrador>(nuevo)
  const [editando, editar] = useState<MensajeAdmin | null>(null)
  const [elegida, elegir] = useState<string | null>(null)
  const [dicho, decir] = useState<string | null>(null)
  const suyas = cuentas.filter((c) => c.rol === 'usuaria' && c.activa), para = editando?.para ?? elegida ?? (suyas.length === 1 ? suyas[0]!.id : null)
  const limpiar = () => { editar(null); cambiar(nuevo()) }
  const hecho = (t: string) => { limpiar(); decir(t); void qc.invalidateQueries({ queryKey: clave }) }
  const guardar = useMutation({ mutationFn: () => api(`/admin/mensajes${editando ? `/${editando.id}` : ''}`, editando ? 'PUT' : 'POST', { ...b, texto: b.texto.trim(), para }), onSuccess: () => hecho('Guardada'), gcTime: 0 })
  const borrar = useMutation({ mutationFn: (id: string) => api(`/admin/mensajes/${id}`, 'DELETE'), onSuccess: () => hecho('Borrada'), gcTime: 0 })
  const abrir = (m: MensajeAdmin) => { decir(null); guardar.reset(); borrar.reset(); editar(m); cambiar({ texto: m.texto, cuando: m.cuando, fecha: m.fecha, hora: m.hora, vuelta: m.vuelta }) }
  const fallo = guardar.error ?? borrar.error, ocupado = guardar.isPending || borrar.isPending

  return (<>
    <section className="tarjeta" aria-labelledby="t-nota">
      <div className="flex flex-wrap gap-x-8 gap-y-6">
        <form className="grid min-w-0 flex-[1.3_1_18rem] content-start gap-3.5" onSubmit={(e) => { e.preventDefault(); if (para && b.texto.trim()) guardar.mutate() }}>
          <div><h2 id="t-nota" className="m-0 text-[1.375rem] font-semibold">{editando ? 'Cambiar la nota' : 'Dejar una nota escondida'}</h2><p className="mt-1.5 mb-0">Fonen se la da el día que elijas. Hasta entonces ella no sabe que existe.</p></div>
          {!suyas.length && cuentas.length > 0 && <p className="aviso m-0">Primero crea su cuenta en «Gestionar cuentas».</p>}
          {suyas.length > 1 && !editando && <Rotulo de="Para"><select className={CAMPO} value={para ?? ''} onChange={(e) => elegir(e.target.value || null)}><option value="">Elige la cuenta</option>{suyas.map((c) => <option key={c.id} value={c.id}>{c.email}</option>)}</select></Rotulo>}
          <Rotulo de="Tu nota"><textarea className="campo mt-1 min-h-42 resize-y rounded-[14px]! text-lg text-texto" maxLength={2000} value={b.texto} onChange={(e) => { decir(null); cambiar({ ...b, texto: e.target.value }) }} /></Rotulo>
          <Rotulo de="Cuándo"><select className={CAMPO} value={b.cuando} onChange={(e) => cambiar(conMomento(b, e.target.value as Cuando))}>{OPCIONES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></Rotulo>
          {(b.fecha !== null || b.hora !== null || b.vuelta !== null) && <div className="grid grid-cols-2 gap-3">
            {b.fecha !== null && <CampoDia rotulo="Día" valor={b.fecha} min={hoyEn(new Date())} alCambiar={(fecha) => cambiar({ ...b, fecha })} />}
            {b.hora !== null && <CampoHoraTexto rotulo="Hora" valor={b.hora} alCambiar={(hora) => cambiar({ ...b, hora })} />}
            {b.vuelta !== null && <Rotulo de="Vuelta"><select className={CAMPO} value={b.vuelta} onChange={(e) => cambiar({ ...b, vuelta: Number(e.target.value) })}>{ORDINALES.slice(0, 5).map((o, i) => <option key={o} value={i + 1}>{o}</option>)}</select></Rotulo>}
          </div>}
          {b.cuando === 'examen' && <p className="m-0 text-sm text-texto-2">Si cambia la fecha del examen, la nota se mueve con ella.</p>}
          {fallo && <Problema>{mensajeDe(fallo)}</Problema>}
          <button className="boton coral min-h-13.5! w-full" disabled={ocupado || !para || !b.texto.trim()}>{editando ? 'Guardar cambios' : b.cuando === 'dia' || b.cuando === 'examen' ? 'Guardar para ese día' : 'Guardar para entonces'}</button>
          {editando && <div className="flex flex-wrap gap-x-6"><button type="button" className="enlace" onClick={() => { limpiar(); guardar.reset(); borrar.reset() }}>Dejarla como estaba</button><button type="button" className="enlace" disabled={ocupado} onClick={() => borrar.mutate(editando.id)}>Borrar la nota</button></div>}
          <p role="status" className="m-0 font-medium empty:hidden">{dicho}</p>
        </form>
        <div className="verde flex min-w-0 flex-[1_1_15rem] flex-col items-center justify-center gap-5 rounded-[1.375rem] px-5 py-6.5">
          <Fonen accesorios={['sobre']} className="h-33.5 w-30" />
          <Papel texto={b.texto.trim() || 'Aquí irá lo que escribas.'} className="papel-prueba" />
          <span className="text-[.9375rem] text-sobre-verde-2">Así la verá</span>
        </div>
      </div>
    </section>
    <div className="flex flex-col gap-3 tableta:gap-6">
      <section className="tarjeta" aria-labelledby="t-guardadas">
        <h2 id="t-guardadas">Notas guardadas</h2>
        {lista.isError && <div className="mt-3"><Problema>{mensajeDe(lista.error)}</Problema></div>}
        {lista.data?.length === 0 && <p className="mt-1.5 mb-0">Todavía no hay ninguna.</p>}
        <ul className="m-0 mt-2.5 list-none p-0">{lista.data?.map((m) => {
          const dentro = <><span className="min-w-0"><b className="block truncate font-semibold">{m.texto.split('\n')[0]}</b><span className="text-texto-2">{mayuscula(momento(m))}</span></span><span className="flex-none">{m.abierto ? 'abierta' : 'esperando'}</span></>
          const clase = 'flex w-full justify-between gap-3.5 border-0 border-t-[1.5px] border-solid border-linea bg-transparent px-0 py-2.5 text-left'
          return <li key={m.id}>{m.abierto ? <div className={clase}>{dentro}</div> : <button className={clase} aria-pressed={editando?.id === m.id} onClick={() => abrir(m)}>{dentro}</button>}</li>
        })}</ul>
      </section>
      {children}
    </div>
  </>)
}
