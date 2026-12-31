import { useId, useMemo, useState, type ReactNode } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { buscarHuecos, encaja, ocurrencia, type Encaje } from '../../compartido/agenda'
import { borrarEvento, editarEvento, nuevoEvento, poner, reglaSemanal, type Alcance, type Edicion } from '../../compartido/cambios'
import { correccionDe } from '../../compartido/mir'
import { interpretar } from '../../compartido/frase'
import { picoSuelto } from '../../compartido/pulso'
import { aInstante, diaRelativo, diaSemana, duracion, horaDe, hoyEn, local, mayuscula, sumarDias } from '../../compartido/tiempo'
import { ESTUDIO, type Evento, type Inicio } from '../../compartido/valores'
import { guardar, useDatos } from '../datos/cola'
import { PreguntarAlcance } from '../ui/Alcance'
import { CampoDia, CampoHora, DiasSemana } from '../ui/Fecha'
import { pantallaCompleta } from '../ui/foco'
import { Interruptor } from '../ui/Mir'
import { Pantalla } from '../ui/Pantalla'
import { useAhora } from '../ui/useAhora'

interface Ficha {
  titulo: string; categoria: string; fecha: string; hora: number | null; minutos: number
  esfuerzo: number | null; movible: boolean | null; viaje: number; lugar: string; con: string; notas: string; regla: string | null; hasta: string | null
}
const NADA = (hoy: string): Ficha => ({ titulo: '', categoria: 'otro', fecha: hoy, hora: null, minutos: 60, esfuerzo: null, movible: null, viaje: 0, lugar: '', con: '', notas: '', regla: null, hasta: null })
const limpio = (t: string) => t.trim() || null

export function Anadir() {
  const datos = useDatos()
  const [q] = useSearchParams()
  const hoy = hoyEn(useAhora())
  if (!datos) return <Pantalla nombre="Añadir" enfocada titulo="Añadir">{null}</Pantalla>
  const de: Partial<Ficha> = {}
  if (q.get('dia')) { de.fecha = q.get('dia')!; de.hora = Number(q.get('min')) }
  if (q.get('inicio')) { const l = local(Number(q.get('inicio'))); de.fecha = l.fecha; de.hora = l.min }
  if (q.get('minutos')) de.minutos = Number(q.get('minutos'))
  if (q.get('categoria')) de.categoria = q.get('categoria')!
  return <Formulario key={q.toString()} datos={datos} base={NADA(hoy)} fijados={de} />
}

export function Editar() {
  const datos = useDatos()
  const { id, fecha } = useParams()
  if (!datos) return <Pantalla nombre="Cambiar" enfocada titulo="Cambiar">{null}</Pantalla>
  const e = datos.eventos.find((x) => x.id === id)
  if (!e || !fecha) return <Navigate to="/agenda" replace />
  const o = ocurrencia(e, fecha, datos.categorias), l = local(o.inicio)
  return <Formulario key={`${id}${fecha}`} datos={datos} evento={e} vez={fecha} fijados={{}} base={{
    titulo: e.titulo, categoria: e.categoria, fecha: l.fecha, hora: l.min, minutos: e.minutos, esfuerzo: e.esfuerzo, movible: e.movible,
    viaje: e.viaje, lugar: e.lugar ?? '', con: e.con ?? '', notas: e.notas ?? '', regla: e.regla, hasta: e.hasta,
  }} />
}

