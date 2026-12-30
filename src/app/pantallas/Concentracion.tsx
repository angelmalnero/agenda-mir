import { useEffect, useId, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
import { poner } from '../../compartido/cambios'
import { acabar, asignaturaDe, cambiarRitmo, descansar, empezar, estadoDe, leerRitmo, minutosDeSesion, nombreRitmo, otroBloque, pausar, resumenEstudio, seguir, sesionActiva, type Fase } from '../../compartido/concentracion'
import { partirVuelta } from '../../compartido/pulso'
import { duracion, hoyEn, lunesDe, sumarDias } from '../../compartido/tiempo'
import { ASIGNATURAS, type Ajustes, type Inicio, type Sesion } from '../../compartido/valores'
import { guardar, useDatos } from '../datos/cola'
import { Consejo } from '../ui/Consejo'
import { Dialogo } from '../ui/Dialogo'
import { pantallaCompleta, prepararSonido, salirDeCompleta, useAviso, useCompleta, usePantallaEncendida, useSegundo } from '../ui/foco'
import { Fonen, type EstadoFonen } from '../ui/Fonen'
import { Abajo } from '../ui/iconos'
import { BarrasSemana } from './Estudio'

const DE_SERIE = ['50-10', '25-5', 'libre']
const reloj = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60)
  return `${h ? `${h}:${String(m).padStart(2, '0')}` : m}:${String(s % 60).padStart(2, '0')}`
}
const DICE: Record<Fase, string> = { foco: 'para descansar', pausa: 'en pausa', hecho: 'bloque hecho', descanso: 'de descanso', descansado: 'descanso hecho', acabada: '' }
const CARA: Record<Fase, EstadoFonen> = { foco: 'estudia', pausa: 'normal', hecho: 'celebra', descanso: 'normal', descansado: 'normal', acabada: 'normal' }
const minutos = (m: number) => duracion(Math.floor(m))

export function Concentracion() {
  const datos = useDatos()
  useEffect(() => { document.title = 'Concentración · Agenda'; return salirDeCompleta }, [])
  return datos ? <Dentro datos={datos} /> : <div className="verde min-h-dvh" />
}

