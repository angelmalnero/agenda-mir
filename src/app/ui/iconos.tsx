import type { Icono } from '../../compartido/valores'

const D: Record<Icono, string> = {
  hospital: 'M5 21V6a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v15M3 21h18M12 7.500v6M9 10.500h6M10 21v-3.500h4V21',
  clase: 'M3 5h18v11H3zM8 21l4-5 4 5M8 9.500h8M8 12.500h5',
  libro: 'M12 6.500C10 5 7 4.500 3.500 5v13.500c3.500-.5 6.500 0 8.500 1.500 2-1.500 5-2 8.500-1.500V5C17 4.500 14 5 12 6.500zM12 6.500V20',
  test: 'M9 4H6a1.500 1.500 0 0 0-1.500 1.500v14A1.500 1.500 0 0 0 6 21h12a1.500 1.500 0 0 0 1.500-1.500v-14A1.500 1.500 0 0 0 18 4h-3M9 2.500h6v3.500H9zM8.500 13.500l2.500 2.500 4.500-5',
  copa: 'M7 4h10v5a5 5 0 0 1-10 0zM7 5.500H3.500C3.500 9 5 10.500 7.500 11M17 5.500h3.500c0 3.500-1.500 5-4 5.500M12 14v4M8 21h8M9.500 18h5',
  pluma: 'M4 20l1-4.500L16.500 4a2 2 0 0 1 3 3L8 18.500zM14.500 6.500l3 3',
  pesa: 'M7 7v10M17 7v10M3.500 9.500v5M20.500 9.500v5M7 12h10',
  taza: 'M4 9h12.500v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM16.500 10.500H18a2.500 2.500 0 0 1 0 5.500h-1.700M8 3v2.500M12 3v2.500',
  luna: 'M20 14.500A8.500 8.500 0 1 1 9.500 4a7 7 0 0 0 10.500 10.500z',
  bolsa: 'M5 8h14l1 12.500H4zM8.500 10.500V7a3.500 3.500 0 0 1 7 0v3.500',
  punto: 'M12 7.500a4.500 4.500 0 1 1 0 9 4.500 4.500 0 0 1 0-9z',
}
export const Dibujo = ({ d, className = 'size-5', grosor = 2 }: { d: string; className?: string; grosor?: number }) => (
  <svg className={`${className} flex-none`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={grosor} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
)
export const IconoCategoria = ({ icono, className }: { icono: Icono; className?: string }) => <Dibujo d={D[icono] ?? D.punto} {...(className ? { className } : {})} />

export const Izquierda = () => <Dibujo d="M15 5l-7 7 7 7" grosor={3} />
export const Derecha = () => <Dibujo d="M9 5l7 7-7 7" grosor={3} />
export const Abajo = ({ className = 'size-4' }: { className?: string }) => <Dibujo d="M5 9l7 7 7-7" grosor={3} className={className} />
export const Cruz = () => <Dibujo d="M6 6l12 12M18 6L6 18" grosor={2.5} />
export const Flecha = () => <svg width="20" height="14" viewBox="0 0 20 14" fill="none" stroke="#C4553F" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label="pasa a"><path d="M2 7h15M12 2l5 5-5 5" /></svg>

/** Casilla de "Lo importante". */
export const Casilla = ({ puesta }: { puesta: boolean }) => (
  <svg className="casilla" viewBox="0 0 26 26" aria-hidden="true">
    <rect x="2" y="3.5" width="22" height="21" rx="7" fill="var(--marca-canto)" />
    <rect x="2" y="1.5" width="22" height="21" rx="7" fill={puesta ? 'var(--marca)' : 'var(--marca-vacia)'} stroke="var(--marca-borde)" strokeWidth="2" />
    <path d="M8 12.5l3.5 3.5L18 9" fill="none" stroke="#FFF" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" pathLength="1" strokeDasharray="1" strokeDashoffset={puesta ? 0 : 1} className="transition-[stroke-dashoffset] duration-200" opacity={puesta ? 1 : 0} />
  </svg>
)
