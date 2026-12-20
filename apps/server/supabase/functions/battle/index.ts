// Edge Function "battle": publica fantasmas y resuelve duelos PvP en el servidor.
// El cliente nunca decide el resultado: el servidor valida las builds y simula con la semilla que él elige.
import { createClient } from "@supabase/supabase-js";
import { ContentBundle, parseGhost, simulateBattle, rawContent } from "../_shared/nko.js";
import { cors } from "../_shared/cors.ts";

const content = ContentBundle.parse(rawContent);
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const json = (req: Request, body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(req), "content-type": "application/json" } });

async function rateLimit(owner: string, bucket: string, max: number): Promise<boolean> {
  const window = new Date(Math.floor(Date.now() / 3_600_000) * 3_600_000).toISOString();
  const { data } = await admin.from("rate_limits").select("hits").eq("owner", owner).eq("bucket", bucket).eq("window_start", window).maybeSingle();
  const hits = (data?.hits ?? 0) + 1;
  if (hits > max) return false;
  await admin.from("rate_limits").upsert({ owner, bucket, window_start: window, hits });
  return true;
}

const elo = (ra: number, rb: number, scoreA: number, k = 24) => Math.round(k * (scoreA - 1 / (1 + 10 ** ((rb - ra) / 400))));

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  if (req.method !== "POST") return json(req, { error: "method" }, 405);
  if (Number(req.headers.get("content-length") ?? 0) > 16_384) return json(req, { error: "too-large" }, 413);

  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: auth } = await admin.auth.getUser(token);
  const user = auth?.user;
  if (!user) return json(req, { error: "auth" }, 401);

  let body: { op?: string; card?: unknown; defender?: string };
  try { body = await req.json(); } catch { return json(req, { error: "json" }, 400); }

  if (body.op === "publish") {
    if (!(await rateLimit(user.id, "publish", 60))) return json(req, { error: "rate" }, 429);
    const g = parseGhost(body.card, content);
    if (!g.ok) return json(req, { error: g.error }, 422);
    const { error } = await admin.from("ghosts").upsert({ owner: user.id, card: g.card, updated_at: new Date().toISOString() });
    return error ? json(req, { error: "db" }, 500) : json(req, { ok: true });
  }

  if (body.op === "fight") {
    if (typeof body.defender !== "string" || !UUID.test(body.defender) || body.defender === user.id) return json(req, { error: "defender" }, 400);
    if (!(await rateLimit(user.id, "fight", 30))) return json(req, { error: "rate" }, 429);
    const { data: friends } = await admin.rpc("are_friends", { x: user.id, y: body.defender });
    if (!friends) return json(req, { error: "not-friends" }, 403);
    const { data: rows } = await admin.from("ghosts").select("owner, card, rating").in("owner", [user.id, body.defender]);
    const mine = rows?.find((r) => r.owner === user.id), theirs = rows?.find((r) => r.owner === body.defender);
    if (!mine || !theirs) return json(req, { error: "no-ghost" }, 404);
    const a = parseGhost(mine.card, content), b = parseGhost(theirs.card, content);
    if (!a.ok || !b.ok) return json(req, { error: "invalid-ghost" }, 422);
    const seed = crypto.getRandomValues(new Uint32Array(1))[0]!;
    const result = simulateBattle(a.fighter, b.fighter, seed, content);
    const winner = result.winner ?? 1;
    const delta = elo(mine.rating, theirs.rating, winner === 0 ? 1 : 0);
    await admin.from("battles").insert({ attacker: user.id, defender: body.defender, seed, winner, rounds: result.round });
    await admin.from("ghosts").update({ rating: mine.rating + delta }).eq("owner", user.id);
    await admin.from("ghosts").update({ rating: theirs.rating - delta }).eq("owner", body.defender);
    return json(req, { seed, winner, rounds: result.round, log: result.log.slice(-80), rating: mine.rating + delta });
  }

  return json(req, { error: "op" }, 400);
});
