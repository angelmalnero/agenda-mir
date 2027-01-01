import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { calcularDia, minutosDe, ocurrencias, type Dia, type Ocurrencia } from '../../compartido/agenda'
import { poner } from '../../compartido/cambios'
import { sesionActiva } from '../../compartido/concentracion'
import { paraHoy, porApuntar, simulacroNuevo, testNuevo, type PorApuntar } from '../../compartido/mir'
import { latidosDe } from '../../compartido/pulso'
import { claveDe, ocupa, panelDe } from '../../compartido/panel'
import { choques } from '../../compartido/reparto'
import { aMinutos, dentroDe, diaSemana, duracion, esInvierno, fechaLarga, horaDe, hoyEn, local, minutosDelDia, nombreDia, sumarDias } from '../../compartido/tiempo'
import { ESTUDIO, type Inicio } from '../../compartido/valores'
import { guardar, useDatos } from '../datos/cola'
import { pantallaCompleta } from '../ui/foco'
import { Fonen, type AccesorioFonen, type EstadoFonen } from '../ui/Fonen'
import { Cruz } from '../ui/iconos'
import { Monitor } from '../ui/Monitor'
import { Pantalla } from '../ui/Pantalla'
import { Sobre } from '../ui/Sobre'
import { useTamano } from '../ui/useTamano'
import { useAhora } from '../ui/useAhora'
import { Importante, Widget } from '../ui/Widgets'

function estadoFonen(min: number, dormir: string, despertar: string, estudia: boolean): EstadoFonen {
  if (estudia) return 'estudia'
  if (dentroDe(min, dormir, despertar)) return 'duerme'
  const d = aMinutos(dormir)
  return (d - min + 1440) % 1440 <= 120 ? 'bosteza' : 'normal'
}
export const editarPanel = () => import('./EditarPanel')
const EditarPanel = lazy(() => editarPanel().then((m) => ({ default: m.EditarPanel })))
const frase = (t: string) => t[0]!.toLowerCase() + t.slice(1)

export function Hoy() {
  const datos = useDatos()
  useEffect(() => { if (datos) performance.mark('hoy-visible') }, [datos])
  const [q] = useSearchParams()
  if (datos && q.has('editar')) return <Suspense fallback={<Pantalla nombre="Edita tu panel" titulo="Edita tu panel">{null}</Pantalla>}><EditarPanel datos={datos} /></Suspense>
  return datos ? <Dentro datos={datos} /> : <Pantalla nombre="Hoy" titulo="Hoy">{null}</Pantalla>
}

