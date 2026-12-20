const sharp=require('sharp');
async function comps(file){
  const {data,info}=await sharp(file).removeAlpha().raw().toBuffer({resolveWithObject:true});
  const W=info.width,H=info.height,bg=new Uint8Array(W*H);
  const px=i=>[data[i*3],data[i*3+1],data[i*3+2]];
  const isBg=i=>{const[r,g,b]=px(i);return r>238&&g>238&&b>238};
  // flood from top-middle white
  const st=[Math.floor(W/2)+8*W];bg[st[0]]=1;
  while(st.length){const i=st.pop(),x=i%W,y=(i/W)|0;for(const j of [x>0?i-1:-1,x<W-1?i+1:-1,y>0?i-W:-1,y<H-1?i+W:-1])if(j>=0&&!bg[j]&&isBg(j)){bg[j]=1;st.push(j)}}
  const lab=new Int32Array(W*H),out=[];let n=0;
  for(let i=0;i<W*H;i++){if(bg[i]||lab[i])continue;n++;let x0=W,x1=0,y0=H,y1=0,cnt=0,edge=false;const s=[i];lab[i]=n;
    while(s.length){const k=s.pop(),x=k%W,y=(k/W)|0;cnt++;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;if(x==0||y==0||x==W-1||y==H-1)edge=true;
      for(const j of [x>0?k-1:-1,x<W-1?k+1:-1,y>0?k-W:-1,y<H-1?k+W:-1])if(j>=0&&!bg[j]&&!lab[j]){lab[j]=n;s.push(j)}}
    if(!edge&&y1-y0>50&&cnt>800)out.push({x0,y0,x1,y1,cnt});}
  return out.sort((a,b)=>a.y0-b.y0||a.x0-b.x0);
}
module.exports=comps;
if(require.main===module)comps(process.argv[2]).then(r=>console.log(JSON.stringify(r)));
