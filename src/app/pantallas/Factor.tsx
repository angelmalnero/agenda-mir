import { useEffect, useRef, useState, type FormEvent } from 'react'
import { auth } from '../datos/auth'
import { Campo, Problema } from '../ui/Campo'

const problema = (e: { status?: number | undefined }) => e.status === 429 ? 'Demasiados intentos seguidos. Espera unos minutos.' : 'Ese código no vale. Escribe el que sale ahora.'

function Codigo({ alEnviar, boton }: { alEnviar: (codigo: string) => Promise<string>; boton: string }) {
  const [fallo, setFallo] = useState('')
  const [ocupado, setOcupado] = useState(false)
  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const codigo = String(new FormData(e.currentTarget).get('codigo')).replace(/\s/g, '')
    setOcupado(true); setFallo('')
    setFallo(await alEnviar(codigo)); setOcupado(false)
  }
  return (
    <form onSubmit={enviar} className="contents">
      <Campo rotulo="Código" name="codigo" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" maxLength={7} required autoFocus />
      {fallo && <Problema>{fallo}</Problema>}
      <button className="boton coral mt-1 min-h-14! w-full text-lg" disabled={ocupado}>{boton}</button>
    </form>
  )
}

export function CodigoFactor() {
  return <Codigo boton="Entrar" alEnviar={async (code) => {
    const { data, error } = await auth.mfa.listFactors()
    const factorId = data?.totp[0]?.id
    if (error || !factorId) return 'No se ha podido comprobar. Prueba dentro de un momento.'
    const r = await auth.mfa.challengeAndVerify({ factorId, code })
    return r.error ? problema(r.error) : ''
  }} />
}

export function AltaFactor({ alTerminar }: { alTerminar?: () => void }) {
  const [alta, setAlta] = useState<{ id: string; qr: string; secreto: string } | null>(null)
  const [fallo, setFallo] = useState(false)
  const pedido = useRef(false)
  useEffect(() => {
    if (pedido.current) return
    pedido.current = true
    void (async () => {
      // Los intentos a medias de otras veces se quitan antes de empezar.
      const { data: antes } = await auth.mfa.listFactors()
      for (const f of antes?.all ?? []) if (f.status === 'unverified') await auth.mfa.unenroll({ factorId: f.id })
      const { data, error } = await auth.mfa.enroll({ factorType: 'totp', issuer: 'Agenda' })
      if (error) return setFallo(true)
      setAlta({ id: data.id, qr: data.totp.qr_code, secreto: data.totp.secret })
    })()
  }, [])
  if (fallo) return <Problema>No se ha podido preparar el código. Prueba dentro de un momento.</Problema>
  if (!alta) return <p className="m-0 text-texto-2">Preparando el código</p>
  return (
    <>
      <p className="m-0">Escanéalo con tu app de códigos, por ejemplo la de tu gestor de contraseñas.</p>
      <img src={alta.qr} alt="Código QR para la app de códigos" className="size-44 self-center rounded-xl bg-white p-2" />
      <details>
        <summary className="flex min-h-11 cursor-pointer items-center text-enlace underline underline-offset-4">No puedo escanearlo</summary>
        <p className="m-0">Copia esta clave en la app:<br /><code className="font-sans font-medium break-all select-all">{alta.secreto}</code></p>
      </details>
      <Codigo boton="Activar" alEnviar={async (code) => {
        const { error } = await auth.mfa.challengeAndVerify({ factorId: alta.id, code })
        if (error) return problema(error)
        await auth.refreshSession()
        alTerminar?.()
        return ''
      }} />
    </>
  )
}
