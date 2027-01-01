import { useState, type ChangeEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { poner as ponerFila } from '../../compartido/cambios'
import { diasEntre, hoyEn, mayuscula } from '../../compartido/tiempo'
import { COLORES, type Ajustes, type Categoria, type Inicio, type Perfil, type Seccion, type TamanoTexto, type Tema } from '../../compartido/valores'
import { useAjustes } from '../datos/aspecto'
import { auth } from '../datos/auth'
import { guardar, useCola, useDatos } from '../datos/cola'
import { usePermisos } from '../datos/sesion'
import { Problema } from '../ui/Campo'
import { Dialogo } from '../ui/Dialogo'
import { CampoDia } from '../ui/Fecha'
import { reducirFoto } from '../ui/foto'
import { Interruptor } from '../ui/Mir'
import { Pantalla } from '../ui/Pantalla'
import { useAhora } from '../ui/useAhora'

const TEMAS: [Tema, string][] = [['quirofano', 'Quirófano'], ['guardia', 'Guardia de noche'], ['auto', 'Según la hora']]
const LETRAS: [TamanoTexto, string][] = [['normal', 'Normal'], ['grande', 'Grande'], ['enorme', 'Enorme']]

const Muestra = ({ tema }: { tema: Tema }) => {
  const claro = <span className="block h-full flex-1 bg-[#e3f2ed]"><span className="block h-[34px] bg-[#0e5a54]" /><span className="mx-auto mt-[11px] block h-3 w-[30px] rounded-md bg-[#ff9b85]" /></span>
  const noche = <span className="block h-full flex-1 bg-[#143b37]"><span className="block h-[34px] bg-[#0a2623]" /><span className="mx-auto mt-[11px] block h-3 w-[30px] rounded-md bg-[#ffdf8a]" /></span>
  return <>{tema !== 'guardia' && claro}{tema !== 'quirofano' && noche}</>
}

export function Apariencia({ a }: { a: Ajustes }) {
  const poner = (v: Partial<Ajustes>) => guardar([{ tabla: 'ajustes', tipo: 'poner', datos: v }])
  return (<>
      <section className="tarjeta" aria-labelledby="t-tema">
        <h2 id="t-tema">Tema</h2>
        <div role="radiogroup" aria-labelledby="t-tema" className="mt-2.5 grid grid-cols-2 gap-3 pc:grid-cols-3">
          {TEMAS.map(([t, nombre]) => (
            <button key={t} type="button" role="radio" aria-checked={a.tema === t} onClick={() => poner({ tema: t })} className="group flex flex-col justify-start border-0 bg-transparent p-0 text-center font-medium">
              <span aria-hidden="true" className="mb-2 flex h-[66px] overflow-hidden rounded-[15px] shadow-[0_0_0_1.5px_#c6dfd8] group-aria-checked:shadow-[0_0_0_3px_#ff7a5e]"><Muestra tema={t} /></span>
              {nombre}
            </button>
          ))}
        </div>
        {a.tema === 'auto' && (
          <div className="mt-4 grid grid-cols-2 gap-3">
            <label>Oscuro desde<input type="time" className="campo mt-1" value={a.guardia_desde} onChange={(e) => e.target.value && poner({ guardia_desde: e.target.value })} /></label>
            <label>Hasta<input type="time" className="campo mt-1" value={a.guardia_hasta} onChange={(e) => e.target.value && poner({ guardia_hasta: e.target.value })} /></label>
          </div>
        )}
      </section>
      <section className="tarjeta" aria-labelledby="t-letra">
        <h2 id="t-letra">Tamaño del texto</h2>
        <div role="radiogroup" aria-labelledby="t-letra" className="segmentos mt-2.5">
          {LETRAS.map(([t, nombre]) => <button key={t} type="button" role="radio" aria-checked={a.tamano_texto === t} onClick={() => poner({ tamano_texto: t })}>{nombre}</button>)}
        </div>
        <div className="mt-3 flex min-h-11 items-center justify-between">
          <span id="t-fonen" className="text-base font-semibold">Mostrar a Fonen</span>
          <button type="button" role="switch" aria-checked={a.mostrar_fonen} aria-labelledby="t-fonen" className="interruptor" onClick={() => poner({ mostrar_fonen: !a.mostrar_fonen })} />
        </div>
      </section>
  </>)
}

const ponerAjustes = (v: Partial<Ajustes>, texto: string | null = null) => guardar([{ tabla: 'ajustes', tipo: 'poner', datos: v }], texto)
const DE_SIEMPRE = [['practicas', 'Prácticas'], ['estudio', 'Estudio'], ['test', 'Test'], ['gimnasio', 'Gimnasio'], ['tfg', 'TFG'], ['quedada', 'Quedadas']] as const
function Colores({ datos }: { datos: Inicio }) {
  const [id, abrir] = useState<string | null>(null)
  const de = (x: string) => datos.categorias.find((c) => c.id === x), c = id ? de(id) : undefined
  const elegir = (x: Categoria, color: Categoria['color']) => { if (color !== x.color) guardar([ponerFila('categorias', { ...x, color })], 'Color cambiado'); abrir(null) }
  return (
    <section className="tarjeta" aria-labelledby="t-colores">
      <h2 id="t-colores">Colores</h2>
      <div className="mt-1.5 grid grid-cols-2 gap-x-3.5">{DE_SIEMPRE.map(([x, nombre]) => { const k = de(x); return k && <button key={x} className="flex min-h-11 items-center gap-2.5 border-0 bg-transparent p-0 text-left" onClick={() => abrir(x)}><i aria-hidden="true" className={`c-${k.color} size-7 flex-none rounded-[9px] bg-(--c) shadow-[inset_0_2px_0_rgb(255_255_255/.5),0_2px_4px_rgb(10_63_59/.25)]`} />{k.nombre === nombre || k.nombre === nombre.slice(0, -1) ? nombre : k.nombre}</button> })}</div>
      <Link to="/categorias" className="enlace">Todas las categorías</Link>
      {c && <Dialogo titulo={`Color de ${c.nombre}`} alCerrar={() => abrir(null)}><div role="radiogroup" aria-label="Color" className="mt-3 mb-4 flex flex-wrap gap-3">{COLORES.map((x) => <button key={x} type="button" role="radio" aria-checked={c.color === x} aria-label={mayuscula(x === 'salmon' ? 'salmón' : x)} className={`chapa c-${x} size-12 p-0!`} onClick={() => elegir(c, x)} />)}</div><button className="boton plano" onClick={() => abrir(null)}>Cerrar</button></Dialogo>}
    </section>
  )
}
function Cabecera({ a }: { a: Ajustes }) {
  const [fallo, fallar] = useState(false)
  async function elegir(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    fallar(false)
    try { ponerAjustes({ foto: await reducirFoto(f) }, 'Foto puesta') } catch { fallar(true) }
  }
  return (
    <section className="tarjeta" aria-labelledby="t-cabecera">
      <h2 id="t-cabecera">Cabecera de Hoy</h2>
      <label className="mt-2 block text-sm text-texto-2">Una frase tuya<input key={a.frase} className="campo mt-1 min-h-11.5! rounded-[13px]! text-base text-texto" maxLength={80} placeholder="La que te anime a empezar" defaultValue={a.frase ?? ''} onBlur={(e) => { const t = e.target.value.trim() || null; if (t !== a.frase) ponerAjustes({ frase: t }) }} /></label>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        {a.foto && <img src={a.foto} alt="Tu foto de cabecera" className="h-14 w-22 rounded-xl object-cover" />}
        <label className="archivo boton plano">{a.foto ? 'Cambiar foto' : 'Poner una foto'}<input type="file" accept="image/*" onChange={(e) => void elegir(e)} /></label>
        {a.foto && <button className="enlace" onClick={() => ponerAjustes({ foto: null }, 'Foto quitada')}>Quitarla</button>}
      </div>
      {fallo && <div className="mt-3"><Problema>No puedo abrir esa foto. Prueba con otra.</Problema></div>}
    </section>
  )
}
function Secciones({ a }: { a: Ajustes }) {
  const cambiar = (s: Seccion, ver: boolean) => ponerAjustes({ ocultas: ver ? a.ocultas.filter((x) => x !== s) : [...a.ocultas, s] })
  return (
    <section className="tarjeta" aria-labelledby="t-secciones">
      <h2 id="t-secciones">Qué se ve</h2>
      <div className="mt-1.5 grid gap-1">
        <Interruptor texto="MIR" puesto={!a.ocultas.includes('mir')} alCambiar={(v) => cambiar('mir', v)} />
        <Interruptor texto="Prácticas y TFG" puesto={!a.ocultas.includes('practicas')} alCambiar={(v) => cambiar('practicas', v)} />
        <Interruptor texto="Todo más junto" nota="Cabe más en la pantalla." puesto={a.densidad === 'compacta'} alCambiar={(v) => ponerAjustes({ densidad: v ? 'compacta' : 'normal' })} />
      </div>
      <p className="mt-2 mb-0 text-sm text-texto-2">Lo que escondas no se borra.</p>
      <Link to="/?editar=1" className="enlace">Editar el panel de Hoy</Link>
    </section>
  )
}

type AlPerfil = (v: Partial<Perfil>) => void
export const Etapas = ({ perfil, alCambiar }: { perfil: Perfil; alCambiar: AlPerfil }) => (
  <div role="radiogroup" aria-label="Etapa" className="segmentos">
    {([['sexto', 'En 6º'], ['intensivo', 'En el intensivo']] as const).map(([e, t]) => <button key={e} type="button" role="radio" aria-checked={perfil.etapa === e} onClick={() => alCambiar({ etapa: e })}>{t}</button>)}
  </div>
)
export const Examen = ({ perfil, hoy, alCambiar }: { perfil: Perfil; hoy: string; alCambiar: AlPerfil }) => {
  const faltan = perfil.examen ? diasEntre(hoy, perfil.examen) : 0
  return (<>
    <CampoDia corto rotulo="Fecha del MIR" valor={perfil.examen ?? ''} min={hoy} alCambiar={(v) => alCambiar({ examen: v || null })} />
    <p className="m-0 mt-1.5 text-sm text-texto-2">{!perfil.examen ? 'Si aún no la sabes, déjala para luego.' : faltan > 0 ? `Faltan ${faltan} días.` : faltan === 0 ? 'Es hoy.' : 'Ya ha pasado.'}</p>
  </>)
}
function SobreTi({ datos }: { datos: Inicio | undefined }) {
  const hoy = hoyEn(useAhora())
  if (!datos) return null
  const { perfil } = datos
  const cambiar: AlPerfil = (v) => guardar([{ tabla: 'perfiles', tipo: 'poner', datos: v }])
  return (
    <section className="tarjeta" aria-labelledby="t-sobre">
      <h2 id="t-sobre">Sobre ti</h2>
      <div className="mt-2.5 grid gap-3">
        <label className="text-sm text-texto-2">Nombre o apodo<input key={perfil.apodo} className="campo mt-1 min-h-11.5! rounded-[13px]! text-base text-texto" maxLength={40} defaultValue={perfil.apodo ?? ''} onBlur={(e) => { const t = e.target.value.trim() || null; if (t !== perfil.apodo) cambiar({ apodo: t }) }} /></label>
        <Etapas perfil={perfil} alCambiar={cambiar} />
        <div><Examen perfil={perfil} hoy={hoy} alCambiar={cambiar} /></div>
      </div>
      <Link to="/tour" className="enlace mt-1">Ver el tour otra vez</Link>
    </section>
  )
}

export function Mas() {
  const { email } = usePermisos()
  const a = useAjustes()
  const pendientes = useCola().pendientes.length
  const ir = useNavigate()
  const [salir, setSalir] = useState<'local' | 'global' | null>(null)
  const datos = useDatos()

  return (
    <Pantalla nombre="Más" titulo="A tu gusto" subtitulo="Cambia lo que quieras, se guarda solo">
      <div className="grid items-start gap-3 tableta:grid-cols-2 tableta:gap-6">
        {/* Hasta tener sus datos no se enseña: se verían ajustes que no son los suyos y no se podrían cambiar. */}
        {datos && <Apariencia a={a} />}
        {datos && <Colores datos={datos} />}
        {datos && <Cabecera a={a} />}
        {datos && <Secciones a={a} />}
        <SobreTi datos={datos} />
        <section className="tarjeta" aria-labelledby="t-semana">
          <h2 id="t-semana">Tu semana</h2>
          <div className="mt-2.5 flex flex-wrap gap-2.5">
            <Link to="/horario" className="boton plano">Sueño, comidas y días libres</Link>
            <Link to="/plantillas" className="boton plano">Plantillas de semana</Link>
            <Link to="/pausas" className="boton plano">Festivos y vacaciones</Link>
            <Link to="/categorias" className="boton plano">Categorías</Link>
            <Link to="/estudio" className="boton plano">Horas de estudio</Link>
            <Link to="/vida" className="boton plano">Listas, hábitos y ánimo</Link>
            {datos?.mensajes.some((m) => m.abierto_en) && <Link to="/guardadas" className="boton plano">Notas que te han dejado</Link>}
          </div>
        </section>
        <section className="tarjeta" aria-labelledby="t-cuenta">
          <h2 id="t-cuenta">Tu cuenta</h2>
          <p className="mt-1 mb-2 break-all text-texto-2">{email}</p>
          <div className="flex flex-wrap gap-2.5">
            <Link to="/seguridad" className="boton plano">Contraseña y segundo paso</Link>
            <Link to="/datos" className="boton plano">Tus datos</Link>
            <Link to="/privacidad" className="boton plano">Privacidad</Link>
            <Link to="/practicas" className="boton plano tableta:hidden">Prácticas y TFG</Link>
          </div>
          <div className="mt-2 flex flex-wrap gap-x-6">
            <button className="enlace" onClick={() => setSalir('local')}>Cerrar sesión</button>
            <button className="enlace" onClick={() => setSalir('global')}>Cerrarla en todos los dispositivos</button>
          </div>
        </section>
      </div>
      {salir && (
        <Dialogo titulo={salir === 'global' ? '¿Cerrar en todos los dispositivos?' : '¿Cerrar la sesión?'} alCerrar={() => setSalir(null)}>
          <p className="mt-0">Se borrarán los datos guardados en este dispositivo. En tu cuenta no se borra nada.</p>
          {pendientes > 0 && <Problema>Hay cambios que aún no se han guardado. Si sales ahora, se pierden.</Problema>}
          <div className="mt-4 flex flex-wrap gap-3">
            <button className="boton coral" onClick={async () => {
              // Sin red no se puede avisar al servidor, pero en este dispositivo se cierra igual.
              const { error } = await auth.signOut({ scope: salir })
              if (error) await auth.signOut({ scope: 'local' })
              // Quien entre después empieza en Hoy.
              void ir('/', { replace: true })
            }}>Cerrar sesión</button>
            <button className="boton plano" onClick={() => setSalir(null)}>Seguir aquí</button>
          </div>
        </Dialogo>
      )}
    </Pantalla>
  )
}
