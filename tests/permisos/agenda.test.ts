import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { aplicar, borrar, poner, type Cambio, type Respuesta } from '../../src/compartido/cambios'
import { archivoDatos, envio as esquema } from '../../src/compartido/esquemas'
import { empezar, minutosDeSesion, pausar } from '../../src/compartido/concentracion'
import type { Evento, Inicio, Sesion } from '../../src/compartido/valores'
import { CATEGORIAS_INICIALES } from '../../src/compartido/valores'
import { datos, ev } from '../unidad/agenda.test'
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

describe('concentración', () => {
  const s = (v: Partial<Sesion> = {}): Sesion => ({ ...empezar({ titulo: 'Soplos', categoria: 'estudio', asignatura: 'Cardiología', evento_id: null }, '50-10', Date.parse('2027-01-13T15:00:00Z')), ...v })
  it('sesiones, notas y perfil vuelven igual', async () => {
    const uno = s(), nota = { id: randomUUID(), version: 0, texto: 'Pedir cita', hecho: false, fecha: '2027-01-13' }
    const r = await como(bd, A, async (f) => {
      await guardar(f, [poner('sesiones', uno), poner('apuntes', nota), { tabla: 'perfiles', tipo: 'poner', datos: { apodo: 'Clara', examen: '2028-01-22', consejos: ['agenda'] } }, { tabla: 'ajustes', tipo: 'poner', datos: { ritmo: '45-15' } }])
      return inicio(f)
    })
    expect(r.sesiones[0]).toMatchObject({ id: uno.id, tramos: uno.tramos, acabada: false, version: 1 })
    expect(r.apuntes).toEqual([{ ...nota, version: 1 }])
    expect(r.perfil).toMatchObject({ apodo: 'Clara', etapa: 'sexto', examen: '2028-01-22', consejos: ['agenda'], tour_visto_en: null })
    expect(r.ajustes.ritmo).toBe('45-15')
  })
  it('al empezar una en otro dispositivo, la anterior acaba en ese momento, como en el cálculo local', async () => {
    const a = s(), b = s({ id: randomUUID(), empezada: '2027-01-13T15:20:00.000Z' })
    const r = await como(bd, A, async (f) => { await guardar(f, [poner('sesiones', a)]); await guardar(f, [poner('sesiones', b)]); return inicio(f) })
    const de = (id: string) => r.sesiones.find((x) => x.id === id)!
    expect(de(b.id).acabada).toBe(false)
    expect(de(a.id)).toMatchObject({ acabada: true, version: 2 })
    expect(minutosDeSesion(de(a.id), Date.parse('2027-01-14T00:00:00Z'))).toBe(20)
    const local = aplicar(datos([]), [poner('sesiones', a), poner('sesiones', b)]).sesiones.find((x) => x.id === a.id)!
    expect(de(a.id).tramos).toEqual(local.tramos)
  })
  it('una pausada conserva su final', async () => {
    const a = pausar(s(), Date.parse('2027-01-13T15:07:00Z')), b = s({ id: randomUUID(), empezada: '2027-01-13T16:00:00.000Z' })
    const r = await como(bd, A, async (f) => { await guardar(f, [poner('sesiones', a), poner('sesiones', b)]); return inicio(f) })
    expect(minutosDeSesion(r.sesiones.find((x) => x.id === a.id)!, Date.now())).toBe(7)
  })
  it('nadie ve ni toca las de otra persona', async () => {
    const id = randomUUID()
    await bd.filas(`insert into public.sesiones (user_id, id, titulo, categoria, empezada, tramos) values ($1, $2, 'x', 'estudio', now(), '[{}]')`, [ana, id])
    await bd.filas(`insert into public.apuntes (user_id, id, texto, fecha) values ($1, $2, 'x', '2027-01-13')`, [ana, id])
    for (const t of ['sesiones', 'apuntes']) {
      expect(await como(bd, B, (f) => f(`select 1 from public.${t}`))).toEqual([])
      expect(await como(bd, B, (f) => f(`delete from public.${t} returning 1`))).toEqual([])
      await expect(como(bd, B, (f) => f(`update public.${t} set user_id = $1 where true returning 1`, [bea]))).resolves.toEqual([])
      await expect(como(bd, { bd: 'anon' }, (f) => f(`select 1 from public.${t}`))).rejects.toThrow()
      await bd.filas(`delete from public.${t}`)
    }
  })
})

