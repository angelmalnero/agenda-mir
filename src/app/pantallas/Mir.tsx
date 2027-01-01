import { useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import { ocurrencias } from '../../compartido/agenda'
import { aplicarPlantilla, borrar, poner, type Cambio } from '../../compartido/cambios'
import { aciertoDe, conComa, estadoVuelta, marcarTemas, netasDe, ORDINALES, paraHoy, repasado, terminada, vistos, vueltasDe, type EstadoVuelta } from '../../compartido/mir'
import { diaRelativo, diasEntre, horaDe, hoyEn, mayuscula, nombreMes, numeroDia, sumarDias } from '../../compartido/tiempo'
import { ASIGNATURAS, PESOS, type Ajustes, type Asignatura, type Inicio, type Vuelta } from '../../compartido/valores'
import { guardar, useDatos } from '../datos/cola'
import { celebrarSi } from '../ui/Celebra'
import { Consejo } from '../ui/Consejo'
import { Dialogo } from '../ui/Dialogo'
import { CampoDia } from '../ui/Fecha'
import { Casilla, Cruz } from '../ui/iconos'
import { Barra, BarrasNetas, CAMPO, delMismoTamano, Numero, Rotulo } from '../ui/Mir'
import { Pantalla } from '../ui/Pantalla'
import { useAhora } from '../ui/useAhora'

const PESO = { alta: 'Alta', media: 'Media', baja: 'Baja' } as const
/** «hoy», «el viernes» o «en febrero» */
export function cuando(f: string, hoy: string): string {
  const n = diasEntre(hoy, f)
  if (n <= 0) return 'hoy'
  return n < 7 ? diaRelativo(f, hoy).replace(/^(?!hoy|mañana)/, 'el ') : n < 28 ? `el ${numeroDia(f)} de ${nombreMes(f)}` : `en ${nombreMes(f)}`
}
const hueca = (nombre: string, orden: number): Asignatura => ({ id: crypto.randomUUID(), version: 0, nombre, peso: null, dificultad: null, orden, repaso: null, repasos: 0, temas: [{ nombre: 'Asignatura entera', vistas: {} }] })
const cambiarAsig = (a: Asignatura, texto: string | null = null) => guardar([poner('asignaturas', a)], texto)
const cambiarAjustes = (v: Partial<Ajustes>) => guardar([{ tabla: 'ajustes', tipo: 'poner', datos: v }])

function comoVa(e: EstadoVuelta): string {
  if (!e.asignaturas) return 'Pon tus asignaturas para ver cómo vas.'
  const n = `${e.hechas} de ${e.asignaturas} asignaturas.`
  return e.ritmo === 'hecha' ? `${n} ¡Vuelta terminada!` : e.ritmo === 'a-tiempo' ? `${n} Vas a tiempo.`
    : e.ritmo === 'justo' ? `${n} ${e.hasta! < hoyEn(Date.now()) ? 'La fecha ya ha pasado: ponle otra.' : 'Va algo justa. Puedes mover la fecha.'}` : n
}
function fechasVuelta(v: Vuelta): string {
  const m = (f: string) => nombreMes(f)
  return v.desde && v.hasta && v.numero > 1 ? ` ${m(v.desde)} a ${m(v.hasta)}` : v.hasta ? ` hasta ${m(v.hasta)}` : v.desde ? ` desde ${m(v.desde)}` : ''
}

export function Mir() {
  const datos = useDatos()
  return datos ? <Dentro datos={datos} /> : <Pantalla nombre="MIR" titulo="MIR">{null}</Pantalla>
}
function Dentro({ datos }: { datos: Inicio }) {
  const ahora = useAhora().getTime(), hoy = hoyEn(ahora)
  const e = estadoVuelta(datos, hoy), vueltas = vueltasDe(datos.vueltas)
  const [pasar, preguntar] = useState(false)
  const { asignaturas: l, ajustes } = datos
  const errores = datos.errores.filter((x) => x.repaso).sort((a, b) => (a.repaso! < b.repaso! ? -1 : 1)), tocan = paraHoy(datos.errores, hoy)
  // Primero por dónde va, después lo que toca repasar pronto y luego el resto a medias.
  const enCurso = l.find((a) => peso(a) === 2)?.id
  const orden = [...l].sort((a, b) => Number(b.id === enCurso) - Number(a.id === enCurso) || peso(b) - peso(a) || (peso(a) === 3 ? a.repaso!.localeCompare(b.repaso!) : a.orden - b.orden))
  function peso(a: Asignatura) { const v = vistos(a, e.numero); return a.repaso && a.repaso <= sumarDias(hoy, 7) ? 3 : v && !terminada(a, e.numero) ? 2 : v ? 1 : 0 }
  const netas = delMismoTamano(datos.simulacros), ultimo = netas.at(-1)
  const proximo = ocurrencias(datos, hoy, sumarDias(hoy, 30)).find((o) => o.categoria.id === 'simulacro' && o.inicio > ahora)
  return (
    <Pantalla nombre="MIR" titulo={`${ORDINALES[e.numero - 1]} vuelta`} cabecera={
      <div className="pc:flex pc:items-end pc:gap-10">
        <p className="m-0 mt-1 text-sobre-verde-2 pc:w-[31%] pc:flex-none">{e.ritmo === 'a-tiempo' && e.hasta ? <>{comoVa(e).slice(0, -1)}<span className="max-tableta:hidden"> para acabar en {nombreMes(e.hasta)}</span>.</> : comoVa(e)}</p>
        <Link to="/mir/vueltas" aria-label="Vueltas y fechas" className="mt-3 grid flex-1 auto-cols-fr grid-flow-col gap-[7px] text-inherit no-underline tableta:gap-3 pc:-mt-6">
          {vueltas.map((v) => {
            const s = estadoVuelta(datos, hoy, v.numero)
            return <span key={v.numero} className={`min-w-0 text-[.8125rem] leading-snug tableta:text-[.9375rem] ${v.numero === e.numero ? 'font-semibold' : 'text-sobre-verde-2'}`}>
              <span className="mb-1.5 block h-3.5 overflow-hidden rounded-full bg-[var(--pozo)] shadow-[inset_0_2px_4px_rgb(0_0_0/.4)]"><i className="block h-full rounded-full bg-miel" style={{ width: `${Math.round(s.parte * 100)}%` }} /></span>
              {v.numero}ª<span className={vueltas.length > 6 ? 'max-pc:hidden' : ''}>{fechasVuelta(v)}</span>
            </span>
          })}
        </Link>
      </div>}>
      {!l.length ? <Empezar /> : (
        <div className="grid items-start gap-3 tableta:gap-6 pc:grid-cols-[1.66fr_1fr] pc:items-stretch dos-columnas">
          <section className="tarjeta max-pc:order-2" aria-labelledby="t-asig">
            <div className="flex items-center justify-between gap-3"><h2 id="t-asig" className="m-0 text-[1.0625rem] font-semibold tableta:text-[1.3125rem]">Asignaturas</h2><Link to="/mir/test" className="boton miel hidden! tableta:inline-flex!">Registrar test</Link></div>
            <ul className="m-0 mt-1 list-none p-0 tableta:hidden">{orden.slice(0, 3).map((a) => (
              <li key={a.id}><Link to={`/mir/asignatura/${a.id}`} className="block py-1.5 text-inherit no-underline">
                <span className="mb-1.5 flex justify-between gap-3"><b className="truncate font-semibold">{a.nombre}</b><span className="cifras flex-none">{terminada(a, e.numero) && a.repaso ? `repaso ${cuando(a.repaso, hoy)}` : `${vistos(a, e.numero)} de ${a.temas.length}`}</span></span>
                <Barra parte={a.temas.length ? vistos(a, e.numero) / a.temas.length : 0} />
              </Link></li>
            ))}</ul>
            <table className="cifras mt-1 hidden w-full border-collapse tableta:table">
              <thead><tr className="text-left text-[.9375rem] text-texto-2">{['Asignatura', 'Peso', 'Temas vistos', 'Acierto en test', 'Próximo repaso'].map((t) => <th key={t} className="py-2.5 pr-3 font-normal">{t}</th>)}</tr></thead>
              <tbody>{orden.slice(0, 6).map((a) => {
                const acierto = aciertoDe(a.nombre, datos.tests)
                return <tr key={a.id} className="border-0 border-t-[1.5px] border-solid border-linea">
                  <td className="h-14 pr-3"><Link to={`/mir/asignatura/${a.id}`} className="flex min-h-11 items-center font-semibold text-inherit no-underline hover:underline">{a.nombre}</Link></td>
                  <td className="pr-3">{a.peso ? PESO[a.peso] : ''}</td>
                  <td className="w-[27%] pr-8 text-[.9375rem]">{vistos(a, e.numero)} de {a.temas.length}<Barra parte={a.temas.length ? vistos(a, e.numero) / a.temas.length : 0} className="mt-1 h-2" /></td>
                  <td className="pr-3">{acierto === null ? 'sin datos' : `${acierto} %`}</td><td>{a.repaso ? cuando(a.repaso, hoy) : ''}</td>
                </tr>
              })}</tbody>
            </table>
            <span className="con-consejo"><Link to="/mir/asignaturas" className="enlace mt-1">{l.length > 5 ? `Ver las ${l.length}` : 'Cambiar asignaturas'}</Link><span className="hidden tableta:contents"><Consejo de="mir" lado="arriba-izquierda">Entra en una asignatura y marca lo que ya has visto. Con eso sé si vas a tiempo.</Consejo></span></span>
            <div className="tableta:hidden"><Consejo de="mir" lado="menu">Entra en una asignatura y marca lo que ya has visto. Con eso sé si vas a tiempo.</Consejo></div>
            {e.ritmo === 'hecha' && e.numero < 12 && <button className="boton coral mt-2 w-full" onClick={() => guardar([{ tabla: 'perfiles', tipo: 'poner', datos: { vuelta: e.numero + 1 } }], `Empiezas la ${ORDINALES[e.numero]!.toLowerCase()} vuelta`)}>Empezar la {ORDINALES[e.numero]!.toLowerCase()} vuelta</button>}
          </section>
          <div className="contents pc:grid pc:gap-6">
            <section className="tarjeta max-pc:order-1" aria-labelledby="t-netas">
              <div className="flex items-center justify-between gap-3"><h2 id="t-netas" className="m-0 text-[1.0625rem] font-semibold tableta:text-[1.3125rem]">{ultimo && ultimo.preguntas <= 120 ? 'Minisimulacros' : 'Simulacros'}<span className="hidden tableta:inline">, en netas</span></h2>{ultimo && <Link to="/mir/simulacros" className="enlace cifras font-semibold tableta:hidden" aria-label={`${conComa(netasDe(ultimo, ajustes.fallos_restan))} netas en el último. Ver todos`}>{conComa(netasDe(ultimo, ajustes.fallos_restan))} netas</Link>}</div>
              {ultimo ? <BarrasNetas lista={netas} restan={ajustes.fallos_restan} /> : <p className="mt-1.5 mb-0">Cuando cierres el primero, verás aquí cómo evolucionas.</p>}
              {proximo && <p className={`mt-3 mb-0 ${ultimo ? 'max-tableta:hidden' : ''}`}>El próximo, {diaRelativo(proximo.fecha, hoy).replace(/^(?!hoy|mañana)/, 'el ')} a las {horaDe(proximo.inicio)}</p>}
              <Link to="/mir/simulacros" className={`enlace ${ultimo ? 'max-tableta:hidden!' : ''}`}>{ultimo ? 'Ver todos' : 'Apuntar uno'}</Link>
            </section>
            <section className="tarjeta max-tableta:hidden max-pc:order-3" aria-labelledby="t-err">
              <div className="mb-2 flex items-center justify-between gap-3"><h2 id="t-err" className="m-0 text-[1.3125rem] font-semibold">Cuaderno de errores</h2>{tocan.length > 0 && <Link to="/mir/errores?repasar=1" className="boton plano">Repasar {tocan.length}</Link>}</div>
              {errores.slice(0, 3).map((x) => <div key={x.id} className="border-0 border-t-[1.5px] border-solid border-linea py-2.5"><span className="flex justify-between gap-3"><b className="truncate font-semibold">{x.concepto}</b><span className="flex-none text-texto-2">{cuando(x.repaso!, hoy)}</span></span><span className="block truncate">{x.nota ?? x.asignatura}</span></div>)}
              {!errores.length && <p className="mt-0 mb-1">Aquí irán los conceptos que quieras repasar.</p>}
              <Link to="/mir/errores" className="enlace">Abrir el cuaderno</Link>
            </section>
          </div>
          <div className="order-4 grid grid-cols-2 gap-2.5 tableta:hidden">
            <Link to="/mir/test" className="boton miel min-h-13! text-center">Registrar test</Link>
            <Link to={tocan.length ? '/mir/errores?repasar=1' : '/mir/errores'} className="boton min-h-13! bg-tarjeta text-center text-texto">{tocan.length ? `Repasar ${tocan.length} ${tocan.length === 1 ? 'error' : 'errores'}` : 'Errores'}</Link>
          </div>
        </div>
      )}
      {datos.perfil.etapa === 'sexto' && l.length > 0 && <button className="enlace self-start" onClick={() => preguntar(true)}>Empiezo el intensivo</button>}
      {pasar && <Intensivo datos={datos} hoy={hoy} alCerrar={() => preguntar(false)} />}
    </Pantalla>
  )
}

function Empezar() {
  return (
    <section className="tarjeta max-w-2xl" aria-labelledby="t-prep">
      <h2 id="t-prep">Prepara tus asignaturas</h2>
      <p className="mt-1.5">Puedo poner las {ASIGNATURAS.length} habituales y luego quitas, cambias o añades las que quieras. El peso y los temas los pones tú, según tu academia.</p>
      <div className="flex flex-wrap gap-3">
        <button className="boton coral" onClick={() => guardar(ASIGNATURAS.map((n, i) => poner('asignaturas', hueca(n, i))), 'Asignaturas puestas')}>Poner las habituales</button>
        <Link to="/mir/importar" className="boton plano">Importar mi plan</Link>
        <Link to="/mir/asignaturas" className="boton plano">Empezar de cero</Link>
      </div>
      <p className="mt-4 mb-0">Mientras tanto ya puedes <Link to="/mir/test" className="text-enlace">apuntar un test</Link>, <Link to="/mir/simulacros" className="text-enlace">cerrar un simulacro</Link> o <Link to="/mir/errores" className="text-enlace">abrir el cuaderno de errores</Link>.</p>
    </section>
  )
}

/** Cambia de etapa y, si quiere, la semana. No borra nada de lo hecho. */
export function Intensivo({ datos, hoy, alCerrar }: { datos: Inicio; hoy: string; alCerrar: () => void }) {
  const [desde, ponerDesde] = useState(hoy), [cual, elegir] = useState(datos.plantillas.find((p) => /intensiv/i.test(p.nombre))?.id ?? '')
  const p = datos.plantillas.find((x) => x.id === cual)
  function empezar() {
    const fin = datos.perfil.examen && datos.perfil.examen > desde ? sumarDias(datos.perfil.examen, -1) : sumarDias(desde, 365)
    const cambios: Cambio[] = [{ tabla: 'perfiles', tipo: 'poner', datos: { etapa: 'intensivo' } }, ...(p ? aplicarPlantilla(datos.eventos, p, desde, fin) : [])]
    guardar(cambios, 'Empieza el intensivo')
    alCerrar()
  }
  return (
    <Dialogo titulo="Empiezo el intensivo" alCerrar={alCerrar}>
      <p className="mt-0">Tus asignaturas, tests y simulacros siguen igual. Solo cambia tu semana desde el día que digas.</p>
      <div className="grid gap-3">
        <CampoDia corto rotulo="Desde" valor={desde} min={hoy} alCambiar={(v) => v && ponerDesde(v)} />
        <Rotulo de="Plantilla de semana"><select className={CAMPO} value={cual} onChange={(e) => elegir(e.target.value)}><option value="">Dejar mi semana como está</option>{datos.plantillas.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select></Rotulo>
      </div>
      {!datos.plantillas.length && <p className="mb-0 text-sm">Aún no tienes plantillas. Puedes <Link to="/plantillas" className="text-enlace">crear una</Link> antes o cambiar la semana después.</p>}
      <div className="mt-4 flex flex-wrap gap-3"><button className="boton coral" onClick={empezar}>Empezar</button><button className="boton plano" onClick={alCerrar}>Ahora no</button></div>
    </Dialogo>
  )
}

export function Asignaturas() {
  const datos = useDatos(), hoy = hoyEn(useAhora())
  const [nombre, escribir] = useState('')
  const l = datos?.asignaturas ?? [], n = datos?.perfil.vuelta ?? 1
  return (
    <Pantalla nombre="Asignaturas" titulo="Asignaturas" subtitulo={datos && `${ORDINALES[n - 1]} vuelta`}>
      <section className="tarjeta" aria-label="Tus asignaturas">
        <ul className="m-0 grid list-none gap-x-10 p-0 pc:grid-cols-2">
          {l.map((a) => (
            <li key={a.id}><Link to={`/mir/asignatura/${a.id}`} className="block py-2 text-inherit no-underline">
              <span className="mb-1.5 flex justify-between gap-3"><b className="truncate font-semibold">{a.nombre}</b><span className="cifras flex-none">{terminada(a, n) && a.repaso ? `repaso ${cuando(a.repaso, hoy)}` : `${vistos(a, n)} de ${a.temas.length}`}</span></span>
              <Barra parte={a.temas.length ? vistos(a, n) / a.temas.length : 0} />
            </Link></li>
          ))}
        </ul>
        <form className="mt-3 flex items-end gap-2" onSubmit={(e) => {
          e.preventDefault()
          const t = nombre.trim()
          if (!t || l.some((a) => a.nombre.toLowerCase() === t.toLowerCase())) return
          cambiarAsig(hueca(t, (l.at(-1)?.orden ?? -1) + 1), `Añadida: ${t}`)
          escribir('')
        }}>
          <div className="min-w-0 flex-1"><Rotulo de="Añadir asignatura"><input className={CAMPO} maxLength={60} autoComplete="off" value={nombre} onChange={(e) => escribir(e.target.value)} /></Rotulo></div>
          <button className="boton miel min-h-11.5!">Añadir</button>
        </form>
        <Link to="/mir/importar" className="enlace mt-1">Importar el plan de la academia</Link>
      </section>
    </Pantalla>
  )
}

export function VerAsignatura() {
  const datos = useDatos(), { id } = useParams(), hoy = hoyEn(useAhora()), ir = useNavigate()
  const [cuantos, ponerCuantos] = useState<number | null>(null), [tema, escribir] = useState(''), [editando, editar] = useState(false)
  if (!datos) return <Pantalla nombre="Asignatura" titulo="Asignatura">{null}</Pantalla>
  const a = datos.asignaturas.find((x) => x.id === id)
  if (!a) return <Navigate to="/mir/asignaturas" replace />
  const n = datos.perfil.vuelta, { intervalos } = datos.ajustes, acierto = aciertoDe(a.nombre, datos.tests), hechos = vistos(a, n)
  const marcar = (i: readonly number[], si: boolean, t: string | null = null) => { const m = marcarTemas(a, i, n, si, hoy, intervalos); celebrarSi(datos, [poner('asignaturas', m)]); cambiarAsig(m, t) }
  const sola = a.temas.length === 1 && a.temas[0]!.nombre === 'Asignatura entera'
  function renombrar(t: string) {
    if (!t || t === a!.nombre || datos!.asignaturas.some((x) => x.nombre === t)) return
    // Sus tests y errores van con ella: si no, perdería el historial.
    const suyo = <T extends { asignatura: string | null }>(x: T) => x.asignatura === a!.nombre
    const cambios = [...datos!.tests.filter(suyo).map((x) => poner('tests', { ...x, asignatura: t })), ...datos!.errores.filter(suyo).map((x) => poner('errores', { ...x, asignatura: t })), poner('asignaturas', { ...a!, nombre: t })]
    for (let i = 0; i < cambios.length; i += 150) guardar(cambios.slice(i, i + 150))
  }
  return (
    <Pantalla nombre={a.nombre} titulo={a.nombre} subtitulo={`${hechos} de ${a.temas.length} en la ${ORDINALES[n - 1]!.toLowerCase()} vuelta${acierto === null ? '' : `, ${acierto} % de acierto en test`}`}>
      <div className="grid items-start gap-3 tableta:grid-cols-[1.4fr_1fr] tableta:gap-6">
        <section className="tarjeta" aria-labelledby="t-temas">
          <div className="flex items-center justify-between gap-3"><h2 id="t-temas" className="m-0 text-[1.0625rem] font-semibold tableta:text-[1.3125rem]">Temas</h2>{!sola && a.temas.length > 0 && <button className="enlace text-sm" onClick={() => editar(!editando)}>{editando ? 'Listo' : 'Cambiar'}</button>}</div>
          {a.temas.map((t, i) => editando ? (
            <div key={`${i}${t.nombre}`} className="flex items-center gap-2 py-1"><input aria-label={`Tema ${i + 1}`} className="campo min-h-11!" maxLength={200} defaultValue={t.nombre} onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== t.nombre) cambiarAsig({ ...a, temas: a.temas.map((x, k) => (k === i ? { ...x, nombre: v } : x)) }) }} />
              <button className="boton plano size-11 min-h-11! flex-none px-0!" aria-label={`Quitar ${t.nombre}`} onClick={() => cambiarAsig({ ...a, temas: a.temas.filter((_, k) => k !== i) }, 'Tema quitado')}><Cruz /></button></div>
          ) : (
            <button key={i} aria-pressed={!!t.vistas[n]} className="flex min-h-11 w-full items-center gap-3 border-0 bg-transparent p-0 text-left" onClick={() => marcar([i], !t.vistas[n])}><Casilla puesta={!!t.vistas[n]} /><span className="min-w-0 [overflow-wrap:anywhere]">{t.nombre}</span></button>
          ))}
          {!editando && a.temas.length > 1 && hechos < a.temas.length && <button className="enlace" onClick={() => marcar(a.temas.map((_, i) => i), true, 'Marcados')}>Marcar todos</button>}
          {(sola || !a.temas.length) && (
            <form className="mt-2 flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (cuantos) cambiarAsig({ ...a, temas: Array.from({ length: cuantos }, (_, i) => ({ nombre: `Tema ${i + 1}`, vistas: a.temas[0]?.vistas ?? {} })) }, `${cuantos} temas`) }}>
              <div className="flex-1"><Numero de="¿Cuántos temas tiene?" valor={cuantos} min={1} max={200} alCambiar={ponerCuantos} /></div><button className="boton miel min-h-11.5!" disabled={!cuantos}>Poner</button>
            </form>
          )}
          {!sola && a.temas.length < 200 && <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); const t = tema.trim(); if (t) { cambiarAsig({ ...a, temas: [...a.temas, { nombre: t, vistas: {} }] }); escribir('') } }}><input aria-label="Añadir tema" placeholder="Añadir tema" className="campo min-h-11!" maxLength={200} value={tema} onChange={(e) => escribir(e.target.value)} />{tema.trim() && <button className="boton plano min-h-11!">Añadir</button>}</form>}
        </section>
        <div className="grid gap-3 tableta:gap-6">
          <section className="tarjeta" aria-labelledby="t-rep"><h2 id="t-rep">Próximo repaso</h2>
            <p className="mt-1.5">{a.repaso ? <><b className="font-semibold">{mayuscula(cuando(a.repaso, hoy))}</b>.</> : 'Al acabar la asignatura te propongo una fecha.'}</p>
            <div className="grid items-end gap-3">
              <CampoDia corto rotulo="Cambiar la fecha" valor={a.repaso ?? ''} alCambiar={(v) => cambiarAsig({ ...a, repaso: v || null })} />
              {a.repaso && <button className="boton miel justify-self-start" onClick={() => { const r = repasado(a, hoy, intervalos); cambiarAsig(r, r.repaso ? `Repasada. La próxima, ${cuando(r.repaso, hoy)}` : 'Repasada. Ya no hay más repasos') }}>Ya la he repasado</button>}
            </div>
          </section>
          <section className="tarjeta" aria-labelledby="t-peso"><h2 id="t-peso">A tu criterio</h2>
            <div className="mt-2.5 grid gap-3">
              <Rotulo de="Nombre"><input key={a.nombre} className={CAMPO} maxLength={60} defaultValue={a.nombre} onBlur={(e) => renombrar(e.target.value.trim())} /></Rotulo>
              <div><div id="r-peso" className="mb-1 text-sm text-texto-2">Peso en el examen</div><div role="radiogroup" aria-labelledby="r-peso" className="segmentos">{PESOS.map((p) => <button key={p} type="button" role="radio" aria-checked={a.peso === p} onClick={() => cambiarAsig({ ...a, peso: a.peso === p ? null : p })}>{PESO[p]}</button>)}</div></div>
              <div><div id="r-dif" className="mb-1 text-sm text-texto-2">Cuánto te cuesta</div><div role="radiogroup" aria-labelledby="r-dif" className="segmentos">{[1, 2, 3, 4, 5].map((d) => <button key={d} type="button" role="radio" aria-label={`${d} de 5`} aria-checked={a.dificultad === d} onClick={() => cambiarAsig({ ...a, dificultad: a.dificultad === d ? null : d })}>{d}</button>)}</div></div>
              <button className="enlace justify-self-start" onClick={() => { guardar([borrar('asignaturas', a)], `Quitada: ${a.nombre}`); void ir('/mir/asignaturas', { replace: true }) }}>Quitar asignatura</button>
            </div>
          </section>
        </div>
      </div>
    </Pantalla>
  )
}

