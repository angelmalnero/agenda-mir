import { useId, useState } from 'react'
import { useNavigate } from 'react-router'
import { borrar, nuevoEvento, poner, primerDia, reglaSemanal, type Cambio } from '../../compartido/cambios'
import { correccionDe } from '../../compartido/mir'
import { aInstante, hoyEn, local, lunesDe } from '../../compartido/tiempo'
import type { Evento, Inicio, Perfil } from '../../compartido/valores'
import { guardar, useDatos } from '../datos/cola'
import { Problema } from '../ui/Campo'
import { CampoDia, CampoHora, DiasSemana } from '../ui/Fecha'
import { Fonen } from '../ui/Fonen'
import { Pantalla } from '../ui/Pantalla'
import { useAhora } from '../ui/useAhora'
import { Apariencia, Etapas, Examen } from './Mas'
import { CamposHorario } from './Semana'

/** Lo que se repite cada semana. El identificador es fijo para que, si vuelve atrás, lo cambie en vez de duplicarlo. */
const FIJOS = { practicas: '00000000-0000-4000-8000-00000000b001', clase: '00000000-0000-4000-8000-00000000b002', simulacro: '00000000-0000-4000-8000-00000000b003', gimnasio: '00000000-0000-4000-8000-00000000b004' } as const
type Fijo = keyof typeof FIJOS
const CORRECCION = '00000000-0000-4000-8000-00000000b005'
const NOMBRE: Record<Fijo, string> = { practicas: 'Prácticas', clase: 'Clase MIR', simulacro: 'Simulacro', gimnasio: 'Gimnasio' }
interface Semanal { dias: number[]; de: number | null; a: number | null; viaje: number; nombre: string; desde: string; hasta: string; cada: number }

function leer(d: Inicio, k: Fijo, hoy: string): Semanal {
  const e = d.eventos.find((x) => x.id === FIJOS[k])
  if (!e) return { dias: [], de: null, a: null, viaje: 0, nombre: '', desde: lunesDe(hoy), hasta: '', cada: 1 }
  const D = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'], l = local(Date.parse(e.inicio))
  return {
    dias: /BYDAY=([\w,]+)/.exec(e.regla ?? '')?.[1]?.split(',').map((x) => D.indexOf(x) + 1) ?? [], de: l.min, a: (l.min + e.minutos) % 1440, viaje: e.viaje,
    nombre: e.titulo.startsWith(`${NOMBRE[k]}, `) ? e.titulo.slice(NOMBRE[k].length + 2) : '', desde: l.fecha, hasta: e.hasta ?? '', cada: /INTERVAL=2/.test(e.regla ?? '') ? 2 : 1,
  }
}
function escribir(d: Inicio, k: Fijo, v: Semanal): Cambio[] {
  const antes = d.eventos.find((x) => x.id === FIJOS[k])
  const corr = k === 'simulacro' ? d.eventos.find((x) => x.id === CORRECCION) : undefined
  if (!v.dias.length) return [antes, corr].flatMap((x) => (x ? [borrar('eventos', x)] : []))
  const regla = reglaSemanal(v.dias, v.cada), de = v.de!
  const nuevo: Evento = nuevoEvento({
    titulo: v.nombre.trim() ? `${NOMBRE[k]}, ${v.nombre.trim()}` : NOMBRE[k], categoria: k, regla, hasta: v.hasta || null, viaje: v.viaje,
    minutos: ((v.a! - de + 1440) % 1440) || 1440, inicio: new Date(aInstante(primerDia(regla, v.desde) ?? v.desde, de)).toISOString(),
  })
  return [poner('eventos', { ...nuevo, id: FIJOS[k], version: antes?.version ?? 0 }),
    ...(k === 'simulacro' ? [poner('eventos', { ...correccionDe(d, nuevo, 0), id: CORRECCION, version: corr?.version ?? 0 })] : [])]
}
const falta = (v: Semanal) => v.dias.length > 0 && (v.de === null || v.a === null || v.de === v.a)

export function Bienvenida() {
  const datos = useDatos()
  return datos ? <Pasos datos={datos} /> : <div className="verde min-h-dvh" />
}

