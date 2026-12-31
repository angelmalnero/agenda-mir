import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router'
import { ocurrencias } from '../../compartido/agenda'
import { borrar, poner } from '../../compartido/cambios'
import { cerrados, comparables, conComa, MOTIVO, netasDe, nombresAsignaturas, porApuntar, proponerRepasos, simulacroNuevo, tituloResultado } from '../../compartido/mir'
import { diaRelativo, esInvierno, fechaLarga, horaDe, hoyEn, mayuscula, nombreMes, numeroDia } from '../../compartido/tiempo'
import type { Inicio, Simulacro } from '../../compartido/valores'
import { guardar, useDatos } from '../datos/cola'
import { Fonen } from '../ui/Fonen'
import { Cruz } from '../ui/iconos'
import { Barra, BarrasNetas, Campana, CAMPO, delMismoTamano, ElegirAsignatura, Numero, Rotulo } from '../ui/Mir'
import { Pantalla } from '../ui/Pantalla'
import { useAhora } from '../ui/useAhora'
import { NuevoError } from './Errores'

const fechaCorta = (f: string) => `${numeroDia(f)} ${nombreMes(f).slice(0, 3)}`
const largo = (f: string) => fechaLarga(new Date(`${f}T12:00:00Z`)).toLowerCase()
const miles = (n: number) => new Intl.NumberFormat('es-ES', { useGrouping: 'always' } as Intl.NumberFormatOptions).format(n)

export function Simulacros() {
  const datos = useDatos(), ahora = useAhora().getTime(), hoy = hoyEn(ahora)
  if (!datos) return <Pantalla nombre="Simulacros" titulo="Simulacros">{null}</Pantalla>
  const restan = datos.ajustes.fallos_restan, l = [...cerrados(datos.simulacros)].reverse(), igual = delMismoTamano(datos.simulacros)
  const faltan = [...porApuntar(datos, ahora).filter((x) => x.tipo === 'simulacro').map((x) => ({ id: x.id, titulo: x.titulo, fecha: x.fecha, a: `/mir/simulacro/${x.id}?evento=${x.evento}&fecha=${x.fecha}` })),
    ...datos.simulacros.filter((s) => !s.cerrado).map((s) => ({ id: s.id, titulo: s.titulo, fecha: s.fecha, a: `/mir/simulacro/${s.id}` }))].filter((x, i, t) => t.findIndex((y) => y.id === x.id) === i)
  return (
    <Pantalla nombre="Simulacros" titulo="Simulacros" subtitulo="Solo comparo los que tienen las mismas preguntas">
      <div className="grid items-start gap-3 tableta:grid-cols-2 tableta:gap-6">
        <section className="tarjeta" aria-labelledby="t-evo"><h2 id="t-evo">{igual.length ? `Netas en los de ${igual[0]!.preguntas} preguntas` : 'Aún no hay ninguno'}</h2>
          {igual.length ? <BarrasNetas lista={igual} restan={restan} alto={110} /> : <p className="mt-1.5">Cuando hagas uno, apunta aquí tus aciertos y fallos.</p>}
          <Link to="/mir/simulacro/nuevo" className="boton coral mt-4">Apuntar un simulacro</Link>
        </section>
        <section className="tarjeta" aria-labelledby="t-todos"><h2 id="t-todos">Todos</h2>
          {faltan.map((x) => <Link key={x.id} to={x.a} className="fila py-1.5 text-inherit no-underline first-of-type:border-t-0"><span className="min-w-0"><b className="block truncate font-semibold">{x.titulo}</b><span className="text-sm text-texto-2">{mayuscula(diaRelativo(x.fecha, hoy))}</span></span><span className="enlace flex-none">Cerrar</span></Link>)}
          {l.map((s) => <Link key={s.id} to={`/mir/simulacro/${s.id}`} className="fila cifras py-1.5 text-inherit no-underline first-of-type:border-t-0"><span className="min-w-0"><b className="block truncate font-semibold">{s.titulo}</b><span className="text-sm text-texto-2">{mayuscula(largo(s.fecha))}, {s.preguntas} preguntas</span></span><span className="flex-none text-right"><b className="font-semibold">{conComa(netasDe(s, restan))} netas</b>{s.percentil !== null && <span className="block text-sm text-texto-2">P{conComa(s.percentil)}</span>}</span></Link>)}
          {!faltan.length && !l.length && <p className="mt-1.5 mb-1">Los que cierres aparecerán aquí.</p>}
        </section>
      </div>
    </Pantalla>
  )
}

