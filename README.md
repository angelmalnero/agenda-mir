# Agenda MIR

Agenda personal para quien está en 6º de Medicina y prepara el MIR. Funciona en móvil, tablet y PC, se instala como app y cada persona monta su propia copia, con sus datos en sus propias cuentas gratuitas.

**Estado:** en construcción, pero ya se puede usar. Tiene la agenda completa (eventos, repeticiones, plantillas de semana, tiempo libre y «Hoy no llego»), el modo concentración con sus horas de estudio, y la parte del MIR: vueltas, asignaturas, tests, simulacros con sus repasos colocados en la agenda y cuaderno de errores. El panel de Hoy se monta a gusto de cada persona, con tarjetas distintas en móvil, tablet y PC, y hay listas, hábitos, colores y secciones que se pueden esconder. También lleva las rotaciones y el TFG, una bienvenida que lo configura en tres minutos y copias de seguridad diarias. Todo funciona también sin conexión.

Los datos del examen (preguntas, tiempo y cuánto resta un fallo) son los de convocatorias recientes y se cambian en la app. El peso de cada asignatura lo pone cada persona, y el percentil y el puesto solo salen si los da su academia: la app no los calcula. El plan de la academia se puede importar pegando el texto o con un CSV.

## Con qué está hecha

- React, TypeScript y Vite, con la app guardada en el dispositivo para que abra rápido.
- Una API en Cloudflare Workers (Hono).
- Supabase para las cuentas y la base de datos, con permisos por fila (RLS).

## Probarla en tu equipo

Necesitas Node 24 y Docker abierto.

```sh
npm ci
npx supabase start
```

El segundo comando enseña una URL, una clave pública y una secreta. Copia los dos ejemplos y pon ahí esos valores:

```sh
cp .env.example .env.local
cp .dev.vars.example .dev.vars
npm run dev
```

## Montar tu copia

### 1. Supabase

