-- Auditoría de seguridad (ronda 1).

-- 1) Amistades: quien recibe la petición solo puede cambiar el estado.
--    Antes podía reescribir la columna "a" y fabricar una amistad aceptada con cualquiera.
revoke update on public.friendships from authenticated, anon;
grant update (status) on public.friendships to authenticated;

-- 2) Perfiles: el código de amistad lo genera el servidor; el usuario solo cambia su handle.
revoke update on public.profiles from authenticated, anon;
grant update (handle) on public.profiles to authenticated;

-- 3) Mascotas: límite de tamaño de la instantánea (evita filas de megas).
alter table public.pets add constraint pets_state_size check (pg_column_size(state) < 65536);

-- 4) are_friends solo responde sobre uno mismo (o al servidor): no se puede sondear a terceros.
create or replace function public.are_friends(x uuid, y uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select (auth.uid() in (x, y) or coalesce(auth.jwt() ->> 'role', '') = 'service_role')
    and exists (select 1 from friendships where status = 'accepted' and ((a = x and b = y) or (a = y and b = x)));
$$;

-- 5) Límite de peticiones atómico (antes: leer y luego escribir, con carrera).
create or replace function public.rate_hit(p_owner uuid, p_bucket text, p_window timestamptz) returns int
language sql volatile security definer set search_path = public as $$
  insert into rate_limits (owner, bucket, window_start, hits) values (p_owner, p_bucket, p_window, 1)
  on conflict (owner, bucket, window_start) do update set hits = rate_limits.hits + 1
  returning hits;
$$;
revoke all on function public.rate_hit(uuid, text, timestamptz) from public, authenticated, anon;