export function VerSimulacro() {
  const datos = useDatos(), { id } = useParams(), [q] = useSearchParams(), hoy = hoyEn(useAhora())
  if (!datos) return <Pantalla nombre="Simulacro" titulo="Simulacro">{null}</Pantalla>
  const s = datos.simulacros.find((x) => x.id === id)
  if (s?.cerrado && !q.get('cambiar')) return <Resultado datos={datos} s={s} />
  const e = datos.eventos.find((x) => x.id === q.get('evento')), fecha = q.get('fecha')
  const o = e && fecha ? ocurrencias(datos, fecha, fecha).find((x) => x.evento!.id === e.id && x.fecha === fecha) : undefined
  if (!s && !o && id !== 'nuevo') return <Navigate to="/mir/simulacros" replace />
  return <Cerrar key={id} datos={datos} de={s ?? simulacroNuevo(datos, o ?? { titulo: 'Simulacro', fecha: hoy, evento: null })} />
}

const PASOS = ['¿Cómo ha ido?', 'Vamos a por los fallos'] as const
function Cerrar({ datos, de }: { datos: Inicio; de: Simulacro }) {
  const ir = useNavigate(), sitio = useLocation(), ahora = useAhora().getTime(), hoy = hoyEn(ahora)
  const [s, poner_] = useState(de), [paso, a_] = useState(0)
  const [abierto, abrir] = useState<'asignatura' | 'error' | null>(null)
  const [fuera, quitar] = useState<ReadonlySet<string>>(new Set()), [elegidos, elegir] = useState<ReadonlyMap<string, number>>(new Map())
  const restan = datos.ajustes.fallos_restan
  const cambiar = (v: Partial<Simulacro>) => poner_({ ...s, ...v })
  const a = (n: number) => { a_(n); scrollTo(0, 0) }
  const suma = (s.aciertos ?? 0) + (s.fallos ?? 0), lleno = s.aciertos !== null && s.fallos !== null, cabe = suma <= s.preguntas
  const puestoMal = s.puesto !== null && s.participantes !== null && s.puesto > s.participantes
  const vale = lleno && cabe && !puestoMal && !!s.titulo.trim()
  const version = () => datos.simulacros.find((x) => x.id === s.id)?.version ?? 0
  const fila = (v: Partial<Simulacro> = {}): Simulacro => ({ ...s, ...v, titulo: s.titulo.trim() || 'Simulacro', version: version() })
  const irse = () => { if (sitio.key !== 'default') void ir(-1); else void ir('/mir/simulacros', { replace: true }) }
  const luego = () => { if (cabe && !puestoMal) guardar([poner('simulacros', fila())], 'Guardado. Lo cierras cuando quieras'); irse() }

  const suyos = datos.errores.filter((e) => e.simulacro_id === s.id), conHueco = suyos.filter((e) => !fuera.has(e.id))
  const { repasos, cambios } = proponerRepasos(datos, conHueco, ahora, elegidos)
  const puestos = Object.entries(s.por_asignatura).sort((x, y) => y[1] - x[1]), repartidos = puestos.reduce((n, [, x]) => n + x, 0), mayor = Math.max(1, ...puestos.map(([, n]) => n))
  const contar = (k: string, d: number) => { const n = Math.max(0, (s.por_asignatura[k] ?? 0) + d), { [k]: _, ...resto } = s.por_asignatura; void _; cambiar({ por_asignatura: n ? { ...resto, [k]: n } : resto }) }
  const r = tituloResultado(s, datos.simulacros, restan)

  function acabar() {
    // Los que ha descartado siguen en el cuaderno, sin hueco en la agenda.
    guardar([poner('simulacros', fila({ cerrado: true })), ...cambios], repasos.some((x) => x.a) ? 'Repasos en tu agenda' : 'Simulacro cerrado')
    void ir(`/mir/simulacro/${s.id}`, { replace: true })
  }
  const fonen = datos.ajustes.mostrar_fonen
  return (
    <Pantalla nombre="Cerrar el simulacro" enfocada titulo={
      <span className="flex items-end justify-between gap-4 tableta:mx-auto tableta:max-w-2xl"><span className="min-w-0"><span className="mb-0.5 block text-[.9375rem] leading-[1.35] font-normal tracking-normal text-sobre-verde-2 [text-shadow:none]">Paso {paso + 1} de 3</span><span className="text-[1.6875rem] tableta:text-[2.25rem]">{PASOS[paso] ?? r.titulo}</span></span>
        <button className="enlace enlace-claro text-[.9375rem] font-normal tracking-normal [text-shadow:none]" onClick={luego}>Luego</button></span>}>
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-3 tableta:gap-5">
        {paso === 0 && <>
          <section className="tarjeta" aria-label="Aciertos y fallos">
            <div className="mb-2.5 grid grid-cols-[1fr_6.5rem] gap-2.5"><Rotulo de="Qué simulacro"><input className={CAMPO} maxLength={200} value={s.titulo} onChange={(e) => cambiar({ titulo: e.target.value })} /></Rotulo><Numero de="Preguntas" valor={s.preguntas} min={1} max={500} alCambiar={(n) => n && cambiar({ preguntas: n })} /></div>
            <div className="grid grid-cols-2 gap-2.5"><Numero grande de="Aciertos" valor={s.aciertos} max={s.preguntas} alCambiar={(n) => cambiar({ aciertos: n })} /><Numero grande de="Fallos" valor={s.fallos} max={s.preguntas} alCambiar={(n) => cambiar({ fallos: n })} /></div>
            <p className="cifras mt-3 mb-0 flex justify-between" role="status">{cabe ? <><span>En blanco</span><b className="font-semibold">{lleno ? s.preguntas - suma : '–'}</b></> : `Suman ${suma} y el simulacro tiene ${s.preguntas} preguntas.`}</p>
          </section>
          <div className="monitor cifras mx-1.5 grid min-h-28 place-content-center text-center text-white"><b className="text-[3.5rem] leading-none font-bold">{lleno && cabe ? conComa(netasDe(s, restan)) : '–'}</b><span className="mt-1.5 text-sobre-verde-2">netas</span></div>
          <section className="tarjeta" aria-label="Datos de la academia">
            <div className="grid grid-cols-3 gap-2.5"><Numero decimales de="Percentil" valor={s.percentil} max={100} alCambiar={(n) => cambiar({ percentil: n })} /><Numero de="Puesto" valor={s.puesto} min={1} max={999999} alCambiar={(n) => cambiar({ puesto: n })} /><Numero de="De cuántos" valor={s.participantes} min={1} max={999999} alCambiar={(n) => cambiar({ participantes: n })} /></div>
            {puestoMal && <p role="alert" className="mt-2 mb-0">El puesto no puede pasar del total.</p>}
            <p className="mt-2 mb-0 text-texto-2">Te los da la academia. Si aún no han salido, déjalos vacíos.</p>
          </section>
        </>}
        {paso === 1 && <>
          <section className="tarjeta" aria-labelledby="t-donde"><h2 id="t-donde">¿Dónde fallaste?</h2>
            <p className="mt-1 mb-1.5 text-texto-2" role="status">{repartidos > s.fallos! ? `Has repartido ${repartidos} y tuviste ${s.fallos} fallos.` : repartidos ? `${repartidos} de ${s.fallos} fallos` : `Reparte tus ${s.fallos} fallos, si quieres.`}</p>
            {puestos.map(([k, n]) => <div key={k} className="grid min-h-12 grid-cols-[minmax(0,1fr)_minmax(3rem,1fr)_auto] items-center gap-3"><span className="truncate">{k}</span><Barra parte={n / mayor} color="bg-coral" className="h-3" />
              <span className="cifras flex items-center"><button className="size-11 border-0 bg-transparent text-xl" aria-label={`Un fallo menos en ${k}`} onClick={() => contar(k, -1)}>−</button><b className="w-6 text-center font-semibold" aria-label={`${n} en ${k}`}>{n}</b><button className="size-11 border-0 bg-transparent text-xl" aria-label={`Un fallo más en ${k}`} onClick={() => contar(k, 1)}>+</button></span></div>)}
            <button className="boton plano mt-1.5" onClick={() => abrir('asignatura')}>Añadir asignatura</button>
          </section>
          <section className="tarjeta" aria-labelledby="t-repite"><h2 id="t-repite">Lo que más se repite</h2>
            {[...suyos].sort((x, y) => y.veces - x.veces).map((e) => <div key={e.id} className="fila py-1.5 first-of-type:border-t-0"><span className="min-w-0"><b className="block [overflow-wrap:anywhere] font-semibold">{e.concepto}</b><span>{MOTIVO[e.motivo]}</span></span><span className="flex flex-none items-center gap-1 text-texto-2">{e.veces > 1 && `${e.veces} veces`}<button className="grid size-11 place-items-center border-0 bg-transparent" aria-label={`Quitar ${e.concepto}`} onClick={() => guardar([borrar('errores', e)], 'Quitado')}><Cruz /></button></span></div>)}
            {!suyos.length && <p className="mt-1 mb-2">Apunta los conceptos que quieras repasar y les busco hueco.</p>}
            <button className="boton plano mt-1.5" onClick={() => abrir('error')}>Apuntar un concepto</button>
          </section>
        </>}
        {paso === 2 && <>
          <section className="monitor relative mx-1.5 px-4 pt-4 pb-3 text-white" aria-label="Resultado">
            <b className="cifras block text-[2.75rem] leading-none font-bold">{s.percentil !== null ? `P${conComa(s.percentil)}` : `${conComa(netasDe(s, restan))} netas`}</b><p className="m-0 mt-1.5 max-w-[70%] text-sobre-verde-2">{r.detalle}</p>
            {fonen && <Fonen estado={r.celebra ? 'celebra' : 'normal'} className="absolute top-2 right-3 h-23 w-20.5" />}
            {s.percentil !== null ? <Campana percentil={s.percentil} className="mt-1" /> : <div className="h-4" />}
          </section>
          {s.percentil !== null && <Ayuda />}
          <section className="tarjeta" aria-labelledby="t-hueco"><h2 id="t-hueco">{repasos.some((x) => x.a) ? 'Tus repasos ya tienen hueco' : 'Repasos'}</h2>
            {repasos.map((x) => <div key={x.error.id} className="fila py-2 first-of-type:border-t-0"><i aria-hidden="true" className="barra c-verde h-10!" /><span className="min-w-0 flex-1"><b className="block [overflow-wrap:anywhere] font-semibold">{x.titulo}</b>
              {x.a ? <select aria-label={`Cuándo repasar ${x.titulo}`} className="cifras -ml-1 min-h-11 max-w-full border-0 bg-tarjeta" value={x.a.inicio} onChange={(e) => elegir(new Map(elegidos).set(x.error.id, Number(e.target.value)))}>{x.opciones.map((h) => <option key={h.inicio} value={h.inicio}>{mayuscula(diaRelativo(h.fecha, hoy))}, {horaDe(h.inicio)}</option>)}</select> : <span>No veo hueco esta semana. Se queda en el cuaderno.</span>}</span>
              <span className="cifras flex-none">{x.minutos} min</span><button className="-mr-2 grid size-11 flex-none place-items-center border-0 bg-transparent" aria-label={`No repasar ${x.titulo}`} onClick={() => quitar(new Set(fuera).add(x.error.id))}><Cruz /></button></div>)}
            {!repasos.length && <p className="mt-1 mb-0">No hay ninguno que colocar. Puedes volver atrás y apuntar conceptos.</p>}
            {fuera.size > 0 && <button className="enlace" onClick={() => quitar(new Set())}>Volver a poner los que he quitado</button>}
          </section>
        </>}
        <div className="sticky bottom-0 z-10 mt-auto flex gap-2.5 bg-linear-to-t from-fondo from-75% to-transparent pt-4 pb-3">
          {paso > 0 && <button className="boton min-h-14! bg-tarjeta font-medium!" onClick={() => a(paso - 1)}>Atrás</button>}
          <button className="boton coral min-h-14! flex-1 text-lg" disabled={!vale || (paso === 1 && repartidos > s.fallos!)} onClick={() => { if (paso === 0) { guardar([poner('simulacros', fila())]); a(1) } else if (paso === 1) { guardar([poner('simulacros', fila())]); a(2) } else acabar() }}>{paso === 0 ? 'Siguiente' : paso === 1 ? (suyos.length ? 'Colocar los repasos' : 'Ver el resultado') : 'Me parece bien'}</button>
        </div>
      </div>
      {abierto === 'asignatura' && <ElegirAsignatura valor={null} lista={datos.asignaturas} alCerrar={() => abrir(null)} alElegir={(k) => { contar(k ?? 'Otras', 1); abrir(null) }} />}
      {abierto === 'error' && <NuevoError datos={datos} simulacro={s.id} asignatura={puestos[0]?.[0] && nombresAsignaturas(datos.asignaturas).includes(puestos[0][0]) ? puestos[0][0] : null} alCerrar={() => abrir(null)} />}
    </Pantalla>
  )
}

