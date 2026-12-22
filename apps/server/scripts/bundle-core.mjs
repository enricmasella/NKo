// Empaqueta @nko/core + contenido en un único ESM para las Edge Functions (Deno).
// Así el servidor valida con EXACTAMENTE la misma lógica que el cliente.
import { build } from "esbuild";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
const here = dirname(fileURLToPath(import.meta.url));
await build({
  stdin: {
    contents: `export * from "@nko/core"; export { rawContent } from "@nko/content";`,
    resolveDir: join(here, ".."),
    loader: "ts",
  },
  bundle: true,
  format: "esm",
  platform: "neutral",
  target: "es2022",
  outfile: join(here, "../supabase/functions/_shared/nko.js"),
  nodePaths: [join(here, "../../../node_modules")],
  alias: { "@nko/core": join(here, "../../../packages/core/src/index.ts"), "@nko/content": join(here, "../../../packages/content/index.ts") },
  mainFields: ["module", "main"],
  legalComments: "none",
  minify: true,
});
console.log("core empaquetado en supabase/functions/_shared/nko.js");
