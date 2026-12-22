import type { ReactNode } from "react";

const ink = "#2b2521";
const ART = {
  bowl: <g><path d="M6 22 Q6 34 22 34 Q38 34 38 22 Z" fill="none" stroke={ink} strokeWidth="2" /><ellipse cx="22" cy="22" rx="16" ry="4" fill="none" stroke={ink} strokeWidth="2" /><path d="M30 8 L36 18 M34 6 L40 16" stroke={ink} strokeWidth="2" strokeLinecap="round" /></g>,
  notes: <g><rect x="9" y="5" width="26" height="32" fill="none" stroke={ink} strokeWidth="2" /><path d="M14 14 h16 M14 20 h16 M14 26 h9" stroke={ink} strokeWidth="1.6" opacity="0.4" /></g>,
  hanger: <g><path d="M22 10 a4 4 0 1 1 4 4 v3 L40 30 H4 L18 17" fill="none" stroke={ink} strokeWidth="2" strokeLinejoin="round" /></g>,
  radio: <g><rect x="6" y="16" width="32" height="20" rx="3" fill="none" stroke={ink} strokeWidth="2" /><circle cx="16" cy="26" r="5" fill="none" stroke={ink} strokeWidth="2" /><path d="M30 16 L36 4" stroke={ink} strokeWidth="2" strokeLinecap="round" /><path d="M28 24 h6 M28 29 h4" stroke={ink} strokeWidth="1.6" opacity="0.5" /></g>,
  chip: <g><rect x="12" y="12" width="20" height="20" fill="none" stroke={ink} strokeWidth="2" />{[16, 22, 28].map((v) => <path key={v} d={`M${v} 6 v6 M${v} 32 v6 M6 ${v} h6 M32 ${v} h6`} stroke={ink} strokeWidth="1.6" />)}</g>,
  calendar: <g><rect x="7" y="10" width="30" height="26" fill="none" stroke={ink} strokeWidth="2" /><path d="M7 17 h30 M14 6 v8 M30 6 v8" stroke={ink} strokeWidth="2" /></g>,
};

/** Estado vacío: un objeto de la habitación a línea, una frase que dice qué falta y, si hay, el siguiente paso. */
export function Empty({ art, children, action }: { art: keyof typeof ART; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      <svg viewBox="0 0 44 42" width="44" height="42" aria-hidden>{ART[art]}</svg>
      <div className="empty-body"><p>{children}</p>{action}</div>
    </div>
  );
}
