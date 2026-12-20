// Copia el build de apps/web dentro de la app de escritorio.
import { cpSync, existsSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, "../../web/dist");
const dst = join(here, "../web");
if (!existsSync(src)) { console.error("Falta apps/web/dist: ejecuta pnpm --filter @nko/web build"); process.exit(1); }
rmSync(dst, { recursive: true, force: true });
cpSync(src, dst, { recursive: true });
console.log("web copiada a apps/desktop/web");
