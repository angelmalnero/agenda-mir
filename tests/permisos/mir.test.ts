import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { borrar, poner, type Cambio, type Respuesta } from '../../src/compartido/cambios'
import { archivoDatos, envio as esquema } from '../../src/compartido/esquemas'
import { AJUSTES_INICIALES, PERFIL_INICIAL, SIN_MIR, SIN_VIDA, type Inicio } from '../../src/compartido/valores'
import { abrir, como, type Bd, type Quien } from './bd'

let bd: Bd
const ana = randomUUID(), bea = randomUUID(), jefe = randomUUID()
const A: Quien = { sub: ana, rol: 'usuaria' }, B: Quien = { sub: bea, rol: 'usuaria' }
const TABLAS = Object.keys(SIN_MIR) as (keyof typeof SIN_MIR)[]
beforeAll(async () => {
  bd = await abrir()
  for (const [id, rol] of [[ana, 'usuaria'], [bea, 'usuaria'], [jefe, 'admin']] as const) await bd.filas(`insert into auth.users (id, email, encrypted_password, raw_app_meta_data) values ($1, $2, 'x', $3::text::jsonb)`, [id, `${id}@prueba.test`, JSON.stringify({ rol })])
}, 60_000)
afterAll(async () => { await bd.filas(`delete from auth.users where id in ($1, $2, $3)`, [ana, bea, jefe]); await bd.cerrar() })

type F = Bd['filas']
const guardar = async (f: F, cambios: Cambio[], id: string = randomUUID()) => {
  esquema.parse({ id, cambios })
  return (await f<{ r: Respuesta }>(`select public.guardar_cambios($1, $2::text::jsonb) r`, [id, JSON.stringify(cambios)]))[0]!.r
}
const inicio = async (f: F) => (await f<{ r: Inicio }>(`select public.leer_inicio('2027-01-01', '2027-01-31') r`))[0]!.r
const base = () => ({ id: randomUUID(), version: 0 })
const todo = () => ({
  asignaturas: { ...base(), nombre: 'Cardiología', peso: 'alta', dificultad: 4, temas: [{ nombre: 'Soplos', vistas: { 1: '2027-01-10' } }, { nombre: 'Arritmias', vistas: {} }], orden: 1, repaso: '2027-01-14', repasos: 2 },
  vueltas: { ...base(), numero: 1, desde: '2026-10-01', hasta: null },
  tests: { ...base(), evento_id: null, sesion_id: null, asignatura: 'Cardiología', hecho_en: '2027-01-13T17:30:00+00:00', total: 40, aciertos: 29, fallos: 8, estado: 'hecho' },
  simulacros: { ...base(), evento_id: null, titulo: 'Minisimulacro', fecha: '2027-01-16', preguntas: 100, aciertos: 61, fallos: 27, percentil: 71.5, puesto: 812, participantes: 2800, por_asignatura: { Nefrología: 6 }, cerrado: true },
  errores: { ...base(), asignatura: 'Nefrología', concepto: 'Síndrome nefrótico', motivo: 'confundi', nota: null, veces: 3, simulacro_id: null, test_id: null, fecha: '2027-01-16', repaso: '2027-01-18', repasos: 0 },
  rotaciones: { ...base(), servicio: 'Medicina Interna', lugar: 'Planta 5', tutor: null, horario: null, desde: '2027-01-07', hasta: '2027-02-05' },
  hitos: { ...base(), nombre: 'Índice', fecha: '2027-01-15', confirmada: true, hecho: false },
  tareas: { ...base(), texto: 'Cerrar el índice', hecha: false, orden: 1 },
  notas: { ...base(), texto: 'Repasar la exploración', fecha: '2027-01-13' },
}) as const
const cambiosDe = (t: ReturnType<typeof todo>) => TABLAS.map((k) => poner(k, t[k] as never))

