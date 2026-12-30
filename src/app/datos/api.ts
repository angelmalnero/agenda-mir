import { auth } from './auth'

export class ErrorApi extends Error {
  constructor(readonly estado: number, readonly codigo: string) { super(codigo) }
}

export async function api<T>(ruta: string, metodo = 'GET', cuerpo?: unknown): Promise<T> {
  const { data } = await auth.getSession()
  if (!data.session) throw localStorage.getItem('sesion') ? new ErrorApi(0, 'sin_conexion') : new ErrorApi(401, 'sin_sesion')
  let r: Response
  try {
    r = await fetch(`/api${ruta}`, {
      method: metodo,
      headers: { Authorization: `Bearer ${data.session.access_token}`, ...(cuerpo === undefined ? {} : { 'Content-Type': 'application/json' }) },
      ...(cuerpo === undefined ? {} : { body: JSON.stringify(cuerpo) }),
    })
  } catch {
    throw new ErrorApi(0, 'sin_conexion')
  }
  if (!r.ok) throw new ErrorApi(r.status, ((await r.json().catch(() => ({}))) as { error?: string }).error ?? 'fallo')
  return (r.status === 204 ? undefined : await r.json()) as T
}

export function mensajeDe(e: unknown): string {
  const c = e instanceof ErrorApi ? e.codigo : ''
  if (c === 'sin_conexion') return 'No hay conexión. Inténtalo cuando vuelva la red.'
  if (c === 'demasiadas_peticiones') return 'Demasiados intentos seguidos. Espera un minuto.'
  if (c === 'email_repetido') return 'Ya hay una cuenta con ese email.'
  return 'No se ha podido guardar. Prueba otra vez.'
}
