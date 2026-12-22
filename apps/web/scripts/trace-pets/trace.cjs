const sharp=require('sharp'),potrace=require('potrace'),fs=require('fs');
const REF=require('path').resolve(__dirname,'../../../../')+'/'+'docs/art/ref/';
const UP=6;
const lum=([r,g,b])=>0.2126*r+0.7152*g+0.0722*b;
const hex=c=>'#'+c.map(v=>Math.round(Math.max(0,Math.min(255,v))).toString(16).padStart(2,'0')).join('');
function traceMask(mask,W,H){return new Promise((res,rej)=>{
  const buf=Buffer.alloc(W*H);for(let i=0;i<W*H;i++)buf[i]=mask[i]?0:255;
  sharp(buf,{raw:{width:W,height:H,channels:1}}).toColourspace('b-w').png().toBuffer().then(png=>{
    potrace.trace(png,{turdSize:60,optTolerance:0.4,alphaMax:1.15,threshold:128},(e,svg)=>{if(e)return rej(e);
      const m=svg.match(/ d="([^"]+)"/);res(m?m[1].replace(/(\d+\.\d+)/g,v=>String(Math.round(+v))):'');});});});}
async function load(file){const {data,info}=await sharp(file).removeAlpha().raw().toBuffer({resolveWithObject:true});return {data,W:info.width,H:info.height};}
function component(img,box){ // flood bg from top middle, then component containing box center
  const {data,W,H}=img,bg=new Uint8Array(W*H),isBg=i=>data[i*3]>238&&data[i*3+1]>238&&data[i*3+2]>238;
  const st=[Math.floor(W/2)+8*W];bg[st[0]]=1;
  while(st.length){const i=st.pop(),x=i%W,y=(i/W)|0;for(const j of [x>0?i-1:-1,x<W-1?i+1:-1,y>0?i-W:-1,y<H-1?i+W:-1])if(j>=0&&!bg[j]&&isBg(j)){bg[j]=1;st.push(j)}}
  // pick start: first non-bg pixel on the middle row of the box
  const yc=((box.y0+box.y1)*0.42)|0,xc=((box.x0+box.x1)/2)|0;let s=-1;for(let d=0;d<80&&s<0;d++)for(const x of [xc-d,xc+d]){const i=yc*W+x;if(!bg[i]){s=i;break}}
  const comp=new Uint8Array(W*H),q=[s];comp[s]=1;
  while(q.length){const k=q.pop(),x=k%W,y=(k/W)|0;for(const j of [x>0?k-1:-1,x<W-1?k+1:-1,y>0?k-W:-1,y<H-1?k+W:-1])if(j>=0&&!bg[j]&&!comp[j]){comp[j]=1;q.push(j)}}
  // fill holes (enclosed bg like between arm and body) : keep as hole -> they are white bg, ok leave
  return comp;
}
function kmeans(pts,k){let c=[pts[0]];while(c.length<k){let best=null,bd=-1;for(let t=0;t<200;t++){const p=pts[(Math.random()*pts.length)|0];const d=Math.min(...c.map(q=>(p[0]-q[0])**2+(p[1]-q[1])**2+(p[2]-q[2])**2));if(d>bd){bd=d;best=p}}c.push(best)}
  c=c.map(x=>x.slice());for(let it=0;it<25;it++){const s=c.map(()=>[0,0,0,0]);for(const p of pts){let bi=0,bd=1e9;c.forEach((q,i)=>{const d=(p[0]-q[0])**2+(p[1]-q[1])**2+(p[2]-q[2])**2;if(d<bd){bd=d;bi=i}});const a=s[bi];a[0]+=p[0];a[1]+=p[1];a[2]+=p[2];a[3]++}c=s.filter(a=>a[3]>0).map(a=>[a[0]/a[3],a[1]/a[3],a[2]/a[3]])}return c;}
/**
 * Quita motas: islas pequeñas de un color se funden con el color vecino dominante.
 * Las del contorno (más oscuro) tienen un umbral menor para no perder boca, nariz o cejas.
 * Sin esto, una isla que no se calcaba dejaba ver la silueta oscura debajo: puntitos negros.
 */
function despeckle(assign,W,H,darkest,cents){
  const seen=new Uint8Array(W*H);
  for(let pass=0;pass<2;pass++){seen.fill(0);
  for(let i=0;i<W*H;i++){if(assign[i]<0||seen[i])continue;const c=assign[i],q=[i],comp=[];seen[i]=1;const nb={};
    while(q.length){const k=q.pop();comp.push(k);const x=k%W;for(const j of [x>0?k-1:-1,x<W-1?k+1:-1,k-W,k+W]){if(j<0||j>=W*H)continue;const a=assign[j];if(a===c){if(!seen[j]){seen[j]=1;q.push(j)}}else if(a>=0)nb[a]=(nb[a]||0)+1;}}
    // Solo motas de color entre colores (no brillos de ojos ni la boca: esos tocan sobre todo el contorno).
    const top=Object.entries(nb).sort((a,b)=>b[1]-a[1])[0];
    // y solo si se parece al vecino: una boca o un bigote (bastante más oscuros) se quedan.
    if(c!==darkest&&top&&+top[0]!==darkest&&comp.length<UP*UP*28&&Math.abs(lum(cents[c])-lum(cents[+top[0]]))<38)for(const k of comp)assign[k]=+top[0];}}
}
async function tracePet(file,box,k=8){
  const img=await load(file);const comp=component(img,box);
  let x0=1e9,x1=0,y0=1e9,y1=0;for(let i=0;i<comp.length;i++)if(comp[i]){const x=i%img.W,y=(i/img.W)|0;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}
  const P=3;x0-=P;y0-=P;x1+=P;y1+=P;const w=x1-x0+1,h=y1-y0+1;
  // crop pixels & mask; set outside to white
  const crop=Buffer.alloc(w*h*3),cm=Buffer.alloc(w*h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const si=(y+y0)*img.W+(x+x0),di=y*w+x;const inC=comp[si];cm[di]=inC?255:0;for(let c=0;c<3;c++)crop[di*3+c]=inC?img.data[si*3+c]:255}
  const W=w*UP,H=h*UP;
  const big=await sharp(crop,{raw:{width:w,height:h,channels:3}}).resize(W,H,{kernel:'lanczos3'}).median(5).removeAlpha().raw().toBuffer();
  const bm=await sharp(cm,{raw:{width:w,height:h,channels:1}}).resize(W,H,{kernel:'cubic'}).blur(UP*0.75).extractChannel(0).raw().toBuffer();
  // kmeans on original crop pixels inside mask
  const pts=[];for(let i=0;i<w*h;i++)if(cm[i])pts.push([crop[i*3],crop[i*3+1],crop[i*3+2]]);
  const cents=kmeans(pts,k);
  const darkest=cents.reduce((a,b,i)=>lum(b)<lum(cents[a])?i:a,0);
  const assign=new Int8Array(W*H).fill(-1);
  for(let i=0;i<W*H;i++){if(bm[i]<128)continue;const p=[big[i*3],big[i*3+1],big[i*3+2]];let bi=0,bd=1e9;cents.forEach((q,j)=>{const d=(p[0]-q[0])**2+(p[1]-q[1])**2+(p[2]-q[2])**2;if(d<bd){bd=d;bi=j}});assign[i]=bi}
  // erosion lisa: solo hay color dentro de la silueta encogida (el borde queda como contorno)
  const inner=await sharp(bm,{raw:{width:W,height:H,channels:1}}).blur(UP*0.9).extractChannel(0).raw().toBuffer();
  for(let i=0;i<W*H;i++)if(assign[i]>=0&&inner[i]<238)assign[i]=darkest;
  // filtro de mayoría suave: cada clase se difumina y gana la más fuerte
  const sc=new Float32Array(W*H).fill(-1);const best=new Int8Array(W*H).fill(-1);
  for(let j=0;j<cents.length;j++){const m=Buffer.alloc(W*H);for(let i=0;i<W*H;i++)m[i]=assign[i]===j?255:0;
    const bl=await sharp(m,{raw:{width:W,height:H,channels:1}}).blur(UP*0.45).extractChannel(0).raw().toBuffer();
    for(let i=0;i<W*H;i++)if(assign[i]>=0&&bl[i]>sc[i]){sc[i]=bl[i];best[i]=j}}
  for(let i=0;i<W*H;i++)if(assign[i]>=0)assign[i]=best[i];
  despeckle(assign,W,H,darkest,cents);
  const layers=[];
  const sil=new Uint8Array(W*H);for(let i=0;i<W*H;i++)sil[i]=assign[i]>=0?1:0;
  layers.push({fill:hex(cents[darkest]),d:await traceMask(sil,W,H),area:1e12,c:cents[darkest]});
  for(let j=0;j<cents.length;j++){if(j===darkest)continue;const m=new Uint8Array(W*H);let a=0;for(let i=0;i<W*H;i++)if(assign[i]===j){m[i]=1;a++}
    if(a===0)continue;const d=await traceMask(m,W,H);if(d)layers.push({fill:hex(cents[j]),d,area:a,c:cents[j]});}
  layers.sort((a,b)=>b.area-a.area);
  return {W,H,layers,assign,cents,darkest};
}
module.exports={tracePet,UP};
if(require.main===module){(async()=>{
  const [f,x0,y0,x1,y1,out]=process.argv.slice(2);const r=await tracePet(REF+f+'.png',{x0:+x0,y0:+y0,x1:+x1,y1:+y1});
  fs.writeFileSync(out,`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${r.W} ${r.H}" width="${r.W/3}" height="${r.H/3}" style="background:#fff">`+r.layers.map(l=>`<path d="${l.d}" fill="${l.fill}" fill-rule="evenodd"/>`).join('')+'</svg>');
  console.log(r.layers.length,'layers',fs.statSync(out).size,'bytes');})();}
