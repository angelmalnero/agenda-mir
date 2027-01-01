// Valores y tipos que comparten la web y la API. Aquí no se importa zod, para no cargarlo en el navegador.
export const TEMAS = ['quirofano', 'guardia', 'auto'] as const
export const TAMANOS = ['normal', 'grande', 'enorme'] as const
export const ETAPAS = ['sexto', 'intensivo'] as const
export const LARGO_MINIMO_CONTRASENA = 12

export const DENSIDADES = ['normal', 'compacta'] as const
/** Lo que se puede quitar del menú. */
export const SECCIONES = ['mir', 'practicas'] as const
export type Seccion = (typeof SECCIONES)[number]
export type Tema = (typeof TEMAS)[number]
export type TamanoTexto = (typeof TAMANOS)[number]
export type Etapa = (typeof ETAPAS)[number]

export interface Ajustes { tema: Tema; guardia_desde: string; guardia_hasta: string; tamano_texto: TamanoTexto; mostrar_fonen: boolean
  dormir: string; despertar: string; comidas: Comida[]
  /** Minutos que se dejan libres detrás de cada cosa. */
  margen: number
  /** 1 es lunes y 7, domingo. */
  dias_libres: number[]
  /** "50-10", "25-5", "libre" o el suyo. */
  ritmo: string; sonido: boolean; vibracion: boolean; pantalla_encendida: boolean
  /** Días hasta cada repaso: el primero, el segundo... */
  intervalos: number[]
  examen_preguntas: number; examen_reserva: number; examen_minutos: number; /** Cuántos fallos quitan un acierto. */ fallos_restan: number
  /** Los widgets de Hoy en cada pantalla. null: los de siempre. */
  panel_movil: Pieza[] | null; panel_tablet: Pieza[] | null; panel_pc: Pieza[] | null
  densidad: (typeof DENSIDADES)[number]; frase: string | null; /** Foto de cabecera, ya reducida. */ foto: string | null; ocultas: Seccion[] }
export interface Perfil { apodo: string | null; etapa: Etapa; examen: string | null; tour_visto_en: string | null; bienvenida_en: string | null; /** Consejos de Fonen que ya ha cerrado. */ consejos: string[]
  /** La vuelta al temario en la que está. */ vuelta: number; tfg_titulo: string | null; tfg_tutor: string | null; nota_rapida: string | null }
/** Todo lo que necesita la pantalla Hoy, en una sola petición. Los eventos son los del intervalo y las series vivas. */
export interface Inicio extends Datos { desde: string; hasta: string; mensajes: Mensaje[] }
export interface Cuenta { id: string; email: string; rol: string; activa: boolean; temporal: boolean; ultima_entrada: string | null }
/** Lo que le ha llegado. Hasta que llega, el servidor no dice nada de él. */
export interface Mensaje { id: string; texto: string; abierto_en: string | null }
export const CUANDOS = ['dia', 'examen', 'vuelta', 'simulacro', 'tfg'] as const
export type Cuando = (typeof CUANDOS)[number]
/** Como lo ve quien lo escribe. */
export interface MensajeAdmin { id: string; para: string; texto: string; cuando: Cuando; fecha: string | null; hora: string | null; vuelta: number | null; abierto: boolean }
export interface ContrasenaTemporal { id: string; contrasena: string }

export const AJUSTES_INICIALES: Ajustes = {
  tema: 'quirofano', guardia_desde: '21:30', guardia_hasta: '07:30', tamano_texto: 'normal', mostrar_fonen: true,
  dormir: '23:30', despertar: '07:30', margen: 0, dias_libres: [7], ritmo: '50-10', sonido: false, vibracion: true, pantalla_encendida: true,
  intervalos: [1, 7, 21, 60], examen_preguntas: 200, examen_reserva: 10, examen_minutos: 270, fallos_restan: 3,
  panel_movil: null, panel_tablet: null, panel_pc: null, densidad: 'normal', frase: null, foto: null, ocultas: [],
  comidas: [{ nombre: 'Comida', inicio: '14:30', minutos: 45 }, { nombre: 'Cena', inicio: '21:00', minutos: 30 }],
}
/** Los consejos de Fonen, uno por pantalla y una sola vez. */
export const CONSEJOS = ['agenda', 'concentracion', 'mir', 'panel'] as const

export const PERFIL_INICIAL: Perfil = { apodo: null, etapa: 'sexto', examen: null, tour_visto_en: null, bienvenida_en: null, consejos: [], vuelta: 1, tfg_titulo: null, tfg_tutor: null, nota_rapida: null }

// ------------------------------------------------------------------ panel de Hoy
export const WIDGETS = ['despues', 'importante', 'semana', 'libre', 'test', 'vuelta', 'netas', 'repasos', 'horas', 'tfg', 'examen', 'gimnasio', 'quedada', 'temporizador', 'nota', 'compra', 'recados', 'habitos', 'animo'] as const
export type Widget = (typeof WIDGETS)[number]
export const MEDIDAS = ['S', 'M', 'L'] as const
export type Medida = (typeof MEDIDAS)[number]
export interface Pieza { w: Widget; t: Medida }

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

