// GLB en base64 dentro de un JSON (para alojamientos que no sirven .glb). Uso: node glb2json.cjs in.glb out.json
const fs = require("fs");
fs.writeFileSync(process.argv[3], JSON.stringify({ format: "glb-base64", glb: fs.readFileSync(process.argv[2]).toString("base64") }));
