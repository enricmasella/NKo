const fs=require('fs'),path=require('path');const {tracePet,UP}=require('./trace.cjs');const comps=require('./find.cjs');
const REF=require('path').resolve(__dirname,'../../../../')+'/'+'docs/art/ref/';const OUT=require('path').resolve(__dirname,'../../../../')+'/'+'apps/web/src/pets/';
fs.mkdirSync(OUT,{recursive:true});
const species=require(require('path').resolve(__dirname,'../../../../')+'/'+'packages/content/data/species.json');
const sheets={bear:'11-oso-colores',hamster:'12-hamster-colores',monkey:'14-mono-colores',axolotl:'15-ajolote-colores',otter:'03-nutria'};
const lum=([r,g,b])=>0.2126*r+0.7152*g+0.0722*b;
const hex=c=>'#'+c.map(v=>Math.round(Math.max(0,Math.min(255,v))).toString(16).padStart(2,'0')).join('');
function analyse(r){const {W,H,assign,cents,darkest}=r;
  // silueta y cuello
  const rows=[];let top=H,bot=0;for(let y=0;y<H;y++){let a=W,b=-1;for(let x=0;x<W;x++)if(assign[y*W+x]>=0){if(x<a)a=x;b=x}rows.push(b>=a?b-a:0);if(b>=a){if(y<top)top=y;bot=y}}
  const hh=bot-top;let neck=top+hh*0.45,mw=1e9;for(let y=Math.round(top+hh*0.32);y<top+hh*0.62;y++)if(rows[y]<mw){mw=rows[y];neck=y}
  // ojos: componentes muy oscuros en la cabeza
  const dark=new Uint8Array(W*H);for(let i=0;i<W*H;i++){if(assign[i]<0)continue;const y=(i/W)|0;if(y>neck||y<top+hh*0.12)continue;if(lum(cents[assign[i]])<(lum(cents[darkest])>=60?lum(cents[darkest])+20:Math.min(75,lum(cents[darkest])+20)))dark[i]=1}
  // quitar el contorno: solo píxeles con fondo-interior alrededor (no tocan el borde exterior): usamos que el contorno conecta con el borde de la silueta
  const seen=new Uint8Array(W*H),cs=[];
  for(let i=0;i<W*H;i++){if(!dark[i]||seen[i])continue;const q=[i];seen[i]=1;let n=0,sx=0,sy=0,x0=W,x1=0,y0=H,y1=0,touch=false;
    while(q.length){const k=q.pop(),x=k%W,y=(k/W)|0;n++;sx+=x;sy+=y;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;
      for(const j of [k-1,k+1,k-W,k+W]){if(j<0||j>=W*H)continue;if(assign[j]<0)touch=true;if(dark[j]&&!seen[j]){seen[j]=1;q.push(j)}}}
    if(!touch&&n>UP*UP*6)cs.push({n,x:sx/n,y:sy/n,rx:(x1-x0)/2,ry:(y1-y0)/2})}
  const cx=W/2;let best=null,bs=1e18;
  for(let a=0;a<cs.length;a++)for(let b=a+1;b<cs.length;b++){const A=cs[a],B=cs[b];if(Math.abs(A.y-B.y)>UP*4)continue;const sym=Math.abs((A.x+B.x)/2-cx);const sz=Math.abs(A.n-B.n)/Math.max(A.n,B.n);if(Math.abs(A.x-B.x)<UP*8)continue;
    const asp=Math.max(A.rx/A.ry,B.rx/B.ry);if(asp>1.6)continue;const sc=sym+sz*200+Math.abs(A.y-(top+hh*0.3))*0.3;if(sc<bs){bs=sc;best=[A,B]}}
  let eyes=[];if(best){eyes=best.sort((a,b)=>a.x-b.x).map(e=>{
      // color del párpado: el más común en un anillo alrededor
      const cnt={};const R=Math.max(e.rx,e.ry)+UP*2.5;for(let t=0;t<48;t++){const x=Math.round(e.x+Math.cos(t/48*6.283)*R),y=Math.round(e.y+Math.sin(t/48*6.283)*R*1.1);const j=assign[y*W+x];if(j>=0&&j!==darkest)cnt[j]=(cnt[j]||0)+1}
      const lid=Object.entries(cnt).sort((a,b)=>b[1]-a[1])[0];return {x:Math.round(e.x),y:Math.round(e.y),rx:Math.round(e.rx+UP*0.8),ry:Math.round(e.ry+UP*0.8),lid:lid?hex(cents[+lid[0]]):hex(cents[darkest])}})}
  return {top,bot,neck:Math.round(neck),eyes,line:hex(cents[darkest])};
}
(async()=>{const only=process.argv[2];
for(const sp of species){if(only&&sp.id!==only)continue;const file=REF+sheets[sp.id]+'.png';let boxes=(await comps(file));
  if(sp.id==='otter')boxes=[boxes.filter(b=>b.y0<150).sort((a,b)=>a.x0-b.x0)[0]];else boxes=boxes.sort((a,b)=>a.x0-b.x0);
  for(let i=0;i<sp.coats.length;i++){const coat=sp.coats[i];if(sp.id==='otter'&&i>0)continue;
    const r=await tracePet(file,boxes[i],8);const a=analyse(r);
    const data={w:r.W,h:r.H,...a,layers:r.layers.map(l=>({f:l.fill,d:l.d.replace(/, /g,' ').replace(/ ?([MCLZ]) ?/g,'$1')}))};
    fs.writeFileSync(OUT+`${sp.id}-${coat.id}.json`,JSON.stringify(data));
    console.log(sp.id,coat.id,'layers',data.layers.length,'eyes',a.eyes.length,'neck',a.neck,'/',r.H,Math.round(JSON.stringify(data).length/1024)+'KB');}}})();
