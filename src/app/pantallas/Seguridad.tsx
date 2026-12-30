import { GoTrueClient } from '@supabase/auth-js'
import { useState, type FormEvent } from 'react'
import { LARGO_MINIMO_CONTRASENA } from '../../compartido/valores'
import { auth } from '../datos/auth'
import { usePermisos } from '../datos/sesion'
import { Campo, Problema } from '../ui/Campo'
import { Pantalla } from '../ui/Pantalla'
import { problemaDeContrasena } from './Acceso'
import { AltaFactor } from './Factor'

/** Comprueba la contraseña actual sin tocar la sesión abierta. */
async function esLaActual(email: string, password: string): Promise<boolean> {
  const aparte = new GoTrueClient({
    url: `${import.meta.env.VITE_SUPABASE_URL as string}/auth/v1`, headers: { apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string },
    storageKey: 'comprobacion', persistSession: false, autoRefreshToken: false,
  })
  const { error } = await aparte.signInWithPassword({ email, password })
  if (!error) await aparte.signOut({ scope: 'local' })
  return !error
}

export function CambiarContrasena() {
  const { email } = usePermisos()
  const [aviso, setAviso] = useState('')
  const [hecho, setHecho] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  async function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = e.currentTarget, d = new FormData(f)
    setOcupado(true); setAviso(''); setHecho(false)
    if (!(await esLaActual(email, String(d.get('actual'))))) setAviso('La contraseña actual no es esa.')
    else {
      const { error } = await auth.updateUser({ password: String(d.get('nueva')) })
      if (error) setAviso(problemaDeContrasena(error))
      else { await auth.signOut({ scope: 'others' }); f.reset(); setHecho(true) }
    }
    setOcupado(false)
  }
  return (
    <section className="tarjeta">
      <h2>Cambiar la contraseña</h2>
      <form onSubmit={guardar} className="mt-3 flex flex-col gap-3.5">
        <Campo rotulo="La actual" name="actual" type="password" autoComplete="current-password" required />
        <Campo rotulo="La nueva" name="nueva" type="password" autoComplete="new-password" minLength={LARGO_MINIMO_CONTRASENA} required ayuda={`${LARGO_MINIMO_CONTRASENA} caracteres como mínimo. Se cerrará la sesión en los demás dispositivos.`} />
        {aviso && <Problema>{aviso}</Problema>}
        {hecho && <p role="status" className="m-0 font-medium">Contraseña cambiada.</p>}
        <button className="boton miel self-start" disabled={ocupado}>Cambiar contraseña</button>
      </form>
    </section>
  )
}

export function Seguridad() {
  const { pideFactor } = usePermisos()
  const [alta, setAlta] = useState(false)
  const [fallo, setFallo] = useState(false)
  async function quitar() {
    setFallo(false)
    const { data } = await auth.mfa.listFactors()
    for (const f of data?.totp ?? []) if ((await auth.mfa.unenroll({ factorId: f.id })).error) return setFallo(true)
    await auth.refreshSession()
  }
  return (
    <Pantalla nombre="Seguridad" titulo="Tu acceso">
      <div className="grid items-start gap-3 tableta:grid-cols-2 tableta:gap-6">
        <CambiarContrasena />
        <section className="tarjeta flex flex-col items-start gap-3">
          <h2>Segundo paso al entrar</h2>
          {pideFactor ? (
            <>
              <p className="m-0">Está activado. Al entrar en un dispositivo nuevo te pedirá un código.</p>
              {fallo && <Problema>No se ha podido quitar. Prueba otra vez.</Problema>}
              <button className="boton plano" onClick={() => void quitar()}>Quitarlo</button>
            </>
          ) : alta ? <AltaFactor alTerminar={() => setAlta(false)} /> : (
            <>
              <p className="m-0">Es opcional. Además de la contraseña, te pedirá un código de tu móvil.</p>
              <button className="boton plano" onClick={() => setAlta(true)}>Activarlo</button>
            </>
          )}
        </section>
      </div>
    </Pantalla>
  )
}
