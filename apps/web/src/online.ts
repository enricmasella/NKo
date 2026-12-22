import type { SupabaseClient } from "@supabase/supabase-js";
import type { GhostCard, PetState } from "@nko/core";

/**
 * Capa online opcional (Supabase). Si no hay variables de entorno, la app funciona 100 % local.
 * El SDK se carga bajo demanda para no engordar el arranque.
 */
const URL_ = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
export const onlineEnabled = !!(URL_ && KEY && /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(URL_));

let client: Promise<SupabaseClient> | null = null;
export function sb(): Promise<SupabaseClient> {
  if (!onlineEnabled) return Promise.reject(new Error("offline"));
  client ??= import("@supabase/supabase-js").then(({ createClient }) => createClient(URL_!, KEY!, { auth: { persistSession: true, autoRefreshToken: true, flowType: "pkce" } }));
  return client;
}

export async function sendCode(email: string) {
  const c = await sb();
  const { error } = await c.auth.signInWithOtp({ email: email.trim().toLowerCase(), options: { shouldCreateUser: true } });
  if (error) throw error;
}

export async function verifyCode(email: string, token: string) {
  const c = await sb();
  const { error } = await c.auth.verifyOtp({ email: email.trim().toLowerCase(), token: token.trim(), type: "email" });
  if (error) throw error;
}

export async function session() {
  if (!onlineEnabled) return null;
  const c = await sb();
  return (await c.auth.getSession()).data.session;
}

export async function signOut() {
  await (await sb()).auth.signOut();
}

export async function ensureProfile(handle: string) {
  const c = await sb();
  const user = (await c.auth.getUser()).data.user;
  if (!user) throw new Error("auth");
  const { data } = await c.from("profiles").select("handle, friend_code").eq("id", user.id).maybeSingle();
  if (data) return data as { handle: string; friend_code: string };
  const clean = handle.toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 20).padEnd(3, "0");
  const { data: created, error } = await c.from("profiles").insert({ id: user.id, handle: clean }).select("handle, friend_code").single();
  if (error) throw error;
  return created as { handle: string; friend_code: string };
}

/** Sube la instantánea de la mascota (last-writer-wins por updated_at). */
export async function pushPet(pet: PetState) {
  const c = await sb();
  const user = (await c.auth.getUser()).data.user;
  if (!user) return;
  await c.from("pets").upsert({ id: pet.id, owner: user.id, name: pet.name, species: pet.species, state: pet, updated_at: new Date().toISOString() });
}

/** Baja la mascota más reciente de la cuenta (para "llévatela" al móvil). */
export async function pullPet(): Promise<{ pet: PetState; updatedAt: string } | null> {
  const c = await sb();
  const { data } = await c.from("pets").select("state, updated_at").order("updated_at", { ascending: false }).limit(1).maybeSingle();
  return data ? { pet: data.state as PetState, updatedAt: data.updated_at as string } : null;
}

export async function publishGhost(card: GhostCard) {
  const c = await sb();
  const { error } = await c.functions.invoke("battle", { body: { op: "publish", card } });
  if (error) throw error;
}

export async function fightFriend(defender: string) {
  const c = await sb();
  const { data, error } = await c.functions.invoke("battle", { body: { op: "fight", defender } });
  if (error) throw error;
  return data as { winner: 0 | 1; rounds: number; rating: number; log: { text: string; actor: 0 | 1 }[] };
}

export async function addFriend(code: string) {
  const c = await sb();
  const user = (await c.auth.getUser()).data.user;
  if (!user) throw new Error("auth");
  const { data: target } = await c.rpc("find_by_friend_code", { code: code.trim().toUpperCase().slice(0, 8) });
  if (!target) throw new Error("código no encontrado");
  const { error } = await c.from("friendships").insert({ a: user.id, b: target });
  if (error) throw error;
}
