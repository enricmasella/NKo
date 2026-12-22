const fs=require('fs');const OUT=require('path').resolve(__dirname,'../../../../')+'/'+'apps/web/src/pets/';
const sp=require(require('path').resolve(__dirname,'../../../../')+'/'+'packages/content/data/species.json').find(s=>s.id==='otter');
const base=JSON.parse(fs.readFileSync(OUT+'otter-marron.json'));
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));const hex=c=>'#'+c.map(v=>Math.round(Math.max(0,Math.min(255,v))).toString(16).padStart(2,'0')).join('');
const L=c=>0.2126*c[0]+0.7152*c[1]+0.0722*c[2];
const sat=c=>Math.max(...c)-Math.min(...c);
const B={fur:rgb(sp.coats[0].fur),belly:rgb(sp.coats[0].belly)};
console.log(base.layers.map(l=>l.f).join(' '));
for(const coat of sp.coats.slice(1)){
  const F=rgb(coat.fur),Be=rgb(coat.belly);
  const map=f=>{const c=rgb(f);if(sat(c)<22)return f; // grises (piedra), negros, blancos
    // ¿familia pelaje o barriga? por luminosidad relativa
    const tF=L(c)/L(B.fur),tB=L(c)/L(B.belly);const useBelly=Math.abs(Math.log(tB))<Math.abs(Math.log(tF));
    const t=useBelly?tB:tF,ref=useBelly?Be:F;return hex(ref.map(v=>v*t));};
  const d={...base,line:map(base.line),layers:base.layers.map(l=>({...l,f:map(l.f)})),eyes:base.eyes.map(e=>({...e,lid:map(e.lid)}))};
  fs.writeFileSync(OUT+`otter-${coat.id}.json`,JSON.stringify(d));}
