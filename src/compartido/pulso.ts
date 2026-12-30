/** Un latido: dónde cae (x) y cuánto exige (1 a 5). */
export interface Latido { x: number; esfuerzo: number }
export interface Lienzo { base: number; estilo: 'movil' | 'pc' }

// Altura del pico para cada esfuerzo, medida en el diseño aprobado.
const ALTURA = { movil: [7, 15, 32, 43, 54], pc: [12, 24, 50, 68, 86] } as const
const n = (v: number) => v.toFixed(1)

function forma({ x, esfuerzo }: Latido, { base, estilo }: Lienzo): [number, number][] {
  const h = ALTURA[estilo][Math.min(5, Math.max(1, Math.round(esfuerzo))) - 1]!
  if (estilo === 'movil') return [[x - 5, base], [x - 3, base + h * .2], [x, base - h], [x + 3, base + h * .3], [x + 5, base]]
  return [[x - 16, base], [x - 10, base - h * .12], [x - 6, base + h * .18], [x, base - h], [x + 7, base + h * .34], [x + 12, base], [x + 22, base - h * .16], [x + 32, base]]
}

/** Traza el pulso entre `desde` y `hasta`, partido en lo ya vivido y lo que queda. */
export function trazarPulso(latidos: readonly Latido[], desde: number, hasta: number, ahora: number, lienzo: Lienzo) {
  const puntos: [number, number][] = [[desde, lienzo.base]]
  for (const l of [...latidos].sort((a, b) => a.x - b.x)) {
    for (const p of forma(l, lienzo)) if (p[0] > puntos.at(-1)![0] && p[0] < hasta) puntos.push(p)
  }
  puntos.push([hasta, lienzo.base])
  const x = Math.min(hasta, Math.max(desde, ahora))
  const i = puntos.findIndex((p) => p[0] >= x)
  const [a, b] = [puntos[Math.max(0, i - 1)]!, puntos[i]!]
  const y = b[0] === a[0] ? b[1] : a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0])
  const linea = (ps: [number, number][]) => ps.map((p, k) => `${k ? 'L' : 'M'}${n(p[0])} ${n(p[1])}`).join('')
  return { pasado: linea([...puntos.slice(0, i), [x, y]]), futuro: linea([[x, y], ...puntos.slice(i)]), ahora: { x, y } }
}

/** Una actividad larga late varias veces: más o menos una por hora. */
export function latidosDe(desde: number, minutos: number): number[] {
  const n = Math.max(1, Math.ceil((minutos - 15) / 65))
  return Array.from({ length: n }, (_, i) => desde + (minutos * (i + .5)) / n)
}
/** El dibujo de los cinco esfuerzos, para elegir uno. */
export function picoSuelto(esfuerzo: number): string {
  const h = [6, 13, 20, 27, 34][esfuerzo - 1]!
  return `M8 38h12l3 ${(h * .18).toFixed(1)}l4 -${h}l5 ${(h * 1.25).toFixed(1)}l3 -${(h * .43).toFixed(1)}h13`
}

const vuelta = (r: number, grados: number): [number, number] => { const a = ((grados - 90) * Math.PI) / 180; return [170 + r * Math.cos(a), 170 + r * Math.sin(a)] }
/** El pulso en círculo de la concentración: veinte latidos por vuelta, empezando arriba. Lienzo de 340. */
export const PULSO_REDONDO = (() => {
  const LATIDO = [[7.2, 133], [8.1, 159], [9, 129], [9.9, 129], [10.8, 142], [11.7, 142]] as const
  const puntos: [number, number][] = []
  for (let g = 0; g <= 360; g += .9) {
    const l = LATIDO.find((x) => Math.abs((g % 18) - x[0]) < .01)
    puntos.push(vuelta(l ? l[1] : 138, g))
  }
  return puntos
})()
/** Parte la vuelta en lo que va hecho y lo que falta. */
export function partirVuelta(parte: number) {
  const i = Math.round(Math.min(1, Math.max(0, parte)) * (PULSO_REDONDO.length - 1))
  const linea = (l: readonly [number, number][]) => (l.length > 1 ? l.map((q, k) => `${k ? 'L' : 'M'}${n(q[0])} ${n(q[1])}`).join('') : '')
  return { hecho: linea(PULSO_REDONDO.slice(0, i + 1)), falta: linea(PULSO_REDONDO.slice(i)), punto: PULSO_REDONDO[i]! }
}
