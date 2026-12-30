import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { partirVuelta } from '../../compartido/pulso'
import { guardar, useDatos } from '../datos/cola'
import { Fonen } from '../ui/Fonen'
import '../estilos/tour.css'

const Ficha = ({ color, className = '', children }: { color: string; className?: string; children: ReactNode }) =>
  <div className={`c-${color} rounded-[13px] bg-(--c) px-3 py-2.5 text-[.9375rem] leading-tight font-semibold text-(--ct) shadow-[inset_0_1.5px_0_rgb(255_255_255/.45),0_5px_12px_rgb(0_0_0/.2)] ${className}`}>{children}</div>

const PULSO = 'M0 84L21 84L25 79.9L28 90.8L32 50L37 95.6L41 84L57 84L61 79.2L64 92L68 44L73 97.6L77 84L93 84L97 79.9L100 90.8L104 50L109 95.6L113 84L141 84L145 77L148 95.6L152 26L157 103.7L161 84L178 84'
const LUEGO = 'M178 84L191 84L195 79.2L198 92L202 44L207 97.6L211 84L227 84L231 76.8L234 96L238 24L243 104.4L247 84L279 84L283 80.9L286 89.2L290 58L295 92.8L299 84L326 84'
const VUELTA = partirVuelta(1).hecho

const Hola = () => (
  <div className="relative grid h-[300px] w-[326px] place-items-center">
    {[0, 1, 2].map((i) => <i key={i} aria-hidden="true" className={`onda onda-${i} absolute size-[230px] rounded-full border-3 border-solid border-[#7dcdbe]`} />)}
    <div className="entra"><Fonen className="h-60 w-53.5" /></div>
  </div>
)
const Pulso = () => (
  <div className="w-[326px]">
    <div className="flex h-[74px] justify-end pr-3.5"><div className="entra -mb-[7px]"><Fonen className="h-[74px] w-[66px]" /></div></div>
    <div className="monitor overflow-hidden rounded-[20px]!">
      <svg viewBox="0 0 326 150" className="block w-full" fill="none" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
        <path d={PULSO + LUEGO.replace('M', 'L')} stroke="#3F8177" strokeWidth="2.5" />
        <path className="luz traza" pathLength="1" d={PULSO} stroke="#EFFFFB" strokeWidth="3.2" />
        <g className="sube espera-25"><circle className="late" cx="178" cy="84" r="7" fill="#FFDF8A" /></g>
      </svg>
    </div>
    <div className="mt-5 flex justify-between gap-2"><Ficha color="menta" className="sube espera-5">Prácticas</Ficha><Ficha color="verde" className="sube espera-12">Estudio</Ficha><Ficha color="agua" className="sube espera-18">Gimnasio</Ficha></div>
  </div>
)
const Escribir = () => (
  <div className="flex w-[326px] flex-col gap-4.5 text-[#0a3f3b]">
    <div className="rounded-[18px] bg-white px-4 py-[17px] text-[1.0625rem] shadow-[0_2px_0_#c5e0d9]"><span className="teclea inline-block whitespace-nowrap">café con Marta el jueves 19:45</span></div>
    <div className="sube espera-21 flex items-center gap-3.5 rounded-[22px] bg-white p-4.5 shadow-[0_2px_0_#c5e0d9]"><i aria-hidden="true" className="h-12.5 w-2 rounded bg-coral" /><div><b className="text-[1.1875rem] font-semibold">Café con Marta</b><div>Jueves, de 19:45 a 20:45</div></div></div>
    <div className="sube espera-28 flex items-center gap-2.5 self-end rounded-2xl bg-white px-4 py-2.5 font-semibold">
      <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true"><circle cx="13" cy="13" r="12" fill="#0E5A54" /><path d="M7.5 13.5l3.5 3.5 7-7.5" fill="none" stroke="#FFF" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" /></svg>Te cabe
    </div>
  </div>
)
const NoLlegas = () => (
  <div className="grid w-[326px] grid-cols-2 gap-3">
    <div className="tour-dia min-h-[250px]"><b className="font-semibold">Hoy</b><Ficha color="miel">Test corto</Ficha><div className="h-[58px] rounded-[13px] border-2 border-dashed border-[#4e9488]" /><Ficha color="salmon">Cena</Ficha></div>
    <div className="tour-dia"><b className="font-semibold">Viernes</b><Ficha color="lila">TFG</Ficha><Ficha color="verde" className="muda relative z-2 h-[58px] text-sm!">Valvulopatías<div className="font-normal">17:00</div></Ficha></div>
  </div>
)
const Foco = () => (
  <div className="relative flex h-[316px] w-[326px] justify-center">
    <div className="monitor relative size-[280px] rounded-full!">
      <svg viewBox="0 0 340 340" className="block size-full" fill="none" strokeLinejoin="round" aria-hidden="true"><path d={VUELTA} stroke="#3F8177" strokeWidth="2.9" /><path className="luz traza lenta" pathLength="1" d={VUELTA} stroke="#EFFFFB" strokeWidth="3.9" /></svg>
      <div className="absolute inset-0 grid place-items-center text-[3.375rem] font-semibold tracking-tight">50:00</div>
    </div>
    <div className="entra absolute bottom-0"><Fonen estado="estudia" className="h-[85px] w-[76px]" /></div>
  </div>
)

