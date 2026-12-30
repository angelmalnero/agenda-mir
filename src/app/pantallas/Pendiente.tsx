import { Pantalla } from '../ui/Pantalla'

export function Pendiente({ nombre, texto }: { nombre: string; texto: string }) {
  return (
    <Pantalla nombre={nombre} titulo={nombre}>
      <section className="tarjeta max-w-2xl"><h2>Todavía no está</h2><p className="mt-1.5 mb-0">{texto}</p></section>
    </Pantalla>
  )
}