1. Crea un proyecto en [supabase.com](https://supabase.com), en una región de la Unión Europea.
2. En la configuración de Authentication:
   - Desactiva el registro de usuarios nuevos.
   - Pon 12 caracteres como mínimo de contraseña.
   - Activa el segundo factor con app de códigos (TOTP).
   - Baja la duración del token de acceso a 900 segundos. Así, una cuenta desactivada deja de valer en 15 minutos como mucho.
3. Aplica las migraciones:

   ```sh
   npx supabase login
   npx supabase link
   npx supabase db push --remote
   ```

### 2. Primera cuenta de administración

No hay contraseñas por defecto. En Supabase, crea un usuario en Authentication con una contraseña larga y dale el papel desde el editor de SQL:

```sql
update auth.users
   set raw_app_meta_data = coalesce(raw_app_meta_data, '{}') || '{"rol": "admin"}'
 where email = 'TU_EMAIL';
```

La primera vez que entres te pedirá activar el segundo factor. Desde ahí se crean las demás cuentas, con una contraseña temporal que se cambia al entrar.

### 3. Cloudflare

1. Crea `.env.production.local` con los valores públicos:

   ```sh
   VITE_SUPABASE_URL=https://TU_PROYECTO.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   ```

2. Crea `.env.secretos` con los del servidor. Git ignora los dos archivos:

   ```sh
   SUPABASE_URL=https://TU_PROYECTO.supabase.co
   SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   SUPABASE_SECRET_KEY=sb_secret_...
   ```

3. Entra y despliega:

   ```sh
   npx cf auth login
   npm run deploy
   ```

Cuando termine, borra `.env.secretos`: solo vuelve a hacer falta si cambias una clave.

## Copias de seguridad

El plan gratuito de Supabase no las incluye. Cada noche, una tarea de GitHub Actions exporta la base de datos y las cuentas, lo cifra y lo guarda en un repositorio tuyo, privado y aparte. Déjalas funcionando **antes** de meter datos de verdad.

Necesitas la [CLI de GitHub](https://cli.github.com) con la sesión iniciada, las migraciones aplicadas y la app desplegada.

### Activarlas

1. Crea tu pareja de claves. La privada es la única forma de abrir las copias: guárdala en tu gestor de contraseñas. No se queda en ningún otro sitio. La pública queda en `.env.copias.local`.

   ```sh
   npm run copias:clave
   ```

2. En Supabase, pulsa **Connect** y copia el host del **Session pooler**. Acaba en `.pooler.supabase.com`.
3. Crea el repositorio privado `agenda-mir-backups` con sus secretos. Usa la clave **pública**:

   ```sh
   npm run copias:preparar -- age1... HOST.pooler.supabase.com https://TU_APP.workers.dev
   ```

4. Al acabar te da unas líneas de SQL. Pégalas en el editor de SQL de Supabase: activan un usuario que solo puede leer. No llevan contraseñas, solo sus resúmenes.
5. Lanza la primera desde ese repositorio, en Actions, **Copia diaria**, **Run workflow**. En Administración verás la fecha de la última.

Se conservan las 30 últimas diarias y la primera de cada uno de los 12 últimos meses. Si una falla, sale vacía o encoge a menos de la mitad, no se guarda, no se borra ninguna antigua y GitHub te avisa por email.

### Comprobar una

Descarga un archivo `.age` de Releases. Esto lo descifra en tu equipo y lo monta en memoria, sin Docker y sin tocar ninguna base de datos. Hazlo con la primera copia y de vez en cuando:

```sh
npm run copias:comprobar -- copia-2027-01-13-0317.age
```

### Restaurar

1. Crea un proyecto nuevo de Supabase, o abre el local con `npx supabase start`. No hace falta aplicar las migraciones: van en la copia.
2. Ejecuta esto. Te pedirá la clave privada y la conexión del destino (en **Connect**, la del Session pooler con el usuario `postgres`), y no enseña ninguna de las dos:

   ```sh
   npm run copias:restaurar -- copia-2027-01-13-0317.age
   ```

3. Si es un proyecto nuevo, repite sus ajustes de Authentication, cambia las direcciones y claves de `.env.production.local` y `.env.secretos`, despliega y vuelve a preparar las copias.

O entra todo o no cambia nada. Si el destino ya tiene datos, no los toca salvo que escribas la frase que te pide. Las contraseñas siguen siendo las mismas. El segundo factor puede no funcionar en otro proyecto, porque Supabase lo cifra con una clave propia de cada uno: si pasa, quítalo en Authentication y vuelve a activarlo.

### Borrar datos de las copias

Quien borra todos sus datos desde la app sigue apareciendo en las copias hasta que caducan. Para quitarlos antes, lanza una copia nueva y después borra a mano las anteriores en Releases, cada una con su etiqueta.

## Si deja de funcionar

- **No carga ningún dato tras unos días sin usarla.** Supabase pausa los proyectos gratuitos sin actividad. Entra en su panel, abre el proyecto y pulsa el botón de reactivar.
- **Alguien ha olvidado su contraseña.** Crea una temporal desde Administración.
- **Se ha filtrado una clave.** Revócala en Supabase, crea otra y vuelve a desplegar con `.env.secretos`. Borrar el commit no basta.

## Privacidad

La administración no puede ver la agenda de nadie desde la app. Aun así, quien administra el proyecto de Supabase puede, técnicamente, leer la base de datos. Díselo a quien vaya a usarla.

Cada persona puede descargar todos sus datos, recuperarlos desde ese archivo y borrarlos, en Más, **Tus datos**.

No hay analítica ni rastreadores, y los registros no guardan contenido.

## Comprobaciones

```sh
npm run typecheck
npm run lint
npm test
npx playwright install chromium
npm run test:e2e
```

Los permisos, y el recorrido completo de copiar, cifrar y restaurar, se prueban con un PostgreSQL embebido. Para repetirlos en el Supabase local, define `BD_LOCAL_URL` con la dirección de su base de datos.

## Licencia

Código bajo [licencia MIT](LICENSE). La fuente Rubik usa la [SIL Open Font License](public/fuentes/LICENCIA-Rubik.txt).

Proyecto personal, sin relación con ninguna academia ni con el Ministerio de Sanidad.
