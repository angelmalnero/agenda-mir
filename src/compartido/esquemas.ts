import { z } from 'zod'
import { TABLAS, type Cambio } from './cambios'
import {
  AJUSTES_INICIALES, COLORES, CUANDOS, DENSIDADES, ESTADOS_TEST, ETAPAS, ICONOS, LISTAS, MEDIDAS, MOTIVOS, PESOS, SECCIONES, TAMANOS, TEMAS, WIDGETS, type Ajustes, type Animo, type Apunte, type Asignatura, type Categoria, type ErrorMir, type Evento, type Habito, type Hecho, type Hito, type Nota, type Pendiente,
  type Pausa, type Perfil, type Plantilla, type Prioridad, type Rotacion, type Sesion, type Simulacro, type Tarea, type Test, type Vuelta,
} from './valores'

const hora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)

const texto = (max: number) => z.string().trim().min(1).max(max)
const dia = z.iso.date()

const panel = z.array(z.strictObject({ w: z.enum(WIDGETS), t: z.enum(MEDIDAS) })).max(WIDGETS.length).refine((l) => new Set(l.map((p) => p.w)).size === l.length).nullable()
const ajustes = z.strictObject({
  tema: z.enum(TEMAS),
  guardia_desde: hora,
  guardia_hasta: hora,
  tamano_texto: z.enum(TAMANOS),
  mostrar_fonen: z.boolean(),
  dormir: hora,
  despertar: hora,
  comidas: z.array(z.strictObject({ nombre: texto(30), inicio: hora, minutos: z.int().min(5).max(240) })).max(6),
  margen: z.int().min(0).max(60),
  dias_libres: z.array(z.int().min(1).max(7)).max(7),
  ritmo: z.string().regex(/^(libre|[1-9]\d{0,2}-[1-9]\d{0,2})$/), sonido: z.boolean(), vibracion: z.boolean(), pantalla_encendida: z.boolean(),
  intervalos: z.array(z.int().min(1).max(399)).min(1).max(8), examen_preguntas: z.int().min(1).max(500), examen_reserva: z.int().min(0).max(50), examen_minutos: z.int().min(1).max(720), fallos_restan: z.int().min(1).max(10),
  panel_movil: panel, panel_tablet: panel, panel_pc: panel, densidad: z.enum(DENSIDADES), frase: texto(80).nullable(),
  foto: z.string().max(80_000).regex(/^data:image\/(jpeg|webp);base64,[A-Za-z0-9+/=]+$/).nullable(), ocultas: z.array(z.enum(SECCIONES)).max(10),
}) satisfies z.ZodType<Ajustes>

const instante = z.iso.datetime({ offset: true })
const perfil = z.strictObject({
  apodo: texto(40).nullable(), etapa: z.enum(ETAPAS), examen: dia.nullable(), tour_visto_en: instante.nullable(), bienvenida_en: instante.nullable(),
  consejos: z.array(z.string().max(20)).max(20), vuelta: z.int().min(1).max(12), tfg_titulo: texto(200).nullable(), tfg_tutor: texto(100).nullable(), nota_rapida: texto(2000).nullable(),
}) satisfies z.ZodType<Perfil>

export const nuevaCuenta = z.strictObject({ email: z.email().max(254) })
export const nuevoMensaje = z.strictObject({ para: z.uuid(), texto: texto(2000), cuando: z.enum(CUANDOS), fecha: dia.nullable(), hora: hora.nullable(), vuelta: z.int().min(1).max(12).nullable() })
  .refine((v) => (v.cuando === 'dia') === (v.fecha !== null) && ['dia', 'examen'].includes(v.cuando) === (v.hora !== null) && (v.cuando === 'vuelta') === (v.vuelta !== null))
export const idCuenta = z.strictObject({ id: z.uuid() })

// ------------------------------------------------------------------ agenda
const version = z.int().min(0)
const esfuerzo = z.int().min(1).max(5)
const id = z.uuid()
/** Solo repeticiones sencillas, que son las que la app sabe enseñar y editar. */
const regla = z.string().regex(/^FREQ=(DAILY|WEEKLY|MONTHLY|YEARLY)(;INTERVAL=[1-9]\d?)?(;BYDAY=(MO|TU|WE|TH|FR|SA|SU)(,(MO|TU|WE|TH|FR|SA|SU)){0,6})?$/)

