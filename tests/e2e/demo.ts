import { nuevoEvento, reglaSemanal } from '../../src/compartido/cambios'
import { aInstante, aMinutos } from '../../src/compartido/tiempo'
import type { Datos, Evento } from '../../src/compartido/valores'

/** La semana inventada de las maquetas: Clara, Marta y compañía no existen. */
const ev = (titulo: string, categoria: string, dia: number, hora: string, minutos: number, v: Partial<Evento> = {}): Evento =>
  ({ ...nuevoEvento({ titulo, categoria, minutos, inicio: new Date(aInstante(`2027-01-${dia}`, aMinutos(hora))).toISOString(), ...v }), version: 1 })
const SEMANA = '00000000-0000-4000-8000-0000000000aa'

export const demo = (): Partial<Datos> => ({
  eventos: [
    ev('Prácticas, Medicina Interna', 'practicas', 11, '08:00', 390, { regla: reglaSemanal([1, 2, 3, 4, 5]), lugar: 'planta 5', plantilla_id: SEMANA }),
    ev('Insuficiencia cardiaca', 'estudio', 11, '16:00', 130), ev('Gimnasio', 'gimnasio', 11, '19:00', 60),
    ev('Arritmias', 'estudio', 12, '16:00', 105), ev('TFG, índice', 'tfg', 12, '18:15', 75),
    ev('Valvulopatías', 'estudio', 13, '16:00', 90), ev('Test de Cardiología', 'test', 13, '17:45', 45), ev('Gimnasio, pierna', 'gimnasio', 13, '19:00', 60),
    ev('Cena con Marta', 'quedada', 13, '21:00', 105, { con: 'Marta' }),
    ev('Miocardiopatías', 'estudio', 14, '16:00', 120), ev('Tutoría TFG', 'tfg', 14, '18:35', 50, { movible: false }),
    ev('Entregar índice', 'tfg', 15, '16:00', 60), ev('Gimnasio', 'gimnasio', 15, '18:30', 60),
    ev('Minisimulacro', 'simulacro', 16, '09:30', 150), ev('Corrección', 'estudio', 16, '12:00', 90), ev('Cumple de Lucía', 'quedada', 16, '20:30', 210),
  ],
  prioridades: ['Repasar soplos', '40 preguntas de Cardiología', 'Enviar el índice del TFG'].map((texto, i) => ({ id: `00000000-0000-4000-8000-00000000010${i}`, version: 1, fecha: '2027-01-13', texto, hecha: i === 0, orden: i })),
  plantillas: [{ id: SEMANA, version: 1, nombre: 'Semana de prácticas', bloques: [1, 2, 3, 4, 5].map((dia) => ({ dia, inicio: '08:00', minutos: 390, titulo: 'Prácticas, Medicina Interna', categoria: 'practicas', lugar: 'planta 5' })) }],
})
