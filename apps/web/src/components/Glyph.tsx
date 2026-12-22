import type { ReactNode } from "react";
import type { Module } from "../store";

/** El objeto de la habitación que abre cada módulo, en pequeño, para la cabecera del panel. */
export function Glyph({ m }: { m: Module }) {
  const ink = "var(--glyph-ink, #2b2521)", wood = "#b8916a", woodD = "#8a6649", seal = "#c8553d", paper = "#f8f2e6";
  const g: Record<Module, ReactNode> = {
    care: <g><path d="M8 26 Q8 38 22 38 Q36 38 36 26 Z" fill={seal} stroke={ink} strokeWidth="2" /><ellipse cx="22" cy="26" rx="14" ry="4" fill="#f3ead8" stroke={ink} strokeWidth="2" /><path className="g-steam" d="M17 18 q3 -4 0 -8 M25 18 q3 -4 0 -8" stroke={woodD} strokeWidth="2" fill="none" strokeLinecap="round" /></g>,
    focus: <g><path d="M22 2 V8" stroke={ink} strokeWidth="2" /><rect x="16" y="8" width="12" height="4" rx="1.5" fill={ink} /><ellipse className="g-glow" cx="22" cy="24" rx="12" ry="12" fill="#f7dca0" stroke={woodD} strokeWidth="2" /><path d="M11 20 Q22 23 33 20 M11 28 Q22 31 33 28" stroke={woodD} strokeWidth="1.4" fill="none" /><rect x="17" y="35" width="10" height="4" rx="1.5" fill={ink} /></g>,
    deck: <g><rect x="6" y="8" width="32" height="26" rx="4" fill="#d9d1c2" stroke={ink} strokeWidth="2" /><rect x="10" y="12" width="22" height="18" rx="2" fill="#2f3a34" /><path className="g-cursor" d="M13 18 h6 M13 23 h10" stroke="#9fd9c3" strokeWidth="2" /><path d="M10 38 H34" stroke={wood} strokeWidth="4" /></g>,
    battle: <g><path d="M22 2 V8" stroke={ink} strokeWidth="2" /><path d="M13 10 Q11 24 14 38 Q22 42 30 38 Q33 24 31 10 Z" fill="#cdbb98" stroke={ink} strokeWidth="2" /><path d="M12 20 Q22 23 32 20 M12 31 Q22 34 32 31" stroke={woodD} strokeWidth="2" fill="none" /></g>,
    story: <g><rect x="5" y="5" width="34" height="34" fill={woodD} /><rect x="8" y="8" width="28" height="28" fill="#f2d8a6" /><path d="M8 36 V27 H14 V22 H20 V29 H26 V18 H28 V29 H36 V36 Z" fill={ink} opacity="0.18" /><path d="M17 8 V36 M27 8 V36 M8 17 H36 M8 27 H36" stroke={wood} strokeWidth="2" /></g>,
    shop: <g><path d="M6 40 V22 H22 V6 H38 V40 Z" fill={wood} stroke={woodD} strokeWidth="2" strokeLinejoin="round" /><rect className="g-drawer" x="24" y="9" width="11" height="9" fill="#d4b48f" stroke={woodD} strokeWidth="1.5" /><rect x="24" y="21" width="11" height="8" fill="#d4b48f" stroke={woodD} strokeWidth="1.5" /><rect x="9" y="25" width="11" height="12" fill="#d4b48f" stroke={woodD} strokeWidth="1.5" /></g>,
    style: <g><ellipse cx="22" cy="17" rx="11" ry="14" fill={wood} /><ellipse cx="22" cy="17" rx="8" ry="11" fill="#e9eef0" /><path className="g-glint" d="M17 11 L24 7" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" /><path d="M22 31 V40 M14 40 H30" stroke={woodD} strokeWidth="3" strokeLinecap="round" /></g>,
    net: <g><rect x="6" y="20" width="32" height="20" rx="3" fill="#cbbfa9" stroke={ink} strokeWidth="2" /><circle cx="16" cy="30" r="5" fill="none" stroke={ink} strokeWidth="2" /><path className="g-antenna" d="M30 20 L36 4" stroke={ink} strokeWidth="2" strokeLinecap="round" /><circle cx="36" cy="4" r="2.5" fill={seal} /><rect x="25" y="25" width="8" height="4" fill="#2f3a34" /></g>,
  };
  return <svg className="glyph" viewBox="0 0 44 44" width="44" height="44" aria-hidden style={{ ["--paper" as string]: paper }}>{g[m]}</svg>;
}
