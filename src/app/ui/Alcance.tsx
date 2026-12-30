import type { Alcance } from '../../compartido/cambios'
import { Dialogo } from './Dialogo'

const OPCIONES: [Alcance, string][] = [['este', 'Solo este'], ['siguientes', 'Este y los siguientes'], ['todos', 'Todos']]
export function PreguntarAlcance({ verbo, alElegir, alCerrar }: { verbo: 'cambiar' | 'borrar'; alElegir: (a: Alcance) => void; alCerrar: () => void }) {
  return (
    <Dialogo titulo={`Se repite. ¿Qué quieres ${verbo}?`} alCerrar={alCerrar}>
      <div className="mt-3 grid gap-2.5">
        {OPCIONES.map(([a, t]) => <button key={a} className="boton plano" onClick={() => alElegir(a)}>{t}</button>)}
        <button className="enlace" onClick={alCerrar}>Cancelar</button>
      </div>
    </Dialogo>
  )
}
