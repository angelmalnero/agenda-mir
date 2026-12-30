import { Hono } from 'hono'
import { routePath } from 'hono/route'
import { bodyLimit } from 'hono/body-limit'
import { admin } from './admin'
import { ErrorBd } from './bd'
import type { Entorno } from './entorno'
import { copia } from './copia'
import { usuaria } from './usuaria'

const app = new Hono<Entorno>()

app.use('/api/*', async (c, next) => {
  const t = performance.now()
  await next()
  c.header('Server-Timing', `total;dur=${Math.round(performance.now() - t)}`)
  c.header('Cache-Control', 'no-store')
  c.header('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'")
  c.header('Strict-Transport-Security', 'max-age=31536000; includeSubDomains')
  c.header('X-Content-Type-Options', 'nosniff')
  c.header('Referrer-Policy', 'no-referrer')
})
// Sin cabeceras CORS: ningún otro origen puede leer la API. La sesión va en Authorization, no en cookies.
const limite = (maxSize: number) => bodyLimit({ maxSize, onError: (c) => c.json({ error: 'demasiado_grande' }, 413) })
const normal = limite(256 * 1024), entero = limite(8 * 1024 * 1024)
// Solo restaurar todos sus datos de una vez puede ocupar más.
app.use('/api/*', (c, next) => (c.req.path === '/api/datos' ? entero : normal)(c, next))

app.route('/api/admin', admin)
app.route('/api/copia', copia)
app.route('/api', usuaria)
app.all('/api/*', (c) => c.json({ error: 'no_existe' }, 404))
app.notFound((c) => c.json({ error: 'no_existe' }, 404))

app.onError((e, c) => {
  // Solo la ruta y un código: ni cuerpos, ni tokens, ni mensajes de la base de datos.
  const codigo = e instanceof ErrorBd ? e.codigo : e.name
  console.error(JSON.stringify({ metodo: c.req.method, ruta: routePath(c), codigo }))
  // Datos que la base no admite: repetirlo no sirve de nada, y el dispositivo tiene que saberlo.
  if (e instanceof ErrorBd && /^(22|23)/.test(e.codigo)) return c.json({ error: 'no_valido' }, 422)
  return c.json({ error: 'fallo' }, 500)
})

export default app