function Dentro({ datos }: { datos: Inicio }) {
  const ir = useNavigate(), sitio = useLocation(), [q] = useSearchParams()
  const activa = sesionActiva(datos.sesiones)
  const evento = datos.eventos.find((e) => e.id === q.get('evento'))
  const [tema, ponerTema] = useState(evento?.titulo ?? '')
  const [elegida, elegir] = useState<string | null>()
  const [abierto, abrir] = useState<'asignatura' | 'ritmo' | 'salir' | null>(null)
  const ahora = useSegundo(activa), completa = useCompleta()
  const { ritmo, sonido, vibracion, pantalla_encendida, mostrar_fonen } = datos.ajustes

  const titulo = activa?.titulo ?? tema.trim()
  const asignatura = activa ? activa.asignatura : elegida !== undefined ? elegida : asignaturaDe(titulo, datos.sesiones)
  const e = activa ? estadoDe(activa, ahora) : null
  const fase = e?.fase ?? null
  useAviso(e?.avisa ?? null, sonido, vibracion)
  usePantallaEncendida(pantalla_encendida && fase === 'foco')

  const poner_ = (s: Sesion, texto: string | null = null) => guardar([poner('sesiones', s)], texto)
  const cambiarAjuste = (v: Partial<Ajustes>) => guardar([{ tabla: 'ajustes', tipo: 'poner', datos: v }])
  const irse = () => { if (sitio.key !== 'default') void ir(-1); else void ir('/', { replace: true }) }
  function terminar() {
    const t = Date.now(), s = acabar(activa!, t), m = Math.floor(minutosDeSesion(s, t))
    poner_(s, m ? `${duracion(m)} más de estudio` : 'Sesión terminada')
    irse()
  }
  function ponerRitmo(r: string) {
    cambiarAjuste({ ritmo: r })
    if (activa) { const n = cambiarRitmo(activa, r, Date.now()); if (n !== activa) poner_(n) }
  }
  const descanso = leerRitmo(ritmo).descanso ?? 10

  type Paso = 'empezar' | 'pausar' | 'seguir' | 'descansar' | 'otro'
  function hacer(paso: Paso) {
    if (sonido) prepararSonido()
    const t = Date.now()
    if (!activa) {
      pantallaCompleta()
      poner_(empezar({ titulo, asignatura, categoria: evento?.categoria ?? 'estudio', evento_id: evento?.id ?? null }, ritmo, t))
    } else poner_(paso === 'pausar' ? pausar(activa, t) : paso === 'descansar' ? descansar(activa, ritmo, t) : paso === 'otro' ? otroBloque(activa, ritmo, t) : seguir(activa, t))
  }
  const [principal, paso]: [string, Paso] = !fase ? ['Empezar', 'empezar'] : fase === 'foco' ? ['Pausar', 'pausar'] : fase === 'pausa' ? ['Seguir', 'seguir']
    : fase === 'hecho' ? [`Descansar ${descanso} min`, 'descansar'] : [fase === 'descanso' ? 'Volver a estudiar' : 'Empezar otro bloque', 'otro']
  const otra: [string, Paso] | null = fase === 'hecho' ? ['Otro bloque', 'otro'] : fase === 'foco' || fase === 'pausa' ? ['Descansar', 'descansar'] : null

  const objetivo = e ? e.objetivo : leerRitmo(ritmo).foco === null ? null : leerRitmo(ritmo).foco! * 60_000
  const llevado = e?.llevado ?? 0
  const cifra = reloj(objetivo === null ? Math.floor(llevado / 1000) * 1000 : objetivo - llevado)
  const dice = fase === 'foco' && objetivo === null ? 'estudiando' : fase ? DICE[fase] : objetivo === null ? 'sin límite' : 'de concentración'
  // Sin límite, el círculo da una vuelta cada hora.
  const v = partirVuelta(objetivo === null ? (llevado % 3_600_000) / 3_600_000 : objetivo ? llevado / objetivo : 0)

  const hoy = hoyEn(ahora), lunes = lunesDe(hoy)
  const semana = resumenEstudio(datos.sesiones, lunes, sumarDias(lunes, 6), ahora)

  return (
    <main className="foco verde">
      <div className="foco-arriba">
        <button className="enlace enlace-claro" onClick={() => (activa ? abrir('salir') : irse())}>Salir<span className="hidden pc:inline">&nbsp;de concentración</span></button>
        <span className="hidden text-sobre-verde-2 pc:block">{completa ? 'Avisos en silencio. Esc para salir de pantalla completa' : <button className="enlace enlace-claro" onClick={pantallaCompleta}>Pantalla completa</button>}</span>
        <button className="flex min-h-11 items-center gap-2 border-0 bg-transparent p-0 text-[1.0625rem] font-semibold pc:hidden" onClick={() => abrir('asignatura')}>{asignatura ?? 'Asignatura'}<Abajo className="size-3.5" /></button>
      </div>
      <div className="foco-cuerpo">
        <div className="foco-reloj">
          {activa || evento ? <h1 className="foco-tema">{titulo}</h1> : (
            <><h1 className="sr-only">Concentración</h1><input aria-label="Qué vas a estudiar" autoComplete="off" maxLength={200} enterKeyHint="done" placeholder="¿Qué vas a estudiar?" value={tema} onChange={(x) => ponerTema(x.target.value)}
              className="campo mb-3 max-w-80 bg-[var(--pozo)]! text-center text-[1.0625rem] text-white! placeholder:text-sobre-verde-2" /></>
          )}
          <button className="mb-3 hidden min-h-11 items-center gap-2 border-0 bg-transparent text-sobre-verde-2 pc:flex" onClick={() => abrir('asignatura')}>{asignatura ?? 'Elegir asignatura'}<Abajo className="size-3.5" /></button>
          <div className="monitor foco-circulo">
            <svg viewBox="0 0 340 340" className="block size-full" fill="none" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
              <path d={v.falta} stroke="#3F8177" strokeWidth="2.6" />
              <path d={v.hecho} className="luz" stroke="#EFFFFB" strokeWidth="3.4" />
              <circle className={fase === 'foco' || fase === 'descanso' ? 'late' : ''} cx={v.punto[0]} cy={v.punto[1]} r="7" fill="#FFDF8A" />
            </svg>
            <div className="absolute inset-0 grid place-content-center text-center">
              <div role="timer" className="foco-cifra">{cifra}</div>
              <div className="mt-1.5 text-sobre-verde-2 pc:text-xl">{dice}</div>
            </div>
          </div>
          <p className="sr-only" role="status">{fase === 'hecho' ? 'Bloque hecho. Descansa cuando quieras.' : fase === 'descansado' ? 'Descanso hecho. Empieza cuando quieras.' : ''}</p>
          {mostrar_fonen ? <Fonen estado={fase ? CARA[fase] : 'normal'} className="relative z-1 -mt-11 h-23.5 w-21 pc:hidden" /> : <div className="h-4 pc:hidden" />}
          <div className="foco-mandos">
            <Ritmos valor={ritmo} alElegir={ponerRitmo} />
            <button className="boton coral foco-boton" disabled={!titulo} onClick={() => hacer(paso)}>{principal}</button>
          </div>
          <div className="mt-2.5 flex w-full max-w-md flex-wrap justify-center gap-x-7 pc:mt-4">
            {otra && <button className="enlace enlace-claro" onClick={() => hacer(otra[1])}>{otra[0]}</button>}
            <span className="con-consejo"><button className="enlace enlace-claro" onClick={() => abrir('ritmo')}>Ritmo y avisos</button><Consejo de="concentracion">Aquí pones tu propio ritmo y si quieres que te avise con sonido.</Consejo></span>
            {activa && <button className="enlace enlace-claro" onClick={terminar}>Terminar</button>}
          </div>
        </div>
        <div className="foco-lado">
          {mostrar_fonen && <Fonen estado={fase ? CARA[fase] : 'normal'} className="absolute top-0 left-9 hidden h-33.5 w-30 pc:block" />}
          <section className="tarjeta hidden pc:block" aria-labelledby="t-semana">
            <div className="flex items-baseline justify-between gap-3"><h2 id="t-semana" className="m-0 text-xl font-semibold">Estudio esta semana</h2><Link to="/estudio" className="enlace cifras whitespace-nowrap">{minutos(semana.total)}</Link></div>
            <BarrasSemana dias={semana.dias} lunes={lunes} hoy={hoy} />
          </section>
          <div className="foco-hoja">
            <Link to="/estudio" className="cifras mb-1.5 flex min-h-11 items-center justify-between gap-3 text-inherit no-underline pc:hidden">
              <span>Hoy <b className="text-lg font-semibold">{minutos(semana.dias.get(hoy) ?? 0)}</b></span><span>Semana <b className="text-lg font-semibold">{minutos(semana.total)}</b></span>
            </Link>
            <Cruzado datos={datos} hoy={hoy} />
          </div>
        </div>
      </div>

      {abierto === 'asignatura' && <ElegirAsignatura valor={asignatura} alCerrar={() => abrir(null)} alElegir={(a) => { abrir(null); if (activa) poner_({ ...activa, asignatura: a }); else elegir(a) }} />}
      {abierto === 'ritmo' && <RitmoYAvisos ajustes={datos.ajustes} alRitmo={ponerRitmo} alCambiar={cambiarAjuste} alCerrar={() => abrir(null)} />}
      {abierto === 'salir' && activa && (
        <Dialogo titulo="¿Has terminado?" alCerrar={() => abrir(null)}>
          <p className="mt-0">Llevas {minutos(minutosDeSesion(activa, ahora))}. {fase === 'foco' ? 'Si sales sin terminar, el contador sigue.' : 'Puedes volver después y seguir donde estabas.'}</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button className="boton coral" onClick={terminar}>Terminar</button>
            <button className="boton plano" onClick={irse}>{fase === 'foco' ? 'Salir y que siga' : 'Seguir luego'}</button>
          </div>
        </Dialogo>
      )}
    </main>
  )
}