const Ayuda = () => <details className="px-1.5 text-sm text-texto-2"><summary className="flex min-h-11 cursor-pointer items-center">¿Qué es esta curva?</summary><p className="mt-0">Un dibujo para situar tu percentil. No son las notas reales de los demás. Un percentil 71 quiere decir que quedaste por delante de 71 de cada 100.</p></details>

function Resultado({ datos, s }: { datos: Inicio; s: Simulacro }) {
  const hoy = hoyEn(useAhora()), ir = useNavigate(), restan = datos.ajustes.fallos_restan
  const r = tituloResultado(s, datos.simulacros, restan), serie = comparables(datos.simulacros, s).filter((x) => x.fecha <= s.fecha).slice(-4), conP = serie.filter((x) => x.percentil !== null)
  const suyos = datos.errores.filter((e) => e.simulacro_id === s.id), eventos = suyos.flatMap((e) => { const x = datos.eventos.find((y) => y.id === e.id); return x ? [x] : [] }).sort((a, b) => (a.inicio < b.inicio ? -1 : 1))
  const puestos = Object.entries(s.por_asignatura).sort((x, y) => y[1] - x[1]), mayor = Math.max(1, ...puestos.map(([, n]) => n))
  const titulo = s.percentil === null ? r.titulo : s.percentil >= 50 ? `Mejor que ${Math.floor(s.percentil)} de cada 100` : r.titulo
  const x = (i: number) => 28 + (i * 244) / Math.max(1, conP.length - 1), ps = conP.map((p) => p.percentil!), medio = (Math.min(...ps) + Math.max(...ps)) / 2, abanico = Math.max(30, Math.max(...ps) - Math.min(...ps))
  // Al menos 30 puntos de alto, para que un cambio pequeño no parezca enorme.
  const y = (p: number) => 48 - ((p - medio) / abanico) * 50
  return (
    <Pantalla nombre="Resultado" titulo={<span className={`block tableta:max-w-[48%] ${s.percentil !== null ? 'pc:pt-12' : ''}`}>{titulo}</span>} cabecera={
      <div className="relative">
        <p className="m-0 mt-1 text-sobre-verde-2 tableta:max-w-[46%]">{s.titulo} del {largo(s.fecha)}, {s.preguntas} preguntas</p>
        <dl className="cifras m-0 mt-4 flex gap-8 tableta:min-h-32 pc:min-h-40 pc:gap-12">
          {[[conComa(netasDe(s, restan)), 'netas'], ...(s.percentil !== null ? [[`P${conComa(s.percentil)}`, 'percentil']] : []), ...(s.puesto ? [[miles(s.puesto), `puesto${s.participantes ? `, de ${miles(s.participantes)}` : ''}`]] : [])].map(([n, t]) => <div key={t} className="flex flex-col-reverse justify-end"><dt className="text-sobre-verde-2">{t}</dt><dd className="m-0 text-[2rem] leading-tight font-bold pc:text-[2.75rem]">{n}</dd></div>)}
        </dl>
        {s.percentil !== null && <div className="relative mt-4 tableta:absolute tableta:right-1.5 tableta:bottom-0 tableta:mt-0 tableta:w-[48%]"><div className="monitor px-3 pt-2 pb-3"><Campana percentil={s.percentil} /></div>
          {datos.ajustes.mostrar_fonen && <Fonen estado={r.celebra ? 'celebra' : 'normal'} accesorios={esInvierno(new Date()) ? ['bufanda'] : []} className="absolute right-[43%] bottom-[calc(100%-.6rem)] hidden h-28 w-25 pc:block" />}</div>}
      </div>}>
      <div className="grid items-stretch gap-3 tableta:grid-cols-2 tableta:gap-6 pc:grid-cols-3">
        <section className="tarjeta" aria-labelledby="t-serie"><h2 id="t-serie">{conP.length > 1 ? 'Percentil, uno a uno' : 'Tus netas'}</h2>
          {conP.length > 1 ? <svg viewBox="0 0 300 104" className="cifras mt-2 block w-full" role="img" aria-label={conP.map((p) => `${fechaCorta(p.fecha)}: percentil ${conComa(p.percentil!)}`).join(', ')}>
            <path d="M14 84H286" stroke="var(--linea)" strokeWidth="1.5" /><path d={conP.map((p, i) => `${i ? 'L' : 'M'}${x(i)} ${y(p.percentil!)}`).join('')} fill="none" stroke="var(--marca-borde)" strokeWidth="2.4" />
            {conP.map((p, i) => <g key={p.id}><circle cx={x(i)} cy={y(p.percentil!)} r={p.id === s.id ? 6 : 4} fill={p.id === s.id ? '#FF9B85' : 'var(--tarjeta)'} stroke="var(--marca-borde)" strokeWidth="2.2" /><text x={x(i)} y={y(p.percentil!) - 11} textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--texto)">P{conComa(p.percentil!)}</text><text x={x(i)} y="100" textAnchor="middle" fontSize="12" fill="var(--texto-2)">{fechaCorta(p.fecha)}</text></g>)}
          </svg> : <BarrasNetas lista={serie} restan={restan} />}
          <p className="mt-3 mb-0">{r.detalle}. {s.aciertos} aciertos, {s.fallos} fallos y {s.preguntas - s.aciertos! - s.fallos!} en blanco.</p>
        </section>
        <section className="tarjeta" aria-labelledby="t-puntos"><h2 id="t-puntos">Dónde se fueron los puntos</h2>
          {puestos.map(([k, n]) => <div key={k} className="grid min-h-10.5 grid-cols-[minmax(0,1fr)_1.4fr_1.5rem] items-center gap-3"><span className="truncate">{k}</span><Barra parte={n / mayor} color="bg-coral" className="h-3" /><b className="cifras text-right font-semibold">{n}</b></div>)}
          {!puestos.length && <p className="mt-1.5 mb-0">No repartiste los fallos por asignatura.</p>}
        </section>
        <section className="tarjeta" aria-labelledby="t-col"><h2 id="t-col" className="mb-2!">Repasos colocados</h2>
          {eventos.map((e) => { const f = hoyEn(Date.parse(e.inicio)); return <Link key={e.id} to={`/evento/${e.id}/${f}`} className="fila py-2 text-inherit no-underline"><i aria-hidden="true" className="barra c-verde h-10!" /><span className="min-w-0 flex-1"><b className="block truncate font-semibold">{e.titulo.replace(/^Repaso: /, '')}</b>{mayuscula(diaRelativo(f, hoy))}, {horaDe(Date.parse(e.inicio))}</span><span className="cifras flex-none">{e.minutos} min</span></Link> })}
          {!eventos.length && <p className="mt-0 mb-2">No has colocado ninguno.</p>}
          <div className="mt-2 flex flex-wrap gap-2.5"><Link to={`/mir/simulacro/${s.id}?cambiar=1`} className="boton plano">{s.percentil === null ? 'Añadir el percentil' : 'Cambiar algo'}</Link><button className="enlace px-2" onClick={() => { guardar([borrar('simulacros', s)], 'Simulacro borrado'); void ir('/mir/simulacros', { replace: true }) }}>Borrar</button></div>
        </section>
      </div>
      {s.percentil !== null && <Ayuda />}
    </Pantalla>
  )
}