export function Vueltas() {
  const datos = useDatos(), hoy = hoyEn(useAhora())
  const [mal, avisar] = useState<number | null>(null)
  if (!datos) return <Pantalla nombre="Vueltas" titulo="Vueltas">{null}</Pantalla>
  const l = vueltasDe(datos.vueltas), { ajustes: a, perfil } = datos, e = estadoVuelta(datos, hoy)
  // La primera vez que cambia algo se guardan todas, para que no aparezca solo una.
  const poner_ = (v: Vuelta, c: Partial<Vuelta>) => {
    const n = { ...v, ...c }
    if (n.desde && n.hasta && n.hasta < n.desde) { avisar(v.numero); return }
    avisar(null)
    guardar(datos.vueltas.length ? [poner('vueltas', n)] : l.map((x) => poner('vueltas', x.numero === v.numero ? n : x)))
  }
  const cifra = (x: number) => conComa(x)
  return (
    <Pantalla nombre="Vueltas" titulo="Vueltas y repasos" subtitulo="Las fechas las pones tú. Se pueden mover cuando haga falta">
      <div className="grid items-start gap-3 tableta:grid-cols-2 tableta:gap-6">
        <section className="tarjeta" aria-labelledby="t-vueltas">
          <h2 id="t-vueltas">Tus vueltas</h2>
          {l.map((v) => (
            <div key={v.numero} className="border-0 border-t-[1.5px] border-solid border-linea py-3 first-of-type:border-t-0">
              <div className="mb-1 flex min-h-11 items-center justify-between gap-3"><b className="font-semibold">{ORDINALES[v.numero - 1]}</b>{v.numero === perfil.vuelta ? <span className="text-texto-2">Estás en esta</span> : <button className="enlace" onClick={() => guardar([{ tabla: 'perfiles', tipo: 'poner', datos: { vuelta: v.numero } }])}>Estoy en esta</button>}</div>
              <div className="grid grid-cols-2 gap-2.5"><CampoDia corto rotulo="Desde" valor={v.desde ?? ''} alCambiar={(f) => poner_(v, { desde: f || null })} /><CampoDia corto rotulo="Hasta" valor={v.hasta ?? ''} alCambiar={(f) => poner_(v, { hasta: f || null })} /></div>
              {mal === v.numero && <p role="alert" className="mt-2 mb-0">El final va antes que el principio.</p>}
            </div>
          ))}
          <div className="flex flex-wrap gap-3">
            {l.length < 12 && <button className="boton plano" onClick={() => guardar([...(datos.vueltas.length ? [] : l.map((x) => poner('vueltas', x))), poner('vueltas', { id: crypto.randomUUID(), version: 0, numero: l.at(-1)!.numero + 1, desde: null, hasta: null })])}>Añadir vuelta</button>}
            {l.length > 1 && l.at(-1)!.numero !== perfil.vuelta && <button className="boton plano" onClick={() => guardar(datos.vueltas.length ? [borrar('vueltas', l.at(-1)!)] : l.slice(0, -1).map((x) => poner('vueltas', x)), 'Vuelta quitada')}>Quitar la última</button>}
          </div>
        </section>
        <div className="grid gap-3 tableta:gap-6">
          <section className="tarjeta" aria-labelledby="t-ritmo"><h2 id="t-ritmo">Tu ritmo</h2>
            <p className="mt-1.5 mb-0">{e.necesario === null || !e.temas ? 'Pon la fecha final de esta vuelta y tus temas, y te digo a qué ritmo llegas.' : e.ritmo === 'hecha' ? 'Esta vuelta ya está.' : <>Llevas <b className="font-semibold">{cifra(e.real)} temas por semana</b> en las dos últimas. Para acabar en la fecha harían falta {cifra(Math.ceil(e.necesario * 10) / 10)}.</>}</p>
          </section>
          <section className="tarjeta" aria-labelledby="t-inter"><h2 id="t-inter">Cada cuánto repasar</h2>
            <p className="mt-1.5">Días desde que terminas algo hasta cada repaso.</p>
            <div className="grid grid-cols-4 gap-2.5">{a.intervalos.map((d, i) => <Numero key={`${i}-${a.intervalos.length}`} de={`${i + 1}º`} valor={d} min={1} max={399} alCambiar={(n) => n && cambiarAjustes({ intervalos: a.intervalos.map((x, k) => (k === i ? n : x)) })} />)}</div>
            <div className="mt-2 flex gap-6">{a.intervalos.length < 8 && <button className="enlace" onClick={() => cambiarAjustes({ intervalos: [...a.intervalos, Math.min(399, a.intervalos.at(-1)! * 2)] })}>Otro repaso</button>}{a.intervalos.length > 1 && <button className="enlace" onClick={() => cambiarAjustes({ intervalos: a.intervalos.slice(0, -1) })}>Quitar el último</button>}</div>
          </section>
          <section className="tarjeta" aria-labelledby="t-exam"><h2 id="t-exam">El examen</h2>
            <p className="mt-1.5">Como en las últimas convocatorias. Si cambia, cámbialo aquí.</p>
            <div className="grid grid-cols-2 gap-2.5">
              <Numero de="Preguntas" valor={a.examen_preguntas} min={1} max={500} alCambiar={(n) => n && cambiarAjustes({ examen_preguntas: n })} /><Numero de="De reserva" valor={a.examen_reserva} max={50} alCambiar={(n) => n !== null && cambiarAjustes({ examen_reserva: n })} />
              <Numero de="Minutos" valor={a.examen_minutos} min={1} max={720} alCambiar={(n) => n && cambiarAjustes({ examen_minutos: n })} /><Numero de="Fallos que quitan un acierto" valor={a.fallos_restan} min={1} max={10} alCambiar={(n) => n && cambiarAjustes({ fallos_restan: n })} />
            </div>
          </section>
        </div>
      </div>
    </Pantalla>
  )
}
