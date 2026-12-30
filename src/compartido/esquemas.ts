import { z } from 'zod'
import { ETAPAS, TAMANOS, TEMAS, type Ajustes } from './valores'

const hora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)

const ajustes = z.strictObject({
  tema: z.enum(TEMAS),
  guardia_desde: hora,
  guardia_hasta: hora,
  tamano_texto: z.enum(TAMANOS),
  mostrar_fonen: z.boolean(),
}) satisfies z.ZodType<Ajustes>
export const cambioAjustes = ajustes.partial().refine((v) => Object.keys(v).length > 0)

export const cambioPerfil = z
  .strictObject({ apodo: z.string().trim().min(1).max(40).nullable(), etapa: z.enum(ETAPAS) })
  .partial()
  .refine((v) => Object.keys(v).length > 0)

export const nuevaCuenta = z.strictObject({ email: z.email().max(254) })
export const idCuenta = z.strictObject({ id: z.uuid() })
