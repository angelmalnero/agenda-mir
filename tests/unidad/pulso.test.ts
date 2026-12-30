import { expect, it } from 'vitest'
import { trazarPulso } from '../../src/compartido/pulso'

it('dibuja el mismo trazo que el diseño aprobado en móvil', () => {
  const p = trazarPulso([{ x: 193.9, esfuerzo: 5 }, { x: 215.7, esfuerzo: 4 }], 14, 332, 179.6, { base: 68, estilo: 'movil' })
  expect(p.pasado).toBe('M14.0 68.0L179.6 68.0')
  expect(p.futuro).toBe('M179.6 68.0L188.9 68.0L190.9 78.8L193.9 14.0L196.9 84.2L198.9 68.0L210.7 68.0L212.7 76.6L215.7 25.0L218.7 80.9L220.7 68.0L332.0 68.0')
})
it('y en PC', () => {
  const p = trazarPulso([{ x: 53, esfuerzo: 3 }, { x: 605.5, esfuerzo: 1 }], 0, 1360, 0, { base: 100, estilo: 'pc' })
  expect(p.futuro).toContain('L37.0 100.0L43.0 94.0L47.0 109.0L53.0 50.0L60.0 117.0L65.0 100.0L75.0 92.0L85.0 100.0')
  expect(p.futuro).toContain('L589.5 100.0L595.5 98.6L599.5 102.2L605.5 88.0L612.5 104.1L617.5 100.0L627.5 98.1L637.5 100.0')
})
it('aguanta el principio, el final y un día vacío', () => {
  for (const ahora of [-50, 0, 100, 500]) {
    const p = trazarPulso([], 0, 100, ahora, { base: 10, estilo: 'movil' })
    expect(`${p.pasado}${p.futuro}`).not.toMatch(/NaN|undefined/)
  }
})
