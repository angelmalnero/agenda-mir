import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { borrar, poner, type Cambio, type Respuesta } from '../../src/compartido/cambios'
import { envio as esquema } from '../../src/compartido/esquemas'
import type { Evento, Inicio } from '../../src/compartido/valores'
import { CATEGORIAS_INICIALES } from '../../src/compartido/valores'
import { ev } from '../unidad/agenda.test'
import { abrir, como, type Bd, type Quien } from './bd'

let bd: Bd
const ana = randomUUID(), bea = randomUUID()
const A: Quien = { sub: ana, rol: 'usuaria' }, B: Quien = { sub: bea, rol: 'usuaria' }
beforeAll(async () => {
  bd = await abrir()
  for (const id of [ana, bea]) await bd.filas(`insert into auth.users (id, email, encrypted_password, raw_app_meta_data) values ($1, $2, 'x', '{"rol":"usuaria"}')`, [id, `${id}@prueba.test`])
}, 60_000)
afterAll(async () => { await bd.filas(`delete from auth.users where id in ($1, $2)`, [ana, bea]); await bd.cerrar() })

type F = Bd['filas']
const guardar = async (f: F, cambios: Cambio[], id: string = randomUUID()) => {
  esquema.parse({ id, cambios })
  return (await f<{ r: Respuesta }>(`select public.guardar_cambios($1, $2::text::jsonb) r`, [id, JSON.stringify(cambios)]))[0]!.r
}
const inicio = async (f: F, desde = '2027-01-01', hasta = '2027-01-31') => (await f<{ r: Inicio }>(`select public.leer_inicio($1, $2) r`, [desde, hasta]))[0]!.r
const e = () => ev('Clase', 'clase', '2027-01-13', '16:00', 60, { lugar: 'Aula 2', excepciones: ['2027-01-20'], regla: 'FREQ=WEEKLY;BYDAY=WE' })

describe('guardar y leer', () => {
  it('lo guardado vuelve igual', async () => {
    const uno = e()
    const r = await como(bd, A, async (f) => { await guardar(f, [poner('eventos', uno)]); return inicio(f) })
    expect({ ...r.eventos[0], inicio: new Date(r.eventos[0]!.inicio).toISOString() }).toEqual({ ...uno, version: 1 })
    expect(r.ajustes).toBeNull()
  })
  it('todas las tablas, ajustes incluidos, en un solo envío', async () => {
    const id = randomUUID()
    const r = await como(bd, A, async (f) => {
      await guardar(f, [
        poner('categorias', { ...CATEGORIAS_INICIALES[0]!, nombre: 'Planes' }),
        poner('prioridades', { id, version: 0, fecha: '2027-01-13', texto: 'Repasar', hecha: false, orden: 0 }),
        poner('plantillas', { id, version: 0, nombre: 'Semana', bloques: [{ dia: 1, inicio: '08:00', minutos: 60, titulo: 'P', categoria: 'practicas', lugar: null }] }),
        poner('pausas', { id, version: 0, nombre: 'Navidad', desde: '2027-01-01', hasta: '2027-01-06', categorias: ['practicas'] }),
        { tabla: 'ajustes', tipo: 'poner', datos: { dormir: '00:30', dias_libres: [6, 7] } },
        { tabla: 'ajustes', tipo: 'poner', datos: { margen: 5 } },
      ])
      return inicio(f)
    })
    expect(r.ajustes).toMatchObject({ dormir: '00:30:00', dias_libres: [6, 7], margen: 5, tema: 'quirofano' })
    expect([r.categorias[0]!.nombre, r.prioridades[0]!.texto, r.plantillas[0]!.bloques.length, r.pausas[0]!.categorias]).toEqual(['Planes', 'Repasar', 1, ['practicas']])
  })
  it('solo trae lo que toca el intervalo', async () => {
    const con = (t: string, fecha: string, v: Partial<Evento> = {}) => poner('eventos', ev(t, 'otro', fecha, '10:00', 60, v))
    const r = await como(bd, A, async (f) => {
      await guardar(f, [con('viejo', '2026-10-01'), con('dentro', '2027-01-31'), con('después', '2027-02-01'),
        con('serie viva', '2026-01-01', { regla: 'FREQ=DAILY' }), con('serie acabada', '2026-01-01', { regla: 'FREQ=DAILY', hasta: '2026-06-01' })])
      return inicio(f)
    })
    expect(r.eventos.map((x) => x.titulo)).toEqual(['serie viva', 'dentro'])
  })
})

