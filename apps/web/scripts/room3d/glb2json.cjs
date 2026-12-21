// GLB -> glTF JSON con todo dentro (para alojamientos que no sirven .glb). Uso: node glb2json.cjs in.glb out.json
const fs = require("fs");
const b = fs.readFileSync(process.argv[2]);
const jl = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + jl).toString("utf8"));
const bo = 20 + jl, bl = b.readUInt32LE(bo), bin = b.subarray(bo + 8, bo + 8 + bl);
j.buffers = [{ byteLength: bl, uri: "data:application/octet-stream;base64," + bin.toString("base64") }];
fs.writeFileSync(process.argv[3], JSON.stringify(j));
