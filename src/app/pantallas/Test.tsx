import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
import { ocurrencias } from '../../compartido/agenda'
import { poner } from '../../compartido/cambios'
import { completa, conComa, netas, porciento, teclear, testNuevo } from '../../compartido/mir'
import { esInvierno } from '../../compartido/tiempo'
import type { Inicio, Test } from '../../compartido/valores'
import { guardar, useDatos } from '../datos/cola'
import { Dialogo } from '../ui/Dialogo'
import { Fonen } from '../ui/Fonen'
import { ElegirAsignatura, Numero } from '../ui/Mir'
import { Pantalla } from '../ui/Pantalla'

export function ApuntarTest() {
  const datos = useDatos(), [q] = useSearchParams()
  return datos ? <Dentro key={q.toString()} datos={datos} /> : <Pantalla nombre="Test" enfocada titulo="Test">{null}</Pantalla>
}

/** Viene de un bloque de la agenda, de una sesión de concentración, de uno pendiente o de cero. */
function inicial(d: Inicio, q: URLSearchParams): Test {
  const cuando = Date.now(), previo = d.tests.find((t) => t.id === q.get('id'))
  if (previo) return previo
  const e = d.eventos.find((x) => x.id === q.get('evento')), fecha = q.get('fecha'), sesion = d.sesiones.find((s) => s.id === q.get('sesion'))
  const o = e && fecha ? ocurrencias(d, fecha, fecha).find((x) => x.evento!.id === e.id && x.fecha === fecha) : undefined
  return testNuevo(d, { titulo: o?.titulo ?? sesion?.titulo ?? '', cuando: o ? Math.min(cuando, o.fin) : cuando, ...(o ? { evento: o.evento!.id, fecha: o.fecha } : {}), ...(sesion ? { sesion } : {}) })
}

