// Solo orígenes propios de NKo (web, Electron, Capacitor). Ajusta ALLOWED_ORIGINS en los secretos del proyecto.
const allowed = (Deno.env.get("ALLOWED_ORIGINS") ?? "http://localhost:5173,app://nko,https://localhost,capacitor://localhost").split(",");

export function cors(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") ?? "";
  return {
    "Access-Control-Allow-Origin": allowed.includes(origin) ? origin : allowed[0]!,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
  };
}
