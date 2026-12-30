import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { LARGO_MINIMO_CONTRASENA } from '../../compartido/valores'
import { auth, type Permisos } from '../datos/auth'
import { Campo, Problema } from '../ui/Campo'
import { Fonen } from '../ui/Fonen'
import { AltaFactor, CodigoFactor } from './Factor'

function Marco({ titulo, children }: { titulo: string; children: ReactNode }) {
  useEffect(() => { document.title = `${titulo} · Agenda` }, [titulo])
  return (
    <main className="verde grid min-h-dvh place-items-center px-6 py-8">
      <div className="flex w-full max-w-md flex-col items-center">
        <Fonen className="relative z-1 -mb-2.5 h-42 w-37.5" />
        <div className="tarjeta flex w-full flex-col gap-3.5 rounded-[1.75rem]! px-6! pt-7! pb-6!">
          <h1 className="m-0 text-3xl font-bold tracking-[-.02em]">{titulo}</h1>
          {children}
        </div>
      </div>
    </main>
  )
}

/** Mensajes que no revelan si un email tiene cuenta. */
export const problemaDeAcceso = (e: { status?: number | undefined; code?: string | undefined }): string => {
  if (e.status === 429) return 'Demasiados intentos seguidos. Espera unos minutos.'
  if (!e.status || e.status >= 500) return 'No hay conexión con el servidor. Prueba dentro de un momento.'
  return 'El email o la contraseña no coinciden.'
}

export function Entrar() {
  const [problema, setProblema] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [olvido, setOlvido] = useState(false)

  async function entrar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const d = new FormData(e.currentTarget)
    setOcupado(true); setProblema('')
    const { error } = await auth.signInWithPassword({ email: String(d.get('email')).trim(), password: String(d.get('contrasena')) })
    if (error) { setProblema(problemaDeAcceso(error)); setOcupado(false) }
  }
  return (
    <Marco titulo="Hola otra vez">
      <form onSubmit={entrar} className="contents">
        <Campo rotulo="Email" name="email" type="email" autoComplete="username" placeholder="tu@email.com" required />
        <Campo rotulo="Contraseña" name="contrasena" type="password" autoComplete="current-password" required />
        {problema && <Problema>{problema}</Problema>}
        <button className="boton coral mt-1 min-h-14! w-full text-lg" disabled={ocupado}>{ocupado ? 'Entrando' : 'Entrar'}</button>
      </form>
      {olvido
        ? <p role="status" className="m-0 text-center text-texto-2">Pide una contraseña temporal a quien te creó la cuenta. Al entrar podrás poner la tuya.</p>
        : <button type="button" className="enlace" onClick={() => setOlvido(true)}>He olvidado la contraseña</button>}
    </Marco>
  )
}

const Salir = () => <button type="button" className="enlace" onClick={() => void auth.signOut({ scope: 'local' })}>Salir</button>

export function PonerContrasena() {
  const [problema, setProblema] = useState('')
  const [ocupado, setOcupado] = useState(false)
  async function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const d = new FormData(e.currentTarget)
    const nueva = String(d.get('nueva'))
    if (nueva !== d.get('repetida')) return setProblema('Las dos contraseñas no son iguales.')
    setOcupado(true); setProblema('')
    const { error } = await auth.updateUser({ password: nueva })
    if (error) { setProblema(problemaDeContrasena(error)); return setOcupado(false) }
    // El permiso nuevo viaja en el token: hay que renovarlo para poder seguir.
    const r = await auth.refreshSession()
    if (r.error) await auth.signOut({ scope: 'local' })
  }
  return (
    <Marco titulo="Elige tu contraseña">
      <p className="m-0">La que has usado era temporal. Pon una que solo sepas tú.</p>
      <form onSubmit={guardar} className="contents">
        <Campo rotulo="Contraseña nueva" name="nueva" type="password" autoComplete="new-password" minLength={LARGO_MINIMO_CONTRASENA} required ayuda={`${LARGO_MINIMO_CONTRASENA} caracteres como mínimo. Puedes pegarla desde tu gestor.`} />
        <Campo rotulo="Repítela" name="repetida" type="password" autoComplete="new-password" minLength={LARGO_MINIMO_CONTRASENA} required />
        {problema && <Problema>{problema}</Problema>}
        <button className="boton coral mt-1 min-h-14! w-full text-lg" disabled={ocupado}>Guardar</button>
      </form>
      <Salir />
    </Marco>
  )
}

export const problemaDeContrasena = (e: { status?: number | undefined; code?: string | undefined }): string => {
  if (e.code === 'same_password') return 'Es la misma que tenías. Elige otra.'
  if (e.code === 'weak_password') return `Es demasiado corta. Usa ${LARGO_MINIMO_CONTRASENA} caracteres o más.`
  if (e.status === 429) return 'Demasiados intentos seguidos. Espera unos minutos.'
  return 'No se ha podido cambiar. Prueba otra vez.'
}

export function PedirFactor({ permisos }: { permisos: Permisos }) {
  return permisos.pideFactor
    ? <Marco titulo="Tu código"><p className="m-0">Abre tu app de códigos y escribe los 6 números.</p><CodigoFactor /><Salir /></Marco>
    : <Marco titulo="Activa el segundo paso"><p className="m-0">Para administrar hace falta, además de la contraseña, un código de tu móvil.</p><AltaFactor /><Salir /></Marco>
}

export const SinRol = () => <Marco titulo="Cuenta sin permisos"><p className="m-0">Esta cuenta todavía no tiene un papel asignado.</p><Salir /></Marco>
