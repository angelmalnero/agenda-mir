/** Lo que cabe en la base de datos. */
const MAXIMO = 80_000

/** Reduce una foto en el propio dispositivo. Al volver a dibujarla se pierden también la ubicación y los demás datos que lleva dentro. */
export async function reducirFoto(archivo: File): Promise<string> {
  const img = await createImageBitmap(archivo)
  const lienzo = document.createElement('canvas')
  try {
    for (const [ancho, calidad] of [[1100, .62], [900, .55], [720, .5], [560, .42], [400, .35]] as const) {
      const k = Math.min(1, ancho / Math.max(img.width, img.height * 1.6))
      lienzo.width = Math.max(1, Math.round(img.width * k)); lienzo.height = Math.max(1, Math.round(img.height * k))
      const c = lienzo.getContext('2d')!
      c.fillStyle = '#fff'; c.fillRect(0, 0, lienzo.width, lienzo.height); c.drawImage(img, 0, 0, lienzo.width, lienzo.height)
      const url = lienzo.toDataURL('image/jpeg', calidad)
      if (url.length <= MAXIMO) return url
    }
  } finally { img.close() }
  throw new Error('no cabe')
}