describe('MIR, prácticas y TFG', () => {
  it('todo lo guardado vuelve igual, se cambia y se borra', async () => {
    const t = todo()
    await como(bd, A, async (f) => {
      expect((await guardar(f, cambiosDe(t))).choques).toEqual([])
      const r = await inicio(f)
      for (const k of TABLAS) expect(r[k]).toEqual([{ ...t[k], version: 1 }])
      expect((await guardar(f, [poner('tareas', { ...t.tareas, version: 1, hecha: true })])).filas[0]!.fila).toMatchObject({ hecha: true, version: 2 })
      await guardar(f, TABLAS.map((k) => borrar(k, { id: t[k].id, version: k === 'tareas' ? 2 : 1 })))
      const n = await inicio(f)
      for (const k of TABLAS) expect(n[k]).toEqual([])
    })
  })
  it('nadie más lo ve ni lo toca: ni otra usuaria, ni administración, ni sin sesión', async () => {
    const t = todo()
    await como(bd, A, async (f) => {
      await guardar(f, cambiosDe(t))
      await f('reset role')
      for (const q of [{ sub: bea, rol: 'usuaria' }, { sub: jefe, rol: 'admin' }]) {
        await f(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: q.sub, role: 'authenticated', aal: 'aal2', app_metadata: { rol: q.rol } })])
        await f('set local role authenticated')
        for (const k of TABLAS) {
          expect(await f(`select * from public.${k}`)).toEqual([])
          expect(await f(`delete from public.${k} returning id`)).toEqual([])
        }
        await f('reset role')
      }
    })
    for (const k of TABLAS) await expect(como(bd, { bd: 'anon' }, (f) => f(`select * from public.${k}`))).rejects.toThrow()
  })
  it('no se puede escribir a nombre de otra persona', async () => {
    await expect(como(bd, B, (f) => f(`insert into public.notas (user_id, id, texto, fecha) values ($1, $2, 'x', '2027-01-01')`, [ana, randomUUID()]))).rejects.toThrow()
  })
  it('la base rechaza cuentas imposibles aunque se salte la API', async () => {
    const mal = [`insert into public.tests (id, hecho_en, total, aciertos, fallos, estado) values (gen_random_uuid(), now(), 40, 35, 6, 'hecho')`, `insert into public.simulacros (id, titulo, fecha, preguntas, puesto, participantes) values (gen_random_uuid(), 'x', '2027-01-01', 100, 900, 800)`,
      `insert into public.tests (id, hecho_en, total, estado) values (gen_random_uuid(), now(), 40, 'hecho')`]
    for (const q of mal) await expect(como(bd, A, (f) => f(q))).rejects.toThrow()
    const t = todo()
    expect(() => esquema.parse({ id: randomUUID(), cambios: [poner('tests', { ...t.tests, aciertos: 35, fallos: 6 })] })).toThrow()
    expect(() => esquema.parse({ id: randomUUID(), cambios: [poner('simulacros', { ...t.simulacros, puesto: 3000 })] })).toThrow()
  })
  it('apuntar el mismo test desde dos dispositivos no lo duplica', async () => {
    const t = todo().tests
    await como(bd, A, async (f) => {
      await guardar(f, [poner('tests', t)])
      expect((await guardar(f, [poner('tests', { ...t, aciertos: 30 })])).choques).toHaveLength(1)
      expect((await inicio(f)).tests).toHaveLength(1)
    })
  })
  it('exportar, borrar y recuperar, también con un archivo de antes de esta fase', async () => {
    const t = todo()
    await como(bd, A, async (f) => {
      await guardar(f, [...cambiosDe(t), { tabla: 'perfiles', tipo: 'poner', datos: { vuelta: 2, tfg_titulo: 'Ficticio' } }, { tabla: 'ajustes', tipo: 'poner', datos: { intervalos: [2, 10] } }])
      const { perfil, ajustes, ...r } = (await f<{ r: Inicio }>(`select public.exportar_datos() r`))[0]!.r
      expect(perfil).toMatchObject({ vuelta: 2, tfg_titulo: 'Ficticio' })
      expect(ajustes.intervalos).toEqual([2, 10])
      const corta = (h: string) => h.slice(0, 5)
      const cabecera = { app: 'agenda-mir', formato: 1, creado: '2027-01-13T10:00:00Z' }
      const archivo = archivoDatos.parse({ ...cabecera, datos: { ...r, perfiles: perfil, ajustes: { ...ajustes, guardia_desde: corta(ajustes.guardia_desde), guardia_hasta: corta(ajustes.guardia_hasta), dormir: corta(ajustes.dormir), despertar: corta(ajustes.despertar) } } })
      await f(`select public.sustituir_datos('{}'::jsonb)`)
      for (const k of TABLAS) expect((await inicio(f))[k]).toEqual([])
      await f(`select public.sustituir_datos($1::text::jsonb)`, [JSON.stringify(archivo.datos)])
      const n = await inicio(f)
      for (const k of TABLAS) expect(n[k]).toEqual([{ ...t[k], version: 1 }])
      expect(n.perfil.vuelta).toBe(2)

      const { vuelta: _v, tfg_titulo: _t, tfg_tutor: _u, nota_rapida: _n, ...pviejo } = PERFIL_INICIAL
      const { intervalos: _i, examen_preguntas: _p, examen_reserva: _r, examen_minutos: _m, fallos_restan: _f, panel_movil: _1, panel_tablet: _2, panel_pc: _3, densidad: _4, frase: _5, foto: _6, ocultas: _7, ...aviejo } = AJUSTES_INICIALES
      void [_v, _t, _u, _n, _i, _p, _r, _m, _f, _1, _2, _3, _4, _5, _6, _7]
      const viejo = archivoDatos.parse({ ...cabecera, datos: { perfiles: pviejo, ajustes: aviejo, categorias: [], eventos: [], prioridades: [], plantillas: [], pausas: [], sesiones: [], apuntes: [] } })
      expect(viejo.datos).toMatchObject({ ...SIN_MIR, ...SIN_VIDA, perfiles: { vuelta: 1, nota_rapida: null }, ajustes: { intervalos: [1, 7, 21, 60], panel_pc: null, densidad: 'normal', ocultas: [] } })
      await f(`select public.sustituir_datos($1::text::jsonb)`, [JSON.stringify(viejo.datos)])
      expect((await inicio(f)).asignaturas).toEqual([])
    })
  })
  it('cambiar un ajuste suelto no rellena los demás', () => {
    const c = esquema.parse({ id: randomUUID(), cambios: [{ tabla: 'ajustes', tipo: 'poner', datos: { sonido: true } }, { tabla: 'perfiles', tipo: 'poner', datos: { apodo: 'X' } }] })
    expect(c.cambios.map((x) => 'datos' in x && x.datos)).toEqual([{ sonido: true }, { apodo: 'X' }])
  })
})
