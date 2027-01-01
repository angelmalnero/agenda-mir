import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import type { Respuesta } from '../compartido/cambios'
import { archivoDatos, envio, idCuenta, intervalo } from '../compartido/esquemas'
import { AJUSTES_INICIALES, CATEGORIAS_INICIALES, PERFIL_INICIAL, type Ajustes, type Categoria, type Evento, type Inicio, type Perfil } from '../compartido/valores'
import { bdDe, sinError } from './bd'
import type { Entorno } from './entorno'
import { conSesion } from './sesion'

const corta = (h: string) => h.slice(0, 5)
const sinSegundos = (a: Ajustes): Ajustes => ({ ...a, guardia_desde: corta(a.guardia_desde), guardia_hasta: corta(a.guardia_hasta), dormir: corta(a.dormir), despertar: corta(a.despertar) })
/** Las de serie, con lo que ella haya cambiado, y las suyas. */
const conIniciales = (suyas: Categoria[]): Categoria[] =>
  [...CATEGORIAS_INICIALES.filter((c) => !suyas.some((s) => s.id === c.id)), ...suyas].sort((a, b) => a.orden - b.orden)

type Crudo = Omit<Inicio, 'desde' | 'hasta' | 'perfil' | 'ajustes'> & { perfil: Perfil | null; ajustes: Ajustes | null }

export const usuaria = new Hono<Entorno>()
  .use(conSesion('usuaria'))
  .get('/inicio', zValidator('query', intervalo), async (c) => {
    const v = c.req.valid('query')
    const r = sinError(await bdDe(c.env, c.get('sesion').token).rpc('leer_inicio', v)) as Crudo
    return c.json<Inicio>({
      ...r, ...v,
      perfil: r.perfil ?? PERFIL_INICIAL,
      ajustes: r.ajustes ? sinSegundos(r.ajustes) : AJUSTES_INICIALES,
      categorias: conIniciales(r.categorias),
    })
  })
  .get('/eventos', zValidator('query', intervalo), async (c) =>
    c.json(sinError(await bdDe(c.env, c.get('sesion').token).rpc('leer_eventos', c.req.valid('query'))) as Evento[]))
  .post('/cambios', zValidator('json', envio), async (c) => {
    const { id, cambios } = c.req.valid('json')
    const r = sinError(await bdDe(c.env, c.get('sesion').token).rpc('guardar_cambios', { envio: id, cambios })) as Respuesta
    return c.json(r, r.choques.length ? 409 : 200)
  })
  .post('/mensajes/:id/abrir', zValidator('param', idCuenta), async (c) => {
    // La fecha la pone la base de datos, y solo si ya le ha llegado.
    const r = sinError(await bdDe(c.env, c.get('sesion').token).from('mensajes').update({ abierto_en: new Date().toISOString() }).eq('id', c.req.valid('param').id).select('id')) as unknown[]
    return r.length ? c.body(null, 204) : c.json({ error: 'no_existe' }, 404)
  })
  .get('/datos', async (c) => {
    const { perfil, ajustes, ...r } = sinError(await bdDe(c.env, c.get('sesion').token).rpc('exportar_datos')) as Crudo
    return c.json({ app: 'agenda-mir', formato: 1, creado: new Date().toISOString(), datos: { ...r, perfiles: perfil ?? PERFIL_INICIAL, ajustes: ajustes ? sinSegundos(ajustes) : AJUSTES_INICIALES } })
  })
  .put('/datos', zValidator('json', archivoDatos), async (c) => {
    sinError(await bdDe(c.env, c.get('sesion').token).rpc('sustituir_datos', { datos: c.req.valid('json').datos }))
    return c.body(null, 204)
  })
  .delete('/datos', async (c) => {
    sinError(await bdDe(c.env, c.get('sesion').token).rpc('sustituir_datos', { datos: {} }))
    return c.body(null, 204)
  })
