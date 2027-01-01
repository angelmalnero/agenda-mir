import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { horaDe, hoyEn } from '../../compartido/tiempo'
import type { ContrasenaTemporal, Cuenta } from '../../compartido/valores'
import { api, mensajeDe } from '../datos/api'
import { auth } from '../datos/auth'
import { usePermisos } from '../datos/sesion'
import { Campo, Problema } from '../ui/Campo'
import { Dialogo } from '../ui/Dialogo'
import { Mensajes } from './Mensajes'
import { CambiarContrasena } from './Seguridad'

const cuando = new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })
const diaHora = (t: string) => { const f = hoyEn(Date.parse(t)), hoy = hoyEn(new Date()); return f === hoy ? `hoy, ${horaDe(Date.parse(t))}` : cuando.format(new Date(t)) }
const situacion = (c: Cuenta) => !c.activa ? 'desactivada' : c.temporal ? 'con contraseña temporal' : c.ultima_entrada ? `última entrada, ${cuando.format(new Date(c.ultima_entrada))}` : 'sin estrenar'

const vieja = (ultima: string) => Date.now() - Date.parse(ultima) > 48 * 3_600_000

type Accion = { tipo: 'contrasena' | 'activar' | 'desactivar'; cuenta: Cuenta }
const TEXTOS = {
  contrasena: ['¿Crear una contraseña temporal?', 'La actual dejará de valer y se cerrarán sus sesiones. Tendrá que elegir otra al entrar.', 'Crear contraseña'],
  desactivar: ['¿Desactivar la cuenta?', 'No podrá entrar hasta que la actives de nuevo. Sus datos no se borran.', 'Desactivar'],
  activar: ['¿Activar la cuenta?', 'Podrá volver a entrar con su contraseña de siempre.', 'Activar'],
} as const

