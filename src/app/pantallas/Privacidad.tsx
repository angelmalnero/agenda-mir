import { Pantalla } from '../ui/Pantalla'

export const Privacidad = () => (
  <Pantalla nombre="Privacidad" titulo="Quién puede ver tus cosas">
    <section className="tarjeta max-w-2xl">
      <h2>En la app, solo tú</h2>
      <p className="mt-1.5 mb-5">La administración crea cuentas y ve si todo funciona. No ve tu agenda, tus notas, tu ánimo ni tus chats, y no existe ninguna función para compartirlos.</p>
      <h2>Lo que conviene que sepas</h2>
      <p className="mt-1.5 mb-5">Tus datos están en una base de datos de Supabase, en la Unión Europea. Quien la administra podría, técnicamente, entrar en ella y leerlos, aunque la app no se los enseñe.</p>
      <p className="mt-1.5 mb-5">Cada noche se guarda una copia cifrada, por si algo falla. Duran como mucho 12 meses, así que lo que borres puede seguir ahí un tiempo.</p>
      <h2>Sin rastreadores</h2>
      <p className="mt-1.5 mb-0">No hay publicidad ni analítica, y los registros del servidor no guardan lo que escribes.</p>
    </section>
  </Pantalla>
)