const categoria = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]{1,40}$/), version, nombre: texto(30), color: z.enum(COLORES), icono: z.enum(ICONOS), esfuerzo,
  movible: z.boolean(), minutos: z.int().min(5).max(1440), orden: z.int().min(0).max(999), oculta: z.boolean(),
}) satisfies z.ZodType<Categoria>
const evento = z.strictObject({
  id, version, titulo: texto(200), categoria: z.string().max(40), inicio: z.iso.datetime({ offset: true }), minutos: z.int().min(5).max(10080),
  zona: z.literal('Europe/Madrid'), regla: regla.nullable(), hasta: dia.nullable(), excepciones: z.array(dia).max(1000),
  serie_id: id.nullable(), fecha_original: dia.nullable(), plantilla_id: id.nullable(),
  lugar: texto(200).nullable(), con: texto(200).nullable(), viaje: z.int().min(0).max(600), notas: texto(5000).nullable(),
  esfuerzo: esfuerzo.nullable(), movible: z.boolean().nullable(),
}) satisfies z.ZodType<Evento>
const prioridad = z.strictObject({ id, version, fecha: dia, texto: texto(200), hecha: z.boolean(), orden: z.int().min(0).max(999) }) satisfies z.ZodType<Prioridad>
const plantilla = z.strictObject({
  id, version, nombre: texto(60),
  bloques: z.array(z.strictObject({ dia: z.int().min(1).max(7), inicio: hora, minutos: z.int().min(5).max(1440), titulo: texto(200), categoria: z.string().max(40), lugar: texto(200).nullable() })).max(100),
}) satisfies z.ZodType<Plantilla>
const pausa = z.strictObject({ id, version, nombre: texto(60), desde: dia, hasta: dia, categorias: z.array(z.string().max(40)).max(50) })
  .refine((v) => v.hasta >= v.desde) satisfies z.ZodType<Pausa>
const sesion = z.strictObject({
  id, version, evento_id: id.nullable(), titulo: texto(200), asignatura: texto(60).nullable(), categoria: z.string().max(40), empezada: instante,
  tramos: z.array(z.strictObject({ tipo: z.enum(['foco', 'descanso']), bloque: z.int().min(0).max(500), inicio: instante, fin: instante.nullable(), minutos: z.number().min(0).max(1440).nullable() })).min(1).max(500),
  acabada: z.boolean(), correccion: z.int().min(0).max(1440).nullable(),
}) satisfies z.ZodType<Sesion>
const apunte = z.strictObject({ id, version, texto: texto(500), hecho: z.boolean(), fecha: dia }) satisfies z.ZodType<Apunte>

// ------------------------------------------------------------------ MIR, prácticas y TFG
const cuantas = (max: number) => z.int().min(0).max(max)
const asignatura = z.strictObject({
  id, version, nombre: texto(60), peso: z.enum(PESOS).nullable(), dificultad: esfuerzo.nullable(), orden: cuantas(9999), repaso: dia.nullable(), repasos: cuantas(50),
  temas: z.array(z.strictObject({ nombre: texto(200), vistas: z.record(z.string().regex(/^([1-9]|1[0-2])$/), dia) })).max(200),
}) satisfies z.ZodType<Asignatura>
const vuelta = z.strictObject({ id, version, numero: z.int().min(1).max(12), desde: dia.nullable(), hasta: dia.nullable() })
  .refine((v) => !v.desde || !v.hasta || v.hasta >= v.desde) satisfies z.ZodType<Vuelta>
