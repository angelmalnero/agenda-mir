import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import type { Ajustes, TamanoTexto, Tema } from '../../compartido/valores'
import { useAjustes } from '../datos/aspecto'
import { auth } from '../datos/auth'
import { guardar, useCola } from '../datos/cola'
import { usePermisos } from '../datos/sesion'
import { Problema } from '../ui/Campo'
import { Dialogo } from '../ui/Dialogo'
import { Pantalla } from '../ui/Pantalla'

const TEMAS: [Tema, string][] = [['quirofano', 'Quirófano'], ['guardia', 'Guardia de noche'], ['auto', 'Según la hora']]
const LETRAS: [TamanoTexto, string][] = [['normal', 'Normal'], ['grande', 'Grande'], ['enorme', 'Enorme']]

const Muestra = ({ tema }: { tema: Tema }) => {
  const claro = <span className="block h-full flex-1 bg-[#e3f2ed]"><span className="block h-[34px] bg-[#0e5a54]" /><span className="mx-auto mt-[11px] block h-3 w-[30px] rounded-md bg-[#ff9b85]" /></span>
  const noche = <span className="block h-full flex-1 bg-[#143b37]"><span className="block h-[34px] bg-[#0a2623]" /><span className="mx-auto mt-[11px] block h-3 w-[30px] rounded-md bg-[#ffdf8a]" /></span>
  return <>{tema !== 'guardia' && claro}{tema !== 'quirofano' && noche}</>
}

export function Mas() {
  const { email } = usePermisos()
  const a = useAjustes()
  const pendientes = useCola().pendientes.length
  const ir = useNavigate()
  const [salir, setSalir] = useState<'local' | 'global' | null>(null)
  const poner = (v: Partial<Ajustes>) => guardar([{ tabla: 'ajustes', tipo: 'poner', datos: v }])

  return (
    <Pantalla nombre="Más" titulo="A tu gusto" subtitulo="Cambia lo que quieras, se guarda solo">
      <div className="grid items-start gap-3 tableta:grid-cols-2 tableta:gap-6">
        <section className="tarjeta" aria-labelledby="t-tema">
          <h2 id="t-tema">Tema</h2>
          <div role="radiogroup" aria-labelledby="t-tema" className="mt-2.5 grid grid-cols-2 gap-3 pc:grid-cols-3">
            {TEMAS.map(([t, nombre]) => (
              <button key={t} role="radio" aria-checked={a.tema === t} onClick={() => poner({ tema: t })} className="group flex flex-col justify-start border-0 bg-transparent p-0 text-center font-medium">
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
            {LETRAS.map(([t, nombre]) => <button key={t} role="radio" aria-checked={a.tamano_texto === t} onClick={() => poner({ tamano_texto: t })}>{nombre}</button>)}
          </div>
          <div className="mt-3 flex min-h-11 items-center justify-between">
            <span id="t-fonen" className="text-base font-semibold">Mostrar a Fonen</span>
            <button role="switch" aria-checked={a.mostrar_fonen} aria-labelledby="t-fonen" className="interruptor" onClick={() => poner({ mostrar_fonen: !a.mostrar_fonen })} />
          </div>
        </section>
        <section className="tarjeta" aria-labelledby="t-semana">
          <h2 id="t-semana">Tu semana</h2>
          <div className="mt-2.5 flex flex-wrap gap-2.5">
            <Link to="/horario" className="boton plano">Sueño, comidas y días libres</Link>
            <Link to="/plantillas" className="boton plano">Plantillas de semana</Link>
            <Link to="/pausas" className="boton plano">Festivos y vacaciones</Link>
            <Link to="/categorias" className="boton plano">Categorías</Link>
          </div>
        </section>
        <section className="tarjeta" aria-labelledby="t-cuenta">
          <h2 id="t-cuenta">Tu cuenta</h2>
          <p className="mt-1 mb-2 break-all text-texto-2">{email}</p>
          <div className="flex flex-wrap gap-2.5">
            <Link to="/seguridad" className="boton plano">Contraseña y segundo paso</Link>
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
