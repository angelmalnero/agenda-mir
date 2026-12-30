import { useId, useState } from 'react'
import { useSearchParams } from 'react-router'
import { ocurrencias } from '../../compartido/agenda'
import { aplicarPlantilla, borrar, poner } from '../../compartido/cambios'
import { aHora, aMinutos, diaSemana, duracion, hoyEn, local, lunesDe, mayuscula, nombreMes, numeroDia, sumarDias } from '../../compartido/tiempo'
import { COLORES, ICONOS, type Ajustes, type Bloque, type Categoria, type Inicio, type Pausa, type Plantilla } from '../../compartido/valores'
import { guardar, useDatos } from '../datos/cola'
import { Dialogo } from '../ui/Dialogo'
import { CampoDia, CampoHoraTexto, DiasSemana } from '../ui/Fecha'
import { Cruz, IconoCategoria } from '../ui/iconos'
import { Pantalla } from '../ui/Pantalla'
import { useAhora } from '../ui/useAhora'
import { ElegirEsfuerzo } from './Formulario'

const Con = ({ nombre, titulo, subtitulo, children }: { nombre: string; titulo: string; subtitulo: string; children: (d: Inicio) => React.ReactNode }) => {
  const d = useDatos()
  return <Pantalla nombre={nombre} titulo={titulo} subtitulo={subtitulo}>{d && children(d)}</Pantalla>
}
const fechas = (a: string, b: string) => a === b ? `${numeroDia(a)} de ${nombreMes(a)}` : a.slice(0, 7) === b.slice(0, 7) ? `${numeroDia(a)} al ${numeroDia(b)} de ${nombreMes(b)}` : `${numeroDia(a)} de ${nombreMes(a)} al ${numeroDia(b)} de ${nombreMes(b)}`

// ------------------------------------------------------------------ horario
export const Horario = () => <Con nombre="Tu horario" titulo="Tu horario" subtitulo="Con esto calculo tu tiempo libre">{(d) => <CamposHorario a={d.ajustes} />}</Con>
export function CamposHorario({ a, breve = false }: { a: Ajustes; breve?: boolean }) {
  const cambiar = (v: Partial<Ajustes>) => guardar([{ tabla: 'ajustes', tipo: 'poner', datos: v }])
  const comida = (i: number, v: Partial<Ajustes['comidas'][number]>) => cambiar({ comidas: a.comidas.map((c, k) => (k === i ? { ...c, ...v } : c)) })
  return (
    <div className="grid items-start gap-3 tableta:grid-cols-2 tableta:gap-6">
      <section className="tarjeta"><h2>Sueño</h2>
        <div className="mt-2.5 grid grid-cols-2 gap-2.5"><CampoHoraTexto rotulo="Me acuesto" valor={a.dormir} alCambiar={(v) => cambiar({ dormir: v })} /><CampoHoraTexto rotulo="Me levanto" valor={a.despertar} alCambiar={(v) => cambiar({ despertar: v })} /></div>
      </section>
      <section className="tarjeta"><h2>Días libres</h2>
        <p className="mt-1 mb-2.5 text-texto-2">No propondré mover trabajo a estos días.</p><DiasSemana rotulo="Días libres" valor={a.dias_libres} alCambiar={(v) => cambiar({ dias_libres: v })} />
      </section>
      <section className="tarjeta"><h2>Comidas</h2>
        <div className="mt-2.5 grid gap-2.5">
          {a.comidas.map((c, i) => (
            <div key={i} className="grid grid-cols-[1fr_4.75rem_5.5rem_2.75rem] items-end gap-2">
              <input aria-label="Nombre de la comida" className="campo min-h-11.5! px-3!" defaultValue={c.nombre} maxLength={30} onBlur={(e) => { const t = e.target.value.trim(); if (t && t !== c.nombre) comida(i, { nombre: t }) }} />
              <CampoHoraTexto oculto rotulo={`Hora de ${c.nombre}`} valor={c.inicio} alCambiar={(v) => comida(i, { inicio: v })} />
              <select aria-label={`Cuánto dura ${c.nombre}`} className="campo min-h-11.5! px-2!" value={c.minutos} onChange={(e) => comida(i, { minutos: Number(e.target.value) })}>{[...new Set([15, 20, 30, 45, 60, 90, c.minutos])].sort((x, y) => x - y).map((m) => <option key={m} value={m}>{duracion(m)}</option>)}</select>
              <button type="button" className="boton plano min-h-11.5! px-0!" aria-label={`Quitar ${c.nombre}`} onClick={() => cambiar({ comidas: a.comidas.filter((_, k) => k !== i) })}><Cruz /></button>
            </div>
          ))}
          {a.comidas.length < 6 && <button type="button" className="enlace justify-self-start" onClick={() => cambiar({ comidas: [...a.comidas, { nombre: 'Desayuno', inicio: a.despertar, minutos: 20 }] })}>Añadir una comida</button>}
        </div>
      </section>
      {!breve && <section className="tarjeta"><h2 id="t-margen">Respiro entre una cosa y otra</h2>
        <p className="mt-1 mb-2.5 text-texto-2">Minutos que se quedan libres detrás de cada cosa.</p>
        <div role="radiogroup" aria-labelledby="t-margen" className="segmentos">{[0, 5, 10, 15].map((m) => <button key={m} role="radio" aria-checked={a.margen === m} onClick={() => cambiar({ margen: m })}>{m ? `${m} min` : 'Nada'}</button>)}</div>
      </section>}
    </div>
  )
}

