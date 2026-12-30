import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { cambioAjustes, cambioPerfil } from '../compartido/esquemas'
import { AJUSTES_INICIALES, PERFIL_INICIAL, type Ajustes, type Inicio, type Perfil } from '../compartido/valores'
import { bdDe, sinError } from './bd'
import type { Entorno } from './entorno'
import { conSesion } from './sesion'

const COLS_PERFIL = 'apodo,etapa,tour_visto_en'
const COLS_AJUSTES = 'tema,guardia_desde,guardia_hasta,tamano_texto,mostrar_fonen'
const sinSegundos = (a: Ajustes): Ajustes => ({ ...a, guardia_desde: a.guardia_desde.slice(0, 5), guardia_hasta: a.guardia_hasta.slice(0, 5) })

export const usuaria = new Hono<Entorno>()
  .use(conSesion('usuaria'))
  .get('/inicio', async (c) => {
    const s = c.get('sesion')
    const bd = bdDe(c.env, s.token)
    const [p, a] = await Promise.all([
      bd.from('perfiles').select(COLS_PERFIL).eq('user_id', s.id).maybeSingle<Perfil>(),
      bd.from('ajustes').select(COLS_AJUSTES).eq('user_id', s.id).maybeSingle<Ajustes>(),
    ])
    const ajustes = sinError(a)
    return c.json<Inicio>({ perfil: sinError(p) ?? PERFIL_INICIAL, ajustes: ajustes ? sinSegundos(ajustes) : AJUSTES_INICIALES })
  })
  .patch('/ajustes', zValidator('json', cambioAjustes), async (c) => {
    const s = c.get('sesion')
    const r = await bdDe(c.env, s.token).from('ajustes').upsert({ user_id: s.id, ...c.req.valid('json') }).select(COLS_AJUSTES).single<Ajustes>()
    return c.json(sinSegundos(sinError(r) as Ajustes))
  })
  .patch('/perfil', zValidator('json', cambioPerfil), async (c) => {
    const s = c.get('sesion')
    const r = await bdDe(c.env, s.token).from('perfiles').upsert({ user_id: s.id, ...c.req.valid('json') }).select(COLS_PERFIL).single<Perfil>()
    return c.json(sinError(r))
  })