function Dentro({ datos }: { datos: Inicio }) {
  const reloj = useAhora(), ahora = reloj.getTime(), hoy = hoyEn(ahora)
  const dia = useMemo(() => calcularDia(datos, hoy, ahora), [datos, hoy, ahora])
  const actual = dia.eventos.filter((o) => o.inicio <= ahora && o.fin > ahora).at(-1)
  const luego = dia.eventos.filter((o) => o.inicio > ahora)
  const vacio = dia.eventos.length === 0
  const pisados = choques([...(actual ? [actual] : []), ...luego])
  const { mostrar_fonen, dormir, despertar, frase: suya, foto } = datos.ajustes
  const tamano = useTamano(), piezas = panelDe(datos.ajustes, tamano), propio = datos.ajustes[claveDe(tamano)] !== null
  const [traido, traer] = useState(false)

  const [linea1, linea2] = actual ? [actual.titulo, `hasta las ${horaDe(actual.fin)}`]
    : luego[0] ? ['Libre', `hasta las ${horaDe(luego[0].inicio)}`]
    : vacio ? ['Hoy no hay nada', ''] : ['Por hoy,', 'ya está']
  const detalle = actual ? `Queda ${duracion(Math.ceil((actual.fin - ahora) / 60_000))}`
    : luego[0] ? `Después, ${frase(luego[0].titulo)}` : ''

  const enMarcha = sesionActiva(datos.sesiones)
  // Mientras estudia no la interrumpe nada.
  const llegado = enMarcha ? undefined : datos.mensajes.find((m) => !m.abierto_en)
  const accesorios: AccesorioFonen[] = [...(esInvierno(reloj) ? ['bufanda' as const] : []), ...(llegado ? ['sobre' as const] : [])]
  // En prácticas o cenando no se ofrece; en un hueco libre, sí.
  const foco = enMarcha ? '/concentracion' : !actual ? (vacio ? null : '/concentracion') : ESTUDIO.has(actual.categoria.id) ? `/concentracion?evento=${actual.evento!.id}` : null

  const panel = (
    <div className={`panel ${propio ? '' : piezas.length === 2 ? 'panel-dos' : 'panel-original'}`}>
      {piezas.map(({ w, t }) => <div key={w} className="pieza" style={{ gridColumn: `span ${!propio && tamano === 'tablet' && piezas.length === 2 ? 2 : ocupa(t, tamano)}` }}><Widget w={w} t={t} datos={datos} hoy={hoy} ahora={ahora} dia={dia} /></div>)}
    </div>
  )
  return (
    <Pantalla
      nombre="Hoy"
      foto={foto}
      titulo={<>
        <span className="mb-1.5 block text-[.9375rem] leading-[1.35] font-normal tracking-normal text-sobre-verde-2 [text-shadow:none] pc:hidden">{fechaLarga(reloj)}</span>
        {suya && <span className="mb-1.5 block text-[.9375rem] leading-[1.35] font-medium tracking-normal text-miel [text-shadow:none] tableta:text-[1.0625rem]">{suya}</span>}
        <span className={`block text-[2.125rem] leading-[1.05] [overflow-wrap:anywhere] tableta:max-w-[60%] tableta:text-[clamp(2.25rem,4.4vw,3.875rem)] tableta:leading-[1.03] ${mostrar_fonen && !vacio ? 'pr-16 tableta:pr-0' : ''}`}>
          <span className="line-clamp-2">{linea1}</span>{linea2 && <span className="block">{linea2}</span>}
        </span>
      </>}
      cabecera={<>
        {(detalle || foco) && (
          <div className="cifras mt-3.5 flex min-h-9 items-center gap-3.5 pr-24 tableta:mt-5 tableta:max-w-[50%] tableta:gap-4.5 tableta:pr-0">
            {foco && <Link to={foco} onClick={pantallaCompleta} className="boton coral flex-none tableta:min-h-13! tableta:rounded-2xl! tableta:px-7! tableta:text-[1.0625rem]">{enMarcha ? 'Seguir estudiando' : 'Concentrarme'}</Link>}
            {detalle && <p className="m-0 max-tableta:text-sm">{detalle}</p>}
          </div>
        )}
        <div className="relative mt-3 tableta:mt-5">
          {!vacio && (
            <div className="absolute right-0.5 bottom-[calc(100%-.75rem)] flex items-center gap-3.5 tableta:right-0 tableta:bottom-[calc(100%-.5rem)] pc:right-7.5 pc:gap-5">
              <div className="tarjeta mb-10 hidden max-w-[13.5rem] rounded-br-[5px]! px-5! py-4! tableta:block pc:max-w-[19rem]">
                <TiempoLibre dia={dia} />
              </div>
              {mostrar_fonen && <FonenDeHoy estado={estadoFonen(minutosDelDia(reloj), dormir, despertar, !!enMarcha)} accesorios={accesorios} {...(llegado ? { alTocar: () => traer(true) } : {})} />}
            </div>
          )}
          <Pulso dia={dia} ahora={ahora} dormir={dormir} {...(actual ? { actual } : {})} />
        </div>
      </>}
    >
      {pisados.length > 0 && (
        <p className="aviso m-0" role="status"><b className="font-semibold">Hoy no cabe todo.</b> {pisados[0]![0].titulo} y {frase(pisados[0]![1].titulo)} se pisan. <Link to="/no-llego" className="font-semibold text-inherit underline underline-offset-4">Ver qué se puede mover</Link></p>
      )}
      <Falta datos={datos} ahora={ahora} hoy={hoy} />
      {vacio ? <><Vacio datos={datos} hoy={hoy} ahora={ahora} fonen={mostrar_fonen} propio={propio} />{propio && panel}</> : (
        <>
          <div className="flex items-center justify-between gap-2.5 px-1.5 tableta:hidden">
            <TiempoLibre dia={dia} />
            <Link to="/no-llego" className="boton miel min-h-11! rounded-[14px]! px-3.75! whitespace-nowrap">Hoy no llego</Link>
          </div>
          {panel}
        </>
      )}
      <Link to="/?editar=1" className="enlace self-center tableta:hidden">Editar panel</Link>
      {/* Siempre montado: al abrirlo deja de estar pendiente, pero tiene que poder leerse con calma. */}
      <Sobre {...(llegado ? { mensaje: llegado } : {})} fonen={mostrar_fonen} pedido={traido} alCerrar={() => traer(false)} />
    </Pantalla>
  )
}