const test = z.strictObject({
  id, version, evento_id: id.nullable(), sesion_id: id.nullable(), asignatura: texto(60).nullable(), hecho_en: instante, total: z.int().min(1).max(500),
  aciertos: cuantas(500).nullable(), fallos: cuantas(500).nullable(), estado: z.enum(ESTADOS_TEST),
}).refine((v) => (v.aciertos ?? 0) + (v.fallos ?? 0) <= v.total && (v.estado !== 'hecho' || (v.aciertos !== null && v.fallos !== null))) satisfies z.ZodType<Test>
const puesto = z.int().min(1).max(1_000_000)
const simulacro = z.strictObject({
  id, version, evento_id: id.nullable(), titulo: texto(200), fecha: dia, preguntas: z.int().min(1).max(500), aciertos: cuantas(500).nullable(), fallos: cuantas(500).nullable(),
  percentil: z.number().min(0).max(100).nullable(), puesto: puesto.nullable(), participantes: puesto.nullable(), por_asignatura: z.record(texto(60), cuantas(500)), cerrado: z.boolean(),
}).refine((v) => (v.aciertos ?? 0) + (v.fallos ?? 0) <= v.preguntas && (!v.puesto || !v.participantes || v.puesto <= v.participantes)) satisfies z.ZodType<Simulacro>
const errorMir = z.strictObject({
  id, version, asignatura: texto(60).nullable(), concepto: texto(200), motivo: z.enum(MOTIVOS), nota: texto(1000).nullable(), veces: z.int().min(1).max(200),
  simulacro_id: id.nullable(), test_id: id.nullable(), fecha: dia, repaso: dia.nullable(), repasos: cuantas(50),
}) satisfies z.ZodType<ErrorMir>
const rotacion = z.strictObject({ id, version, servicio: texto(100), lugar: texto(200).nullable(), tutor: texto(100).nullable(), horario: texto(100).nullable(), desde: dia, hasta: dia })
  .refine((v) => v.hasta >= v.desde) satisfies z.ZodType<Rotacion>
const hito = z.strictObject({ id, version, nombre: texto(100), fecha: dia.nullable(), confirmada: z.boolean(), hecho: z.boolean() }) satisfies z.ZodType<Hito>
const tarea = z.strictObject({ id, version, texto: texto(200), hecha: z.boolean(), orden: cuantas(9999) }) satisfies z.ZodType<Tarea>
const nota = z.strictObject({ id, version, texto: texto(5000), fecha: dia }) satisfies z.ZodType<Nota>

const pendiente = z.strictObject({ id, version, lista: z.enum(LISTAS), texto: texto(200), hecho: z.boolean(), orden: cuantas(9999) }) satisfies z.ZodType<Pendiente>
const habito = z.strictObject({ id, version, nombre: texto(60), dias: z.array(z.int().min(1).max(7)).min(1).max(7), hechas: z.array(dia).max(800), orden: cuantas(9999) }) satisfies z.ZodType<Habito>
const animo = z.strictObject({ id, version, fecha: dia, valor: esfuerzo }) satisfies z.ZodType<Animo>
const hecho = z.strictObject({ id, version, evento_id: id, fecha: dia }) satisfies z.ZodType<Hecho>

