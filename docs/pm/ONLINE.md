# Online (Supabase, gratis)

La app funciona sin servidor. Para cuentas, sincronización PC ↔ móvil y duelos validados:

1. Crea un proyecto gratis en supabase.com (los proyectos gratuitos se pausan tras 1 semana sin uso; se reactivan desde el panel).
2. Instala la CLI (`pnpm --filter @nko/server exec supabase --version`) y enlaza: `supabase link --project-ref <ref>` dentro de `apps/server`.
3. `pnpm --filter @nko/server deploy` → aplica `supabase/migrations` (tablas + RLS) y despliega la Edge Function `battle`.
4. Secretos de la función: `supabase secrets set ALLOWED_ORIGINS=https://tu-web,app://nko,https://localhost,capacitor://localhost`.
5. Copia `apps/web/.env.example` a `apps/web/.env.local` con la URL y la clave **anon/publishable** (pública por diseño). La service role key nunca va al cliente.

## Seguridad
- RLS en todas las tablas: cada usuario solo lee y escribe lo suyo. `pet_events` es de solo añadir.
- Fantasmas, combates y ratings solo los escribe el servidor (sin políticas de escritura para usuarios).
- La Edge Function valida la build con el mismo `@nko/core` del cliente (`parseGhost`: ids existentes, puntos posibles para el nivel, ranuras, deck) y simula el combate con una semilla que elige el servidor. El cliente no puede inventarse una victoria.
- Límite de peticiones por usuario y hora (publicar 60, retar 30), cuerpo máximo 16 KB, JWT obligatorio, CORS restringido.
- Login por código al email (OTP, sin contraseñas que filtrar).

## Limitaciones conocidas (v0)
- Sincronización por instantánea, gana la última escritura ("subir" / "llévatela aquí"). La fusión por eventos (`replay`) ya existe en core y está pendiente de conectar.
- `are_friends` es ejecutable por usuarios autenticados: permite saber si dos ids son amigos (no expone datos). Revisar si molesta.
- Duelos en directo (Realtime) pendientes: hoy el PvP es contra el fantasma del amigo.
