import { z } from 'zod'
import { TABLAS, type Cambio } from './cambios'
import { COLORES, ETAPAS, ICONOS, TAMANOS, TEMAS, type Ajustes, type Apunte, type Categoria, type Evento, type Pausa, type Perfil, type Plantilla, type Prioridad, type Sesion } from './valores'

const hora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)

const texto = (max: number) => z.string().trim().min(1).max(max)
const dia = z.iso.date()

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
}) satisfies z.ZodType<Ajustes>

const instante = z.iso.datetime({ offset: true })
const perfil = z.strictObject({
  apodo: texto(40).nullable(), etapa: z.enum(ETAPAS), examen: dia.nullable(), tour_visto_en: instante.nullable(), bienvenida_en: instante.nullable(),
  consejos: z.array(z.string().max(20)).max(20),
}) satisfies z.ZodType<Perfil>

export const nuevaCuenta = z.strictObject({ email: z.email().max(254) })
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

const poner = z.literal('poner')
const cambio = z.union([
  z.strictObject({ tabla: z.literal('eventos'), tipo: poner, datos: evento }),
  z.strictObject({ tabla: z.literal('prioridades'), tipo: poner, datos: prioridad }),
  z.strictObject({ tabla: z.literal('categorias'), tipo: poner, datos: categoria }),
  z.strictObject({ tabla: z.literal('plantillas'), tipo: poner, datos: plantilla }),
  z.strictObject({ tabla: z.literal('pausas'), tipo: poner, datos: pausa }),
  z.strictObject({ tabla: z.literal('sesiones'), tipo: poner, datos: sesion }),
  z.strictObject({ tabla: z.literal('apuntes'), tipo: poner, datos: apunte }),
  z.strictObject({ tabla: z.literal('ajustes'), tipo: poner, datos: ajustes.partial() }),
  z.strictObject({ tabla: z.literal('perfiles'), tipo: poner, datos: perfil.partial() }),
  z.strictObject({ tabla: z.enum(TABLAS), tipo: z.literal('borrar'), id: z.string().max(40), version }),
]) satisfies z.ZodType<Cambio, unknown>
export const envio = z.strictObject({ id, cambios: z.array(cambio).min(1).max(200) })
export const intervalo = z.strictObject({ desde: dia, hasta: dia }).refine((v) => v.hasta >= v.desde && Date.parse(v.hasta) - Date.parse(v.desde) <= 400 * 86_400_000)
const lista = <T extends z.ZodType>(t: T, max: number) => z.array(t).max(max)
/** El archivo con todos sus datos. Se comprueba igual que lo que llega de la app. */
export const archivoDatos = z.strictObject({
  app: z.literal('agenda-mir'), formato: z.literal(1), creado: instante,
  datos: z.strictObject({
    perfiles: perfil, ajustes, categorias: lista(categoria, 200), eventos: lista(evento, 20_000), prioridades: lista(prioridad, 20_000),
    plantillas: lista(plantilla, 200), pausas: lista(pausa, 1000), sesiones: lista(sesion, 20_000), apuntes: lista(apunte, 20_000),
  }),
})
export type ArchivoDatos = z.infer<typeof archivoDatos>
export const avisoCopia = z.strictObject({ bytes: z.int().min(1) })