// ------------------------------------------------------------------ categorías
export function Categorias() {
  const [id, abrir] = useState<string | null>(null)
  return (
    <Con nombre="Categorías" titulo="Categorías" subtitulo="Colores, iconos y cuánto te exige cada cosa">{(d) => {
      const c = d.categorias.find((x) => x.id === id)
      const nueva = id === 'nueva' ? { id: `c-${crypto.randomUUID().slice(0, 8)}`, version: 0, nombre: '', color: 'gris', icono: 'punto', esfuerzo: 2, movible: true, minutos: 60, orden: Math.max(0, ...d.categorias.map((x) => x.orden)) + 1, oculta: false } satisfies Categoria : null
      return (
        <section className="tarjeta max-w-2xl">
          {d.categorias.map((x) => (
            <button key={x.id} className="fila min-h-13! w-full border-x-0 border-b-0 border-solid bg-transparent p-0 text-left" onClick={() => abrir(x.id)}>
              <span className={`flex items-center gap-3 ${x.oculta ? 'opacity-60' : ''}`}><span className={`c-${x.color} grid size-9 place-items-center rounded-xl bg-(--c) text-(--ct)`}><IconoCategoria icono={x.icono} /></span>{x.nombre}</span>
              <span className="text-sm text-texto-2">{x.oculta ? 'Oculta' : `${duracion(x.minutos)}, ${x.movible ? 'se mueve' : 'fija'}`}</span>
            </button>
          ))}
          <button className="boton plano mt-3" onClick={() => abrir('nueva')}>Nueva categoría</button>
          {(c ?? nueva) && <EditarCategoria key={id} de={(c ?? nueva)!} alCerrar={() => abrir(null)} />}
        </section>
      )
    }}</Con>
  )
}
function EditarCategoria({ de, alCerrar }: { de: Categoria; alCerrar: () => void }) {
  const ids = useId()
  const [c, poner_] = useState(de)
  const cambiar = (v: Partial<Categoria>) => poner_({ ...c, ...v })
  return (
    <Dialogo titulo={de.nombre || 'Nueva categoría'} alCerrar={alCerrar}>
      <form className="mt-3 grid gap-3.5" onSubmit={(e) => { e.preventDefault(); guardar([poner('categorias', { ...c, nombre: c.nombre.trim() })], 'Categoría guardada'); alCerrar() }}>
        <div><label htmlFor={ids} className="mb-1 block text-sm text-texto-2">Nombre</label><input id={ids} required maxLength={30} className="campo min-h-11.5!" value={c.nombre} onChange={(e) => cambiar({ nombre: e.target.value })} /></div>
        <div role="radiogroup" aria-label="Color" className="flex flex-wrap gap-2.5">{COLORES.map((x) => <button key={x} type="button" role="radio" aria-checked={c.color === x} aria-label={mayuscula(x === 'salmon' ? 'salmón' : x)} className={`chapa c-${x} size-11 p-0!`} onClick={() => cambiar({ color: x })} />)}</div>
        <div role="radiogroup" aria-label="Icono" className="flex flex-wrap gap-2">{ICONOS.map((x) => <button key={x} type="button" role="radio" aria-checked={c.icono === x} aria-label={mayuscula(x)} className="grid size-11 place-items-center rounded-xl border-0 bg-suave aria-checked:bg-(--elegido) aria-checked:text-white" onClick={() => cambiar({ icono: x })}><IconoCategoria icono={x} /></button>)}</div>
        <div><div id={`${ids}e`} className="mb-1 text-sm text-texto-2">¿Cuánto te exige?</div><ElegirEsfuerzo id={`${ids}e`} valor={c.esfuerzo} alCambiar={(n) => cambiar({ esfuerzo: n })} /></div>
        <label className="text-sm text-texto-2">Suele durar<select className="campo mt-1 min-h-11.5! text-base text-texto" value={c.minutos} onChange={(e) => cambiar({ minutos: Number(e.target.value) })}>{[...new Set([15, 30, 45, 60, 90, 120, 150, 180, 240, 390, c.minutos])].sort((a, b) => a - b).map((m) => <option key={m} value={m}>{duracion(m)}</option>)}</select></label>
        {([['movible', 'Se puede mover'], ['oculta', 'Ocultarla al añadir']] as const).map(([k, t]) => (
          <div key={k} className="flex min-h-11 items-center justify-between"><span id={ids + k}>{t}</span><button type="button" role="switch" aria-labelledby={ids + k} aria-checked={c[k]} className="interruptor" onClick={() => cambiar({ [k]: !c[k] })} /></div>
        ))}
        <div className="flex gap-3"><button className="boton coral">Guardar</button><button type="button" className="boton plano" onClick={alCerrar}>Cancelar</button></div>
      </form>
    </Dialogo>
  )
}

