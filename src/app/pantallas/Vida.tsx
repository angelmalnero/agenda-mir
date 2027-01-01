import { useState } from 'react'
import { Link, Navigate } from 'react-router'
import { borrar, poner } from '../../compartido/cambios'
import { ANIMOS, habitosDe } from '../../compartido/panel'
import { diaRelativo, hoyEn, mayuscula, sumarDias } from '../../compartido/tiempo'
import type { Habito, Inicio } from '../../compartido/valores'
import { guardar, useDatos } from '../datos/cola'
import { Dialogo } from '../ui/Dialogo'
import { DiasSemana, letraDia } from '../ui/Fecha'
import { CAMPO, Rotulo } from '../ui/Mir'
import { Pantalla } from '../ui/Pantalla'
import { Papel } from '../ui/Sobre'
import { useAhora } from '../ui/useAhora'
import { Cara, ElegirAnimo, HabitosDeHoy, Lista } from '../ui/Widgets'

export function Vida() {
  const datos = useDatos(), hoy = hoyEn(useAhora())
  return <Pantalla nombre="Tu día a día" titulo="Tu día a día" subtitulo="Lo que no es estudiar también cuenta">{datos && <Dentro datos={datos} hoy={hoy} />}</Pantalla>
}
function Dentro({ datos, hoy }: { datos: Inicio; hoy: string }) {
  const [editando, editar] = useState<Habito | 'nuevo' | null>(null)
  const dias = Array.from({ length: 7 }, (_, i) => sumarDias(hoy, i - 6)), tocan = habitosDe(datos.habitos, hoy).length
  return (<>
    <div className="grid items-start gap-3 tableta:grid-cols-2 tableta:gap-6">
      <section className="tarjeta" aria-labelledby="t-animo"><h2 id="t-animo">¿Cómo estás hoy?</h2>
        <ElegirAnimo datos={datos} hoy={hoy} />
        {datos.animos.length > 0 && <ul className="m-0 mt-4 grid list-none grid-cols-7 p-0 text-center text-sm" aria-label="Los últimos siete días">{dias.map((f) => { const a = datos.animos.find((x) => x.fecha === f); return <li key={f} aria-label={`${mayuscula(diaRelativo(f, hoy))}: ${a ? ANIMOS[a.valor - 1] : 'sin apuntar'}`} className="grid justify-items-center gap-1">{a ? <Cara valor={a.valor} className="size-7" /> : <i aria-hidden="true" className="my-2.5 size-2 rounded-full bg-suave" />}<span aria-hidden="true">{f === hoy ? 'Hoy' : letraDia(f)}</span></li> })}</ul>}
        <p className="mt-3 mb-0 text-[.9375rem] text-texto-2">Es opcional y solo lo ves tú.</p>
      </section>
      <section className="tarjeta" aria-labelledby="t-habitos"><h2 id="t-habitos">Hábitos</h2>
        <div className="mt-1"><HabitosDeHoy datos={datos} hoy={hoy} semana /></div>
        {!tocan && <p className="mt-1.5 mb-1">{datos.habitos.length ? 'Hoy no toca ninguno.' : 'Algo pequeño que te siente bien: andar un rato, leer, llamar a casa. Si un día no sale, no pasa nada.'}</p>}
        <div className="flex flex-wrap gap-x-6"><button className="enlace" onClick={() => editar('nuevo')}>Añadir hábito</button>{datos.habitos.map((h) => <button key={h.id} className="enlace" onClick={() => editar(h)}>Cambiar {h.nombre.toLowerCase()}</button>)}</div>
      </section>
      <section className="tarjeta" aria-labelledby="t-compra"><h2 id="t-compra">Lista de la compra</h2><div className="mt-1"><Lista datos={datos} cual="compra" /></div></section>
      <section className="tarjeta" aria-labelledby="t-recados"><h2 id="t-recados">Recados</h2><div className="mt-1"><Lista datos={datos} cual="recados" /></div></section>
    </div>
    {editando && <Editar de={editando === 'nuevo' ? null : editando} orden={datos.habitos.length} alCerrar={() => editar(null)} />}
  </>)
}
function Editar({ de, orden, alCerrar }: { de: Habito | null; orden: number; alCerrar: () => void }) {
  const [h, cambiar] = useState<Habito>(() => de ?? { id: crypto.randomUUID(), version: 0, nombre: '', dias: [1, 2, 3, 4, 5, 6, 7], hechas: [], orden })
  const listo = !!h.nombre.trim() && h.dias.length > 0
  return <Dialogo titulo={de ? 'Cambiar hábito' : 'Nuevo hábito'} alCerrar={alCerrar}><form className="grid gap-3.5" onSubmit={(e) => { e.preventDefault(); if (listo) { guardar([poner('habitos', { ...h, nombre: h.nombre.trim() })], 'Guardado'); alCerrar() } }}>
    <Rotulo de="Qué"><input className={CAMPO} maxLength={60} value={h.nombre} onChange={(e) => cambiar({ ...h, nombre: e.target.value })} /></Rotulo>
    <DiasSemana rotulo="Días" valor={h.dias} alCambiar={(dias) => cambiar({ ...h, dias })} />
    <div className="flex flex-wrap gap-3"><button className="boton coral" disabled={!listo}>Guardar</button><button type="button" className="boton plano" onClick={alCerrar}>Cancelar</button>{de && <button type="button" className="enlace" onClick={() => { guardar([borrar('habitos', de)], 'Quitado'); alCerrar() }}>Quitar</button>}</div>
  </form></Dialogo>
}

/** Las que ya ha abierto. Si no hay ninguna, esta pantalla no existe. */
export function Guardadas() {
  const datos = useDatos(), hoy = hoyEn(useAhora())
  const l = datos?.mensajes.filter((m) => m.abierto_en) ?? []
  if (datos && !l.length) return <Navigate to="/mas" replace />
  return <Pantalla nombre="Notas guardadas" titulo="Te las guardé" subtitulo="Las notas que te han dejado">
    <ul className="m-0 grid list-none items-start gap-7 p-2 tableta:grid-cols-2">{l.map((m) => <li key={m.id}><Papel texto={m.texto} /><p className="mt-3 mb-0 text-center text-texto-2">{mayuscula(diaRelativo(hoyEn(Date.parse(m.abierto_en!)), hoy))}</p></li>)}</ul>
    <Link to="/mas" className="enlace self-center">Volver</Link>
  </Pantalla>
}
