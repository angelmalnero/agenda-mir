// Valores y tipos que comparten la web y la API. Aquí no se importa zod, para no cargarlo en el navegador.
export const TEMAS = ['quirofano', 'guardia', 'auto'] as const
export const TAMANOS = ['normal', 'grande', 'enorme'] as const
export const ETAPAS = ['sexto', 'intensivo'] as const
export const LARGO_MINIMO_CONTRASENA = 12

export type Tema = (typeof TEMAS)[number]
export type TamanoTexto = (typeof TAMANOS)[number]
export type Etapa = (typeof ETAPAS)[number]

export interface Ajustes { tema: Tema; guardia_desde: string; guardia_hasta: string; tamano_texto: TamanoTexto; mostrar_fonen: boolean }
export interface Perfil { apodo: string | null; etapa: Etapa; tour_visto_en: string | null }
export interface Inicio { perfil: Perfil; ajustes: Ajustes }
export interface Cuenta { id: string; email: string; rol: string; activa: boolean; temporal: boolean; ultima_entrada: string | null }
export interface ContrasenaTemporal { id: string; contrasena: string }

export const AJUSTES_INICIALES: Ajustes = {
  tema: 'quirofano', guardia_desde: '21:30', guardia_hasta: '07:30', tamano_texto: 'normal', mostrar_fonen: true,
}
export const PERFIL_INICIAL: Perfil = { apodo: null, etapa: 'sexto', tour_visto_en: null }