const poner = z.literal('poner')
const cambio = z.union([
  z.strictObject({ tabla: z.literal('eventos'), tipo: poner, datos: evento }),
  z.strictObject({ tabla: z.literal('prioridades'), tipo: poner, datos: prioridad }),
  z.strictObject({ tabla: z.literal('categorias'), tipo: poner, datos: categoria }),
  z.strictObject({ tabla: z.literal('plantillas'), tipo: poner, datos: plantilla }),
  z.strictObject({ tabla: z.literal('pausas'), tipo: poner, datos: pausa }),
  z.strictObject({ tabla: z.literal('sesiones'), tipo: poner, datos: sesion }),
  z.strictObject({ tabla: z.literal('apuntes'), tipo: poner, datos: apunte }),
  z.strictObject({ tabla: z.literal('asignaturas'), tipo: poner, datos: asignatura }),
  z.strictObject({ tabla: z.literal('vueltas'), tipo: poner, datos: vuelta }),
  z.strictObject({ tabla: z.literal('tests'), tipo: poner, datos: test }),
  z.strictObject({ tabla: z.literal('simulacros'), tipo: poner, datos: simulacro }),
  z.strictObject({ tabla: z.literal('errores'), tipo: poner, datos: errorMir }),
  z.strictObject({ tabla: z.literal('rotaciones'), tipo: poner, datos: rotacion }),
  z.strictObject({ tabla: z.literal('hitos'), tipo: poner, datos: hito }),
  z.strictObject({ tabla: z.literal('tareas'), tipo: poner, datos: tarea }),
  z.strictObject({ tabla: z.literal('notas'), tipo: poner, datos: nota }),
  z.strictObject({ tabla: z.literal('pendientes'), tipo: poner, datos: pendiente }),
  z.strictObject({ tabla: z.literal('habitos'), tipo: poner, datos: habito }),
  z.strictObject({ tabla: z.literal('animos'), tipo: poner, datos: animo }),
  z.strictObject({ tabla: z.literal('hechos'), tipo: poner, datos: hecho }),
  z.strictObject({ tabla: z.literal('ajustes'), tipo: poner, datos: ajustes.partial() }),
  z.strictObject({ tabla: z.literal('perfiles'), tipo: poner, datos: perfil.partial() }),
  z.strictObject({ tabla: z.enum(TABLAS), tipo: z.literal('borrar'), id: z.string().max(40), version }),
]) satisfies z.ZodType<Cambio, unknown>
export const envio = z.strictObject({ id, cambios: z.array(cambio).min(1).max(200) })
export const intervalo = z.strictObject({ desde: dia, hasta: dia }).refine((v) => v.hasta >= v.desde && Date.parse(v.hasta) - Date.parse(v.desde) <= 400 * 86_400_000)
const lista = <T extends z.ZodType>(t: T, max: number) => z.array(t).max(max)
const { intervalos, examen_preguntas, examen_reserva, examen_minutos, fallos_restan, densidad, ocultas } = ajustes.shape, INI = AJUSTES_INICIALES
/** El archivo con todos sus datos. Se comprueba igual que lo que llega de la app. Lo que no existía en archivos antiguos queda con su valor inicial. */
export const archivoDatos = z.strictObject({
  app: z.literal('agenda-mir'), formato: z.literal(1), creado: instante,
  datos: z.strictObject({
    perfiles: perfil.extend({ vuelta: perfil.shape.vuelta.default(1), tfg_titulo: perfil.shape.tfg_titulo.default(null), tfg_tutor: perfil.shape.tfg_tutor.default(null), nota_rapida: perfil.shape.nota_rapida.default(null) }),
    ajustes: ajustes.extend({
      intervalos: intervalos.default([...INI.intervalos]), examen_preguntas: examen_preguntas.default(INI.examen_preguntas), examen_reserva: examen_reserva.default(INI.examen_reserva),
      examen_minutos: examen_minutos.default(INI.examen_minutos), fallos_restan: fallos_restan.default(INI.fallos_restan),
      panel_movil: panel.default(null), panel_tablet: panel.default(null), panel_pc: panel.default(null), densidad: densidad.default('normal'), frase: ajustes.shape.frase.default(null), foto: ajustes.shape.foto.default(null), ocultas: ocultas.default([]),
    }),
    categorias: lista(categoria, 200), eventos: lista(evento, 20_000), prioridades: lista(prioridad, 20_000),
    plantillas: lista(plantilla, 200), pausas: lista(pausa, 1000), sesiones: lista(sesion, 20_000), apuntes: lista(apunte, 20_000),
    asignaturas: lista(asignatura, 200).default([]), vueltas: lista(vuelta, 50).default([]), tests: lista(test, 20_000).default([]), simulacros: lista(simulacro, 2000).default([]), errores: lista(errorMir, 20_000).default([]),
    rotaciones: lista(rotacion, 200).default([]), hitos: lista(hito, 200).default([]), tareas: lista(tarea, 2000).default([]), notas: lista(nota, 5000).default([]),
    pendientes: lista(pendiente, 5000).default([]), habitos: lista(habito, 200).default([]), animos: lista(animo, 20_000).default([]), hechos: lista(hecho, 20_000).default([]),
    /** Van en el archivo para que los tenga, pero no se vuelven a escribir. */
    mensajes: z.array(z.unknown()).max(5000).optional(),
  }),
})
export type ArchivoDatos = z.infer<typeof archivoDatos>
export const avisoCopia = z.strictObject({ bytes: z.int().min(1) })