const TITULOS = ['¿Cómo te llamo?', '¿Cuándo tienes prácticas?', '¿Y las clases del MIR?', 'Tu día a día', '¿Cómo la quieres ver?']
function Pasos({ datos }: { datos: Inicio }) {
  const ir = useNavigate(), hoy = hoyEn(useAhora())
  const [paso, ponerPaso] = useState(0)
  const [apodo, ponerApodo] = useState(datos.perfil.apodo ?? '')
  const [fijos, ponerFijos] = useState(() => ({ practicas: leer(datos, 'practicas', hoy), clase: leer(datos, 'clase', hoy), simulacro: leer(datos, 'simulacro', hoy), gimnasio: leer(datos, 'gimnasio', hoy) }))
  const [problema, avisar] = useState<string | null>(null)
  const cambiar = (k: Fijo) => (v: Partial<Semanal>) => { avisar(null); ponerFijos((f) => ({ ...f, [k]: { ...f[k], ...v } })) }
  const perfil = (v: Partial<Perfil>) => guardar([{ tabla: 'perfiles', tipo: 'poner', datos: v }])
  const a = (n: number) => { avisar(null); ponerPaso(n); scrollTo(0, 0) }
  const acabar = () => { perfil({ bienvenida_en: new Date().toISOString() }); void ir('/', { replace: true }) }
  const ultimo = paso === TITULOS.length - 1

  function siguiente() {
    const suyos: Fijo[] = paso === 1 ? ['practicas'] : paso === 2 ? ['clase', 'simulacro'] : paso === 3 ? ['gimnasio'] : []
    const mal = suyos.find((k) => falta(fijos[k]))
    if (mal) { avisar(`Pon a qué hora empieza y acaba: ${NOMBRE[mal].toLowerCase()}.`); return }
    if (suyos.some((k) => fijos[k].hasta && fijos[k].hasta < fijos[k].desde)) { avisar('La fecha final va antes que la de inicio.'); return }
    if (paso === 0 && apodo.trim() !== (datos.perfil.apodo ?? '')) perfil({ apodo: apodo.trim() || null })
    guardar(suyos.flatMap((k) => escribir(datos, k, fijos[k])))
    if (ultimo) acabar(); else a(paso + 1)
  }

  return (
    <Pantalla nombre="Bienvenida" menu={false} className="bienvenida" titulo={
      <span className="flex items-center justify-between gap-4">
        <span><span className="mb-1 block text-[.9375rem] leading-[1.35] font-normal tracking-normal text-sobre-verde-2 [text-shadow:none]">Paso {paso + 1} de {TITULOS.length}</span>{TITULOS[paso]}</span>
        <Fonen className="-mb-2 h-[87px] w-[78px] tableta:h-28 tableta:w-25" />
      </span>}>
      <form className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-3 tableta:gap-5" onSubmit={(e) => { e.preventDefault(); siguiente() }}>
        <div key={paso} className="flex flex-col gap-3 tableta:gap-5">
          {paso === 0 && <>
            <section className="tarjeta"><label className="text-sm text-texto-2">Tu nombre o apodo<input className="campo mt-1 text-base text-texto" autoComplete="nickname" maxLength={40} value={apodo} onChange={(e) => ponerApodo(e.target.value)} /></label></section>
            <section className="tarjeta" aria-labelledby="t-etapa"><h2 id="t-etapa">¿En qué momento estás?</h2><div className="mt-2.5"><Etapas perfil={datos.perfil} alCambiar={perfil} /></div></section>
            <section className="tarjeta"><Examen perfil={datos.perfil} hoy={hoy} alCambiar={perfil} /></section>
          </>}
          {paso === 1 && <>
            <section className="tarjeta"><h2>Días</h2><Horas v={fijos.practicas} alCambiar={cambiar('practicas')} rotulos={['Entras', 'Sales']} /></section>
            <section className="tarjeta grid gap-2.5">
              <label className="text-sm text-texto-2">Rotación actual<input className="campo mt-1 min-h-11.5! rounded-[13px]! text-base text-texto" maxLength={100} value={fijos.practicas.nombre} onChange={(e) => cambiar('practicas')({ nombre: e.target.value })} /></label>
              <div className="grid grid-cols-2 gap-2.5"><CampoDia corto rotulo="Desde" valor={fijos.practicas.desde} alCambiar={(v) => cambiar('practicas')({ desde: v })} /><CampoDia corto rotulo="Hasta" valor={fijos.practicas.hasta} min={fijos.practicas.desde} alCambiar={(v) => cambiar('practicas')({ hasta: v })} /></div>
            </section>
          </>}
          {paso === 2 && <>
            <section className="tarjeta"><h2>Clases</h2><Horas v={fijos.clase} alCambiar={cambiar('clase')} rotulos={['Empiezan', 'Acaban']} /></section>
            <section className="tarjeta"><h2>Simulacros</h2><Horas v={fijos.simulacro} alCambiar={cambiar('simulacro')} rotulos={['Empieza', 'Acaba']} />
              <div role="radiogroup" aria-label="Cada cuánto" className="segmentos mt-3">{[1, 2].map((n) => <button key={n} type="button" role="radio" aria-checked={fijos.simulacro.cada === n} onClick={() => cambiar('simulacro')({ cada: n, ...(n === 2 ? { desde: hoy } : {}) })}>{n === 1 ? 'Cada semana' : 'Cada dos semanas'}</button>)}</div>
            </section>
          </>}
          {paso === 3 && <><CamposHorario a={datos.ajustes} breve /><section className="tarjeta"><h2>Gimnasio</h2><Horas v={fijos.gimnasio} alCambiar={cambiar('gimnasio')} rotulos={['De', 'A']} /></section></>}
          {paso === 4 && <Apariencia a={datos.ajustes} />}
          <p className="m-0 px-1.5">{['Nada de esto es obligatorio.', 'Con esto calculo tu tiempo libre. Podrás cambiarlo cuando quieras.', 'Después de cada simulacro te reservo hora y media para corregirlo.', 'Las comidas y el sueño no cuentan como tiempo libre.', 'Todo esto se puede cambiar después, en Más.'][paso]}</p>
          {problema && <Problema>{problema}</Problema>}
        </div>
        <div className="mt-auto pt-2">
          <button className="boton coral min-h-14! w-full text-lg">{ultimo ? 'Empezar' : 'Siguiente'}</button>
          <div className="mt-2 flex justify-between">
            <button type="button" className="min-h-11 border-0 bg-transparent px-4 font-medium" onClick={() => (paso ? a(paso - 1) : void ir('/tour'))}>{paso ? 'Atrás' : 'Ver el tour'}</button>
            <button type="button" className="min-h-11 border-0 bg-transparent px-4 font-medium" onClick={() => (ultimo ? acabar() : a(paso + 1))}>Saltar este paso</button>
          </div>
        </div>
      </form>
    </Pantalla>
  )
}