function FonenDeHoy({ estado, accesorios, alTocar }: { estado: EstadoFonen; accesorios: readonly AccesorioFonen[]; alTocar?: () => void }) {
  const el = <Fonen estado={estado} accesorios={accesorios} className="h-25 w-22 tableta:h-33 tableta:w-29.5 pc:h-44 pc:w-39.5" />
  return alTocar ? <button className="border-0 bg-transparent p-0" aria-label="Fonen tiene algo para ti" onClick={alTocar}>{el}</button> : el
}

/** Tests y simulacros sin apuntar, y repasos que tocan. Lo pregunta una vez; después queda en una línea. */
function Falta({ datos, ahora, hoy }: { datos: Inicio; ahora: number; hoy: string }) {
  const l = porApuntar(datos, ahora), nuevo = l.find((x) => !x.luego), resto = l.filter((x) => x !== nuevo)
  const errores = paraHoy(datos.errores, hoy).length, repasos = paraHoy(datos.asignaturas, hoy)
  const a = (x: PorApuntar) => { const v = x.evento ? `evento=${x.evento}&fecha=${x.fecha}` : `id=${x.id}`; return x.tipo === 'test' ? `/mir/test?${v}` : `/mir/simulacro/${x.id}?${v}` }
  const luego = (x: PorApuntar, estado: 'pendiente' | 'descartado') => {
    if (x.tipo === 'test') { const t = testNuevo(datos, { titulo: x.titulo, ...(x.evento ? { evento: x.evento, fecha: x.fecha } : {}), cuando: ahora }); guardar([poner('tests', { ...(datos.tests.find((y) => y.id === x.id) ?? t), estado })]) }
    else guardar([poner('simulacros', simulacroNuevo(datos, { titulo: x.titulo, fecha: x.fecha, evento: x.evento ? { id: x.evento } : null }))])
  }
  if (datos.ajustes.ocultas.includes('mir')) return null
  if (!nuevo && !resto.length && !errores && !repasos.length) return null
  return (<>
    {nuevo && <section className="tarjeta flex flex-wrap items-center justify-between gap-x-4 gap-y-2" aria-label="Por apuntar"><span className="min-w-0"><b className="block text-[1.0625rem] font-semibold">{nuevo.tipo === 'test' ? '¿Qué tal el test?' : '¿Cómo ha ido el simulacro?'}</b><span className="text-texto-2">{nuevo.titulo}</span></span>
      <span className="ml-auto flex items-center gap-4"><button className="enlace" onClick={() => luego(nuevo, 'pendiente')}>Ahora no</button><Link to={a(nuevo)} className="boton miel">Apuntarlo</Link></span></section>}
    {(resto.length > 0 || errores > 0 || repasos.length > 0) && <div className="flex flex-wrap gap-x-5 px-1.5 text-[.9375rem] tableta:order-1">
      {resto.map((x) => <span key={x.id} className="flex items-center"><Link to={a(x)} className="enlace">{x.titulo}, sin apuntar</Link>{x.tipo === 'test' && <button className="grid size-11 place-items-center border-0 bg-transparent" aria-label={`No apuntar ${x.titulo}`} onClick={() => luego(x, 'descartado')}><Cruz /></button>}</span>)}
      {errores > 0 && <Link to="/mir/errores?repasar=1" className="enlace">Repasar {errores} {errores === 1 ? 'error' : 'errores'}</Link>}
      {repasos.slice(0, 2).map((r) => <Link key={r.id} to={`/mir/asignatura/${r.id}`} className="enlace">Repaso de {r.nombre}</Link>)}
    </div>}
  </>)
}

