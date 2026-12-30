import { useState } from 'react'
import { useNavigate } from 'react-router'
import type { Hueco } from '../../compartido/agenda'
import { aflojar, movibles } from '../../compartido/reparto'
import { diaRelativo, duracion, duracionCorta, horaDe, hoyEn, local } from '../../compartido/tiempo'
import type { Inicio } from '../../compartido/valores'
import { guardar, useDatos } from '../datos/cola'
import { Fonen } from '../ui/Fonen'
import { Casilla, Flecha } from '../ui/iconos'
import { Pantalla } from '../ui/Pantalla'
import { useAhora } from '../ui/useAhora'

export function NoLlego() {
  const datos = useDatos()
  return datos ? <Dentro datos={datos} /> : <Pantalla nombre="Hoy no llego" enfocada titulo="Hoy no llego">{null}</Pantalla>
}

function Dentro({ datos }: { datos: Inicio }) {
  const ir = useNavigate()
  const ahora = useAhora().getTime(), hoy = hoyEn(ahora)
  const [eligiendo, elegir] = useState(false)
  const puede = movibles(datos, ahora)
  const [mover, ponerMover] = useState<ReadonlySet<string>>(() => new Set(puede.map((o) => o.clave)))
  const [destinos, ponerDestinos] = useState<ReadonlyMap<string, Hueco>>(new Map())
  const p = aflojar(datos, ahora, eligiendo ? mover : undefined, destinos)
  const cuando = (ms: number) => `${diaRelativo(hoyEn(ms), hoy)}, ${horaDe(ms)}`
  const parte = local(ahora).min < 14 * 60 ? 'hoy' : local(ahora).min < 20 * 60 ? 'esta tarde' : 'esta noche'
  const volver = () => void ir('/')

  return (
    <Pantalla nombre="Hoy no llego" enfocada titulo={<>No pasa nada, <br className="tableta:hidden" />aflojamos</>}
      subtitulo={p.recupera ? `Recuperas ${duracion(p.recupera)} ${parte}` : 'Hoy no hay nada que mover'}
      cabecera={datos.ajustes.mostrar_fonen && <Fonen estado="estudia" className="absolute top-4 right-6 h-23.5 w-21 tableta:top-auto tableta:right-16 tableta:-mt-20 tableta:h-24 tableta:w-21.5" />}>
      <div className="grid items-start gap-3 tableta:grid-cols-2 tableta:gap-6">
        {eligiendo && (
          <section className="tarjeta tableta:col-span-2" aria-labelledby="t-elige">
            <h2 id="t-elige" className="mb-1!">¿Qué se mueve?</h2>
            {puede.map((o) => (
              <button key={o.clave} aria-pressed={mover.has(o.clave)} className="flex min-h-12 w-full items-center gap-3 border-0 bg-transparent p-0 text-left text-base" onClick={() => { const n = new Set(mover); if (!n.delete(o.clave)) n.add(o.clave); ponerMover(n) }}>
                <Casilla puesta={mover.has(o.clave)} /><span className="flex-1">{o.titulo}</span><span className="cifras text-texto-2">{horaDe(o.inicio)}</span>
              </button>
            ))}
          </section>
        )}
        <section className="tarjeta" aria-labelledby="t-quedan">
          <h2 id="t-quedan" className="mb-1.5!">Hoy te quedas con</h2>
          {p.quedan.map((q) => (
            <div key={q.clave} className={`c-${q.color} cifras grid min-h-11 grid-cols-[6px_54px_1fr_auto] items-center gap-x-2.5 border-0 border-t-[1.5px] border-solid border-linea first-of-type:border-t-0`}>
              <i aria-hidden="true" className="barra" /><b className="font-semibold">{horaDe(q.inicio)}</b><span>{q.titulo}</span><span className="text-sm text-texto-2">{duracionCorta(q.minutos)}</span>
            </div>
          ))}
          {!p.quedan.length && <p className="m-0">Nada más por hoy. Descansa.</p>}
        </section>
        {p.mueven.length > 0 && (
          <section className="tarjeta" aria-labelledby="t-mueven">
            <h2 id="t-mueven" className="mb-2.5!">Lo demás se mueve</h2>
            {p.mueven.map((m) => (
              <div key={m.clave} className="cifras border-0 border-t-[1.5px] border-solid border-linea py-2.5">
                <b className="text-base font-semibold">{m.titulo}{m.parte === 'resto' && ', lo que falta'}</b>
                {m.a ? (
                  <div className="mt-0.5 flex flex-wrap items-center gap-2">
                    <s className="text-texto-2"><span className="sr-only">antes: </span>hoy, {horaDe(m.de)}</s><Flecha />
                    {eligiendo && m.opciones.length > 1
                      ? <select aria-label={`Cuándo hacer ${m.titulo}`} className="campo min-h-11! w-auto! flex-1" value={m.a.inicio} onChange={(e) => ponerDestinos(new Map(destinos).set(m.clave, m.opciones.find((h) => h.inicio === Number(e.target.value))!))}>
                          {m.opciones.map((h) => <option key={h.inicio} value={h.inicio}>{cuando(h.inicio)}</option>)}
                        </select>
                      : <span>{cuando(m.a.inicio)}</span>}
                  </div>
                ) : <p className="m-0 mt-0.5 text-texto-2">No hay hueco en los próximos días. Se queda donde está.</p>}
              </div>
            ))}
          </section>
        )}
      </div>
      <div className="mt-auto grid gap-1.5 pt-4 tableta:mt-0 tableta:flex tableta:items-center tableta:gap-6 tableta:pt-0">
        {p.cambios.length > 0 && <button className="boton coral min-h-13.5! rounded-2xl! text-[1.0625rem] tableta:px-8!" onClick={() => { guardar(p.cambios, 'Hecho. Descansa'); volver() }}>Aceptar los cambios</button>}
        <div className="flex items-center justify-around gap-4 pt-1">
          {puede.length > 0 && !eligiendo && <button className="boton min-h-12.5! flex-1 bg-tarjeta font-medium! tableta:flex-none" onClick={() => elegir(true)}>Elegir yo</button>}
          <button className="enlace flex-1 tableta:flex-none" onClick={volver}>Dejarlo como está</button>
        </div>
      </div>
    </Pantalla>
  )
}
