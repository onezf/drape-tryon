// On-device image registration and cloth extraction. Both neural networks run
// in the photo's own browser, including when using the standalone HTML file.
globalThis.DrapeTransfer=(()=>{
 const make=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
 const ctx=c=>c.getContext('2d',{willReadFrequently:true});
 const pixels=c=>ctx(c).getImageData(0,0,c.width,c.height);
 const clamp=(v,l=0,h=1)=>Math.max(l,Math.min(h,v));
 const smooth=t=>(t=clamp(t),t*t*(3-2*t));
 const res=name=>window.transferFiles?.[name]||'vision/'+name;
 let poseNet;
 // Only new, unregistered portraits need inference. A failed detection
 // still leaves the silhouette and all original layers available.
 async function identify(body){
  if(!body||body.joints||body.opaque||body.box[3]<body.c.height*.4)return;
  try{
   const net=await (poseNet??=(async()=>{
    const req=await fetch(res('pose.task'));
    if(!req.ok)throw Error('未能载入本地姿势模型');
    const config={wasmLoaderPath:res('vision_wasm_internal.js'),wasmBinaryPath:res('vision_wasm_internal.wasm')};
    return Vision.PoseLandmarker.createFromOptions(config,{
     baseOptions:{modelAssetBuffer:new Uint8Array(await req.arrayBuffer()),delegate:'CPU'},
     runningMode:'IMAGE',numPoses:1,minPoseDetectionConfidence:.45
    });
   })());
   const {width:w,height:h}=body.c,s=Math.min(1,1000/Math.max(w,h));
   const c=make(Math.round(w*s),Math.round(h*s)),g=ctx(c);
   g.fillStyle='#efebe6';g.fillRect(0,0,c.width,c.height);g.drawImage(body.c,0,0,c.width,c.height);
   const result=net.detect(c);
   try{DrapeFit.markPose(body,result.landmarks?.[0])}finally{result.close()}
  }catch(e){poseNet=null;console.warn('使用轮廓估算肩线',e)}
 }
 let models;
 async function init(){
  const config={wasmLoaderPath:res('vision_wasm_internal.js'),wasmBinaryPath:res('vision_wasm_internal.wasm')};
  const model=async name=>{
   const response=await fetch(res(name));if(!response.ok)throw Error('缺少本地识别模型');
   return {modelAssetBuffer:new Uint8Array(await response.arrayBuffer()),delegate:'CPU'};
  };
  const face=await Vision.FaceDetector.createFromOptions(config,{baseOptions:await model('face.tflite'),minDetectionConfidence:.55});
  const segment=await Vision.ImageSegmenter.createFromOptions(config,{baseOptions:await model('selfie.tflite'),outputCategoryMask:true,outputConfidenceMasks:false});
  return {face,segment};
 }
 async function load(){
  try{return await (models??=init())}catch(e){models=null;console.warn(e);throw Error('本地识别组件未就绪。请使用更新后的本机页面，或保留试穿原图。')}
 }
 function findFace(img,net){
  const W=img.naturalWidth||img.width,H=img.naturalHeight||img.height;
  for(const frac of [.43,.68,1]){
   const s=Math.min(W,H*frac),x=(W-s)/2,y=0,h=frac===1?H:s;
   const c=make(400,Math.round(400*h/s));ctx(c).drawImage(img,x,y,s,h,0,0,c.width,c.height);
   const result=net.detect(c).detections;
   if(result.length>1)throw Error('检测到多人。为避免套用错误的脸，请使用单人照片。');
   if(result.length===1){
    const {boundingBox:b,keypoints:pts}=result[0];
    const cx=(pts[0].x+pts[1].x)*s/2+x,cy=(pts[0].y+pts[1].y)*h/2+y;
    const size=b.width*s/c.width;
    if(size>H*.028&&size<H*.28&&cy<H*.42)return {cx,cy,size};
   }
  }
  throw Error('无法可靠定位脸部，请选择无遮挡的单人全身照。');
 }
 // Refine the detector anchors against the source face. Optimize only a
 // similarity transform, never synthesize eyes, lips, or an isolated head.
 function register(source,result,face){
  const W=source.width,H=source.height,w=result.naturalWidth||result.width,h=result.naturalHeight||result.height;
  const ref=findFace(source,face),to=findFace(result,face);
  const raw=make(w,h);ctx(raw).drawImage(result,0,0);
  const image=pixels(raw).data,original=pixels(source).data;
  const {cx,cy,size}=ref,ratio=h/H;
  const samples=[];
  const lum=(data,j)=>data[j]*.26+data[j+1]*.63+data[j+2]*.11;
  for(let y=-.69;y<.61;y+=.032)for(let x=-.48;x<.48;x+=.032){
   if(x*x+y*y*.46>.28)continue;
   const xx=Math.round(cx+x*size),yy=Math.round(cy+y*size);
   if(xx>0&&xx<W-1&&yy>0&&yy<H-1)samples.push([xx-cx,yy-cy,lum(original,4*(yy*W+xx))]);
  }
  let best={score:Infinity};
  function test(x,y,k){
   const scale=k/ratio;
   if(scale<.7||scale>1.35)return;
   let aa=0,bb=0,ab=0,ar=0,br=0;
   for(const [u,v,a] of samples){
    const X=Math.round(x+u*k),Y=Math.round(y+v*k);
    if(X<0||X>=w||Y<0||Y>=h)return;
    const b=lum(image,(Y*w+X)*4);aa+=a*a;bb+=b*b;ab+=a*b;ar+=a;br+=b;
   }
   const n=samples.length,cor=(ab-ar*br/n)/Math.sqrt(Math.max(1,(aa-ar*ar/n)*(bb-br*br/n)));
   const score=1-cor+.16*Math.abs(1-scale);
   if(score<best.score)best={x,y,k,score,cor};
  }
  for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++)for(const k of [ratio,ratio*.95,ratio*1.05,to.size/size])
   test(to.cx+i*to.size*.035,to.cy+j*to.size*.035,k);
  for(const u of [.018,.007,.003]){
   const {x,y,k}=best;
   for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)for(let m=-2;m<=2;m++)test(x+i*to.size*u,y+j*to.size*u,k*(1+m*u));
  }
  if(!(best.cor>.58)||Math.abs(best.k/ratio-1)>.17)throw Error('试穿后角度或构图变化过大，已停止自动套用原脸。');
  const aligned=make(W,H),g=ctx(aligned);g.drawImage(source,0,0);
  // A tiny change in apparent head size should not displace the feet.
  const scale=ratio+clamp(best.k-ratio,-.014*ratio,.014*ratio);
  const start=cy-best.y/scale;
  g.imageSmoothingQuality='high';
  g.drawImage(raw,cx-best.x/scale,start,w/scale,h/scale);
  const cropped=pixels(aligned),d=cropped.data;
  const level=cy+size*.57;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
   const blend=1-smooth((y-level)/(.112*size));
   if(!blend)break;
   const j=4*(y*W+x);
   for(let c=0;c<3;c++)d[j+c]=Math.round(d[j+c]*(1-blend)+original[j+c]*blend);
  }
  g.putImageData(cropped,0,0);
  return {aligned,face:ref,lockY:Math.floor(level),match:best.cor};
 }
 function labels(net,im){
  const mask=net.segment(im);
  try{
   const m=mask.categoryMask;
   const out=m.getAsUint8Array().slice();
   if(m.width!==im.width||m.height!==im.height)throw Error('识别画布尺寸不符。');
   return out;
  }finally{mask.close()}
 }
 const imageFrom=im=>{const c=make(im.width,im.height);ctx(c).putImageData(im,0,0);return c};
 function split(source,im,semantic,prior,role,lockY){
  const {width:W,height:H}=im,N=W*H;
  const rgba=pixels(im),p=rgba.data,original=pixels(source).data;
  const canvas=(j)=>prior.find(l=>l.ordinal===j);
  const bg=canvas(0).c,body=canvas(1).c;
  const from=ordinal=>{const l=canvas(ordinal);return l?pixels(l.worn||l.c).data:new Uint8Array(4*N)};
  const oldTop=from(2),oldLower=from(3),under=pixels(body);
  const id=new Uint8Array(N),solo=role==='dress';
  const edge=[],marks=[],seam=new Float32Array(W);
  for(let x=0;x<W;x++){
   for(let y=Math.round(.28*H);y<H*.55;y++)if(oldLower[4*(y*W+x)+3]>125){
    if(x>W*.36&&x<W*.64)marks.push(y);seam[x]=y;break;
   }
  }
  marks.sort((a,b)=>a-b);const waist=marks.length?marks[marks.length>>1]:.39*H;
  for(let x=0;x<W;x++)if(!seam[x]||Math.abs(seam[x]-waist)>.038*H)seam[x]=waist;
  const clothAt=(i)=>oldLower[4*i+3]>125?3:oldTop[4*i+3]>125?2:0;
  // Detect changes to the waist line using the strongest coherent edge near
  // the old boundary, following it locally across the width of the garment.
  const contrast=(i,j)=>Math.abs(p[i]-p[j])+Math.abs(p[i+1]-p[j+1])+Math.abs(p[i+2]-p[j+2]);
  const dy=Math.max(2,Math.round(H*.004)),span=Math.round(H*.013);
  for(let x=0;x<W;x++){
   let best=0,pos=seam[x];
   for(let y=Math.round(waist-.056*H);y<waist+.056*H;y++){
    let score=0;
    for(let xx=Math.max(0,x-span);xx<Math.min(W,x+span);xx+=2){
     const k=y*W+xx;
     score+=Math.min(250,contrast((k-dy*W)*4,(k+dy*W)*4));
    }
    score=score/span-1.55*Math.abs(y-seam[x])*887/H;
    if(score>best){best=score;pos=y}
   }
   edge.push(pos);
  }
  for(let x=0;x<W;x++){let nearby=edge.slice(Math.max(0,x-span),x+span+1).sort((a,b)=>a-b);seam[x]=nearby[nearby.length>>1]}
  for(let i=0;i<N;i++){
   const j=i*4,x=i%W,y=i/W|0,s=semantic[i],prev=clothAt(i);
   const same=Math.abs(p[j]-original[j])+Math.abs(p[j+1]-original[j+1])+Math.abs(p[j+2]-original[j+2])<40;
   let v=s===0?0:1;
   const skin=p[j]-p[j+1]>19&&p[j+1]-p[j+2]>3&&p[j]>100&&p[j]-p[j+1]>(p[j+1]-p[j+2])*.85;
   const shirt=y<seam[x];
   const side=Math.abs(x-W/2)>.19*W;
   if(y<=lockY)v=under.data[j+3]>100?1:0;
   else if(y<H*.937&&y>H*.12){
    if(s===4||s===5&&prev&&same||s===0&&prev&&same&&under.data[j+3]>155||s===2&&prev&&same&&!skin){
     if(solo)v=2;
     else if(y<waist-H*.061)v=2;
     else if(y>waist+H*.108)v=3;
     else if(y>waist+H*.052&&prev!==2)v=3;
     else if(prev===2&&y>waist&&(same||side)||side&&y<waist+H*.072&&prev!==3)v=2;
     else v=shirt?2:3;
    }
    if((s===2||s===3)&&skin)v=1;
    if(y>H*.86&&!prev&&same&&under.data[j+3]>160)v=1;
   }
   if(y>H*.93&&s===0&&under.data[j+3]>155)v=1;
   id[i]=v;
  }
  // A sleeve can cross the waist. Preserve the cuff up to the hand.
  // Short-range semantic masks tend to merge white socks into light skirts.
  const hem=canvas(3)?.box;
  for(let i=0;i<N;i++){
   const j=i*4,x=i%W,y=i/W|0;
   if(y>waist-.13*H&&y<waist+.10*H&&Math.abs(x-W*.5)>W*.21&&id[i]===1&&p[j+2]>p[j]+12&&semantic[i]!==0)id[i]=2;
   if(role==='top'&&hem&&y>Math.max(.67*H,hem[1]+hem[3]+.008*H)&&id[i]===3)id[i]=under.data[j+3]>90?1:0;
   if(role==='top'&&y>waist+.10*H&&y>H*.69&&clothAt(i)===0&&under.data[j+3]>180&&id[i]===3&&
      Math.abs(original[j]-p[j])+Math.abs(original[j+1]-p[j+1])+Math.abs(original[j+2]-p[j+2])<48)id[i]=1;
  }
  // A bag handle or a belt can be finer than a segmentation cell. Keep
  // unchanged accessories attached to the same-pose wearer.
  for(let i=0;i<N;i++){
   const j=i*4;
   if(id[i]<2||clothAt(i)||under.data[j+3]<170||i/W>H*.61)continue;
   const diff=(a,b)=>Math.abs(a[j]-b[j])+Math.abs(a[j+1]-b[j+1])+Math.abs(a[j+2]-b[j+2]);
   if(diff(p,original)<49&&diff(p,under.data)<68)id[i]=1;
  }
  refine(id,p,W,H,lockY);
  if(!solo)alignWaist(id,p,W,H,seam);
  // Only exposed torso and hand pixels can belong to a carried accessory.
  // Preserve thin straps whose center was lost during mask smoothing.
  for(let i=0;i<N;i++)if(id[i]>1&&i/W<H*.57&&i/W>H*.20&&clothAt(i)===0&&under.data[i*4+3]>200){
   const j=i*4;
   if(Math.abs(p[j]-original[j])+Math.abs(p[j+1]-original[j+1])+Math.abs(p[j+2]-original[j+2])<36&&
    Math.abs(p[j]-under.data[j])+Math.abs(p[j+1]-under.data[j+1])+Math.abs(p[j+2]-under.data[j+2])<48)id[i]=1;
  }
  // Build independent plates. Visible colors come directly from the aligned
  // try-on photo. Reconstruct the fabric hidden by a hand only on the raw
  // garment and store its visibility separately as an editable PSD mask.
  const parts=[pixels(bg),under,new ImageData(W,H),new ImageData(W,H)];
  const lit=pixels(bg),dressed=pixels(body);
  const masks=[null,null,new Uint8Array(N).fill(255),new Uint8Array(N).fill(255)];
  const rgb=a=>new Uint32Array(a.data.buffer),color=rgb(rgba),dest=parts.map(rgb),skin=rgb(dressed),scene=rgb(lit);
  const count=[0,0,0,0];
  for(let i=0;i<N;i++){
   const owner=id[i];count[owner]++;
   if(owner===0){scene[i]=color[i];skin[i]=0}
   if(owner===1)skin[i]=color[i];
   if(owner>1)dest[owner][i]=color[i];
  }
  if(count[2]<N*.008||(!solo&&count[3]<N*.007))throw Error('无法分离完整衣物，请核对试穿部位，或换用清晰的正面全身照。');
  for(const k of solo?[2]:[2,3])complete(k,id,p,parts[k].data,masks[k],W,H,seam,lockY,solo);
  // Keep the actual fabric that was already available behind a new hem.
  // A single garment view can use the whole pre-existing matching plate.
  const keep=role==='top'?3:2,retained=canvas(keep);
  const usePrior=!!(!solo&&retained&&retained.visible!==false&&retained.fitRole!=='dress'&&
   !(keep===2&&!canvas(3)));
  if(usePrior){
   const priorFabric=rgb(pixels(retained.c));
   for(let i=0;i<N;i++)if(id[i]===5-keep&&(priorFabric[i]>>>24)>160&&Math.abs(i/W-waist)<.09*H){
    dest[keep][i]=priorFabric[i];masks[keep][i]=0;
   }
  }
  const full=imageFrom(dressed),pieces=parts.slice(0,solo?3:4).map(imageFrom);
  const cached=new Map();
  function portrait(top,bottom){
   if(top&&(bottom||solo))return full;
   if(!top&&!bottom)return body;
   if(usePrior&&((keep===2&&top)||(keep===3&&bottom)))return canvas(1).portrait?.(top,bottom)||body;
   if(cached.has(top))return cached.get(top);
   const image=pixels(body),to=rgb(image);
   // Transition above the pocket rather than cutting horizontally across
   // a hand. When only a shirt is present, reveal the complete base hands.
   const y0=waist-.053*H,y1=waist-.012*H;
   for(let i=0;i<N;i++){
    const y=i/W;
    if(top&&y<y0||bottom&&y>y1){to[i]=skin[i];continue}
    if(y<y0||y>y1)continue;
    const j=i*4,t=smooth((y-y0)/(y1-y0)),w=top?1-t:t;
    if(image.data[j+3]&&dressed.data[j+3]){
     for(let k=0;k<4;k++)image.data[j+k]=image.data[j+k]*(1-w)+dressed.data[j+k]*w;
    }else if(w>.5)to[i]=skin[i];
   }
   const c=imageFrom(image);cached.set(top,c);return c;
  }
  return {pieces,masks,keep:usePrior?keep:null,portrait,lit:imageFrom(lit),count};
 }
 // A bounded multi-source color propagation snaps low resolution categories
 // to the actual edges in the photograph, without relabeling their interiors.
 function alignWaist(id,p,W,H,seam){
  // Resolve a belt's edge from local chroma where shadows and pleats make a
  // simple brightness gradient choose the wrong fold.
  const span=Math.max(3,Math.floor(.012*H)),gap=Math.ceil(.008*H);
  const tint=i=>p[i*4]-p[i*4+2];
  for(let x=Math.floor(W*.27);x<W*.73;x++){
   const y0=Math.round(seam[x]),u=(y0-span-gap)*W+x,d=(y0+span+gap)*W+x;
   if(id[u]!==2||id[d]!==3)continue;
   let a=0,b=0;
   for(let k=-2;k<=2;k++){a+=tint(u+k)*.2;b+=tint(d+k)*.2}
   if(Math.abs(a-b)<22)continue;
   const bound=Math.max(y0-span,1),end=Math.min(y0+span,H-1);
   let cost=0,best=Infinity,boundary=y0;
   for(let y=bound;y<=end;y++){
    const i=y*W+x;
    if(id[i]<2)continue;
    const score=Math.abs(y-y0)*1.25+cost;
    if(score<best){best=score;boundary=y}
    cost+=Math.min(55,Math.abs(tint(i)-a))-Math.min(55,Math.abs(tint(i)-b));
   }
   for(let y=bound;y<=end;y++)if(id[y*W+x]>=2)id[y*W+x]=y<boundary?2:3;
   seam[x]=boundary;
  }
 }
 function refine(id,p,W,H,lockY){
  const N=W*H,neighbors=[-1,1,-W,W],d=new Uint8Array(N).fill(255),list=[];
  for(let i=W*(lockY+1);i<N-W;i++){
   if(id[i]!==id[i-1]||id[i]!==id[i+1]||id[i]!==id[i-W]||id[i]!==id[i+W]){d[i]=0;list.push(i)}
  }
  const radius=Math.max(4,Math.round(H*.009));
  for(let q=0;q<list.length;q++){
   const i=list[q];
   if(d[i]>=radius)continue;
   for(const step of neighbors){const j=i+step;if(d[j]>d[i]+1){d[j]=d[i]+1;list.push(j)}}
  }
  const cost=new Float32Array(N),prior=id.slice();
  for(const i of list)if(d[i]<radius)cost[i]=1e7;
  for(let iter=0;iter<radius*3;iter++){
   let changed=0;
   for(let a=0;a<list.length;a++){
    const i=list[iter%2?a:list.length-1-a];if(d[i]>=radius)continue;
    const o=i*4;
    for(const step of neighbors){
     const j=i+step,b=j*4;
     const r=p[o]-p[b],g=p[o+1]-p[b+1],v=p[o+2]-p[b+2];
     const distance=cost[j]+1+.005*(r*r+g*g+v*v)+(prior[i]===id[j]?0:.32);
     if(distance<cost[i]){cost[i]=distance;id[i]=id[j];changed++}
    }
   }
   if(!changed)break;
  }
  // Remove islands smaller than a button. Keep hair, hands and accessories
  // in the same single portrait layer.
  const seen=new Uint8Array(N),stack=new Int32Array(N);
  for(let i=0;i<N;i++)if(!seen[i]){
   let n=1;stack[0]=i;seen[i]=1;
   const hits=[0,0,0,0];
   for(let a=0;a<n;a++)for(const step of neighbors){
    const j=stack[a]+step;
    if(j<0||j>=N)continue;
    if(id[i]!==id[j])hits[id[j]]++;
    else if(!seen[j]){seen[j]=1;stack[n++]=j}
   }
   if(n<N*(id[i]>1?.0015:.00015)){
    const v=hits.indexOf(Math.max(...hits));
    for(let j=0;j<n;j++)id[stack[j]]=v;
   }
  }
 }
 function complete(label,id,src,dst,mask,W,H,seam,lockY,solo){
  const fill=new Uint8Array(W*H);
  for(let y=lockY+Math.floor(.054*H);y<H*.92;y++){
   let last=-1;
   for(let x=0;x<W;x++){
    const i=W*y+x;if(id[i]!==label)continue;
    const gap=x-last;
    if(last>=0&&gap>1&&gap<(.123*H)&&y<(label===2&&!solo?seam[x]+.03*H:.53*H)){
     let n=0,free=0;
     for(let a=i-gap+1;a<i;a++){if(id[a]===1)n++;if(id[a]===0)free++}
     if(n&&free<.01*H)for(let a=i-gap+1;a<i;a++)if(id[a]===1)fill[a]=1;
    }
    last=x;
   }
  }
  // Complete narrow vertical gaps left by angled forearms and straps.
  for(let x=0;x<W;x++){
   let last=-1;
   for(let y=lockY+Math.floor(.054*H);y<H*.61;y++){
    const i=y*W+x;
    if(id[i]===label||fill[i]){
     if(last>0&&y-last<H*.057)for(let a=last+1;a<y;a++)if(id[a*W+x]===1)fill[a*W+x]=1;
     last=y;
    }
   }
  }
  for(let y=lockY;y<H*.62;y++)for(let x=0;x<W;x++){
   const i=y*W+x;if(!fill[i])continue;
   let best=0;
   // Prefer a continuous textile sample in the same column over a radial
   // fill, so ribbing continues through a hand instead of tracing a fist.
   const step=Math.round(.064*H);
   for(const shift of [step,-step,Math.round(step*.72),-Math.round(step*.72)]){
    const j=i+W*shift;
    if(id[j]===label&&id[j+W*3]===label&&id[j-W*3]===label&&id[j+2]===label&&id[j-2]===label){best=j;break}
   }
   for(let d=1;d<H*.17&&!best;d++)for(const step of [W,-W,1,-1]){
    const j=i+d*step;if(id[j]===label){best=id[j+step*d]===label?j+step*d:j;break}
   }
   if(!best)continue;
   for(let j=0;j<3;j++)dst[i*4+j]=src[best*4+j]*(y<lockY+H*.064?.82:1);
   dst[i*4+3]=255;mask[i]=0;
  }
 }
 async function prepare(source,result,prior,role){
  const {face,segment}=await load();
  const {aligned,lockY,match}=register(source,result,face);
  const semantic=labels(segment,aligned);
  return {aligned,lockY,match,...split(source,aligned,semantic,prior,role,lockY)};
 }
 return {prepare,identify};
})();
