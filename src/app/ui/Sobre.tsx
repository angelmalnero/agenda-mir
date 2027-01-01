import { useEffect, useRef, useState } from 'react'
import type { Inicio, Mensaje } from '../../compartido/valores'
import { api, ErrorApi } from '../datos/api'
import { claveInicio, cliente } from '../datos/consultas'
import { usePermisos } from '../datos/sesion'
import { Fonen } from './Fonen'

/** Ya le ha dicho que luego: no insiste hasta que vuelva a abrir la app. */
let dejado = false

/** Sin red se lee igual, porque ya está en el dispositivo; se vuelve a ofrecer otro día y queda apuntado entonces. */
async function abrir(yo: string, id: string) {
  try {
    // 404: ya constaba como abierto, desde otro dispositivo o justo antes de cerrar la app.
    await api(`/mensajes/${id}/abrir`, 'POST').catch((e: unknown) => { if (!(e instanceof ErrorApi && e.estado === 404)) throw e })
    const abierto_en = new Date().toISOString()
    cliente.setQueryData<Inicio>(claveInicio(yo), (d) => d && { ...d, mensajes: d.mensajes.map((m) => (m.id === id ? { ...m, abierto_en } : m)) })
  } catch { /* se queda sin abrir */ }
}

export const Corazon = () => <svg width="34" height="32" viewBox="0 0 34 32" aria-hidden="true" className="mt-5.5 block"><path d="M17 30C6 22 2 16 2 10a8 8 0 0 1 15-3a8 8 0 0 1 15 3c0 6-4 12-15 20z" fill="#E2566A" /></svg>
const Carta = () => <svg width="170" height="120" viewBox="0 0 170 120" aria-hidden="true"><rect x="3" y="3" width="164" height="114" rx="14" fill="#FFF6DD" stroke="#D2A93F" strokeWidth="4" /><path d="M8 10l77 54 77-54" fill="none" stroke="#D2A93F" strokeWidth="5" /><path d="M85 96c-14-10-19-17-19-24a10 10 0 0 1 19-4a10 10 0 0 1 19 4c0 7-5 14-19 24z" fill="#E2566A" /></svg>

/** Un papel con algo que le han escrito. */
export const Papel = ({ texto, className = '' }: { texto: string; className?: string }) => (
  <div className={`papel ${className}`}><p className="m-0 [overflow-wrap:anywhere] whitespace-pre-wrap">{texto}</p><Corazon /></div>
)

export function Sobre({ mensaje, fonen, pedido, alCerrar }: { mensaje?: Mensaje; fonen: boolean; /** Lo ha tocado para abrirlo. */ pedido: boolean; alCerrar: () => void }) {
  const { id: yo } = usePermisos()
  const [leyendo, leer] = useState<Mensaje | null>(null)
  const [luego, dejar] = useState(dejado)
  const cerrar = () => { dejado = true; dejar(true); leer(null); alCerrar() }
  const visible = !!leyendo || (!!mensaje && (pedido || !luego))
  return visible ? <Hoja alCerrar={cerrar}>{leyendo ? (<>
    <Papel texto={leyendo.texto} className="abre" />
    {fonen && <div className="sube mt-4 [animation-delay:.5s]"><Fonen estado="celebra" className="h-33.5 w-30" /></div>}
    <button className="boton miel mt-5.5 min-h-13! px-7! text-[1.0625rem]" onClick={cerrar}>Guardarla</button>
  </>) : (<>
    <div className="entra">{fonen ? <Fonen accesorios={['sobre']} className="h-64 w-57" /> : <Carta />}</div>
    <h1 className="mt-6.5 mb-2 text-[2rem] leading-[1.1] font-bold tracking-tight">Tengo algo para ti</h1>
    <p className="m-0 max-w-70 text-lg text-[#ddf3ec]">Me pidieron que te lo guardara hasta hoy.</p>
    <button className="boton coral mt-7.5 min-h-14.5! w-60 rounded-[18px]! text-[1.1875rem]" onClick={() => { leer(mensaje!); void abrir(yo, mensaje!.id) }}>Abrir</button>
    <button className="enlace enlace-claro mt-2" onClick={cerrar}>Luego</button>
  </>)}</Hoja> : null
}

function Hoja({ alCerrar, children }: { alCerrar: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const d = ref.current; d?.showModal(); return () => d?.close() }, [])
  return <dialog ref={ref} className="sobre verde" aria-label="Fonen tiene algo para ti" onCancel={(e) => { e.preventDefault(); alCerrar() }}><div className="m-auto flex w-full max-w-md flex-col items-center px-6.5 py-7.5 text-center">{children}</div></dialog>
}
