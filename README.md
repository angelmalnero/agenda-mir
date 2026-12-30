# Agenda MIR

Agenda personal para quien está en 6º de Medicina y prepara el MIR. Funciona en móvil, tablet y PC, se instala como app y cada persona monta su propia copia, con sus datos en sus propias cuentas gratuitas.

**Estado:** en construcción. Ya funcionan el acceso, los dos temas y la agenda completa: eventos, repeticiones, plantillas de semana, tiempo libre y «Hoy no llego», también sin conexión. La concentración, los tests y los simulacros llegan por entregas.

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

## Si deja de funcionar

- **No carga ningún dato tras unos días sin usarla.** Supabase pausa los proyectos gratuitos sin actividad. Entra en su panel, abre el proyecto y pulsa el botón de reactivar.
- **Alguien ha olvidado su contraseña.** Crea una temporal desde Administración.
- **Se ha filtrado una clave.** Revócala en Supabase, crea otra y vuelve a desplegar con `.env.secretos`. Borrar el commit no basta.

## Privacidad

La administración no puede ver la agenda de nadie desde la app. Aun así, quien administra el proyecto de Supabase puede, técnicamente, leer la base de datos. Díselo a quien vaya a usarla.

No hay analítica ni rastreadores, y los registros no guardan contenido.

## Comprobaciones

```sh
npm run typecheck
npm run lint
npm test
npx playwright install chromium
npm run test:e2e
```

Los permisos se prueban con un PostgreSQL embebido. Para repetirlos en el Supabase local, define `BD_LOCAL_URL` con la dirección de su base de datos.

## Licencia

Código bajo [licencia MIT](LICENSE). La fuente Rubik usa la [SIL Open Font License](public/fuentes/LICENCIA-Rubik.txt).

Proyecto personal, sin relación con ninguna academia ni con el Ministerio de Sanidad.
