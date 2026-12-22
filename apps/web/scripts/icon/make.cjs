/**
 * Icono de la app a partir del oso calcado: cabeza sobre la luz del farol.
 *   node scripts/icon/make.cjs   → public/icon-512.png, public/icon-192.png, ../desktop/assets/icon.png
 * El .ico de Windows: python scripts/icon/ico.py
 */
const { chromium } = require("playwright"); const fs = require("fs"), path = require("path");
const root = path.join(__dirname, "../.."), spr = JSON.parse(fs.readFileSync(path.join(root, "scripts/trace-pets/traced/bear-pardo.json"), "utf8"));
const paths = spr.layers.map((l, i) => `<path d="${l.d}" fill="${l.f}" fill-rule="evenodd"${i ? ` stroke="${l.f}" stroke-width="2.4"` : ""}/>`).join("");
const eyes = spr.eyes.map((e) => `<circle cx="${e.x - e.rx * 0.28}" cy="${e.y - e.ry * 0.34}" r="${e.rx * 0.32}" fill="#fffaf2"/><circle cx="${e.x + e.rx * 0.3}" cy="${e.y + e.ry * 0.3}" r="${e.rx * 0.14}" fill="#fffaf2" opacity=".8"/>`).join("");
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512"><defs><radialGradient id="g" cx=".5" cy=".34" r=".8"><stop offset="0" stop-color="#ffd9a0"/><stop offset=".45" stop-color="#d98f55"/><stop offset="1" stop-color="#7c3f2b"/></radialGradient><clipPath id="c"><rect width="512" height="512" rx="112"/></clipPath></defs><g clip-path="url(#c)"><rect width="512" height="512" fill="url(#g)"/><g transform="translate(${256 - spr.w * 0.26} 104) scale(.52)"><g>${paths}${eyes}</g></g></g></svg>`;
(async () => {
  const b = await chromium.launch(), p = await b.newPage();
  for (const [size, out] of [[512, path.join(root, "public/icon-512.png")], [192, path.join(root, "public/icon-192.png")], [512, path.join(root, "../desktop/assets/icon.png")]]) {
    await p.setViewportSize({ width: size, height: size }); await p.setContent(`<style>*{margin:0}svg{width:${size}px;height:${size}px;display:block}</style>${svg}`); fs.mkdirSync(path.dirname(out), { recursive: true }); await p.screenshot({ path: out, omitBackground: true });
  }
  await b.close();
})();
