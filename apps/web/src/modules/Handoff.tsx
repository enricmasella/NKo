import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { useStore } from "../store";
import { decodeHandoff, encodeHandoff, handoffRisks, type Decoded } from "../save";
import { QrScanner, webScanSupported } from "../components/QrScanner";
import { scanQRNative } from "../native";
import { isNative } from "../native";

const USED = "nko:handoff-used";
const usedIds = (): string[] => { try { const v = JSON.parse(localStorage.getItem(USED) ?? "[]"); return Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(-50) : []; } catch { return []; } };

/** Lo que viaja con la mascota (sin el historial de eventos, que es largo). */
function pack() {
  const s = useStore.getState();
  return {
    pet: s.pet, look: s.look, tasks: s.tasks, habits: s.habits, notes: s.notes, reminders: s.reminders,
    focusSettings: s.focusSettings, wellbeing: s.wellbeing, sessions: s.sessions.slice(-300), rivals: s.rivals,
  };
}
const here = (): "mobile" | "desktop" => (isNative() ? "mobile" : "desktop");
/** Un QR legible por la cámara del móvil aguanta unos 2.900 caracteres en nivel L. */
const QR_MAX = 2800;

export function Handoff() {
  const pet = useStore((s) => s.pet)!;
  const dispatch = useStore((s) => s.dispatch);
  const toast = useStore((s) => s.toast);
  const [code, setCode] = useState<string | null>(null);
  const [incoming, setIncoming] = useState("");
  const [scanning, setScanning] = useState(false);
  const [pending, setPending] = useState<{ d: Decoded; warn: string[] } | null>(null);
  const gone = pet.location !== here() && pet.location !== "battle" && pet.location !== "visiting";

  const send = async () => {
    try { setCode(await encodeHandoff(pack())); } catch { toast("este navegador no puede comprimir el paquete", "warn"); }
  };
  const apply = async (d: Decoded) => {
    const cur = JSON.parse(localStorage.getItem("nko:v1") ?? "{}") as { state?: Record<string, unknown>; version?: number };
    localStorage.setItem("nko:v1:backup", JSON.stringify(cur));
    localStorage.setItem("nko:v1", JSON.stringify({ ...cur, state: { ...(cur.state ?? {}), ...d.state } }));
    if (d.meta) localStorage.setItem(USED, JSON.stringify([...usedIds(), d.meta.id].slice(-50)));
    await useStore.persist.rehydrate();
    useStore.getState().dispatch({ type: "move", location: here() });
    setIncoming(""); setPending(null);
    useStore.getState().say("¡Ya estoy aquí! ¿Me echabas de menos?", 5000);
    toast("mascota recibida", "ok");
  };
  const receive = async (code = incoming) => {
    const d = await decodeHandoff(code);
    if (!d) return toast("ese código no es un paquete de NKo", "warn");
    const r = handoffRisks(d, pet ? { id: pet.id, level: pet.level, xp: pet.xp } : null, usedIds());
    const warn = [
      r.reused && "Este paquete ya se recibió aquí antes.",
      r.older && "La mascota de este aparato tiene progreso más nuevo que la del paquete: lo perderías.",
      r.stale && "El paquete es de hace más de un día o tiene una fecha rara.",
    ].filter(Boolean) as string[];
    if (warn.length) setPending({ d, warn }); else await apply(d);
  };
  const scan = async () => {
    const v = await scanQRNative();
    if (v === undefined) { if (webScanSupported()) setScanning(true); else toast("este aparato no puede leer QR: pega el código", "warn"); return; }
    if (v) await receive(v); else toast("no se leyó ningún QR", "warn");
  };

  return (
    <section>
      <div className="card-head"><h2 className="h2">Llévatela</h2><span className="tag">sin servidor, de aparato a aparato</span></div>
      <p className="small muted" style={{ marginTop: 4 }}>
        Genera un paquete en este aparato y ábrelo en el otro con «recibir». Viajan la mascota, su ropa, tareas, apuntes, agenda y hábitos. Aquí se queda una copia de seguridad.
      </p>
      {gone && <p className="small" style={{ color: "var(--seal)" }}>{pet.name} está ahora en tu {pet.location === "mobile" ? "móvil" : "ordenador"}. Cuando vuelva, pega aquí su paquete.</p>}
      <div className="row" style={{ marginTop: 10 }}>
        <button className="btn primary" onClick={send}>preparar paquete</button>
        {code && !gone && <button className="btn ghost" onClick={() => { dispatch({ type: "move", location: here() === "desktop" ? "mobile" : "desktop" }); toast(`${pet.name} se va contigo`, "ok"); }}>se va al otro aparato</button>}
      </div>
      {code && (
        <div className="handoff">
          {code.length <= QR_MAX
            ? <QRCodeSVG value={code} size={176} level="L" marginSize={2} bgColor="#fffdf8" fgColor="#2b2521" title="paquete de la mascota" />
            : <p className="small muted" style={{ maxWidth: 176 }}>El paquete es grande para un QR (muchos apuntes). Cópialo y pégalo en el otro aparato.</p>}
          <div style={{ display: "grid", gap: 8, minWidth: 0, flex: 1 }}>
            <code className="mono handoff-code">{code.slice(0, 140)}…</code>
            <span className="mono small muted">{(code.length / 1024).toFixed(1)} KB</span>
            <button className="btn sm" onClick={() => navigator.clipboard?.writeText(code).then(() => toast("copiado", "ok"))}>copiar código</button>
          </div>
        </div>
      )}
      {scanning && <QrScanner onCode={(v) => { setScanning(false); void receive(v); }} onClose={() => setScanning(false)} />}
      {pending && (
        <div className="handoff-warn" role="alertdialog" aria-label="aviso antes de recibir">
          {pending.warn.map((w) => <p key={w} className="small">{w}</p>)}
          <div className="row"><button className="btn sm" onClick={() => void apply(pending.d)}>recibir igualmente</button><button className="btn sm ghost" onClick={() => setPending(null)}>cancelar</button></div>
        </div>
      )}
      <form className="row" style={{ marginTop: 12 }} onSubmit={(e) => { e.preventDefault(); void receive(); }}>
        <input className="input" style={{ flex: 1 }} placeholder="pega aquí un paquete NKOGO1.…" value={incoming} onChange={(e) => setIncoming(e.target.value)} aria-label="paquete recibido" />
        <button className="btn" type="submit" disabled={!incoming.trim()}>recibir</button>
        <button className="btn ghost" type="button" onClick={() => void scan()}>leer QR</button>
      </form>
    </section>
  );
}
