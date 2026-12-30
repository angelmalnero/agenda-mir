import { expect, it } from 'vitest'
import { interpretar } from '../../src/compartido/frase'
import { aHora, aInstante } from '../../src/compartido/tiempo'
import { CATEGORIAS_INICIALES } from '../../src/compartido/valores'

// Miércoles 13 de enero de 2027, 16:20
const AHORA = aInstante('2027-01-13', 980)
const CASOS: [string, string][] = [
  ['café con Marta el jueves 19:45', 'Café con Marta|quedada|2027-01-14|19:45|60|Marta||'],
  ['gym mañana 19:00 1h', 'Gym|gimnasio|2027-01-14|19:00|60|||'],
  ['cena con Marta el viernes 21:30', 'Cena con Marta|quedada|2027-01-15|21:30|90|Marta||'],
  ['cena con Ana y Lucía el sábado a las 9 en Casa Pepe', 'Cena con Ana y Lucía|quedada|2027-01-16|21:00|90|Ana y Lucía|Casa Pepe|'],
  ['estudiar arritmias mañana de 16:00 a 18:30', 'Estudiar arritmias|estudio|2027-01-14|16:00|150|||'],
  ['Test de Cardio hoy a las 7 y media 45 min', 'Test de Cardio|test|2027-01-13|19:30|45|||'],
  ['minisimulacro el sábado a las 9:30 2h 30', 'Minisimulacro|simulacro|2027-01-16|9:30|150|||'],
  ['prácticas de lunes a viernes de 8:00 a 14:30', 'Prácticas|practicas|2027-01-14|8:00|390|||FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR'],
  ['yoga todos los martes y jueves a las 20:00 hora y media', 'Yoga|gimnasio|2027-01-14|20:00|90|||FREQ=WEEKLY;BYDAY=TU,TH'],
  ['dentista el 3 de febrero a las 10:15', 'Dentista|recados|2027-02-03|10:15|30|||'],
  ['tutoría TFG 21/1 18:30', 'Tutoría TFG|tfg|2027-01-21|18:30|60|||'],
  ['llamar a mamá', 'Llamar a mamá|otro|2027-01-13||60|||'],
  ['comprar pan esta tarde a las 6', 'Comprar pan|recados|2027-01-13|18:00|30|||'],
  ['repasar soplos pasado mañana por la mañana a las 10 media hora', 'Repasar soplos|estudio|2027-01-15|10:00|30|||'],
  ['clase mañana por la tarde a las 5 menos cuarto dos horas', 'Clase|clase|2027-01-14|16:45|120|||'],
  ['correr el miércoles 8:00', 'Correr|gimnasio|2027-01-20|8:00|60|||'],
  ['correr el miércoles 18:00', 'Correr|gimnasio|2027-01-13|18:00|60|||'],
  ['cumple de Lucía el sábado que viene desde las 20:30 hasta las 0:30', 'Cumple de Lucía|quedada|2027-01-16|20:30|240|||'],
  ['desayuno 9:00', 'Desayuno|otro|2027-01-14|9:00|60|||'],
  ['40 preguntas de Cardiología mañana 17h', '40 preguntas de Cardiología|test|2027-01-14|17:00|45|||'],
  ['boda el 5 de enero', 'Boda|quedada|2028-01-05||60|||'],
  ['', '|otro|2027-01-13||60|||'],
]
it.each(CASOS)('%s', (frase, esperado) => {
  const e = interpretar(frase, AHORA, CATEGORIAS_INICIALES)
  expect([e.titulo, e.categoria, e.fecha, e.hora === null ? '' : aHora(e.hora), e.minutos, e.con ?? '', e.lugar ?? '', e.regla ?? ''].join('|')).toBe(esperado)
})