function Dentro({ datos }: { datos: Inicio }) {
  const ir = useNavigate(), sitio = useLocation(), [q] = useSearchParams()
  const [t, cambiar] = useState(() => inicial(datos, q))
  const [en, pasar] = useState<'aciertos' | 'fallos'>('aciertos')
  const [abierto, abrir] = useState<'asignatura' | 'total' | null>(null)
  const [hecho, terminar] = useState(false)
  const { fallos_restan: restan, mostrar_fonen } = datos.ajustes
  const { aciertos, fallos, total } = t, listo = aciertos !== null && fallos !== null && aciertos + fallos <= total
  const maximo = en === 'aciertos' ? total - (fallos ?? 0) : total - (aciertos ?? 0)
  const irse = () => { if (sitio.key !== 'default') void ir(-1); else void ir('/', { replace: true }) }
  // Puede haber cambiado de versión al guardarlo hace un momento.
  const version = () => datos.tests.find((x) => x.id === t.id)?.version ?? 0

  function pulsar(c: number) {
    const v = teclear(t[en], c, maximo)
    cambiar({ ...t, [en]: v })
    if (en === 'aciertos' && fallos === null && completa(v, total)) pasar('fallos')
  }
  const borrarCifra = () => {
    const v = t[en]
    if (v === null) { if (en === 'fallos') pasar('aciertos'); return }
    cambiar({ ...t, [en]: v < 10 ? null : Math.floor(v / 10) })
  }
  function guardarlo() {
    if (!listo) return
    guardar([poner('tests', { ...t, version: version(), estado: 'hecho' })])
    terminar(true)
    scrollTo(0, 0)
  }
  function luego() {
    if (t.estado === 'pendiente') guardar([poner('tests', { ...t, version: version(), aciertos: null, fallos: null })], 'Te espera en Hoy')
    irse()
  }
  useEffect(() => {
    if (hecho || abierto) return
    const tecla = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (/^\d$/.test(e.key)) pulsar(Number(e.key))
      else if (e.key === 'Backspace') borrarCifra()
      else if (e.key === 'Enter' && listo && !(e.target instanceof HTMLButtonElement || e.target instanceof HTMLAnchorElement)) guardarlo()
      else return
      e.preventDefault()
    }
    addEventListener('keydown', tecla)
    return () => removeEventListener('keydown', tecla)
  })

  const dice = aciertos === null ? '¿Cuántas has acertado?' : fallos === null ? '¿Y cuántas has fallado?' : `${total - aciertos - fallos} en blanco, ${conComa(netas(aciertos, fallos, restan))} netas`
  const cara = mostrar_fonen && <Fonen estado={hecho ? 'celebra' : 'normal'} accesorios={!hecho && esInvierno(new Date()) ? ['bufanda'] : []} className={hecho ? 'h-54 w-48' : '-my-2 h-23.5 w-21 flex-none'} />
  return (
    <Pantalla nombre="Apuntar test" enfocada className="apuntar" titulo={
      <span className="flex items-center justify-between gap-4 tableta:mx-auto tableta:max-w-xl">
        <span className="min-w-0">{q.get('evento') || q.get('sesion') ? '¡Test terminado!' : 'Apuntar un test'}
          <span className="mt-1 flex flex-wrap gap-x-1.5 text-[.9375rem] font-normal tracking-normal text-sobre-verde-2 [text-shadow:none]">
            {hecho ? <span>{t.asignatura ?? 'Sin asignatura'}, {total} preguntas</span> : <>
              <button className="enlace enlace-claro text-sobre-verde-2!" onClick={() => abrir('asignatura')}>{t.asignatura ?? 'Elegir asignatura'}</button><button className="enlace enlace-claro cifras text-sobre-verde-2!" onClick={() => abrir('total')}>{total} preguntas</button></>}
          </span></span>{!hecho && cara}
      </span>}>
      {hecho ? (
        <div className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center py-6 text-center tableta:tarjeta tableta:py-10!" role="status">
          {cara}
          <p className="cifras m-0 mt-6 text-[3.375rem] leading-none font-bold tracking-tight">{conComa(netas(aciertos!, fallos!, restan))} netas</p>
          <p className="mt-4 mb-7 text-[1.0625rem]">{porciento(aciertos!, total)} % de acierto{t.asignatura ? ` en ${t.asignatura}` : ''}</p>
          <div className="flex gap-3"><button className="boton min-h-13! bg-tarjeta tableta:bg-suave" onClick={() => { terminar(false); pasar('aciertos') }}>Corregir</button><button className="boton coral min-h-13! px-6.5!" onClick={irse}>Listo</button></div>
          <Link replace to={`/mir/errores?nuevo=1&test=${t.id}${t.asignatura ? `&asignatura=${encodeURIComponent(t.asignatura)}` : ''}`} className="enlace mt-4">Apuntar algún error</Link>
        </div>
      ) : (
        <div className="mx-auto flex w-full max-w-xl flex-1 flex-col">
          <div role="radiogroup" aria-label="Qué estás apuntando" className="grid grid-cols-2 gap-3">
            {(['aciertos', 'fallos'] as const).map((k) => (
              <button key={k} role="radio" aria-checked={en === k} onClick={() => pasar(k)} className="cifras min-h-20.5 rounded-[1.25rem] border-0 bg-tarjeta p-2 text-center shadow-[inset_0_2px_5px_var(--campo-sombra)] aria-checked:shadow-[inset_0_0_0_3px_var(--marca-borde)]">
                <span className="block">{k === 'aciertos' ? 'Aciertos' : 'Fallos'}</span><b className="block text-[2.5rem] leading-none font-semibold">{t[k] ?? '–'}</b></button>
            ))}
          </div>
          <p className="cifras my-3.5 text-center text-[1.0625rem] font-semibold" role="status">{dice}</p>
          <div className="grid grid-cols-3 gap-2.5" role="group" aria-label="Teclado">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((c) => <button key={c} className={`tecla ${c ? '' : 'col-start-2'}`} onClick={() => pulsar(c)}>{c}</button>)}
            <button className="grid min-h-14.5 place-items-center border-0 bg-transparent" aria-label="Borrar cifra" onClick={borrarCifra}><svg width="32" height="24" viewBox="0 0 32 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 2.500h17a3 3 0 0 1 3 3v13a3 3 0 0 1-3 3H10L2 12zM15.500 8.500l7 7M22.500 8.500l-7 7" /></svg></button>
          </div>
          <div className="mt-auto pt-6 text-center tableta:mt-0">
            <button className="boton coral min-h-14! w-full text-lg" disabled={!listo} onClick={guardarlo}>Guardar</button>
            <button className="enlace mt-3" onClick={t.estado === 'hecho' ? irse : luego}>{t.estado === 'hecho' ? 'Dejarlo como estaba' : 'Ahora no, recuérdamelo luego'}</button>
          </div>
        </div>
      )}
      {abierto === 'asignatura' && <ElegirAsignatura valor={t.asignatura} lista={datos.asignaturas} alCerrar={() => abrir(null)} alElegir={(a) => { cambiar({ ...t, asignatura: a }); abrir(null) }} />}
      {abierto === 'total' && <Total valor={total} alCerrar={() => abrir(null)} alPoner={(n) => { cambiar({ ...t, total: n, ...((aciertos ?? 0) + (fallos ?? 0) > n ? { aciertos: null, fallos: null } : {}) }); pasar('aciertos'); abrir(null) }} />}
    </Pantalla>
  )
}

function Total({ valor, alPoner, alCerrar }: { valor: number; alPoner: (n: number) => void; alCerrar: () => void }) {
  const [n, poner_] = useState<number | null>(null)
  return (
    <Dialogo titulo="¿Cuántas preguntas tenía?" alCerrar={alCerrar}>
      <div className="cifras mt-3 flex flex-wrap gap-2">{[...new Set([10, 20, 25, 30, 40, 50, 60, 100, valor])].sort((a, b) => a - b).map((x) => <button key={x} aria-pressed={x === valor} className="boton plano min-h-11! px-4! aria-pressed:bg-(--elegido) aria-pressed:text-white" onClick={() => alPoner(x)}>{x}</button>)}</div>
      <form className="mt-4 flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (n) alPoner(n) }}><div className="flex-1"><Numero de="Otra cantidad" valor={n} min={1} max={500} alCambiar={poner_} /></div><button className="boton miel min-h-11.5!" disabled={!n}>Poner</button></form>
    </Dialogo>
  )
}
