import { useState } from 'react'
import { useNavigate } from 'react-router'
import type { ArchivoDatos } from '../../compartido/esquemas'
import { hoyEn } from '../../compartido/tiempo'
import { api, ErrorApi, mensajeDe } from '../datos/api'
import { sustituirTodo } from '../datos/cola'
import { Problema } from '../ui/Campo'
import { Dialogo } from '../ui/Dialogo'
import { Pantalla } from '../ui/Pantalla'

const cuando = new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' })
const PALABRA = 'BORRAR'
const queHaPasado = (e: unknown) =>
  e instanceof Error && e.message === 'pendientes' ? 'Hay cambios que aún no se han subido. Espera a tener conexión y prueba otra vez.'
  : e instanceof ErrorApi && [400, 413, 422].includes(e.estado) ? 'Ese archivo no es una copia de esta agenda, o está dañado. No se ha cambiado nada.' : mensajeDe(e)

export function Datos() {
  const ir = useNavigate()
  const [ocupado, ocupar] = useState(false)
  const [problema, avisar] = useState<string | null>(null)
  const [archivo, abrir] = useState<ArchivoDatos | null>(null)
  const [borrando, borrar] = useState(false)
  const [palabra, escribir] = useState('')
  async function hacer(f: () => Promise<void>) {
    ocupar(true); avisar(null)
    try { await f() } catch (e) { avisar(queHaPasado(e)) } finally { ocupar(false) }
  }
  const guardar = () => hacer(async () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(await api<ArchivoDatos>('/datos'), null, 1)], { type: 'application/json' }))
    const a = Object.assign(document.createElement('a'), { href: url, download: `agenda-${hoyEn(new Date())}.json` })
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
  })
  const elegir = (f: File | undefined) => f && hacer(async () => {
    let v: Partial<ArchivoDatos> | null = null
    try { v = JSON.parse(await f.text()) as Partial<ArchivoDatos> | null } catch { /* No es un JSON. */ }
    if (v?.app !== 'agenda-mir' || !v.creado || !Array.isArray(v.datos?.eventos)) throw new ErrorApi(400, 'no_valido')
    abrir(v as ArchivoDatos)
  })
  const cambiar = (metodo: 'PUT' | 'DELETE', cuerpo?: ArchivoDatos) => hacer(async () => {
    await sustituirTodo(() => api('/datos', metodo, cuerpo))
    void ir('/', { replace: true })
  })
  const cerrar = () => { abrir(null); borrar(false); escribir(''); avisar(null) }

  return (
    <Pantalla nombre="Tus datos" titulo="Tus datos" subtitulo="Son tuyos: llévatelos o bórralos cuando quieras">
      <div className="grid items-start gap-3 tableta:grid-cols-2 tableta:gap-6">
        <section className="tarjeta">
          <h2>Guardar una copia</h2>
          <p className="mt-1.5 mb-3.5">Un archivo con todo lo que has apuntado. Guárdalo en un sitio privado: se puede leer sin contraseña.</p>
          <button className="boton coral" disabled={ocupado} onClick={() => void guardar()}>Descargar mis datos</button>
        </section>
        <section className="tarjeta">
          <h2>Recuperar una copia</h2>
          <p className="mt-1.5 mb-3.5">Elige un archivo descargado aquí. Antes de cambiar nada, te enseño qué hay dentro.</p>
          <label className="boton plano archivo">Elegir archivo<input type="file" accept="application/json,.json" disabled={ocupado} onChange={(e) => { void elegir(e.target.files?.[0]); e.target.value = '' }} /></label>
        </section>
        <section className="tarjeta tableta:col-span-2">
          <h2>Borrar todo</h2>
          <p className="mt-1.5 mb-3.5">Tu agenda se queda vacía en todos tus dispositivos. Tu cuenta sigue abierta.</p>
          <button className="boton plano" onClick={() => borrar(true)}>Borrar todos mis datos</button>
        </section>
      </div>
      {problema && !archivo && !borrando && <div className="mt-3"><Problema>{problema}</Problema></div>}
      {archivo && (
        <Dialogo titulo="¿Poner esta copia?" alCerrar={cerrar}>
          <p className="mt-0">Es del {cuando.format(new Date(archivo.creado))}. Tiene {archivo.datos.eventos.length} eventos y {archivo.datos.sesiones?.length ?? 0} sesiones de estudio.</p>
          <p className="my-3">Sustituye todo lo que hay ahora. Si quieres conservarlo, descárgalo antes.</p>
          {problema && <Problema>{problema}</Problema>}
          <div className="mt-4 flex flex-wrap gap-3"><button className="boton coral" disabled={ocupado} onClick={() => void cambiar('PUT', archivo)}>Sustituir lo que hay</button><button className="boton plano" onClick={cerrar}>Cancelar</button></div>
        </Dialogo>
      )}
      {borrando && (
        <Dialogo titulo="¿Borrar todos tus datos?" alCerrar={cerrar}>
          <p className="mt-0">No se puede deshacer desde la app. Seguirán en las copias de seguridad cifradas hasta que caduquen, 12 meses como mucho. Si quieres quitarlos antes, pídeselo a quien administra la app.</p>
          <label className="mt-3 block text-sm text-texto-2">Escribe {PALABRA} para confirmarlo<input className="campo mt-1 text-base text-texto" autoComplete="off" autoCapitalize="characters" value={palabra} onChange={(e) => escribir(e.target.value)} /></label>
          {problema && <div className="mt-3"><Problema>{problema}</Problema></div>}
          <div className="mt-4 flex flex-wrap gap-3"><button className="boton coral" disabled={ocupado || palabra.trim().toUpperCase() !== PALABRA} onClick={() => void cambiar('DELETE')}>Borrar todo</button><button className="boton plano" onClick={cerrar}>Cancelar</button></div>
        </Dialogo>
      )}
    </Pantalla>
  )
}