const CAMINOS = [0, 5, 10, 15, 20, 25, 30, 40, 45, 50, 60, 75, 90]
function Horas({ v, alCambiar, rotulos }: { v: Semanal; alCambiar: (v: Partial<Semanal>) => void; rotulos: [string, string] }) {
  const id = useId()
  return (<>
    <div className="mt-2.5"><DiasSemana rotulo="Días" valor={v.dias} alCambiar={(dias) => alCambiar({ dias })} /></div>
    <div className="mt-3 grid grid-cols-3 gap-2.5">
      <CampoHora rotulo={rotulos[0]} valor={v.de} alCambiar={(de) => alCambiar({ de })} />
      <CampoHora rotulo={rotulos[1]} valor={v.a} alCambiar={(x) => alCambiar({ a: x })} />
      <div className="min-w-0"><label htmlFor={id} className="mb-[3px] block text-sm text-texto-2">Trayecto</label>
        <select id={id} className="campo cifras min-h-11.5! rounded-[13px]! px-2.5!" value={v.viaje} onChange={(e) => alCambiar({ viaje: Number(e.target.value) })}>{[...new Set([...CAMINOS, v.viaje])].sort((x, y) => x - y).map((m) => <option key={m} value={m}>{m ? `${m} min` : 'Nada'}</option>)}</select></div>
    </div>
  </>)
}
