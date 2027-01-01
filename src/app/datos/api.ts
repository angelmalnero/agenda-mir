import { auth } from './auth'

export class ErrorApi extends Error {
  constructor(readonly estado: number, readonly codigo: string, readonly cuerpo?: unknown) { super(codigo) }
}

export async function api<T>(ruta: string, metodo = 'GET', cuerpo?: unknown): Promise<T> {
  const { data } = await auth.getSession()
  if (!data.session) throw localStorage.getItem('sesion') ? new ErrorApi(0, 'sin_conexion') : new ErrorApi(401, 'sin_sesion')
  let r: Response
  try {
    r = await fetch(`/api${ruta}`, {
      method: metodo,
      signal: AbortSignal.timeout(20_000),
      headers: { Authorization: `Bearer ${data.session.access_token}`, ...(cuerpo === undefined ? {} : { 'Content-Type': 'application/json' }) },
      ...(cuerpo === undefined ? {} : { body: JSON.stringify(cuerpo) }),
    })
  } catch {
    throw new ErrorApi(0, 'sin_conexion')
  }
  if (!r.ok) {
    const c = (await r.json().catch(() => ({}))) as { error?: string }
    throw new ErrorApi(r.status, c.error ?? 'fallo', c)
  }
  return (r.status === 204 ? undefined : await r.json()) as T
}

export function mensajeDe(e: unknown): string {
  const c = e instanceof ErrorApi ? e.codigo : ''
  if (c === 'sin_conexion') return 'No hay conexión. Inténtalo cuando vuelva la red.'
  if (c === 'demasiadas_peticiones') return 'Demasiados intentos seguidos. Espera un minuto.'
  if (c === 'email_repetido') return 'Ya hay una cuenta con ese email.'
  if (c === 'ya_abierto') return 'Ya la ha abierto, así que no se puede cambiar.'
  return 'No se ha podido guardar. Prueba otra vez.'
}