// ------------------------------------------------------------------ festivos y vacaciones
export function Pausas() {
  const [abierta, abrir] = useState<Pausa | null>(null)
  const hoy = hoyEn(useAhora())
  return (
    <Con nombre="Festivos y vacaciones" titulo="Festivos y vacaciones" subtitulo="Esos días no sale lo que se repite">{(d) => (
      <section className="tarjeta max-w-2xl">
        {d.pausas.map((p) => <button key={p.id} className="fila min-h-13! w-full border-x-0 border-b-0 border-solid bg-transparent p-0 text-left" onClick={() => abrir(p)}><span>{p.nombre}</span><b className="font-semibold">{fechas(p.desde, p.hasta)}</b></button>)}
        {!d.pausas.length && <p className="m-0">Añade un festivo o tus vacaciones, y las prácticas y clases de esos días se quitan solas.</p>}
        <button className="boton plano mt-3" onClick={() => abrir({ id: crypto.randomUUID(), version: 0, nombre: '', desde: hoy, hasta: hoy, categorias: ['practicas', 'clase'] })}>Añadir</button>
        {abierta && <EditarPausa key={abierta.id} de={abierta} categorias={d.categorias} alCerrar={() => abrir(null)} />}
      </section>
    )}</Con>
  )
}
function EditarPausa({ de, categorias, alCerrar }: { de: Pausa; categorias: Categoria[]; alCerrar: () => void }) {
  const ids = useId()
  const [p, poner_] = useState(de)
  const cambiar = (v: Partial<Pausa>) => poner_({ ...p, ...v })
  return (
    <Dialogo titulo={de.nombre || 'Festivo o vacaciones'} alCerrar={alCerrar}>
      <form className="mt-3 grid gap-3.5" onSubmit={(e) => { e.preventDefault(); guardar([poner('pausas', { ...p, nombre: p.nombre.trim() })], 'Guardado'); alCerrar() }}>
        <div><label htmlFor={ids} className="mb-1 block text-sm text-texto-2">Nombre</label><input id={ids} required maxLength={60} className="campo min-h-11.5!" value={p.nombre} placeholder="Navidad" onChange={(e) => cambiar({ nombre: e.target.value })} /></div>
        <div className="grid grid-cols-2 gap-2.5"><CampoDia rotulo="Desde" valor={p.desde} alCambiar={(v) => cambiar({ desde: v, hasta: p.hasta < v ? v : p.hasta })} /><CampoDia rotulo="Hasta" valor={p.hasta} min={p.desde} alCambiar={(v) => cambiar({ hasta: v < p.desde ? p.desde : v })} /></div>
        <div><div id={`${ids}q`} className="mb-1.5 text-sm text-texto-2">Qué se quita esos días</div>
          <div role="group" aria-labelledby={`${ids}q`} className="flex flex-wrap gap-2.5">{categorias.filter((c) => !c.oculta).map((c) => { const esta = p.categorias.includes(c.id); return <button key={c.id} type="button" role="checkbox" aria-checked={esta} className={`chapa c-${c.color}`} onClick={() => cambiar({ categorias: esta ? p.categorias.filter((x) => x !== c.id) : [...p.categorias, c.id] })}>{c.nombre}</button> })}</div></div>
        <div className="flex flex-wrap items-center gap-3"><button className="boton coral">Guardar</button><button type="button" className="boton plano" onClick={alCerrar}>Cancelar</button>
          {de.version > 0 && <button type="button" className="enlace" onClick={() => { guardar([borrar('pausas', de)], `Borrado: ${de.nombre}`); alCerrar() }}>Borrar</button>}</div>
      </form>
    </Dialogo>
  )
}

