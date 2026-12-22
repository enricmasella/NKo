import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

/**
 * Prueba las políticas RLS de las migraciones reales sobre Postgres en WASM.
 * Simula lo mínimo de Supabase: roles anon/authenticated/service_role, auth.users, auth.uid() y auth.jwt()
 * leyendo los claims de la sesión, y los privilegios por defecto que Supabase da a esos roles.
 */
const A = "00000000-0000-4000-8000-00000000000a";
const B = "00000000-0000-4000-8000-00000000000b";
const C = "00000000-0000-4000-8000-00000000000c";
let db: PGlite;

const SUPABASE_STUB = `
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
  create function auth.uid() returns uuid language sql stable as $$ select nullif(auth.jwt() ->> 'sub', '')::uuid $$;
  grant usage on schema auth, public to anon, authenticated, service_role;
  grant execute on all functions in schema auth to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
  alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
`;

/** Ejecuta fn como un usuario autenticado (o como service_role) dentro de una transacción que se deshace. */
async function as<T>(who: string | "service", fn: (q: PGlite["query"]) => Promise<T>): Promise<T> {
  const role = who === "service" ? "service_role" : "authenticated";
  const claims = who === "service" ? { role: "service_role" } : { sub: who, role: "authenticated" };
  await db.exec("begin");
  try {
    await db.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify(claims)]);
    await db.exec(`set local role ${role}`);
    return await fn(db.query.bind(db));
  } finally {
    await db.exec("rollback");
  }
}
const fails = async (p: Promise<unknown>) => { try { await p; return false; } catch { return true; } };

beforeAll(async () => {
  db = await PGlite.create({ extensions: { pgcrypto } });
  await db.exec(SUPABASE_STUB);
  const dir = join(__dirname, "..", "supabase", "migrations");
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".sql") && !(process.env.NKO_SKIP_HARDENING && x.includes("hardening"))).sort()) await db.exec(readFileSync(join(dir, f), "utf8"));
  await db.exec(`insert into auth.users values ('${A}'), ('${B}'), ('${C}');
    insert into public.profiles (id, handle) values ('${A}', 'ana'), ('${B}', 'bea'), ('${C}', 'cris');
    insert into public.friendships (a, b, status) values ('${A}', '${B}', 'pending');`);
}, 60_000);

describe("amistades", () => {
  it("quien recibe la petición puede aceptarla", async () => {
    const n = await as(B, async (q) => (await q(`update public.friendships set status = 'accepted' where a = $1 and b = $2`, [A, B])).affectedRows);
    expect(n).toBe(1);
  });
  it("no se puede reescribir quién pidió la amistad (fabricar una amistad con otro)", async () => {
    expect(await as(B, (q) => fails(q(`update public.friendships set a = $1 where a = $2 and b = $3`, [C, A, B])))).toBe(true);
  });
  it("quien pidió no puede aceptarse a sí mismo", async () => {
    const n = await as(A, async (q) => (await q(`update public.friendships set status = 'accepted' where a = $1 and b = $2`, [A, B])).affectedRows);
    expect(n).toBe(0);
  });
  it("solo se piden amistades en tu nombre y pendientes", async () => {
    expect(await as(C, (q) => fails(q(`insert into public.friendships (a, b, status) values ($1, $2, 'pending')`, [A, C])))).toBe(true);
    expect(await as(C, (q) => fails(q(`insert into public.friendships (a, b, status) values ($1, $2, 'accepted')`, [C, A])))).toBe(true);
  });
  it("un tercero no ve amistades ajenas", async () => {
    const rows = await as(C, async (q) => (await q(`select * from public.friendships`)).rows);
    expect(rows).toHaveLength(0);
  });
});

describe("perfiles", () => {
  it("se puede cambiar el handle propio", async () => {
    const n = await as(A, async (q) => (await q(`update public.profiles set handle = 'ana2' where id = $1`, [A])).affectedRows);
    expect(n).toBe(1);
  });
  it("no se puede elegir el código de amistad", async () => {
    expect(await as(A, (q) => fails(q(`update public.profiles set friend_code = 'AAAAAA' where id = $1`, [A])))).toBe(true);
  });
  it("no se puede tocar el perfil de otro", async () => {
    const n = await as(C, async (q) => (await q(`update public.profiles set handle = 'x' where id = $1`, [A])).affectedRows);
    expect(n).toBe(0);
  });
});

describe("are_friends", () => {
  it("responde sobre uno mismo", async () => {
    await db.exec(`update public.friendships set status = 'accepted' where a = '${A}' and b = '${B}'`);
    const r = await as(A, async (q) => (await q<{ f: boolean }>(`select public.are_friends($1, $2) as f`, [A, B])).rows[0]!.f);
    expect(r).toBe(true);
  });
  it("no deja sondear a terceros", async () => {
    const r = await as(C, async (q) => (await q<{ f: boolean }>(`select public.are_friends($1, $2) as f`, [A, B])).rows[0]!.f);
    expect(r).toBe(false);
  });
  it("el servidor sí puede preguntar", async () => {
    const r = await as("service", async (q) => (await q<{ f: boolean }>(`select public.are_friends($1, $2) as f`, [A, B])).rows[0]!.f);
    expect(r).toBe(true);
  });
});

describe("mascotas y límites", () => {
  const pet = "insert into public.pets (id, owner, name, species, state) values ($1, $2, 'Mochi', 'bear', $3::jsonb)";
  it("una instantánea normal se guarda; una enorme no", async () => {
    expect(await as(A, (q) => fails(q(pet, ["p1", A, JSON.stringify({ level: 3 })])))).toBe(false);
    // Contenido poco comprimible: el límite mide el tamaño real guardado.
    const big = JSON.stringify({ blob: Array.from({ length: 30000 }, (_, i) => ((i * 2654435761) % 4294967296).toString(36)).join("") });
    expect(await as(A, (q) => fails(q(pet, ["p2", A, big])))).toBe(true);
  });
  it("no se crean mascotas a nombre de otro", async () => {
    expect(await as(C, (q) => fails(q(pet, ["p3", A, "{}"])))).toBe(true);
  });
  it("rate_hit solo lo puede llamar el servidor", async () => {
    expect(await as(A, (q) => fails(q(`select public.rate_hit($1, 'battle', now())`, [A])))).toBe(true);
    const hits = await as("service", async (q) => {
      await q(`select public.rate_hit($1, 'battle', date_trunc('minute', now()))`, [A]);
      return (await q<{ h: number }>(`select public.rate_hit($1, 'battle', date_trunc('minute', now())) as h`, [A])).rows[0]!.h;
    });
    expect(hits).toBe(2);
  });
  it("los fantasmas solo los escribe el servidor", async () => {
    expect(await as(A, (q) => fails(q(`insert into public.ghosts (owner, card) values ($1, '{}'::jsonb)`, [A])))).toBe(true);
  });
});