// El de la IA se añade cuando exista.
const PASOS: { titulo: string; texto: string; escena: () => ReactNode }[] = [
  { titulo: 'Hola, soy Fonen', texto: 'Te ayudo a que quepa todo: hospital, MIR, TFG y tu vida. Te lo enseño en un minuto.', escena: Hola },
  { titulo: 'Tu día es un pulso', texto: 'Cada pico es algo que te toca. La línea se enciende según avanza el día, y el punto amarillo es ahora.', escena: Pulso },
  { titulo: 'Escríbelo como hablas', texto: 'Pulsa el botón + y cuéntamelo. Yo lo coloco y te digo si te cabe.', escena: Escribir },
  { titulo: '¿Hoy no llegas? No pasa nada', texto: 'Un botón deja lo justo para hoy y busca hueco para lo demás. Tú lo revisas antes.', escena: NoLlegas },
  { titulo: 'Concéntrate sin mirar el reloj', texto: 'A pantalla completa, con descansos cuando tú quieras. Las horas de estudio se cuentan solas.', escena: Foco },
]

export function Tour() {
  const datos = useDatos(), ir = useNavigate()
  const [paso, ponerPaso] = useState(0)
  const toque = useRef<[number, number] | null>(null)
  const ultimo = paso === PASOS.length - 1, porHacer = !datos?.perfil.bienvenida_en
  const a = (n: number) => ponerPaso(Math.min(PASOS.length - 1, Math.max(0, n)))
  function acabar() {
    if (datos && !datos.perfil.tour_visto_en) guardar([{ tabla: 'perfiles', tipo: 'poner', datos: { tour_visto_en: new Date().toISOString() } }])
    void ir(porHacer ? '/bienvenida' : '/', { replace: true })
  }
  useEffect(() => {
    document.title = 'Tour · Agenda'
    const f = (e: KeyboardEvent) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) ponerPaso((p) => Math.min(PASOS.length - 1, Math.max(0, p + d))) }
    addEventListener('keydown', f)
    return () => removeEventListener('keydown', f)
  }, [])
  const { titulo, texto, escena: Escena } = PASOS[paso]!
  return (
    <main className="tour verde"
      onTouchStart={(e) => { const t = e.touches[0]!; toque.current = [t.clientX, t.clientY] }}
      onTouchEnd={(e) => {
        const t = e.changedTouches[0]!, de = toque.current
        toque.current = null
        if (!de) return
        const x = t.clientX - de[0], y = t.clientY - de[1]
        if (Math.abs(x) > 50 && Math.abs(x) > 1.5 * Math.abs(y)) a(paso + (x < 0 ? 1 : -1))
      }}>
      <div className="flex items-center justify-between"><span className="text-sobre-verde-2">Paso {paso + 1} de {PASOS.length}</span><button className="enlace enlace-claro" onClick={acabar}>Saltar<span className="hidden pc:inline">&nbsp;el tour</span></button></div>
      <div className="tour-cuerpo">
        <div className="tour-escena" key={paso}><div className="tour-lienzo"><Escena /></div></div>
        <div className="tour-lado">
          <div className="tour-texto" aria-live="polite"><div key={paso} className="sube"><h1>{titulo}</h1><p>{texto}</p></div></div>
          <div role="group" aria-label="Pasos" className="mb-3 -ml-2 flex">
            {PASOS.map((p, i) => <button key={p.titulo} aria-label={`Ir al paso ${i + 1}`} aria-pressed={i === paso} className="tour-punto" onClick={() => a(i)}><span /></button>)}
          </div>
          <div className="flex gap-3">
            {paso > 0 && <button className="min-h-14.5 rounded-[18px] border-0 bg-[#17665e] px-6 text-[1.0625rem] font-medium text-white" onClick={() => a(paso - 1)}>Atrás</button>}
            <button className="boton coral min-h-14.5! flex-1 rounded-[18px]! text-[1.1875rem]" onClick={() => (ultimo ? acabar() : a(paso + 1))}>{!ultimo ? 'Siguiente' : porHacer ? 'Preparar mi agenda' : 'Listo'}</button>
          </div>
        </div>
      </div>
    </main>
  )
}
