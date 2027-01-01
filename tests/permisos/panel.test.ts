import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { borrar, poner, type Cambio, type Respuesta } from '../../src/compartido/cambios'
import { archivoDatos, envio as esquema, nuevoMensaje } from '../../src/compartido/esquemas'
import { SIN_VIDA, type Inicio, type Mensaje } from '../../src/compartido/valores'
import { hoyEn, sumarDias } from '../../src/compartido/tiempo'
import { abrir, como, type Bd, type Quien } from './bd'

let bd: Bd
const ana = randomUUID(), bea = randomUUID(), jefe = randomUUID()
const A: Quien = { sub: ana, rol: 'usuaria' }
beforeAll(async () => {
  bd = await abrir()
  for (const [id, rol] of [[ana, 'usuaria'], [bea, 'usuaria'], [jefe, 'admin']] as const) await bd.filas(`insert into auth.users (id, email, encrypted_password, raw_app_meta_data) values ($1, $2, 'x', $3::text::jsonb)`, [id, `${id}@prueba.test`, JSON.stringify({ rol })])
}, 60_000)
afterAll(async () => { await bd.filas(`delete from auth.users where id in ($1, $2, $3)`, [ana, bea, jefe]); await bd.cerrar() })

type F = Bd['filas']
/** Cambia de persona dentro de la misma transacción. */
const ser = async (f: F, sub: string, rol: string, mas: Record<string, unknown> = {}, aal = 'aal2') => {
  await f('reset role')
  await f(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub, role: 'authenticated', aal, app_metadata: { rol, ...mas } })])
  await f('set local role authenticated')
}
const guardar = async (f: F, cambios: Cambio[], id: string = randomUUID()) => {
  esquema.parse({ id, cambios })
  return (await f<{ r: Respuesta }>(`select public.guardar_cambios($1, $2::text::jsonb) r`, [id, JSON.stringify(cambios)]))[0]!.r
}
const inicio = async (f: F) => (await f<{ r: Inicio }>(`select public.leer_inicio('2027-01-01', '2027-01-31') r`))[0]!.r
const base = () => ({ id: randomUUID(), version: 0 })
const hoy = hoyEn(Date.now())

describe('listas, hábitos, ánimo y panel', () => {
  const TABLAS = Object.keys(SIN_VIDA) as (keyof typeof SIN_VIDA)[]
  const todo = () => ({
    pendientes: { ...base(), lista: 'compra' as const, texto: 'Leche', hecho: false, orden: 0 },
    habitos: { ...base(), nombre: 'Andar un rato', dias: [1, 3, 5], hechas: ['2027-01-13'], orden: 0 },
    animos: { ...base(), fecha: '2027-01-13', valor: 4 },
    hechos: { ...base(), evento_id: randomUUID(), fecha: '2027-01-13' },
  })
  it('vuelve igual, viaja en el archivo y nadie más lo ve', async () => {
    const t = todo()
    await como(bd, A, async (f) => {
      expect((await guardar(f, [...TABLAS.map((k) => poner(k, t[k] as never)),
        { tabla: 'ajustes', tipo: 'poner', datos: { panel_pc: [{ w: 'netas', t: 'M' }], densidad: 'compacta', frase: 'Poco a poco', ocultas: ['practicas'], foto: 'data:image/webp;base64,AAAA' } },
        { tabla: 'perfiles', tipo: 'poner', datos: { nota_rapida: 'Comprar el regalo' } }])).choques).toEqual([])
      const r = await inicio(f)
      for (const k of TABLAS) expect(r[k]).toEqual([{ ...t[k], version: 1 }])
      expect(r.ajustes).toMatchObject({ panel_pc: [{ w: 'netas', t: 'M' }], panel_movil: null, densidad: 'compacta', frase: 'Poco a poco', ocultas: ['practicas'] })
      const { perfil, ajustes, ...x } = (await f<{ r: Inicio }>(`select public.exportar_datos() r`))[0]!.r
      const corta = (h: string) => h.slice(0, 5)
      const archivo = archivoDatos.parse({ app: 'agenda-mir', formato: 1, creado: '2027-01-13T10:00:00Z', datos: { ...x, perfiles: perfil, ajustes: { ...ajustes, guardia_desde: corta(ajustes.guardia_desde), guardia_hasta: corta(ajustes.guardia_hasta), dormir: corta(ajustes.dormir), despertar: corta(ajustes.despertar) } } })
      await f(`select public.sustituir_datos('{}'::jsonb)`)
      for (const k of TABLAS) expect((await inicio(f))[k]).toEqual([])
      await f(`select public.sustituir_datos($1::text::jsonb)`, [JSON.stringify(archivo.datos)])
      const n = await inicio(f)
      for (const k of TABLAS) expect(n[k]).toEqual([{ ...t[k], version: 1 }])
      expect(n.perfil.nota_rapida).toBe('Comprar el regalo')
      // Volver al original deja el panel sin valor, no con un null escrito.
      await guardar(f, [{ tabla: 'ajustes', tipo: 'poner', datos: { panel_pc: null } }])
      expect(await f(`select panel_pc is null as sin from public.ajustes`)).toEqual([{ sin: true }])
      await guardar(f, TABLAS.map((k) => borrar(k, { id: t[k].id, version: 1 })))
      for (const k of TABLAS) expect((await inicio(f))[k]).toEqual([])
      await guardar(f, TABLAS.map((k) => poner(k, { ...t[k], id: randomUUID() } as never)))
      for (const [sub, rol] of [[bea, 'usuaria'], [jefe, 'admin']] as const) { await ser(f, sub, rol); for (const k of TABLAS) { expect(await f(`select * from public.${k}`)).toEqual([]); expect(await f(`delete from public.${k} returning id`)).toEqual([]) } }
    })
    for (const k of TABLAS) await expect(como(bd, { bd: 'anon' }, (f) => f(`select * from public.${k}`))).rejects.toThrow()
  })
  it('no admite dos veces el mismo widget ni una foto que no lo sea', async () => {
    const con = (datos: object) => () => esquema.parse({ id: randomUUID(), cambios: [{ tabla: 'ajustes', tipo: 'poner', datos }] })
    expect(con({ panel_movil: [{ w: 'nota', t: 'S' }, { w: 'nota', t: 'M' }] })).toThrow()
    expect(con({ foto: 'https://ejemplo.test/a.jpg' })).toThrow()
    await expect(como(bd, A, (f) => f(`insert into public.ajustes (foto) values ('javascript:1')`))).rejects.toThrow()
  })
})