export interface Tramo { tipo: 'foco' | 'descanso'; /** Pausar no cambia de bloque; descansar o empezar otro, sí. */ bloque: number; inicio: string; fin: string | null; /** Lo que tiene que durar el bloque o el descanso. null: sin límite. */ minutos: number | null }
/** Una sesión de concentración. */
export interface Sesion extends Fila { evento_id: string | null; titulo: string; asignatura: string | null; categoria: string; empezada: string; tramos: Tramo[]; acabada: boolean; /** Minutos puestos a mano, si se olvidó de pararla. */ correccion: number | null }
/** Lo que se le cruza mientras estudia, para luego. */
export interface Apunte extends Fila { texto: string; hecho: boolean; fecha: string }

// ------------------------------------------------------------------ MIR, prácticas y TFG
export const PESOS = ['alta', 'media', 'baja'] as const
export type Peso = (typeof PESOS)[number]
/** `vistas` dice qué día vio el tema en cada vuelta: {"1": "2027-01-10"}. */
export interface TemaEstudio { nombre: string; vistas: Record<string, string> }
export interface Asignatura extends Fila { nombre: string; peso: Peso | null; dificultad: number | null; temas: TemaEstudio[]; orden: number; /** Próximo repaso. */ repaso: string | null; /** Los que lleva hechos. */ repasos: number }
export interface Vuelta extends Fila { numero: number; desde: string | null; hasta: string | null }
export const ESTADOS_TEST = ['pendiente', 'hecho', 'descartado'] as const
export interface Test extends Fila { evento_id: string | null; sesion_id: string | null; asignatura: string | null; hecho_en: string; total: number; aciertos: number | null; fallos: number | null; estado: (typeof ESTADOS_TEST)[number] }
/** El percentil, el puesto y los participantes los da la academia: aquí nunca se calculan. */
export interface Simulacro extends Fila { evento_id: string | null; titulo: string; fecha: string; preguntas: number; aciertos: number | null; fallos: number | null; percentil: number | null; puesto: number | null; participantes: number | null; por_asignatura: Record<string, number>; cerrado: boolean }
export const MOTIVOS = ['no-sabia', 'confundi', 'lei-mal', 'dude'] as const
export type Motivo = (typeof MOTIVOS)[number]
export interface ErrorMir extends Fila { asignatura: string | null; concepto: string; motivo: Motivo; nota: string | null; veces: number; simulacro_id: string | null; test_id: string | null; fecha: string; repaso: string | null; repasos: number }
export interface Rotacion extends Fila { servicio: string; lugar: string | null; tutor: string | null; horario: string | null; desde: string; hasta: string }
export interface Hito extends Fila { nombre: string; fecha: string | null; /** Falsa si la fecha es aproximada. */ confirmada: boolean; hecho: boolean }
export interface Tarea extends Fila { texto: string; hecha: boolean; orden: number }
export interface Nota extends Fila { texto: string; fecha: string }

// ------------------------------------------------------------------ vida
export const LISTAS = ['compra', 'recados'] as const
export interface Pendiente extends Fila { lista: (typeof LISTAS)[number]; texto: string; hecho: boolean; orden: number }
export interface Habito extends Fila { nombre: string; /** 1 es lunes. */ dias: number[]; hechas: string[]; orden: number }
export interface Animo extends Fila { fecha: string; /** De 1 a 5. */ valor: number }
/** Una vez cumplida de un evento, como ir al gimnasio. */
export interface Hecho extends Fila { evento_id: string; fecha: string }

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

/** Categorías desde las que se entra en concentración. */
export const ESTUDIO: ReadonlySet<string> = new Set(['estudio', 'test', 'simulacro', 'tfg'])

export interface Datos {
  perfil: Perfil
  ajustes: Ajustes
  categorias: Categoria[]
  eventos: Evento[]
  prioridades: Prioridad[]
  plantillas: Plantilla[]
  pausas: Pausa[]
  sesiones: Sesion[]
  apuntes: Apunte[]
  asignaturas: Asignatura[]
  vueltas: Vuelta[]
  tests: Test[]
  simulacros: Simulacro[]
  errores: ErrorMir[]
  rotaciones: Rotacion[]
  hitos: Hito[]
  tareas: Tarea[]
  notas: Nota[]
  pendientes: Pendiente[]
  habitos: Habito[]
  animos: Animo[]
  hechos: Hecho[]
}
/** Las listas de MIR, prácticas y TFG, sin nada. */
export const SIN_MIR = { asignaturas: [], vueltas: [], tests: [], simulacros: [], errores: [], rotaciones: [], hitos: [], tareas: [], notas: [] } satisfies Partial<Datos>
export const SIN_VIDA = { pendientes: [], habitos: [], animos: [], hechos: [] } satisfies Partial<Datos>

/** Las de siempre en el MIR. Puede escribir otra. */
export const ASIGNATURAS = ['Cardiología', 'Cirugía general', 'Dermatología', 'Digestivo', 'Endocrinología', 'Epidemiología y estadística', 'Ginecología y obstetricia', 'Hematología', 'Infecciosas', 'Inmunología', 'Medicina preventiva', 'Nefrología', 'Neumología', 'Neurología', 'Oftalmología', 'Oncología', 'Otorrinolaringología', 'Pediatría', 'Psiquiatría', 'Reumatología', 'Traumatología', 'Urología'] as const