const Ritmos = ({ valor, alElegir }: { valor: string; alElegir: (r: string) => void }) => (
  <div role="radiogroup" aria-label="Ritmo" className="foco-ritmo">
    {(DE_SERIE.includes(valor) ? DE_SERIE : [...DE_SERIE, valor]).map((r) => <button key={r} role="radio" aria-checked={valor === r} onClick={() => alElegir(r)}>{nombreRitmo(r)}</button>)}
  </div>
)

function Cruzado({ datos, hoy }: { datos: Inicio; hoy: string }) {
  const id = useId()
  const [texto, escribir] = useState('')
  const luego = datos.apuntes.filter((a) => !a.hecho)
  return (
    <form onSubmit={(e) => {
      e.preventDefault()
      const t = texto.trim()
      if (!t) return
      guardar([poner('apuntes', { id: crypto.randomUUID(), version: 0, texto: t, hecho: false, fecha: hoy })])
      escribir('')
    }}>
      <label htmlFor={id} className="text-[1.0625rem] font-semibold">¿Se te ha cruzado algo?</label>
      <div className="mt-2 flex gap-2">
        <input id={id} className="campo min-h-11.5! min-w-0 flex-1 rounded-[13px]! max-pc:bg-tarjeta!" autoComplete="off" maxLength={500} enterKeyHint="done" placeholder="Apúntalo y sigue" value={texto} onChange={(e) => escribir(e.target.value)} />
        <button className="boton miel min-h-11.5! rounded-[13px]! px-4!">Apuntar</button>
      </div>
      {luego.length > 0 && (<>
        <p className="mt-2.5 mb-0 truncate text-sm text-texto-2 pc:hidden">Para luego: {luego.at(-1)!.texto}{luego.length > 1 && <> y <Link to="/estudio" className="text-inherit">{luego.length - 1} más</Link></>}</p>
        <ul className="m-0 mt-3 hidden list-none p-0 text-texto-2 pc:block">{luego.slice(-3).map((a) => <li key={a.id} className="truncate py-1">{a.texto}</li>)}</ul>
      </>)}
    </form>
  )
}