describe('sincronizar', () => {
  it('repetir un envío no duplica ni cambia nada', async () => {
    const id = randomUUID(), uno = e()
    const [r, i] = await como(bd, A, async (f) => {
      const c = [poner('eventos', uno), poner('eventos', { ...uno, version: 1, titulo: 'Otra' })]
      await guardar(f, c, id)
      return [await guardar(f, c, id), await inicio(f)] as const
    })
    expect(r.choques).toEqual([])
    expect(r.filas.at(-1)!.fila).toMatchObject({ titulo: 'Otra', version: 2 })
    expect(i.eventos).toHaveLength(1)
  })
  it('si cambió en otro dispositivo, no guarda nada del envío y enseña lo actual', async () => {
    const uno = e(), otro = e()
    const [r, i] = await como(bd, A, async (f) => {
      await guardar(f, [poner('eventos', uno)])
      await guardar(f, [poner('eventos', { ...uno, version: 1, titulo: 'Desde el móvil' })])
      return [await guardar(f, [poner('eventos', otro), poner('eventos', { ...uno, version: 1, titulo: 'Desde el PC' })]), await inicio(f)] as const
    })
    expect(r.choques).toMatchObject([{ tabla: 'eventos', id: uno.id, fila: { titulo: 'Desde el móvil', version: 2 } }])
    expect(i.eventos.map((x) => x.titulo)).toEqual(['Desde el móvil'])
  })
  it('un envío con choque se puede volver a mandar, y borrar lo ya borrado no choca', async () => {
    const uno = e(), id = randomUUID()
    const r = await como(bd, A, async (f) => {
      await guardar(f, [poner('eventos', uno)])
      const a = await guardar(f, [borrar('eventos', { id: uno.id, version: 9 })], id)
      const b = await guardar(f, [borrar('eventos', { id: uno.id, version: 1 })], id)
      const c = await guardar(f, [borrar('eventos', { id: uno.id, version: 1 })])
      const d = await guardar(f, [poner('eventos', { ...uno, version: 1 })])
      return [a, b, c, d]
    })
    expect(r.map((x) => x.choques.length)).toEqual([1, 0, 0, 1])
    expect(r[3]!.choques[0]!.fila).toBeNull()
  })
  it('borrar una serie se lleva sus veces sueltas', async () => {
    const s = e(), suelta = ev('Suelta', 'clase', '2027-01-20', '9:00', 60, { serie_id: s.id, fecha_original: '2027-01-20' })
    const i = await como(bd, A, async (f) => { await guardar(f, [poner('eventos', suelta), poner('eventos', s)]); await guardar(f, [borrar('eventos', { id: s.id, version: 1 })]); return inicio(f) })
    expect(i.eventos).toEqual([])
  })
})

describe('entre cuentas', () => {
  it('con las funciones tampoco se ve ni se toca lo de otra', async () => {
    const suyo = e()
    await bd.filas(`insert into public.eventos (user_id, id, titulo, categoria, inicio, minutos) values ($1, $2, 'De Bea', 'otro', '2027-01-13T10:00Z', 60)`, [bea, suyo.id])
    const [i, r] = await como(bd, A, async (f) => [await inicio(f), await guardar(f, [poner('eventos', { ...suyo, version: 1 })])] as const)
    expect(i.eventos).toEqual([])
    expect(r.choques[0]!.fila).toBeNull() // No revela que existe.
    // El mismo id en su propia agenda no choca con el de otra persona.
    expect((await como(bd, A, (f) => guardar(f, [poner('eventos', suyo)]))).choques).toEqual([])
    expect((await como(bd, B, (f) => inicio(f))).eventos.map((x) => x.titulo)).toEqual(['De Bea'])
  })
  it('ni admin ni una sesión a medias pueden usarlas', async () => {
    for (const q of [{ sub: ana, rol: 'admin', aal: 'aal2' }, { ...A, temporal: true }, { ...A, factor: true }]) {
      expect((await como(bd, q, (f) => inicio(f))).eventos).toEqual([])
      await expect(como(bd, q, (f) => guardar(f, [poner('eventos', e())]))).rejects.toThrow(/row-level security/)
    }
    await expect(como(bd, {}, (f) => inicio(f))).rejects.toThrow(/permission denied/)
  })
})

it('la API rechaza datos raros', () => {
  const mal = (v: object) => esquema.safeParse({ id: randomUUID(), cambios: [{ tabla: 'eventos', tipo: 'poner', datos: { ...e(), ...v } }] }).success
  expect(mal({})).toBe(true)
  for (const v of [{ regla: 'FREQ=SECONDLY' }, { regla: 'FREQ=DAILY;COUNT=99999999' }, { minutos: 0 }, { user_id: bea }, { zona: 'UTC' }, { titulo: ' ' }, { inicio: 'mañana' }, { esfuerzo: 6 }]) expect(mal(v), JSON.stringify(v)).toBe(false)
  expect(esquema.safeParse({ id: randomUUID(), cambios: [{ tabla: 'registro_admin', tipo: 'borrar', id: 'x', version: 1 }] }).success).toBe(false)
})
