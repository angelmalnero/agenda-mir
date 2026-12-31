import { AJUSTES_INICIALES, type Asignatura, type Datos, type ErrorMir, type Simulacro, type Test } from '../../src/compartido/valores'
import { demo } from './demo'

/** Lo que enseñan las maquetas de MIR y TFG. Todo es inventado. */
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const LISTA: [string, number, number, Asignatura['peso'], string | null][] = [
  ['Cardiología', 12, 8, 'alta', null], ['Digestivo', 14, 14, 'alta', '2027-01-15'], ['Neurología', 11, 6, 'media', null], ['Nefrología', 8, 8, 'media', '2027-01-20'], ['Infecciosas', 10, 4, 'media', null],
  ...['Endocrinología', 'Neumología', 'Reumatología', 'Hematología', 'Pediatría', 'Ginecología', 'Psiquiatría'].map((n) => [n, 8, 8, null, '2027-02-20'] as [string, number, number, null, string]),
  ...['Dermatología', 'Oftalmología', 'Otorrino', 'Traumatología', 'Urología', 'Estadística', 'Preventiva', 'Farmacología'].map((n) => [n, 6, 0, null, null] as [string, number, number, null, null]),
]
export const simulacro = (n: number, fecha: string, aciertos: number, fallos: number, percentil: number, v: Partial<Simulacro> = {}): Simulacro => ({
  id: id(700 + n), version: 1, evento_id: null, titulo: 'Minisimulacro', fecha, preguntas: 100, aciertos, fallos, percentil, puesto: null, participantes: null, por_asignatura: {}, cerrado: true, ...v })
export const error = (n: number, concepto: string, asignatura: string, repaso: string, nota: string | null, v: Partial<ErrorMir> = {}): ErrorMir => ({
  id: id(800 + n), version: 1, asignatura, concepto, motivo: 'confundi', nota, veces: 1, simulacro_id: null, test_id: null, fecha: '2027-01-09', repaso, repasos: 0, ...v })
const prueba = (n: number, asignatura: string, aciertos: number): Test => ({ id: id(600 + n), version: 1, evento_id: null, sesion_id: null, asignatura, hecho_en: '2027-01-08T17:00:00Z', total: 50, aciertos, fallos: 50 - aciertos, estado: 'hecho' })

export const demoMir = (): Partial<Datos> => {
  const d = demo()
  return {
    ...d, ajustes: { ...AJUSTES_INICIALES }, prioridades: d.prioridades!,
    asignaturas: LISTA.map(([nombre, temas, vistos, peso, repaso], i) => ({ id: id(500 + i), version: 1, nombre, peso, dificultad: null, orden: i, repaso, repasos: 0,
      temas: Array.from({ length: temas }, (_, k) => ({ nombre: `Tema ${k + 1}`, vistas: k < vistos ? { 1: k > vistos - 3 ? '2027-01-08' : '2026-12-10' } : {} as Record<string, string> })) })),
    vueltas: ([['2026-10-01', '2027-03-31'], ['2027-03-31', '2027-05-31'], ['2027-06-01', null], [null, null], [null, null]] as const).map(([desde, hasta], i) => ({ id: id(550 + i), version: 1, numero: i + 1, desde, hasta })),
    tests: [prueba(1, 'Cardiología', 36), prueba(2, 'Digestivo', 34), prueba(3, 'Neurología', 29), { ...prueba(4, 'Nefrología', 25), total: 40, fallos: 15 }],
    simulacros: [simulacro(1, '2026-12-19', 47, 30, 52), simulacro(2, '2026-12-26', 51, 33, 58), simulacro(3, '2027-01-02', 53, 30, 61), simulacro(4, '2027-01-09', 55, 27, 64)],
    errores: [error(1, 'Estenosis aórtica severa', 'Cardiología', '2027-01-13', 'Confundí el área valvular'), error(2, 'Síndrome nefrótico', 'Nefrología', '2027-01-13', 'No lo recordaba'), error(3, 'Fármacos en el embarazo', 'Ginecología', '2027-01-16', 'Leí mal la pregunta')],
    rotaciones: [{ id: id(900), version: 1, servicio: 'Medicina Interna', lugar: 'Planta 5', tutor: 'la Dra. Ficticia', horario: null, desde: '2027-01-07', hasta: '2027-02-05' }, { id: id(901), version: 1, servicio: 'Pediatría', lugar: 'Consultas', tutor: null, horario: null, desde: '2027-02-08', hasta: '2027-03-12' }],
    hitos: ([['Índice', '2027-01-15', true, false], ['Bibliografía', '2027-02-12', true, false], ['Borrador', '2027-03-26', true, false], ['Entrega', '2027-05-14', true, false], ['Defensa', '2027-06-15', false, false]] as const).map(([nombre, fecha, confirmada, hecho], i) => ({ id: id(910 + i), version: 1, nombre, fecha, confirmada, hecho })),
    tareas: [{ id: id(920), version: 1, texto: 'Buscar 10 artículos', hecha: true, orden: 0 }, { id: id(921), version: 1, texto: 'Cerrar el índice', hecha: false, orden: 1 }, { id: id(922), version: 1, texto: 'Pedir la hoja de firmas', hecha: false, orden: 2 }],
    notas: [{ id: id(930), version: 1, texto: 'Repasar la exploración de ingurgitación yugular antes del jueves.', fecha: '2027-01-13' }],
  }
}
