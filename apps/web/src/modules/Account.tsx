import { useEffect, useState } from "react";
import { toGhost } from "@nko/core";
import { useStore } from "../store";
import { addFriend, ensureProfile, onlineEnabled, publishGhost, pullPet, pushPet, sendCode, session, signOut, verifyCode } from "../online";

/** Cuenta (opcional): sincroniza la mascota entre dispositivos y publica tu fantasma para tus amigos. */
export function Account() {
  const pet = useStore((s) => s.pet)!;
  const toast = useStore((s) => s.toast);
  const [stage, setStage] = useState<"loading" | "out" | "code" | "in">("loading");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [profile, setProfile] = useState<{ handle: string; friend_code: string } | null>(null);
  const [friend, setFriend] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!onlineEnabled) return;
    void session().then(async (s) => {
      if (!s) return setStage("out");
      setProfile(await ensureProfile(pet.name).catch(() => null));
      setStage("in");
    });
  }, []);

  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    setBusy(true);
    try { await fn(); if (ok) toast(ok, "ok"); } catch (e) { toast(e instanceof Error ? e.message : "error", "warn"); } finally { setBusy(false); }
  };

  if (!onlineEnabled) {
    return (
      <section className="card">
        <div className="card-head"><span className="card-title">Cuenta y sincronización</span><span className="tag">sin servidor configurado</span></div>
        <p className="muted small" style={{ margin: "8px 0 0" }}>Con un proyecto gratuito de Supabase (ver <span className="mono">docs/pm/ONLINE.md</span>) tu mascota viaja entre ordenador y móvil y puedes retar a tus amigos en el servidor. Mientras tanto, todo se guarda en este dispositivo.</p>
      </section>
    );
  }

  return (
    <section className="card">
      <div className="card-head"><span className="card-title">Cuenta</span><span className="tag">{stage === "in" ? `@${profile?.handle ?? "…"}` : "sin sesión"}</span></div>
      {stage === "out" && (
        <form className="row" style={{ marginTop: 10 }} onSubmit={(e) => { e.preventDefault(); void run(async () => { await sendCode(email); setStage("code"); }, "te hemos enviado un código"); }}>
          <input className="input" type="email" required autoComplete="email" placeholder="tu email" value={email} onChange={(e) => setEmail(e.target.value)} style={{ flex: 1 }} aria-label="email" />
          <button className="btn" disabled={busy}>enviar código</button>
        </form>
      )}
      {stage === "code" && (
        <form className="row" style={{ marginTop: 10 }} onSubmit={(e) => { e.preventDefault(); void run(async () => { await verifyCode(email, code); setProfile(await ensureProfile(pet.name)); setStage("in"); }, "sesión iniciada"); }}>
          <input className="input" inputMode="numeric" autoComplete="one-time-code" placeholder="código de 6 cifras" value={code} maxLength={6} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} aria-label="código" />
          <button className="btn primary" disabled={busy || code.length < 6}>entrar</button>
        </form>
      )}
      {stage === "in" && (
        <div style={{ display: "grid", gap: 10, marginTop: 10 }}>
          <div className="mono muted">tu código de amistad: <b style={{ color: "var(--ink)" }}>{profile?.friend_code}</b></div>
          <div className="row">
            <button className="btn sm" disabled={busy} onClick={() => run(() => pushPet(pet), "mascota subida")}>subir mascota</button>
            <button className="btn sm" disabled={busy} onClick={() => run(async () => {
              const r = await pullPet();
              if (!r) throw new Error("no hay mascota en la nube");
              if (typeof r.pet?.id !== "string" || !r.pet.care || !r.pet.build) throw new Error("datos de la nube no válidos");
              if (r.pet.id !== pet.id && !confirm(`Se sustituirá ${pet.name} por ${r.pet.name}. ¿Seguro?`)) return;
              useStore.setState({ pet: r.pet });
            }, "mascota descargada")}>llévatela aquí</button>
            <button className="btn sm" disabled={busy} onClick={() => run(() => publishGhost(toGhost(pet)), "fantasma publicado")}>publicar fantasma</button>
            <span className="spacer" />
            <button className="btn sm ghost" onClick={() => run(async () => { await signOut(); setStage("out"); })}>salir</button>
          </div>
          <form className="row" onSubmit={(e) => { e.preventDefault(); void run(() => addFriend(friend), "solicitud enviada"); setFriend(""); }}>
            <input className="input" placeholder="código de amistad" value={friend} maxLength={8} onChange={(e) => setFriend(e.target.value.toUpperCase())} aria-label="código de amistad" />
            <button className="btn sm" disabled={busy || friend.length < 8}>añadir amigo</button>
          </form>
        </div>
      )}
    </section>
  );
}
