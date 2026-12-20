-- NKo: esquema inicial. Todo con RLS: cada usuario solo ve y toca lo suyo.
-- Lo que afecta a la economía o al PvP lo escribe solo el servidor (Edge Functions con service role).

create extension if not exists pgcrypto;

-- Perfiles ---------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  handle text unique not null check (handle ~ '^[a-z0-9_]{3,20}$'),
  friend_code text unique not null default upper(substr(encode(gen_random_bytes(6), 'hex'), 1, 8)),
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
create policy "perfil propio: leer" on public.profiles for select using (auth.uid() = id);
create policy "perfil propio: crear" on public.profiles for insert with check (auth.uid() = id);
create policy "perfil propio: editar" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

-- Mascotas (instantánea del estado; la fuente de verdad son los eventos) ---
create table public.pets (
  id text primary key check (length(id) <= 40),
  owner uuid not null references auth.users(id) on delete cascade,
  name text not null check (length(name) between 1 and 20),
  species text not null check (species in ('bear','hamster','otter','monkey','axolotl')),
  state jsonb not null,
  version bigint not null default 0,
  updated_at timestamptz not null default now()
);
create index on public.pets(owner);
alter table public.pets enable row level security;
create policy "mascota propia: leer" on public.pets for select using (auth.uid() = owner);
create policy "mascota propia: crear" on public.pets for insert with check (auth.uid() = owner);
create policy "mascota propia: editar" on public.pets for update using (auth.uid() = owner) with check (auth.uid() = owner);

-- Cola de eventos para sincronizar dispositivos (PC ↔ móvil) --------------
create table public.pet_events (
  id text primary key check (length(id) <= 40),
  pet_id text not null references public.pets(id) on delete cascade,
  owner uuid not null references auth.users(id) on delete cascade,
  device_id text not null check (length(device_id) <= 40),
  ts bigint not null,
  event jsonb not null check (pg_column_size(event) < 4096),
  created_at timestamptz not null default now()
);
create index on public.pet_events(pet_id, ts);
alter table public.pet_events enable row level security;
create policy "eventos propios: leer" on public.pet_events for select using (auth.uid() = owner);
create policy "eventos propios: crear" on public.pet_events for insert
  with check (auth.uid() = owner and exists (select 1 from public.pets p where p.id = pet_id and p.owner = auth.uid()));
-- Sin update ni delete: el historial es de solo añadir.

-- Amistades ----------------------------------------------------------------
create table public.friendships (
  a uuid not null references auth.users(id) on delete cascade,
  b uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted','blocked')),
  created_at timestamptz not null default now(),
  primary key (a, b),
  check (a <> b)
);
alter table public.friendships enable row level security;
create policy "amistad: ver si participo" on public.friendships for select using (auth.uid() in (a, b));
create policy "amistad: pedir" on public.friendships for insert with check (auth.uid() = a and status = 'pending');
create policy "amistad: aceptar o bloquear" on public.friendships for update using (auth.uid() = b) with check (auth.uid() = b);
create policy "amistad: borrar" on public.friendships for delete using (auth.uid() in (a, b));

create or replace function public.are_friends(x uuid, y uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from friendships where status = 'accepted' and ((a = x and b = y) or (a = y and b = x)));
$$;

-- Fantasmas (build publicada para PvP asíncrono) ---------------------------
create table public.ghosts (
  owner uuid primary key references auth.users(id) on delete cascade,
  card jsonb not null check (pg_column_size(card) < 8192),
  rating int not null default 1000,
  updated_at timestamptz not null default now()
);
alter table public.ghosts enable row level security;
create policy "fantasma: el mío o el de mis amigos" on public.ghosts for select using (auth.uid() = owner or public.are_friends(auth.uid(), owner));
-- Solo el servidor escribe fantasmas (valida la build antes): sin políticas de insert/update para usuarios.

-- Combates (los registra el servidor tras re-simular) ----------------------
create table public.battles (
  id uuid primary key default gen_random_uuid(),
  attacker uuid not null references auth.users(id) on delete cascade,
  defender uuid not null references auth.users(id) on delete cascade,
  seed bigint not null,
  winner smallint not null check (winner in (0, 1)),
  rounds int not null,
  created_at timestamptz not null default now()
);
create index on public.battles(attacker, created_at desc);
alter table public.battles enable row level security;
create policy "combate: ver si participo" on public.battles for select using (auth.uid() in (attacker, defender));

-- Límite de peticiones por usuario (lo usa la Edge Function) ---------------
create table public.rate_limits (
  owner uuid not null references auth.users(id) on delete cascade,
  bucket text not null,
  window_start timestamptz not null,
  hits int not null default 0,
  primary key (owner, bucket, window_start)
);
alter table public.rate_limits enable row level security;
-- Sin políticas: solo service role.

-- Denuncias ----------------------------------------------------------------
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter uuid not null references auth.users(id) on delete cascade,
  target uuid not null references auth.users(id) on delete cascade,
  reason text not null check (length(reason) between 3 and 500),
  created_at timestamptz not null default now()
);
alter table public.reports enable row level security;
create policy "denuncia: crear" on public.reports for insert with check (auth.uid() = reporter);

-- Buscar a alguien por su código de amistad sin exponer la tabla de perfiles.
create or replace function public.find_by_friend_code(code text) returns uuid
language sql stable security definer set search_path = public as $$
  select id from profiles where friend_code = upper(code) limit 1;
$$;
revoke all on function public.find_by_friend_code(text) from public;
grant execute on function public.find_by_friend_code(text) to authenticated;
revoke all on function public.are_friends(uuid, uuid) from public;
grant execute on function public.are_friends(uuid, uuid) to authenticated;
