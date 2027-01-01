import { useEffect } from 'react'
import { AJUSTES_INICIALES, type Ajustes } from '../../compartido/valores'
import { dentroDe, minutosDelDia } from '../../compartido/tiempo'
import { useAhora } from '../ui/useAhora'
import { useDatos } from './cola'

export const temaEfectivo = (a: Ajustes, ahora: Date): 'quirofano' | 'guardia' =>
  a.tema === 'auto' ? (dentroDe(minutosDelDia(ahora), a.guardia_desde, a.guardia_hasta) ? 'guardia' : 'quirofano') : a.tema

export const useAjustes = (): Ajustes => useDatos()?.ajustes ?? AJUSTES_INICIALES

/** Aplica tema y tamaño de letra, y los recuerda para el próximo arranque. */
export function useAspecto() {
  const datos = useDatos()
  const ahora = useAhora()
  const tema = datos && temaEfectivo(datos.ajustes, ahora)
  const texto = datos?.ajustes.tamano_texto, densidad = datos?.ajustes.densidad
  useEffect(() => {
    if (!tema || !texto || !densidad) return
    document.documentElement.dataset.tema = tema
    document.documentElement.dataset.texto = texto
    document.documentElement.dataset.densidad = densidad
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', tema === 'guardia' ? '#0A322E' : '#0C4F49')
    try { localStorage.setItem('aspecto', JSON.stringify({ tema, texto, densidad })) } catch { /* sin almacenamiento */ }
  }, [tema, texto, densidad])
}