// ------------------------------------------------------------------ plantillas
const NOMBRES = ['Semana de prácticas', 'Intensivo', 'Vacaciones']
/** Una semana de su agenda, sin quedadas, para reutilizarla. */
const comoBloques = (d: Inicio, lunes: string): Bloque[] => ocurrencias(d, lunes, sumarDias(lunes, 6)).filter((o) => o.fecha >= lunes && o.categoria.id !== 'quedada' && o.evento!.minutos <= 1440)
  .map((o) => ({ dia: diaSemana(o.fecha), inicio: aHora(local(o.inicio).min).padStart(5, '0'), minutos: o.evento!.minutos, titulo: o.titulo, categoria: o.evento!.categoria, lugar: o.evento!.lugar }))

export function Plantillas() {
  const [q] = useSearchParams()
  const hoy = hoyEn(useAhora())
  const lunes = lunesDe(q.get('semana') ?? hoy)
  const [abierta, abrir] = useState<Plantilla | null>(null)
  const [poniendo, ponerla] = useState<Plantilla | null>(null)
  return (
    <Con nombre="Plantillas" titulo="Plantillas de semana" subtitulo="Prepara una semana y ponla en las fechas que quieras">{(d) => {
      const libres = NOMBRES.filter((n) => !d.plantillas.some((p) => p.nombre === n))
      const crear = (nombre: string, bloques: Bloque[]) => abrir({ id: crypto.randomUUID(), version: 0, nombre, bloques })
      const estaSemana = comoBloques(d, lunes)
      return (
        <div className="grid items-start gap-3 tableta:grid-cols-2 tableta:gap-6">
          {d.plantillas.map((p) => (
            <section key={p.id} className="tarjeta"><h2>{p.nombre}</h2>
              <p className="mt-1 mb-3 text-texto-2">{resumen(p.bloques)}</p>
              <div className="flex flex-wrap gap-2.5"><button className="boton miel" disabled={!p.bloques.length} onClick={() => ponerla(p)}>Poner en mi agenda</button><button className="boton plano" onClick={() => abrir(p)}>Cambiar</button></div>
            </section>
          ))}
          <section className="tarjeta"><h2>Nueva plantilla</h2>
            <p className="mt-1 mb-3 text-texto-2">Empieza de cero o copia la semana del {fechas(lunes, sumarDias(lunes, 6))}, sin las quedadas.</p>
            <div className="flex flex-wrap gap-2.5">
              {estaSemana.length > 0 && <button className="boton plano" onClick={() => crear(libres[0] ?? 'Mi semana', estaSemana)}>Copiar esa semana</button>}
              {(libres.length ? libres : ['Otra']).map((n) => <button key={n} className="boton plano" onClick={() => crear(n === 'Otra' ? 'Mi semana' : n, [])}>{n}</button>)}
            </div>
          </section>
          {abierta && <EditarPlantilla key={abierta.id} de={abierta} categorias={d.categorias} alCerrar={() => abrir(null)} />}
          {poniendo && <PonerPlantilla p={poniendo} datos={d} lunes={lunes} alCerrar={() => ponerla(null)} />}
        </div>
      )
    }}</Con>
  )
}
const resumen = (b: Bloque[]) => b.length ? [...new Set(b.map((x) => x.titulo))].slice(0, 4).join(', ') : 'Todavía sin nada'