export function Admin() {
  const { id: yo } = usePermisos()
  const qc = useQueryClient()
  const clave = ['cuentas', yo]
  // No se guarda en el dispositivo: son emails de otras personas.
  const cuentas = useQuery({ queryKey: clave, queryFn: () => api<Cuenta[]>('/admin/cuentas'), meta: { noGuardar: true } })
  const copia = useQuery({ queryKey: ['copia', yo], queryFn: () => api<{ ultima: string | null }>('/admin/copia'), meta: { noGuardar: true } })
  const [accion, setAccion] = useState<Accion | null>(null)
  const [temporal, setTemporal] = useState<string | null>(null)
  const [gestionar, setGestionar] = useState(false)
  const refrescar = () => qc.invalidateQueries({ queryKey: clave })

  const crear = useMutation({
    mutationFn: (email: string) => api<ContrasenaTemporal>('/admin/cuentas', 'POST', { email }),
    onSuccess: (r) => { setTemporal(r.contrasena); void refrescar() }, gcTime: 0,
  })
  const hacer = useMutation({
    mutationFn: (a: Accion) => api<ContrasenaTemporal | undefined>(`/admin/cuentas/${a.cuenta.id}/${a.tipo}`, 'POST'),
    onSuccess: (r) => { setAccion(null); if (r) setTemporal(r.contrasena); void refrescar() }, gcTime: 0,
  })
  function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = e.currentTarget
    crear.mutate(String(new FormData(f).get('email')).trim(), { onSuccess: () => f.reset() })
  }
  const lista = cuentas.data ?? [], activas = lista.filter((c) => c.activa).length
  const estado = (
    <section className="tarjeta">
      <h2>Estado</h2>
      <dl className="m-0 mt-2.5">
        {([['Última copia', !copia.data ? 'sin datos' : copia.data.ultima ? diaHora(copia.data.ultima) : 'todavía ninguna', !!copia.data?.ultima && !vieja(copia.data.ultima)], ['Cuentas', cuentas.data ? `${activas} ${activas === 1 ? 'activa' : 'activas'}` : 'sin datos', !!cuentas.data]] as const).map(([k, v, bien]) => (
          <div key={k} className="flex items-center justify-between gap-3 border-0 border-t-[1.5px] border-solid border-linea py-3"><dt className="flex items-center gap-2.5"><i aria-hidden="true" className={`size-[11px] rounded-full ${bien ? 'bg-[#2f9c8c]' : 'bg-miel'}`} />{k}</dt><dd className="m-0 font-semibold">{v}</dd></div>
        ))}
      </dl>
      {copia.data?.ultima && vieja(copia.data.ultima) && <p className="aviso m-0">Lleva más de dos días sin salir ninguna copia. Mira por qué en GitHub Actions.</p>}
      {!gestionar && <button className="boton plano mt-2" onClick={() => setGestionar(true)}>Gestionar cuentas</button>}
    </section>
  )

  return (
    <div className="pantalla sin-menu">
      <header className="cabecera flex flex-wrap items-center justify-between gap-3.5">
        <div><h1 className="titulo">Administración</h1><p className="m-0 mt-1 text-sobre-verde-2">Aquí no se ven su agenda, sus notas ni sus chats.</p></div>
        <button className="enlace enlace-claro" onClick={() => void auth.signOut({ scope: 'local' })}>Salir</button>
      </header>
      <main className="contenido hoja">
        <div className="grid items-start gap-3 tableta:gap-6 grid-cols-1 pc:grid-cols-[minmax(0,1.87fr)_minmax(0,1fr)]">
          {gestionar ? (<>
            <div className="flex flex-col gap-2">
              <section className="tarjeta">
                <h2>Cuentas</h2>
                {cuentas.isError && <div className="mt-3"><Problema>{mensajeDe(cuentas.error)}</Problema></div>}
                <ul className="m-0 mt-2.5 list-none p-0">
                  {lista.map((c) => (
                    <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 border-0 border-t-[1.5px] border-solid border-linea py-3">
                      <div className="min-w-0"><b className="font-semibold break-all">{c.email}</b><div className="text-texto-2">{c.rol === 'admin' ? 'Administración' : situacion(c)}</div></div>
                      {c.rol === 'usuaria' && (
                        <div className="flex flex-wrap gap-2">
                          <button className="boton plano" onClick={() => setAccion({ tipo: 'contrasena', cuenta: c })}>Contraseña temporal</button>
                          <button className="boton plano" onClick={() => setAccion({ tipo: c.activa ? 'desactivar' : 'activar', cuenta: c })}>{c.activa ? 'Desactivar' : 'Activar'}</button>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
                <form onSubmit={enviar} className="mt-3 flex flex-wrap items-end gap-3">
                  <div className="min-w-60 flex-1"><Campo rotulo="Email de la cuenta nueva" name="email" type="email" autoComplete="off" required /></div>
                  <button className="boton coral min-h-13!" disabled={crear.isPending}>Crear cuenta</button>
                </form>
                {crear.isError && <div className="mt-3"><Problema>{mensajeDe(crear.error)}</Problema></div>}
              </section>
              <button className="enlace self-start" onClick={() => setGestionar(false)}>Volver</button>
            </div>
            <div className="flex flex-col gap-3 tableta:gap-6">{estado}<CambiarContrasena /></div>
          </>) : <Mensajes cuentas={lista}>{estado}</Mensajes>}
        </div>
      </main>
      {accion && (
        <Dialogo titulo={TEXTOS[accion.tipo][0]} alCerrar={() => { setAccion(null); hacer.reset() }}>
          <p className="mt-0">{TEXTOS[accion.tipo][1]}</p>
          <p className="my-3 font-medium break-all">{accion.cuenta.email}</p>
          {hacer.isError && <Problema>{mensajeDe(hacer.error)}</Problema>}
          <div className="mt-4 flex flex-wrap gap-3">
            <button className="boton coral" disabled={hacer.isPending} onClick={() => hacer.mutate(accion)}>{TEXTOS[accion.tipo][2]}</button>
            <button className="boton plano" onClick={() => { setAccion(null); hacer.reset() }}>Cancelar</button>
          </div>
        </Dialogo>
      )}
      {temporal && (
        <Dialogo titulo="Contraseña temporal" alCerrar={() => { setTemporal(null); crear.reset(); hacer.reset() }}>
          <p className="mt-0">Cópiala ahora: no se vuelve a enseñar. Dásela en persona o por un canal privado.</p>
          <p className="cifras my-4 rounded-xl bg-suave p-3 text-center text-lg font-semibold select-all">{temporal}</p>
          <button className="boton coral" onClick={() => { setTemporal(null); crear.reset(); hacer.reset() }}>Ya la tengo</button>
        </Dialogo>
      )}
    </div>
  )
}
