import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import type { Respuesta } from '../compartido/cambios'
import { cambioPerfil, envio, intervalo } from '../compartido/esquemas'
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
  .patch('/perfil', zValidator('json', cambioPerfil), async (c) => {
    const s = c.get('sesion')
    const r = await bdDe(c.env, s.token).from('perfiles').upsert({ user_id: s.id, ...c.req.valid('json') }).select('apodo,etapa,tour_visto_en').single<Perfil>()
    return c.json(sinError(r))
  })