function PonerPlantilla({ p, datos, lunes, alCerrar }: { p: Plantilla; datos: Inicio; lunes: string; alCerrar: () => void }) {
  const [desde, ponerDesde] = useState(lunes)
  const [hasta, ponerHasta] = useState(sumarDias(lunes, 27))
  const cambios = aplicarPlantilla(datos.eventos, p, desde, hasta)
  const otras = datos.plantillas.filter((x) => x.id !== p.id && datos.eventos.some((e) => e.plantilla_id === x.id && cambios.some((c) => (c.tipo === 'borrar' ? c.id : c.tabla === 'eventos' ? c.datos.id : '') === e.id)))
  return (
    <Dialogo titulo={`Poner «${p.nombre}»`} alCerrar={alCerrar}>
      <div className="mt-3 grid grid-cols-2 gap-2.5"><CampoDia rotulo="Desde" valor={desde} alCambiar={(v) => { ponerDesde(v); if (hasta < v) ponerHasta(sumarDias(v, 6)) }} /><CampoDia rotulo="Hasta" valor={hasta} min={desde} alCambiar={(v) => ponerHasta(v < desde ? desde : v)} /></div>
      <p className="mb-0">{otras.length ? `Esas fechas dejan de seguir «${otras.map((o) => o.nombre).join('» y «')}», que continúa después. ` : ''}Lo que apuntaste a mano no se toca.</p>
      <div className="mt-4 flex gap-3"><button className="boton coral" onClick={() => { guardar(cambios, `${p.nombre}, puesta`); alCerrar() }}>Ponerla</button><button className="boton plano" onClick={alCerrar}>Cancelar</button></div>
    </Dialogo>
  )
}

