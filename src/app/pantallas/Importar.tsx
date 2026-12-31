import { useState } from 'react'
import { useNavigate } from 'react-router'
import { aplicarPlan, leerPlan, type LineaPlan } from '../../compartido/plan'
import { diaRelativo, hoyEn, mayuscula } from '../../compartido/tiempo'
import type { Inicio } from '../../compartido/valores'
import { guardar, useDatos } from '../datos/cola'
import { Cruz } from '../ui/iconos'
import { Interruptor } from '../ui/Mir'
import { Pantalla } from '../ui/Pantalla'
import { useAhora } from '../ui/useAhora'

const cuantos = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`

export function Importar() {
  const datos = useDatos()
  return datos ? <Dentro datos={datos} /> : <Pantalla nombre="Importar el plan" titulo="Importar el plan">{null}</Pantalla>
}
function Dentro({ datos }: { datos: Inicio }) {
  const ahora = useAhora().getTime(), hoy = hoyEn(ahora), ir = useNavigate()
  const [texto, escribir] = useState(''), [leido, leer] = useState<{ lineas: LineaPlan[]; sueltas: number } | null>(null), [conFechas, ponerFechas] = useState(true), [mal, avisar] = useState('')
  const r = leido && aplicarPlan(datos, leido.lineas, conFechas, ahora)
  const futuras = leido?.lineas.some((x) => x.fecha && x.fecha >= hoy)
  async function archivo(f: File | undefined) {
    if (!f) return
    if (f.size > 500_000) { avisar('Ese archivo es demasiado grande. Prueba a pegar solo la parte que quieras.'); return }
    avisar('')
    escribir(await f.text())
  }
  function aceptar() {
    if (!r) return
    for (let i = 0; i < r.cambios.length; i += 150) guardar(r.cambios.slice(i, i + 150), i ? null : 'Plan importado')
    void ir('/mir', { replace: true })
  }
  return (
    <Pantalla nombre="Importar el plan" titulo="Importar el plan" subtitulo={leido ? 'Revísalo. Todavía no he guardado nada' : 'Pega el plan de tu academia o elige un CSV'}>
      {!leido || !r ? (
        <section className="tarjeta max-w-3xl" aria-label="Tu plan">
          <label className="block">Una línea por tema. Si lleva fecha, también puedo ponerlo en la agenda.
            <textarea rows={11} maxLength={500_000} className="campo mt-2.5 py-2.5!" placeholder={'Cardiología:\n- Insuficiencia cardiaca, 14/01\n- Arritmias, 15/01'} value={texto} onChange={(e) => escribir(e.target.value)} /></label>
          {mal && <p role="alert" className="mt-2 mb-0">{mal}</p>}
          <div className="mt-3 flex flex-wrap items-center gap-3"><button className="boton coral" disabled={!texto.trim()} onClick={() => { const n = leerPlan(texto, datos.asignaturas, hoy); if (n.lineas.length) { avisar(''); leer(n) } else avisar('No he encontrado temas. Pon el nombre de la asignatura encima de los suyos.') }}>Ver antes de guardar</button>
            <label className="boton plano relative cursor-pointer has-focus-visible:outline-3">Elegir archivo<input type="file" accept=".csv,.txt,.tsv,text/plain,text/csv" className="absolute inset-0 cursor-pointer opacity-0" onChange={(e) => void archivo(e.target.files?.[0])} /></label></div>
        </section>
      ) : (
        <div className="grid items-start gap-3 tableta:grid-cols-[1.4fr_1fr] tableta:gap-6">
          <section className="tarjeta max-tableta:order-2" aria-labelledby="t-lin"><h2 id="t-lin">Lo que he entendido</h2>
            {leido.lineas.slice(0, 200).map((x, i) => <div key={`${i}${x.tema}`} className="fila py-1 first-of-type:border-t-0"><span className="min-w-0"><b className="block [overflow-wrap:anywhere] font-semibold">{x.tema}</b><span className="text-sm text-texto-2">{[x.asignatura ?? 'Solo en la agenda', x.fecha && `${mayuscula(diaRelativo(x.fecha, hoy))}${x.hora ? `, ${x.hora}` : ''}`].filter(Boolean).join('. ')}</span></span><button className="-mr-2 grid size-11 flex-none place-items-center border-0 bg-transparent" aria-label={`Quitar ${x.tema}`} onClick={() => leer({ ...leido, lineas: leido.lineas.filter((y) => y !== x) })}><Cruz /></button></div>)}
            {leido.lineas.length > 200 && <p className="mb-0">Y {leido.lineas.length - 200} más.</p>}
          </section>
          <section className="tarjeta" aria-labelledby="t-res"><h2 id="t-res">Qué se añade</h2>
            <p className="mt-1.5" role="status">{cuantos(r.asignaturas, 'asignatura nueva', 'asignaturas nuevas')}, {cuantos(r.temas, 'tema nuevo', 'temas nuevos')} y {cuantos(r.enAgenda, 'bloque', 'bloques')} en la agenda. Lo que ya tienes no se toca.</p>
            {futuras && <Interruptor texto="Poner las fechas en la agenda" nota="Sin hora, busco un hueco ese día." puesto={conFechas} alCambiar={ponerFechas} />}
            {r.sinHueco.length > 0 && <p>{r.sinHueco.length === 1 ? `No hay hueco para «${r.sinHueco[0]!.tema}» ese día.` : `${r.sinHueco.length} no tienen hueco en su día.`} Solo irán a la lista de temas.</p>}
            {leido.sueltas > 0 && <p>{cuantos(leido.sueltas, 'línea', 'líneas')} sin asignatura ni fecha: no las importo.</p>}
            <div className="mt-3 flex flex-wrap gap-3"><button className="boton coral" disabled={!r.cambios.length} onClick={aceptar}>Guardar</button><button className="boton plano" onClick={() => leer(null)}>Volver al texto</button></div>
          </section>
        </div>
      )}
    </Pantalla>
  )
}