function ElegirAsignatura({ valor, alElegir, alCerrar }: { valor: string | null; alElegir: (a: string | null) => void; alCerrar: () => void }) {
  const [otra, escribir] = useState(valor && !(ASIGNATURAS as readonly string[]).includes(valor) ? valor : '')
  return (
    <Dialogo titulo="¿De qué asignatura?" alCerrar={alCerrar}>
      <div className="mt-3 flex flex-wrap gap-2">
        {ASIGNATURAS.map((a) => <button key={a} aria-pressed={a === valor} onClick={() => alElegir(a)} className="boton plano min-h-11! px-3! aria-pressed:bg-(--elegido) aria-pressed:text-white">{a}</button>)}
        <button aria-pressed={valor === null} onClick={() => alElegir(null)} className="boton plano min-h-11! px-3! aria-pressed:bg-(--elegido) aria-pressed:text-white">Ninguna</button>
      </div>
      <form className="mt-4 flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (otra.trim()) alElegir(otra.trim()) }}>
        <label className="min-w-0 flex-1 text-sm text-texto-2">Otra<input className="campo mt-1 min-h-11.5! text-base text-texto" maxLength={60} value={otra} onChange={(e) => escribir(e.target.value)} /></label>
        <button className="boton miel min-h-11.5!">Poner</button>
      </form>
    </Dialogo>
  )
}

function RitmoYAvisos({ ajustes: a, alRitmo, alCambiar, alCerrar }: { ajustes: Ajustes; alRitmo: (r: string) => void; alCambiar: (v: Partial<Ajustes>) => void; alCerrar: () => void }) {
  const actual = leerRitmo(a.ritmo)
  const [foco, ponerFoco] = useState(String(actual.foco ?? 45)), [pausa, ponerPausa] = useState(String(actual.descanso ?? 10))
  const f = Number(foco), d = Number(pausa), vale = Number.isInteger(f) && f >= 5 && f <= 180 && Number.isInteger(d) && d >= 1 && d <= 60
  const TOQUES = [['pantalla_encendida', 'Mantener la pantalla encendida', 'Mientras corre el contador.'], ['sonido', 'Sonido al acabar', 'Dos notas suaves.'], ['vibracion', 'Vibrar al acabar', 'Si el dispositivo puede.']] as const
  return (
    <Dialogo titulo="Ritmo y avisos" alCerrar={alCerrar}>
      <form className="mt-3 grid grid-cols-[1fr_1fr_auto] items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (vale) { alRitmo(`${f}-${d}`); alCerrar() } }}>
        <label className="text-sm text-texto-2">Estudio, min<input inputMode="numeric" className="campo cifras mt-1 min-h-11.5! text-base text-texto" value={foco} onChange={(e) => ponerFoco(e.target.value)} /></label>
        <label className="text-sm text-texto-2">Descanso, min<input inputMode="numeric" className="campo cifras mt-1 min-h-11.5! text-base text-texto" value={pausa} onChange={(e) => ponerPausa(e.target.value)} /></label>
        <button className="boton miel min-h-11.5!" disabled={!vale}>Usar</button>
      </form>
      {!vale && <p className="mt-2 mb-0 text-sm" role="alert">Entre 5 y 180 minutos de estudio, y entre 1 y 60 de descanso.</p>}
      <div className="mt-3">
        {TOQUES.map(([k, t, n]) => (
          <div key={k} className="fila py-1.5"><span id={`f-${k}`}><b className="font-semibold">{t}</b><br /><span className="text-sm text-texto-2">{n}</span></span>
            <button role="switch" aria-checked={a[k]} aria-labelledby={`f-${k}`} className="interruptor" onClick={() => { if (k === 'sonido') prepararSonido(); alCambiar({ [k]: !a[k] }) }} /></div>
        ))}
      </div>
      <p className="mt-2 mb-4 text-sm text-texto-2">Solo silencio mis avisos. Los de otras apps se callan con el modo No molestar del móvil. Con la app cerrada, de momento no puedo avisarte.</p>
      <button className="boton plano" onClick={alCerrar}>Listo</button>
    </Dialogo>
  )
}