describe('mensajes', () => {
  const escribir = async (f: F, v: Record<string, unknown>, para = ana) => {
    const m = { texto: 'Hola', cuando: 'dia', fecha: null, hora: null, vuelta: null, para, ...v }
    nuevoMensaje.parse(m)
    return (await f<{ id: string }>(`insert into public.mensajes (para, texto, cuando, fecha, hora, vuelta) values ($1, $2, $3, $4, $5, $6) returning id`, [m.para, m.texto, m.cuando, m.fecha, m.hora, m.vuelta]))[0]!.id
  }
  const recibidos = async (f: F) => (await inicio(f)).mensajes
  const mañana = { fecha: sumarDias(hoy, 1), hora: '08:00' }, ayer = { fecha: sumarDias(hoy, -1), hora: '08:00' }

  it('antes de su momento, su cuenta no puede saber que existe por ninguna vía', async () => {
    await como(bd, { sub: jefe, rol: 'admin', aal: 'aal2' }, async (f) => {
      const ids = [await escribir(f, mañana), await escribir(f, { cuando: 'examen', hora: '09:00' }), await escribir(f, { cuando: 'vuelta', vuelta: 1 }), await escribir(f, { cuando: 'simulacro' }), await escribir(f, { cuando: 'tfg' })]
      await ser(f, ana, 'usuaria')
      expect(await recibidos(f)).toEqual([])
      expect((await f<{ r: Inicio }>(`select public.exportar_datos() r`))[0]!.r.mensajes).toEqual([])
      expect(await f(`select * from public.mensajes`)).toEqual([])
      expect(await f(`select count(*)::int as n from public.mensajes`)).toEqual([{ n: 0 }])
      for (const id of ids) {
        expect(await f(`update public.mensajes set abierto_en = now() where id = $1 returning id`, [id])).toEqual([])
        expect(await f(`delete from public.mensajes where id = $1 returning id`, [id])).toEqual([])
      }
      expect(await f(`select * from public.registro_admin`)).toEqual([])
      // Borrar todos sus datos no los toca ni los descubre.
      await f(`select public.sustituir_datos('{}'::jsonb)`)
      await ser(f, jefe, 'admin')
      expect(await f(`select id from public.mensajes`)).toHaveLength(5)
    })
  })
  it('probar con el mismo id no lo delata: no puede escribir ninguno', async () => {
    for (const repetido of [true, false]) {
      const e = await como(bd, { sub: jefe, rol: 'admin', aal: 'aal2' }, async (f) => {
        const id = await escribir(f, mañana)
        await ser(f, ana, 'usuaria')
        return f(`insert into public.mensajes (id, para, texto, cuando) values ($1, $2, 'x', 'tfg')`, [repetido ? id : randomUUID(), ana]).then(() => 'entra', (x: Error) => x.message)
      })
      expect(e).toMatch(/row-level security/)
    }
  })
  it('cuando llega se ve, se abre una sola vez y ya no se puede cambiar', async () => {
    await como(bd, { sub: jefe, rol: 'admin', aal: 'aal2' }, async (f) => {
      const id = await escribir(f, { ...ayer, texto: 'Respira' })
      await ser(f, bea, 'usuaria')
      expect(await recibidos(f)).toEqual([])
      await ser(f, ana, 'usuaria')
      expect(await recibidos(f)).toEqual([{ id, texto: 'Respira', abierto_en: null }])
      // Sin abrir no va en el archivo, para no destriparlo.
      expect((await f<{ r: Inicio }>(`select public.exportar_datos() r`))[0]!.r.mensajes).toEqual([])
      expect(await f(`update public.mensajes set abierto_en = null, texto = 'otra cosa', para = $1 where id = $2 returning texto, para, abierto_en is not null as abierto`, [bea, id])).toEqual([{ texto: 'Respira', para: ana, abierto: true }])
      expect((await f<{ r: Inicio }>(`select public.exportar_datos() r`))[0]!.r.mensajes).toMatchObject([{ id, texto: 'Respira' }])
      await ser(f, jefe, 'admin')
      expect(await f(`update public.mensajes set texto = 'tarde' where id = $1 returning id`, [id])).toEqual([])
      expect(await f(`delete from public.mensajes where id = $1 returning id`, [id])).toEqual([])
      await ser(f, ana, 'usuaria')
      await f(`select public.sustituir_datos('{}'::jsonb)`)
      expect(await recibidos(f)).toEqual([])
    })
  })
  it('se mueve con la fecha del examen', async () => {
    await como(bd, { sub: jefe, rol: 'admin', aal: 'aal2' }, async (f) => {
      await escribir(f, { cuando: 'examen', hora: '00:00' })
      await ser(f, ana, 'usuaria')
      const examen = (d: string) => guardar(f, [{ tabla: 'perfiles', tipo: 'poner', datos: { examen: d } }])
      await examen(sumarDias(hoy, 1)); expect(await recibidos(f)).toHaveLength(0)
      await examen(hoy); expect(await recibidos(f)).toHaveLength(1)
      await examen(sumarDias(hoy, 300)); expect(await recibidos(f)).toHaveLength(0)
    })
  })
  it('llega al terminar la vuelta, el primer simulacro o el TFG', async () => {
    await como(bd, { sub: jefe, rol: 'admin', aal: 'aal2' }, async (f) => {
      for (const v of [{ cuando: 'vuelta', vuelta: 1, texto: 'v' }, { cuando: 'simulacro', texto: 's' }, { cuando: 'tfg', texto: 't' }]) await escribir(f, v)
      await ser(f, ana, 'usuaria')
      const textos = async () => (await recibidos(f)).map((m: Mensaje) => m.texto).sort()
      const a = { ...base(), nombre: 'Cardiología', peso: null, dificultad: null, orden: 0, repaso: null, repasos: 0 }, visto = { nombre: 'Soplos', vistas: { 1: '2027-01-10' } }
      await guardar(f, [poner('asignaturas', { ...a, temas: [visto, { nombre: 'Arritmias', vistas: { 2: '2027-01-10' } }] })])
      const h = { ...base(), nombre: 'Entrega', fecha: null, confirmada: true, hecho: false }
      await guardar(f, [poner('hitos', h)])
      expect(await textos()).toEqual([])
      await guardar(f, [poner('asignaturas', { ...a, version: 1, temas: [visto] })])
      expect(await textos()).toEqual(['v'])
      await guardar(f, [poner('hitos', { ...h, version: 1, hecho: true }), poner('simulacros', { ...base(), evento_id: null, titulo: 'Mini', fecha: '2027-01-09', preguntas: 100, aciertos: 50, fallos: 20, percentil: null, puesto: null, participantes: null, por_asignatura: {}, cerrado: true })])
      expect(await textos()).toEqual(['s', 't', 'v'])
    })
  })
  it('solo escribe administración, con segundo factor', async () => {
    const q = `insert into public.mensajes (para, texto, cuando) values ('${ana}', 'x', 'tfg')`
    for (const x of [{ sub: bea, rol: 'usuaria', aal: 'aal2' }, { sub: jefe, rol: 'admin', aal: 'aal1' }, { bd: 'anon' }]) await expect(como(bd, x, (f) => f(q))).rejects.toThrow()
    await como(bd, { sub: jefe, rol: 'admin', aal: 'aal2' }, async (f) => {
      const id = await escribir(f, mañana)
      expect(await f(`update public.mensajes set texto = 'mejor así', para = $1, abierto_en = now() where id = $2 returning texto, para, abierto_en`, [bea, id])).toEqual([{ texto: 'mejor así', para: ana, abierto_en: null }])
      expect(await f(`delete from public.mensajes where id = $1 returning id`, [id])).toEqual([{ id }])
    })
  })
  it('la validación pide lo que hace falta en cada caso', () => {
    const m = { para: ana, texto: 'x', cuando: 'dia', fecha: null, hora: null, vuelta: null }
    for (const v of [{}, { fecha: '2027-01-01' }, { cuando: 'vuelta' }, { cuando: 'tfg', hora: '09:00' }, { cuando: 'examen', fecha: '2027-01-01', hora: '09:00' }]) expect(nuevoMensaje.safeParse({ ...m, ...v }).success).toBe(false)
  })
})
