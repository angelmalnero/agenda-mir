// Valores y tipos que comparten la web y la API. Aquí no se importa zod, para no cargarlo en el navegador.
export const TEMAS = ['quirofano', 'guardia', 'auto'] as const
export const TAMANOS = ['normal', 'grande', 'enorme'] as const
export const ETAPAS = ['sexto', 'intensivo'] as const
export const LARGO_MINIMO_CONTRASENA = 12

export type Tema = (typeof TEMAS)[number]
export type TamanoTexto = (typeof TAMANOS)[number]
export type Etapa = (typeof ETAPAS)[number]

export interface Ajustes { tema: Tema; guardia_desde: string; guardia_hasta: string; tamano_texto: TamanoTexto; mostrar_fonen: boolean
  dormir: string; despertar: string; comidas: Comida[]
  /** Minutos que se dejan libres detrás de cada cosa. */
  margen: number
  /** 1 es lunes y 7, domingo. */
  dias_libres: number[] }
export interface Perfil { apodo: string | null; etapa: Etapa; tour_visto_en: string | null }
/** Todo lo que necesita la pantalla Hoy, en una sola petición. Los eventos son los del intervalo y las series vivas. */
export interface Inicio extends Datos { perfil: Perfil; desde: string; hasta: string }
export interface Cuenta { id: string; email: string; rol: string; activa: boolean; temporal: boolean; ultima_entrada: string | null }
export interface ContrasenaTemporal { id: string; contrasena: string }

export const AJUSTES_INICIALES: Ajustes = {
  tema: 'quirofano', guardia_desde: '21:30', guardia_hasta: '07:30', tamano_texto: 'normal', mostrar_fonen: true,
  dormir: '23:30', despertar: '07:30', margen: 0, dias_libres: [7],
  comidas: [{ nombre: 'Comida', inicio: '14:30', minutos: 45 }, { nombre: 'Cena', inicio: '21:00', minutos: 30 }],
}
export const PERFIL_INICIAL: Perfil = { apodo: null, etapa: 'sexto', tour_visto_en: null }

// ------------------------------------------------------------------ agenda
export const COLORES = ['menta', 'verde', 'miel', 'agua', 'lila', 'salmon', 'oro', 'cielo', 'malva', 'arena', 'gris'] as const
export type Color = (typeof COLORES)[number]
export const ICONOS = ['hospital', 'clase', 'libro', 'test', 'copa', 'pluma', 'pesa', 'taza', 'luna', 'bolsa', 'punto'] as const
export type Icono = (typeof ICONOS)[number]

/** Todo lo que se guarda lleva versión: sirve para detectar que cambió en otro dispositivo. */
interface Fila { id: string; version: number }

export interface Categoria extends Fila { nombre: string; color: Color; icono: Icono; esfuerzo: number; movible: boolean; minutos: number; orden: number; oculta: boolean }

export interface Evento extends Fila {
  titulo: string
  categoria: string
  /** Instante UTC del comienzo. En una serie, el de la primera vez. */
  inicio: string
  /** Minutos de reloj. */
  minutos: number
  zona: string
  /** RRULE sin UNTIL ni COUNT. Se repite en hora local. */
  regla: string | null
  hasta: string | null
  excepciones: string[]
  /** Si es una vez suelta de una serie que se cambió aparte. */
  serie_id: string | null
  fecha_original: string | null
  plantilla_id: string | null
  lugar: string | null
  con: string | null
  /** Minutos de desplazamiento, de ida. */
  viaje: number
  notas: string | null
  /** null: lo que diga su categoría. */
  esfuerzo: number | null
  movible: boolean | null
}
export interface Prioridad extends Fila { fecha: string; texto: string; hecha: boolean; orden: number }
export interface Bloque { dia: number; inicio: string; minutos: number; titulo: string; categoria: string; lugar: string | null }
export interface Plantilla extends Fila { nombre: string; bloques: Bloque[] }
/** Festivos y vacaciones: esos días no salen las repeticiones de esas categorías. */
export interface Pausa extends Fila { nombre: string; desde: string; hasta: string; categorias: string[] }

export interface Comida { nombre: string; inicio: string; minutos: number }

const cat = (id: string, nombre: string, color: Color, icono: Icono, esfuerzo: number, movible: boolean, minutos: number, orden: number): Categoria =>
  ({ id, nombre, color, icono, esfuerzo, movible, minutos, orden, oculta: false, version: 0 })
/** Se guardan en la base solo cuando ella las cambia. */
export const CATEGORIAS_INICIALES: readonly Categoria[] = [
  cat('quedada', 'Quedada', 'salmon', 'taza', 2, false, 60, 1),
  cat('estudio', 'Estudio', 'verde', 'libro', 5, true, 90, 2),
  cat('test', 'Test', 'miel', 'test', 4, true, 45, 3),
  cat('gimnasio', 'Gimnasio', 'agua', 'pesa', 3, true, 60, 4),
  cat('tfg', 'TFG', 'lila', 'pluma', 4, true, 60, 5),
  cat('simulacro', 'Simulacro', 'oro', 'copa', 5, false, 150, 6),
  cat('practicas', 'Prácticas', 'menta', 'hospital', 3, false, 390, 7),
  cat('clase', 'Clase MIR', 'cielo', 'clase', 4, false, 180, 8),
  cat('descanso', 'Descanso', 'malva', 'luna', 1, true, 60, 9),
  cat('recados', 'Recados', 'arena', 'bolsa', 2, true, 30, 10),
  cat('otro', 'Otro', 'gris', 'punto', 2, false, 60, 11),
]

export interface Datos {
  ajustes: Ajustes
  categorias: Categoria[]
  eventos: Evento[]
  prioridades: Prioridad[]
  plantillas: Plantilla[]
  pausas: Pausa[]
}