function TiempoLibre({ dia }: { dia: Dia }) {
  const m = dia.mayor
  return (
    <div>
      <b className="block text-xl leading-tight font-semibold tableta:text-[1.3125rem]">{dia.libre ? `${duracion(dia.libre)} libres` : 'Hoy está completo'}<span className="hidden tableta:inline">{dia.libre ? ' hoy' : ''}</span></b>
      <div className="text-sm text-texto-2 tableta:hidden">{m ? `Lo más largo, a las ${horaDe(m.inicio)}` : 'No queda ningún hueco'}</div>
      <div className="mt-0.5 hidden tableta:block">{m ? `El mejor hueco, de ${horaDe(m.inicio)} a ${horaDe(m.fin)}.` : 'No queda ningún hueco.'}</div>
    </div>
  )
}

export function Pulso({ dia, ahora, dormir, actual }: { dia: Dia; ahora: number; dormir: string; actual?: Ocurrencia }) {
  const enDia = (ms: number) => { const l = local(ms); return l.fecha < dia.fecha ? 0 : l.fecha > dia.fecha ? 1440 : l.min }
  const desde = Math.min(480, Math.floor(Math.min(...dia.todo.map((o) => enDia(o.inicio)), minutosDelDia(new Date(ahora)), 480) / 60) * 60)
  const picos = dia.todo.flatMap((o) => { const a = enDia(o.inicio); return latidosDe(a, enDia(o.fin) - a).map((minuto) => ({ minuto, esfuerzo: o.esfuerzo })) })
  const letreros = dia.todo.filter((o) => o !== actual).map((o) => ({ minuto: enDia(o.inicio), texto: o.categoria.id === 'quedada' || !o.evento ? o.titulo : o.categoria.nombre, hora: minutosDe(o) >= 180 ? `${horaDe(o.inicio)} a ${horaDe(o.fin)}` : horaDe(o.inicio) }))
  const d = aMinutos(dormir)
  if (d > 720) letreros.push({ minuto: d, texto: 'Dormir', hora: dormir })
  const etiqueta = dia.todo.length ? `El pulso de tu día: ${dia.todo.map((o) => `${o.titulo} a las ${horaDe(o.inicio)}`).join(', ')}.` : 'El pulso de tu día, sin nada apuntado.'
  return <Monitor picos={picos} letreros={letreros} desde={desde} etiqueta={etiqueta} {...(actual ? { ahoraTexto: actual.categoria.nombre } : {})} />
}

function Vacio({ datos, hoy, ahora, fonen, propio }: { datos: Inicio; hoy: string; ahora: number; fonen: boolean; propio: boolean }) {
  const libre = datos.ajustes.dias_libres.includes(diaSemana(hoy))
  const proximo = ocurrencias(datos, sumarDias(hoy, 1), sumarDias(hoy, 7)).find((o) => o.inicio > ahora)
  const f = proximo ? hoyEn(proximo.inicio) : sumarDias(hoy, 1)
  const cuando = f === sumarDias(hoy, 1) ? 'Mañana' : `El ${nombreDia(f)}`
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3.5 px-4.5 py-6 text-center tableta:py-20">
      {fonen && <Fonen accesorios={esInvierno(new Date(ahora)) ? ['bufanda'] : []} estado={libre ? 'estudia' : 'normal'} className="h-47.5 w-42.5" />}
      <h2 className="m-0 text-[1.4375rem] leading-tight font-semibold">{libre ? 'Es tu día libre' : 'Tienes el día por delante'}</h2>
      <p className="m-0 max-w-[17.5rem] text-[1.0625rem]">{proximo ? `${cuando} empiezas a las ${horaDe(proximo.inicio)} con ${frase(proximo.titulo)}.` : 'No hay nada apuntado en los próximos días.'}</p>
      <div className="mt-2 flex flex-wrap justify-center gap-2.5">
        <Link to="/anadir" className="boton miel min-h-12.5!">Añadir un plan</Link>
        <Link to={`/agenda?dia=${f}`} className="boton min-h-12.5! bg-tarjeta font-medium!">Ver {f === sumarDias(hoy, 1) ? 'mañana' : `el ${nombreDia(f)}`}</Link>
      </div>
      {!propio && <div className="mt-4 w-full max-w-md text-left"><Importante datos={datos} hoy={hoy} /></div>}
    </div>
  )
}