describe('sus datos', () => {
  const llenar = async (f: F) => {
    const uno = e()
    await guardar(f, [poner('eventos', uno), poner('eventos', { ...ev('Suelta', 'clase', '2027-01-20', '17:00', 60), serie_id: uno.id, fecha_original: '2027-01-20' }), poner('categorias', { ...CATEGORIAS_INICIALES[0]!, nombre: 'Planes' }),
      poner('apuntes', { id: randomUUID(), version: 0, texto: 'Mirar dosis', hecho: true, fecha: '2020-01-01' }), { tabla: 'ajustes', tipo: 'poner', datos: { margen: 5, dormir: '00:30' } }, { tabla: 'perfiles', tipo: 'poner', datos: { apodo: 'Clara', consejos: ['agenda'] } }])
  }
  const exportar = async (f: F) => {
    const { perfil, ajustes, ...r } = (await f<{ r: Inicio }>('select public.exportar_datos() r'))[0]!.r
    const corta = (h: string) => h.slice(0, 5)
    return archivoDatos.parse({ app: 'agenda-mir', formato: 1, creado: '2027-01-13T10:00:00Z', datos: { ...r, perfiles: perfil, ajustes: { ...ajustes, dormir: corta(ajustes.dormir), despertar: corta(ajustes.despertar), guardia_desde: corta(ajustes.guardia_desde), guardia_hasta: corta(ajustes.guardia_hasta) } } }).datos
  }
  const sustituir = (f: F, d: unknown) => f('select public.sustituir_datos($1::text::jsonb)', [JSON.stringify(d)])
  it('lo exportado, restaurado después de borrar todo, queda igual', async () => {
    const [antes, vacio, despues] = await como(bd, A, async (f) => {
      await llenar(f)
      const a = await exportar(f)
      await sustituir(f, {})
      const v = await inicio(f)
      await sustituir(f, a)
      return [a, v, await exportar(f)] as const
    })
    expect([antes.eventos.length, antes.apuntes.length, antes.perfiles.apodo, antes.ajustes.margen]).toEqual([2, 1, 'Clara', 5])
    expect(vacio).toMatchObject({ perfil: null, ajustes: null, eventos: [], categorias: [], apuntes: [] })
    expect(despues).toEqual(antes)
  })
  it('no toca ni enseña lo de otra persona, y sin permiso no hace nada', async () => {
    await bd.filas(`insert into public.apuntes (user_id, id, texto, fecha) values ($1, gen_random_uuid(), 'De Bea', '2027-01-01')`, [bea])
    const suyo = await como(bd, A, async (f) => { await sustituir(f, { apuntes: [{ id: randomUUID(), user_id: bea, texto: 'Mío', hecho: false, fecha: '2027-01-01' }] }); return (await f<{ r: Inicio }>('select public.exportar_datos() r'))[0]!.r.apuntes })
    expect(suyo.map((a) => a.texto)).toEqual(['Mío'])
    expect(await bd.filas(`select texto from public.apuntes where user_id = $1`, [bea])).toEqual([{ texto: 'De Bea' }])
    await bd.filas(`delete from public.apuntes`)
    for (const q of [{ ...A, temporal: true }, { ...A, factor: true }, { sub: ana, rol: 'admin', aal: 'aal2' }]) await expect(como(bd, q, (f) => sustituir(f, {}))).rejects.toThrow(/sin permiso/)
    await expect(como(bd, {}, (f) => sustituir(f, {}))).rejects.toThrow(/permission denied/)
  })
  it('un archivo con algo que no vale no borra nada', async () => {
    const quedan = await como(bd, A, async (f) => {
      await llenar(f)
      await f('savepoint s')
      await expect(sustituir(f, { eventos: [{ id: randomUUID(), titulo: null }] })).rejects.toThrow()
      await f('rollback to savepoint s')
      return (await inicio(f)).eventos.length
    })
    expect(quedan).toBe(2)
  })
})

describe('copias', () => {
  const clave = 'c'.repeat(43)
  const con = (f: F, k: string) => f(`select set_config('request.headers', $1, true)`, [JSON.stringify({ 'x-copia': k })])
  beforeAll(async () => { await bd.filas(`insert into privado.clave_copia (resumen) values (encode(sha256(convert_to($1, 'UTF8')), 'hex')) on conflict (unica) do update set resumen = excluded.resumen`, [clave]) })
  it('solo quien tiene la clave puede avisar, y solo del tamaño', async () => {
    await como(bd, { bd: 'anon' }, async (f) => { await con(f, clave); await f(`insert into public.copias (bytes) values (1000)`) })
    for (const k of ['', 'otra', clave + 'x']) await expect(como(bd, { bd: 'anon' }, async (f) => { await con(f, k); await f(`insert into public.copias (bytes) values (1000)`) }), k).rejects.toThrow(/row-level security/)
    await expect(como(bd, { bd: 'anon' }, (f) => f(`insert into public.copias (bytes) values (1000)`))).rejects.toThrow(/row-level security/)
    await expect(como(bd, { bd: 'anon' }, async (f) => { await con(f, clave); await f(`insert into public.copias (bytes, creado_en) values (1000, '2020-01-01')`) })).rejects.toThrow(/permission denied/)
    await expect(como(bd, { bd: 'anon' }, (f) => f(`select * from public.copias`))).rejects.toThrow(/permission denied/)
  })
  it('la fecha solo la ve administración', async () => {
    await bd.filas(`insert into public.copias (bytes) values (5)`)
    expect(await como(bd, A, (f) => f(`select * from public.copias`))).toEqual([])
    expect(await como(bd, { sub: bea, rol: 'admin', aal: 'aal2' }, (f) => f(`select bytes from public.copias`))).toHaveLength(1)
    await expect(como(bd, A, (f) => f(`insert into public.copias (bytes) values (1)`))).rejects.toThrow(/permission denied/)
    await bd.filas(`delete from public.copias`)
  })
  it('el rol de copias lee todo y no cambia nada', async () => {
    const [r] = await bd.filas<{ l: boolean; e: boolean; entra: boolean; salta: boolean }>(`select has_table_privilege('copias', 'public.eventos', 'select') l, has_table_privilege('copias', 'public.eventos', 'insert') or has_table_privilege('copias', 'auth.users', 'update') e, rolcanlogin entra, rolbypassrls salta from pg_roles where rolname = 'copias'`)
    expect(r).toEqual({ l: true, e: false, entra: false, salta: true })
  })
})
