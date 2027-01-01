import { useId, type ReactNode } from 'react'

export type EstadoFonen = 'normal' | 'estudia' | 'bosteza' | 'duerme' | 'celebra'
export type AccesorioFonen = 'bufanda' | 'sobre'

const TRAZO = { fill: 'none', stroke: '#0A3F3B', strokeWidth: 3.2, strokeLinecap: 'round' } as const
const ojosAbiertos = (
  <>
    <circle cx="50" cy="84" r="4" fill="#0A3F3B" /><circle cx="70" cy="84" r="4" fill="#0A3F3B" />
    <circle cx="51.4" cy="82.6" r="1.3" fill="#FFF" /><circle cx="71.4" cy="82.6" r="1.3" fill="#FFF" />
  </>
)
const ojosCerrados = <path d="M45.5 84q4.5 4 9 0M65.5 84q4.5 4 9 0" {...TRAZO} />
const sonrisa = <path d="M53 93q7 7 14 0" {...TRAZO} />

const CONFETI = [[10, 40, 20, '#FFDF8A'], [4, 66, 50, '#FF9B85'], [108, 44, 40, '#8AD0C4'], [112, 72, 15, '#FFDF8A'], [58, 6, 30, '#8AD0C4'], [16, 98, 65, '#CCD5F3'], [103, 98, 30, '#FF9B85']] as const

const CARAS: Record<EstadoFonen, ReactNode> = {
  normal: <>{ojosAbiertos}{sonrisa}</>,
  estudia: <>{ojosCerrados}{sonrisa}</>,
  bosteza: (
    <>
      <path d="M45.5 82q4.5 -3 9 0M65.5 82q4.5 -3 9 0" {...TRAZO} />
      <ellipse cx="60" cy="95" rx="6" ry="7.5" fill="#0A3F3B" /><ellipse cx="60" cy="99" rx="3.8" ry="2.8" fill="#FF9B85" />
    </>
  ),
  duerme: (
    <>
      {ojosCerrados}<path d="M57 94h6" {...TRAZO} />
      <g fill="none" stroke="#CDEBE3" strokeLinecap="round" strokeLinejoin="round">
        <path d="M98 52h6.4l-6.4 7.2h6.4" strokeWidth="2.08" /><path d="M106 36h8.4l-8.4 9.45h8.4" strokeWidth="2.73" />
      </g>
    </>
  ),
  celebra: (
    <>
      <path d="M45.5 85q4.5 -6 9 0M65.5 85q4.5 -6 9 0" {...TRAZO} />
      <path d="M51 91h18a9 9 0 0 1 -18 0z" fill="#0A3F3B" /><path d="M55.5 98.5a5 3.5 0 0 1 9 0z" fill="#FF9B85" />
      {CONFETI.map(([x, y, g, c]) => <rect key={`${x}-${y}`} x={x} y={y} width="6" height="6" rx="1.5" transform={`rotate(${g} ${x} ${y})`} fill={c} />)}
    </>
  ),
}

const bufanda = (
  <>
    <path d="M80 108l5 20 10-3-6-21z" fill="#C93F4F" /><path d="M83 118l10-3M84.5 124l10-3" stroke="#FFD9CF" strokeWidth="2.2" />
    <path d="M25 97q35 27 70 0q4 5 1 11q-36 26 -72 0q-3 -6 1 -11z" fill="#E2566A" />
    <path d="M36 104l-3 10M49 109l-1.5 10.5M62 110.5l.5 10.5M75 108l3 10M87 102l4 9" stroke="#FFD9CF" strokeWidth="2.4" strokeLinecap="round" />
  </>
)
const sobre = (
  <g transform="rotate(-5 60 112)">
    <rect x="40" y="101" width="40" height="26" rx="4" fill="#FFF6DD" stroke="#D2A93F" strokeWidth="1.5" /><path d="M41 103l19 13 19-13" fill="none" stroke="#D2A93F" strokeWidth="2" />
    <path d="M60 122c-5-3.5-7-6-7-8.5a3.6 3.6 0 0 1 7-1.2a3.6 3.6 0 0 1 7 1.2c0 2.5-2 5-7 8.5z" fill="#E2566A" />
  </g>
)
interface Props { estado?: EstadoFonen; accesorios?: readonly AccesorioFonen[]; className?: string; quieto?: boolean }

export function Fonen({ estado = 'normal', accesorios = [], className = '', quieto = false }: Props) {
  const id = useId()
  const aro = `aro${id}`, cara = `cara${id}`
  return (
    <svg className={`${quieto ? '' : 'ladea'} block flex-none ${className}`} viewBox="0 0 120 134" role="img" aria-label="Fonen, la mascota">
      <defs>
        <radialGradient id={aro} cx="35%" cy="25%" r="85%"><stop offset="0" stopColor="#FFC2B2" /><stop offset=".5" stopColor="#FF9179" /><stop offset="1" stopColor="#D9634B" /></radialGradient>
        <radialGradient id={cara} cx="40%" cy="30%" r="80%"><stop offset="0" stopColor="#FFF" /><stop offset=".7" stopColor="#F1FAF7" /><stop offset="1" stopColor="#C6DFD8" /></radialGradient>
      </defs>
      <ellipse cx="60" cy="129" rx="30" ry="4" fill="#021F1C" opacity=".4" />
      <g fill="none" strokeLinecap="round">
        <path d="M60 56V46C60 30 30 38 27 12M60 46C60 30 90 38 93 12" stroke="#C9972B" strokeWidth="10" />
        <path d="M59 56V45C59 29 29 37 26 12M59 45C61 29 89 37 92 12" stroke="#FFDF8A" strokeWidth="6" />
        <path d="M27 12L36 6M93 12L84 6" stroke="#FFF" strokeWidth="11" />
        <path d="M48 117v9M72 117v9" stroke="#E7BC55" strokeWidth="8" />
      </g>
      <circle cx="60" cy="86" r="37" fill={`url(#${aro})`} /><circle cx="60" cy="86" r="28" fill="#C4553F" /><circle cx="60" cy="87" r="27" fill={`url(#${cara})`} />
      <path d="M30 75a33 33 0 0 1 17-18" fill="none" stroke="#FFF" strokeWidth="4" strokeLinecap="round" opacity=".75" />
      <circle cx="43" cy="92" r="3.6" fill="#FFB3A3" /><circle cx="77" cy="92" r="3.6" fill="#FFB3A3" />
      {CARAS[estado]}
      {accesorios.includes('bufanda') && bufanda}
      {accesorios.includes('sobre') && sobre}
    </svg>
  )
}
