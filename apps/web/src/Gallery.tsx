import { content } from "./content";
import { Pet } from "./components/Pet";
import { DEFAULT_LOOK } from "./look";

/** Página de control visual (#gallery, solo en desarrollo): todas las especies y pelajes. */
export function Gallery() {
  const amb = location.hash.includes("dark") ? "#f7f4ee" : "#ffffff";
  return (
    <div style={{ background: amb, minHeight: "100vh", padding: 16, display: "grid", gap: 8 }}>
      {content.species.map((sp) => (
        <div key={sp.id} style={{ display: "flex", gap: 8 }}>
          {sp.coats.map((c) => (
            <Pet key={c.id} species={sp.id} fur={c.fur} belly={c.belly} accent={c.accent} coatId={c.id} mood="happy" look={{ ...DEFAULT_LOOK, blush: false }} cyber={{}} size={180} still ambient={amb} />
          ))}
        </div>
      ))}
    </div>
  );
}