function Formulario({ datos, evento, vez, base, fijados }: { datos: Inicio; evento?: Evento; vez?: string; base: Ficha; fijados: Partial<Ficha> }) {
  const ir = useNavigate(), sitio = useLocation()
  const ahora = useAhora().getTime(), hoy = hoyEn(ahora)
  const ids = useId()
  const [frase, ponerFrase] = useState('')
  // Lo que toca a mano manda sobre lo que se entiende de la frase.
  const [mano, ponerMano] = useState<Partial<Ficha>>(fijados)
  const [pregunta, preguntar] = useState<'cambiar' | 'borrar' | null>(null)
  const [mas, abrirMas] = useState(!!evento)
  const [corregir, ponerCorregir] = useState(true)
  const cambiar = (v: Partial<Ficha>) => ponerMano((m) => ({ ...m, ...v }))

  const entendido = useMemo<Partial<Ficha>>(() => {
    if (evento || !frase.trim()) return {}
    const e = interpretar(frase, ahora, datos.categorias)
    return { titulo: e.titulo, categoria: e.categoria, fecha: e.fecha, hora: e.hora, minutos: e.minutos, con: e.con ?? '', lugar: e.lugar ?? '', regla: e.regla }
    // La frase se interpreta al escribirla, no cada minuto.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [frase, evento, datos.categorias])
  const f: Ficha = { ...base, ...entendido, ...mano }
  const cat = datos.categorias.find((c) => c.id === f.categoria) ?? datos.categorias.at(-1)!
  if (mano.categoria && mano.minutos === undefined && !entendido.minutos && !evento) f.minutos = cat.minutos
  const esfuerzo = f.esfuerzo ?? cat.esfuerzo

  // Sin hora, se propone el primer hueco cómodo.
  const propuesto = useMemo(() => {
    if (f.hora !== null) return null
    const h = buscarHuecos(datos, { minutos: f.minutos, esfuerzo, viaje: f.viaje, desde: f.fecha, dias: mano.fecha || entendido.fecha !== hoy ? 1 : 3, ahora })
    return h[0] ?? null
  }, [datos, f.hora, f.minutos, f.viaje, f.fecha, esfuerzo, mano.fecha, entendido.fecha, hoy, ahora])
  const escrito = !!evento || !!frase.trim() || Object.keys(mano).length > 0
  const fecha = f.hora === null && propuesto ? propuesto.fecha : f.fecha
  const hora = f.hora ?? (propuesto && escrito ? local(propuesto.inicio).min : null)
  const inicio = hora === null ? null : aInstante(fecha, hora)
  const encaje = useMemo(() => inicio === null || !escrito ? null
    : encaja(datos, { inicio, fin: aInstante(fecha, hora! + f.minutos), viaje: f.viaje, esfuerzo }, ahora, evento?.id),
  [datos, inicio, fecha, hora, f.minutos, f.viaje, esfuerzo, ahora, evento, escrito])

  // Si ha entrado aquí directamente, «atrás» la sacaría de la app con el cambio a medio guardar.
  const salir = () => { if (sitio.key !== 'default') void ir(-1); else void ir('/', { replace: true }) }
  const titulo = f.titulo.trim() || (escrito ? cat.nombre : '')
  const listo = !!titulo && inicio !== null
  const dicho = () => `${titulo}, ${diaRelativo(fecha, hoy)} a las ${horaDe(inicio!)}`

  function terminar(alcance?: Alcance) {
    if (!listo) return
    const v: Edicion & { titulo: string } = {
      titulo, categoria: cat.id, inicio: new Date(inicio!).toISOString(), minutos: f.minutos, regla: f.regla, hasta: f.regla ? f.hasta : null,
      lugar: limpio(f.lugar), con: limpio(f.con), viaje: f.viaje, notas: limpio(f.notas), esfuerzo: f.esfuerzo === cat.esfuerzo ? null : f.esfuerzo, movible: f.movible === cat.movible ? null : f.movible,
    }
    if (!evento) {
      const e = nuevoEvento({ ...v, categoria: cat.id, inicio: v.inicio!, minutos: f.minutos })
      guardar([poner('eventos', e), ...(cat.id === 'simulacro' && corregir ? [poner('eventos', correccionDe(datos, e, ahora))] : [])], `Guardado: ${dicho()}`)
    }
    else {
      // Cambiar cómo se repite afecta por fuerza a varias veces.
      if (evento.regla && !alcance) { preguntar('cambiar'); return }
      guardar(editarEvento(datos.eventos, evento, vez!, v, alcance), `Cambiado: ${dicho()}`)
    }
    salir()
  }
  function quitar(alcance?: Alcance) {
    if (evento!.regla && !alcance) { preguntar('borrar'); return }
    guardar(borrarEvento(datos.eventos, evento!, vez!, alcance), `Borrado: ${evento!.titulo}`)
    void ir(`/agenda?dia=${vez}`, { replace: true })
  }
  const visibles = datos.categorias.filter((c) => !c.oculta || c.id === f.categoria)
  const quedada = cat.id === 'quedada'

  return (
    <Pantalla nombre={evento ? 'Cambiar' : 'Añadir'} enfocada titulo={
      <span className="flex items-center justify-between gap-4">{evento ? 'Cambiar' : 'Añadir'}<button type="button" className="enlace enlace-claro text-[.9375rem] font-normal tracking-normal [text-shadow:none]" onClick={salir}>Cancelar</button></span>}>
      <form className="grid items-start gap-3 tableta:gap-6 pc:grid-cols-[1.4fr_1fr]" onSubmit={(e) => { e.preventDefault(); terminar() }}>
        <div className="grid gap-3 tableta:gap-6">
          {!evento && (
            <section className="tarjeta">
              <label htmlFor={`${ids}f`} className="text-[1.0625rem] font-semibold tableta:text-[1.3125rem]">Escríbelo como te salga</label>
              <input id={`${ids}f`} autoFocus={!Object.keys(fijados).length} autoComplete="off" enterKeyHint="done" maxLength={200} className="campo mt-2 text-[1.0625rem]" value={frase} onChange={(e) => ponerFrase(e.target.value)} placeholder="café con Marta el jueves 19:45" />
              {!escrito && <DeUnToque datos={datos} ahora={ahora} hoy={hoy} alGuardar={salir} />}
            </section>
          )}
          <section className="tarjeta" aria-labelledby={`${ids}t`}>
            <h2 id={`${ids}t`}>{evento ? 'Qué y cuándo' : frase.trim() ? 'Lo he entendido así' : 'O rellénalo'}</h2>
            <div className="mt-2.5 grid gap-2.5">
              <Texto rotulo="Qué" valor={f.titulo} alCambiar={(t) => cambiar({ titulo: t })} pista={escrito ? cat.nombre : ''} />
              <div className="grid grid-cols-3 gap-2.5">
                <CampoDia rotulo="Día" valor={fecha} alCambiar={(v) => cambiar({ fecha: v, ...(f.hora === null && hora !== null ? { hora } : {}) })} />
                <CampoHora rotulo="De" valor={hora} alCambiar={(m) => cambiar({ hora: m, fecha })} />
                <CampoHora rotulo="A" valor={hora === null ? null : (hora + f.minutos) % 1440} alCambiar={(m) => hora !== null && cambiar({ hora, fecha, minutos: ((m - hora + 1440) % 1440) || 1440 })} />
              </div>
              <div role="radiogroup" aria-label="Categoría" className="mt-1 flex flex-wrap gap-2">
                {visibles.map((c) => <button key={c.id} type="button" role="radio" aria-checked={escrito && cat.id === c.id} className={`chapa c-${c.color}`} onClick={() => cambiar({ categoria: c.id })}>{c.nombre}</button>)}
              </div>
              <div>
                <div id={`${ids}e`} className="mt-0.5 mb-1 text-sm text-texto-2">¿Cuánto te exige?</div>
                <ElegirEsfuerzo id={`${ids}e`} valor={esfuerzo} alCambiar={(n) => cambiar({ esfuerzo: n })} />
              </div>
              {cat.id === 'simulacro' && !evento && escrito && <Interruptor texto="Reservar la corrección" nota="Una hora y media, lo antes posible." puesto={corregir} alCambiar={ponerCorregir} />}
              {quedada && !mas && <Quedada f={f} cambiar={cambiar} />}
              {!mas && <button type="button" className="enlace justify-self-start" aria-expanded={false} onClick={() => abrirMas(true)}>Repetir, notas y más</button>}
            </div>
          </section>
          {mas && (
            <section className="tarjeta" aria-label="Más detalles">
              <div className="grid gap-3">
                <Quedada f={f} cambiar={cambiar} />
                <Repetir f={f} fecha={fecha} cambiar={cambiar} />
                <div className="flex min-h-11 items-center justify-between gap-4">
                  <span id={`${ids}m`}><b className="font-semibold">Se puede mover</b><br /><span className="text-sm text-texto-2">Si un día no llegas, propondré otro hueco.</span></span>
                  <button type="button" role="switch" aria-labelledby={`${ids}m`} aria-checked={f.movible ?? cat.movible} className="interruptor" onClick={() => cambiar({ movible: !(f.movible ?? cat.movible) })} />
                </div>
                <div><label htmlFor={`${ids}n`} className="mb-[3px] block text-sm text-texto-2">Notas{cat.id === 'practicas' && ' (sin datos de pacientes)'}</label><textarea id={`${ids}n`} rows={2} maxLength={5000} className="campo py-2.5!" value={f.notas} onChange={(e) => cambiar({ notas: e.target.value })} /></div>
              </div>
            </section>
          )}
        </div>
        <div className="grid gap-3 tableta:gap-6 pc:sticky pc:top-6">
          {evento && <Estudiar id={evento.id} categoria={cat.id} />}
          {encaje && <Cabe e={encaje} viaje={f.viaje} propuesto={f.hora === null} alMover={(ms) => { const l = local(ms); cambiar({ fecha: l.fecha, hora: l.min }) }} />}
          {escrito && inicio === null && <section className="tarjeta" role="status"><b className="font-semibold">No veo un hueco de {duracion(f.minutos)} {diaRelativo(f.fecha, hoy)}</b><br />Pon tú la hora, o prueba otro día.</section>}
          <button className="boton coral min-h-13.5! rounded-2xl! text-[1.0625rem]" disabled={!listo}>Guardar</button>
          {evento && <button type="button" className="enlace" onClick={() => quitar()}>Borrar</button>}
        </div>
      </form>
      {pregunta && <PreguntarAlcance verbo={pregunta} alCerrar={() => preguntar(null)} alElegir={(a) => { preguntar(null); if (pregunta === 'borrar') quitar(a); else terminar(a) }} />}
    </Pantalla>
  )
}

const Estudiar = ({ id, categoria }: { id: string; categoria: string }) => ESTUDIO.has(categoria)
  ? <Link to={`/concentracion?evento=${id}`} onClick={pantallaCompleta} className="boton miel min-h-13.5! rounded-2xl! text-[1.0625rem]">Concentrarme</Link> : null

function Texto({ rotulo, valor, alCambiar, pista = '' }: { rotulo: string; valor: string; alCambiar: (t: string) => void; pista?: string }) {
  const id = useId()
  return <div className="min-w-0"><label htmlFor={id} className="mb-[3px] block text-sm text-texto-2">{rotulo}</label><input id={id} autoComplete="off" maxLength={200} placeholder={pista} className="campo min-h-11.5! rounded-[13px]! px-3!" value={valor} onChange={(e) => alCambiar(e.target.value)} /></div>
}

export function ElegirEsfuerzo({ id, valor, alCambiar }: { id: string; valor: number; alCambiar: (n: number) => void }) {
  return (
    <div role="radiogroup" aria-labelledby={id} className="grid grid-cols-5 gap-1.5">
      {['Muy poco', 'Poco', 'Normal', 'Bastante', 'Mucho'].map((t, i) => (
        <button key={t} type="button" role="radio" aria-checked={valor === i + 1} aria-label={`${t}, ${i + 1} de 5`} onClick={() => alCambiar(i + 1)}
          className="group grid min-h-11.5 place-items-center rounded-xl border-0 bg-suave p-0 aria-checked:bg-[#062f2b] aria-checked:shadow-[inset_0_2px_6px_rgb(0_0_0/.6)]">
          <svg viewBox="0 1 56 53" className="h-10.5 w-13" fill="none" strokeWidth="2.8" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={picoSuelto(i + 1)} className="stroke-[#5fa79b] group-aria-checked:stroke-miel" /></svg>
        </button>
      ))}
    </div>
  )
}

function Quedada({ f, cambiar }: { f: Ficha; cambiar: (v: Partial<Ficha>) => void }) {
  const id = useId()
  return (
    <>
      <div className="grid grid-cols-2 gap-2.5">
        <Texto rotulo="Con quién" valor={f.con} alCambiar={(t) => cambiar({ con: t })} />
        <Texto rotulo="Dónde" valor={f.lugar} alCambiar={(t) => cambiar({ lugar: t })} />
      </div>
      <div>
        <div id={id} className="mb-1 text-sm text-texto-2">Camino, de ida</div>
        <div role="radiogroup" aria-labelledby={id} className="segmentos">
          {[...new Set([0, 10, 15, 30, 45, f.viaje])].sort((a, b) => a - b).map((m) => <button key={m} type="button" role="radio" aria-checked={f.viaje === m} className="px-1!" onClick={() => cambiar({ viaje: m })}>{m ? `${m} min` : 'Nada'}</button>)}
        </div>
      </div>
    </>
  )
}

type Ritmo = '' | 'DAILY' | 'WEEKLY' | '2' | 'MONTHLY'
function Repetir({ f, fecha, cambiar }: { f: Ficha; fecha: string; cambiar: (v: Partial<Ficha>) => void }) {
  const id = useId()
  const ritmo: Ritmo = !f.regla ? '' : f.regla.includes('INTERVAL=2') ? '2' : (/FREQ=(\w+)/.exec(f.regla)![1] as Ritmo)
  const D = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU']
  const dias = /BYDAY=([\w,]+)/.exec(f.regla ?? '')?.[1]?.split(',').map((d) => D.indexOf(d) + 1) ?? [diaSemana(fecha)]
  const poner = (r: Ritmo, d = dias) => cambiar({ regla: r === '' ? null : r === 'DAILY' ? 'FREQ=DAILY' : r === 'MONTHLY' ? 'FREQ=MONTHLY' : reglaSemanal(d.length ? d : [diaSemana(fecha)], r === '2' ? 2 : 1) })
  return (
    <div className="grid gap-2.5">
      <div>
        <label htmlFor={id} className="mb-[3px] block text-sm text-texto-2">Se repite</label>
        <select id={id} className="campo min-h-11.5! rounded-[13px]!" value={ritmo} onChange={(e) => poner(e.target.value as Ritmo)}>
          <option value="">No se repite</option><option value="DAILY">Todos los días</option><option value="WEEKLY">Todas las semanas</option><option value="2">Cada dos semanas</option><option value="MONTHLY">Todos los meses</option>
        </select>
      </div>
      {(ritmo === 'WEEKLY' || ritmo === '2') && <DiasSemana rotulo="Días" valor={dias} alCambiar={(d) => d.length && poner(ritmo, d)} />}
      {ritmo && (
        <div className="grid grid-cols-2 items-end gap-2.5">
          {f.hasta
            ? <><CampoDia rotulo="Hasta el" valor={f.hasta} min={fecha} alCambiar={(v) => cambiar({ hasta: v })} /><button type="button" className="enlace min-h-11.5!" onClick={() => cambiar({ hasta: null })}>Sin final</button></>
            : <button type="button" className="enlace justify-self-start" onClick={() => cambiar({ hasta: sumarDias(fecha, 28) })}>Poner fecha final</button>}
        </div>
      )}
    </div>
  )
}

function Cabe({ e, viaje, propuesto, alMover }: { e: Encaje; viaje: number; propuesto: boolean; alMover: (ms: number) => void }) {
  let titulo: string, texto: ReactNode
  if (e.cabe) {
    titulo = propuesto ? 'Te propongo esta hora' : 'Te cabe'
    texto = e.anterior ? `${e.anterior.titulo} acaba a las ${horaDe(e.anterior.fin)}${viaje ? ` y tardas ${viaje} min` : ''}.` : 'No tienes nada antes ese día.'
  } else if (e.motivo === 'pisa') { titulo = `Se pisa con ${e.con!.titulo}`; texto = `De ${horaDe(e.con!.inicio)} a ${horaDe(e.con!.fin)}. Puedes guardarlo igualmente.` }
  else if (e.motivo === 'viaje') { titulo = 'Queda muy justo'; texto = `Con el camino no da tiempo entre esto y ${e.con!.titulo}.` }
  else { titulo = 'Es tu hora de dormir'; texto = 'Puedes guardarlo igualmente.' }
  return (
    <section className="tarjeta flex items-center gap-3" role="status">
      <svg width="26" height="26" viewBox="0 0 26 26" className="flex-none" aria-hidden="true">
        <circle cx="13" cy="13" r="12" fill={e.cabe ? '#0E5A54' : '#FFDF8A'} />
        <path d={e.cabe ? 'M8 13.500l3.500 3.500L18 9.500' : 'M13 7.500v6.500M13 18v.200'} fill="none" stroke={e.cabe ? '#FFF' : '#0A3F3B'} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <div className="min-w-0 flex-1"><b className="font-semibold">{titulo}</b><div>{texto}</div>
        {!e.cabe && e.alternativa && <button type="button" className="enlace" onClick={() => alMover(e.alternativa!.inicio)}>Mejor a las {horaDe(e.alternativa.inicio)}</button>}
      </div>
    </section>
  )
}

/** Lo que más apunta, ya colocado en un hueco: un toque y guardado. */
function DeUnToque({ datos, ahora, hoy, alGuardar }: { datos: Inicio; ahora: number; hoy: string; alGuardar: () => void }) {
  const ideas = useMemo(() => {
    const cuenta = new Map<string, { n: number; e: Evento }>()
    for (const e of datos.eventos) {
      if (e.regla || Date.parse(e.inicio) < ahora - 45 * 86_400_000) continue
      const c = datos.categorias.find((x) => x.id === e.categoria)
      if (!(e.movible ?? c?.movible)) continue
      const k = e.titulo.toLowerCase(), v = cuenta.get(k)
      cuenta.set(k, { n: (v?.n ?? 0) + 1, e: v && v.e.inicio > e.inicio ? v.e : e })
    }
    const suyas = [...cuenta.values()].filter((v) => v.n > 1).sort((a, b) => b.n - a.n).map(({ e }) => ({ titulo: e.titulo, categoria: e.categoria, minutos: e.minutos, viaje: e.viaje, esfuerzo: e.esfuerzo }))
    const deSerie = ['test', 'gimnasio', 'estudio', 'descanso'].flatMap((id) => { const c = datos.categorias.find((x) => x.id === id && !x.oculta); return c ? [{ titulo: c.nombre, categoria: c.id, minutos: c.minutos, viaje: 0, esfuerzo: null }] : [] })
    return [...suyas, ...deSerie].filter((x, i, l) => l.findIndex((y) => y.categoria === x.categoria) === i).slice(0, 3).flatMap((x) => {
      const c = datos.categorias.find((y) => y.id === x.categoria)!
      const h = buscarHuecos(datos, { minutos: x.minutos, esfuerzo: x.esfuerzo ?? c.esfuerzo, viaje: x.viaje, desde: hoy, dias: 3, ahora })[0]
      return h ? [{ ...x, c, h }] : []
    })
  }, [datos, ahora, hoy])
  if (!ideas.length) return null
  return (
    <div className="mt-3">
      <div className="mb-1.5 text-sm text-texto-2">O de un toque</div>
      <div className="flex flex-wrap gap-2">
        {ideas.map(({ c, h, ...x }) => (
          <button key={x.titulo} type="button" className={`chapa cifras c-${c.color} py-1.5 text-left leading-tight`} onClick={() => {
            guardar([poner('eventos', nuevoEvento({ ...x, inicio: new Date(h.inicio).toISOString() }))], `Guardado: ${x.titulo}, ${diaRelativo(h.fecha, hoy)} a las ${horaDe(h.inicio)}`)
            alGuardar()
          }}><b className="font-semibold">{x.titulo}</b><br />{mayuscula(diaRelativo(h.fecha, hoy))}, {horaDe(h.inicio)}</button>
        ))}
      </div>
    </div>
  )
}
