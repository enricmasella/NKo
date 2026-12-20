import { useState } from "react";
import { decodeGhost, encodeGhost, parseGhost, toGhost } from "@nko/core";
import { useStore } from "../store";
import { content } from "../content";

export function Net() {
  const pet = useStore((s) => s.pet)!;
  const rivals = useStore((s) => s.rivals);
  const addRival = useStore((s) => s.addRival);
  const removeRival = useStore((s) => s.removeRival);
  const startBattle = useStore((s) => s.startBattle);
  const toast = useStore((s) => s.toast);
  const resetAll = useStore((s) => s.resetAll);
  const [code, setCode] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);
  const mine = encodeGhost(toGhost(pet));

  const importCode = () => {
    const r = parseGhost(decodeGhost(code), content);
    if (!r.ok) return toast(`código no válido: ${r.error}`, "warn");
    addRival(r.card);
    setCode("");
    toast(`${r.card.name} añadida a tus rivales`, "ok");
  };

  const fight = (name: string) => {
    const card = rivals.find((r) => r.name === name);
    const r = card && parseGhost(card, content);
    if (!r || !r.ok) return toast("ese rival ya no es válido", "warn");
    startBattle("sparring", null, r.fighter);
  };

  const exportSave = () => {
    const data = localStorage.getItem("nko:v1") ?? "{}";
    const blob = new Blob([data], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `nko-${pet.name.replace(/[^a-z0-9]/gi, "_")}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const importSave = async (file: File) => {
    if (file.size > 2_000_000) return toast("archivo demasiado grande", "warn");
    try {
      const parsed = JSON.parse(await file.text());
      if (!parsed?.state?.pet?.id) throw new Error("sin mascota");
      localStorage.setItem("nko:v1", JSON.stringify(parsed));
      await useStore.persist.rehydrate();
      toast("partida importada", "ok");
    } catch {
      toast("no es una partida de NKo", "warn");
    }
  };

  return (
    <div className="module-enter">
      <header>
        <span className="tag">módulo 08 · red</span>
        <h1 className="h1">Amigos y copias.</h1>
        <p className="lede">Comparte tu código de fantasma: tus amigos pueden retar a tu build aunque estés desconectada. Las cuentas y la sincronización móvil ↔ PC van por el servidor gratuito.</p>
      </header>

      <section className="card">
        <div className="card-head"><span className="card-title">Tu código de fantasma</span><button className="btn sm" onClick={() => navigator.clipboard?.writeText(mine).then(() => toast("copiado", "ok"))}>copiar</button></div>
        <code className="mono" style={{ display: "block", marginTop: 10, wordBreak: "break-all", color: "var(--ink-2)", maxHeight: 72, overflow: "hidden" }}>{mine}</code>
      </section>

      <section>
        <h2 className="h2">Rivales</h2>
        <form className="row" onSubmit={(e) => { e.preventDefault(); importCode(); }}>
          <input className="input" style={{ flex: 1 }} placeholder="pega aquí el código NKO1.… de un amigo" value={code} onChange={(e) => setCode(e.target.value)} maxLength={8000} aria-label="código de rival" />
          <button className="btn" type="submit" disabled={!code.trim()}>añadir</button>
        </form>
        <div className="grid2" style={{ marginTop: 12 }}>
          {rivals.map((r) => (
            <div key={r.name} className="card hover">
              <div className="card-head"><span className="card-title">{r.name}</span><span className="chip">nv {r.level}</span></div>
              <div className="muted small">{content.species.find((s) => s.id === r.species)?.name} · {Object.values(r.implants).flat().length} implantes · {r.deck.length} hacks</div>
              <div className="row" style={{ marginTop: 10 }}><button className="btn sm primary" onClick={() => fight(r.name)}>retar</button><button className="btn sm ghost" onClick={() => removeRival(r.name)}>quitar</button></div>
            </div>
          ))}
        </div>
        {rivals.length === 0 && <p className="muted small">Sin rivales aún.</p>}
      </section>

      <section className="card">
        <div className="card-head"><span className="card-title">Cuenta y sincronización</span><span className="tag">pendiente de servidor</span></div>
        <p className="muted small" style={{ margin: "8px 0 0" }}>Con una cuenta (gratis) tu mascota viaja entre el ordenador y el móvil, puedes visitar a otras mascotas y jugar duelos en directo. Mientras tanto, todo se guarda en este dispositivo.</p>
      </section>

      <section className="card">
        <span className="card-title">Copia de seguridad</span>
        <div className="row" style={{ marginTop: 10 }}>
          <button className="btn sm" onClick={exportSave}>exportar partida</button>
          <label className="btn sm">importar partida<input type="file" accept="application/json" hidden onChange={(e) => e.target.files?.[0] && importSave(e.target.files[0])} /></label>
          <span className="spacer" />
          {!confirmReset ? <button className="btn sm ghost" onClick={() => setConfirmReset(true)}>borrar todo</button>
            : <><span className="small" style={{ color: "var(--bad)" }}>¿seguro? no se puede deshacer</span><button className="btn sm" onClick={() => { resetAll(); setConfirmReset(false); }}>sí, borrar</button><button className="btn sm ghost" onClick={() => setConfirmReset(false)}>no</button></>}
        </div>
        <p className="mono muted" style={{ marginTop: 10 }}>dispositivo {useStore.getState().deviceId.slice(0, 12)} · {useStore.getState().events.length} eventos</p>
      </section>
    </div>
  );
}