function EditarPlantilla({ de, categorias, alCerrar }: { de: Plantilla; categorias: Categoria[]; alCerrar: () => void }) {
  const ids = useId()
  const [nombre, ponerNombre] = useState(de.nombre)
  // Se editan juntos los días de una misma cosa.
  const [grupos, ponerGrupos] = useState(() => {
    const m = new Map<string, Omit<Bloque, 'dia'> & { dias: number[] }>()
    for (const { dia, ...b } of de.bloques) { const k = JSON.stringify(b); m.set(k, { ...b, dias: [...(m.get(k)?.dias ?? []), dia] }) }
    return [...m.values()]
  })
  const cambiar = (i: number, v: Partial<(typeof grupos)[number]>) => ponerGrupos(grupos.map((g, k) => (k === i ? { ...g, ...v } : g)))
  const visibles = categorias.filter((c) => !c.oculta)
  return (
    <Dialogo titulo={de.version ? de.nombre : 'Nueva plantilla'} alCerrar={alCerrar}>
      <form className="mt-3 grid gap-3.5" onSubmit={(e) => {
        e.preventDefault()
        const bloques = grupos.flatMap(({ dias, ...g }) => dias.map((dia) => ({ dia, ...g, titulo: g.titulo.trim() || (categorias.find((c) => c.id === g.categoria)?.nombre ?? 'Otro') }))).slice(0, 100)
        guardar([poner('plantillas', { ...de, nombre: nombre.trim(), bloques })], 'Plantilla guardada')
        alCerrar()
      }}>
        <div><label htmlFor={ids} className="mb-1 block text-sm text-texto-2">Nombre</label><input id={ids} required maxLength={60} className="campo min-h-11.5!" value={nombre} onChange={(e) => ponerNombre(e.target.value)} /></div>
        {grupos.map((g, i) => {
          const c = categorias.find((x) => x.id === g.categoria), a = aMinutos(g.inicio)
          return (
            <fieldset key={i} className={`c-${c?.color ?? 'gris'} m-0 grid min-w-0 gap-2 rounded-2xl border-0 border-l-6 border-solid border-(--cb) bg-suave p-3`}>
              <legend className="sr-only">{g.titulo || c?.nombre}</legend>
              <div className="flex gap-2"><input aria-label="Qué" className="campo min-h-11! min-w-0 px-3!" value={g.titulo} placeholder={c?.nombre} maxLength={200} onChange={(e) => cambiar(i, { titulo: e.target.value })} /><button type="button" className="boton plano min-h-11! px-3!" aria-label={`Quitar ${g.titulo}`} onClick={() => ponerGrupos(grupos.filter((_, k) => k !== i))}><Cruz /></button></div>
              <div className="grid grid-cols-[1.4fr_1fr_1fr] gap-2">
                <select aria-label="Categoría" className="campo min-h-11.5! px-2!" value={g.categoria} onChange={(e) => cambiar(i, { categoria: e.target.value })}>{visibles.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select>
                <CampoHoraTexto oculto rotulo="De" valor={g.inicio} alCambiar={(v) => cambiar(i, { inicio: v })} />
                <CampoHoraTexto oculto rotulo="A" valor={aHora((a + g.minutos) % 1440)} alCambiar={(v) => cambiar(i, { minutos: ((aMinutos(v) - a + 1440) % 1440) || 1440 })} />
              </div>
              <DiasSemana rotulo="Días" valor={g.dias} alCambiar={(dias) => dias.length && cambiar(i, { dias })} />
            </fieldset>
          )
        })}
        <button type="button" className="boton plano" onClick={() => { const c = visibles[0]!; ponerGrupos([...grupos, { titulo: '', categoria: c.id, inicio: '16:00', minutos: c.minutos, lugar: null, dias: [1, 2, 3, 4, 5] }]) }}>Añadir algo</button>
        <div className="flex flex-wrap items-center gap-3"><button className="boton coral">Guardar</button><button type="button" className="boton plano" onClick={alCerrar}>Cancelar</button>
          {de.version > 0 && <button type="button" className="enlace" onClick={() => { guardar([borrar('plantillas', de)], `Borrada: ${de.nombre}`); alCerrar() }}>Borrar</button>}</div>
      </form>
    </Dialogo>
  )
}
