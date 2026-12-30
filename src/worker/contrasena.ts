// Sin letras ni números que se confundan al dictarla: 0/o, 1/l/i.
const LETRAS = 'abcdefghjkmnpqrstuvwxyz23456789'

/** Contraseña temporal legible: 5 grupos de 4, unos 98 bits. */
export function contrasenaTemporal(): string {
  const salida: string[] = []
  while (salida.length < 20) {
    // Se descartan los valores que sesgarían el reparto.
    for (const b of crypto.getRandomValues(new Uint8Array(32))) {
      if (b < 248 && salida.length < 20) salida.push(LETRAS[b % 31]!)
    }
  }
  return salida.join('').replace(/(.{4})(?=.)/g, '$1-')
}
