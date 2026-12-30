import { useEffect } from 'react'
import { AJUSTES_INICIALES, type Ajustes } from '../../compartido/valores'
import { dentroDe, minutosDelDia } from '../../compartido/tiempo'
import { useAhora } from '../ui/useAhora'
import { useInicio } from './consultas'

export const temaEfectivo = (a: Ajustes, ahora: Date): 'quirofano' | 'guardia' =>
  a.tema === 'auto' ? (dentroDe(minutosDelDia(ahora), a.guardia_desde, a.guardia_hasta) ? 'guardia' : 'quirofano') : a.tema

export function useAjustes(id: string): Ajustes {
  return useInicio(id).data?.ajustes ?? AJUSTES_INICIALES
}

/** Aplica tema y tamaño de letra, y los recuerda para el próximo arranque. */
export function useAspecto(id: string) {
  const datos = useInicio(id).data
  const ahora = useAhora()
  const tema = datos && temaEfectivo(datos.ajustes, ahora)
  const texto = datos?.ajustes.tamano_texto
  useEffect(() => {
    if (!tema || !texto) return
    document.documentElement.dataset.tema = tema
    document.documentElement.dataset.texto = texto
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', tema === 'guardia' ? '#0A322E' : '#0C4F49')
    try { localStorage.setItem('aspecto', JSON.stringify({ tema, texto })) } catch { /* sin almacenamiento */ }
  }, [tema, texto])
}
