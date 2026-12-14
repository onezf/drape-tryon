'use strict';
const $=id=>document.getElementById(id), q=sel=>[...document.querySelectorAll(sel)];
const paths={
 grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 shuffle:'M3 6h2c6 0 7 12 13 12h3m-4-4 4 4-4 4M3 18h2c2.5 0 4-2 5-4m4-5c1.5-2 2.6-3 4-3h3m-4-4 4 4-4 4',
 stack:'M2 8 12 3l10 5-10 5zm0 4 10 5 10-5M2 16l10 5 10-5',compare:'M12 2v20M8 5H3v14h5m8-14h5v14h-5',focus:'M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5M8 8h8v8H8z',
 reset:'M4 10a8 8 0 1 1 2 7M4 4v6h6',down:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
 info:'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Zm0-11v6m0-10v.4',plus:'M5 12h14m-7-7v14',x:'M6 6l12 12M18 6 6 18',
 collapse:'M2 12h7l-3-3m0 6 3-3m13 0h-7l3-3m-3 3 3 3M12 5v14',expand:'M3 12h7m-7 0 3-3m-3 3 3 3m15-3h-7m7 0-3-3m3 3-3 3M12 5v14',
 eye:'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
 hide:'m3 3 18 18M5.6 6.5C3 8.5 2 12 2 12s3 7 10 7c1.7 0 3-.5 4-1m-6-4c-2-2 .1-3.9.1-3.9M9.7 5.2c7.9-1.7 12.3 6.8 12.3 6.8s-.7 1.9-2.5 3',
 left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',up:'M12 20V5m-6 6 6-6 6 6',lower:'M12 4v15m-6-6 6 6 6-6',
 swap:'M20 8H4l4-4M4 16h16l-4 4',photo:'M3 4h18v16H3zM4 17l5-6 4 4 3-3 5 5M17 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0'
};
const icon=name=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[name]+'"/></svg>';
q('i[data-ico]').forEach(e=>e.innerHTML=icon(e.dataset.ico));
const local=/^https?:$/.test(location.protocol);
const demoFiles=window.files||['plates/0.png','plates/1.png','plates/2.png','plates/3.png','plates/cardigan.png','looks/cover.jpg','plates/coverage.png','plates/wardrobe.png','plates/fitting.png'];
const index=i=>String(i+1).padStart(2,'0');
const imgCanvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
const decode=async src=>{const i=new Image();i.src=src;await i.decode();return i};
function button(id,fn){$(id).onclick=fn}
function loadFile(file,callback){const u=URL.createObjectURL(file);return decode(u).then(callback).finally(()=>URL.revokeObjectURL(u))}
function progress(el,val){el.value=val;el.style.setProperty('--pct',val+'%')}
let stacks=[],saved,sourceImg,active,w,h,mode='spread',spread=1,zoom=false,toastTimer,controller,jobPhoto;
function say(t){clearTimeout(toastTimer);$('toast').textContent=t;$('toast').hidden=false;toastTimer=setTimeout(()=>$('toast').hidden=true,3100)}
function report(e){const msg=e.name==='EncodingError'?'图片无法读取，请换用 PNG、JPEG 或 WebP。':e.message;if($('dialog').open){$('error').textContent=msg;$('error').hidden=false}else say(msg)}
function layer(img,label,short,ordinal){
 const width=img.naturalWidth||img.width,height=img.naturalHeight||img.height;
 if(!width||!height||width*height>6000000||Math.max(width,height)>4096)throw Error('单层最多 600 万像素，长边最多 4096 像素。');
 const c=imgCanvas(width,height),cx=c.getContext('2d');cx.drawImage(img,0,0);
 const d=cx.getImageData(0,0,width,height).data;
 let x0=width,y0=height,x1=0,y1=0,clear=0;
 for(let k=3,i=0;k<d.length;k+=4,i++){
  if(d[k]===0)clear++;
  if(d[k]<32)continue;
  const x=i%width,y=(i/width)|0;
  if(x<x0)x0=x;if(y<y0)y0=y;if(x>x1)x1=x;if(y>y1)y1=y;
 }
 if(x1<x0||y1<y0)throw Error('发现空白图层，请导入带有可见内容的图片。');
 const box=[x0,y0,x1-x0+1,y1-y0+1],opaque=clear<width*height*.001;
 const thumb=imgCanvas(106,120),t=thumb.getContext('2d'),s=Math.min(99/box[2],113/box[3]);
 t.drawImage(c,...box,(106-box[2]*s)/2,(120-box[3]*s)/2,box[2]*s,box[3]*s);
 return {c,label,short,ordinal,box,opaque,src:c.toDataURL(),thumb:thumb.toDataURL(),clear,visible:true,opacity:100};
}
// Full cloth pixels live in c. The grayscale mask belongs to that cloth
// and is applied only when compositing it over its matching portrait.
function fitLayer(l,values){
 const {width:W,height:H}=l.c;
 if(!values||values.length!==W*H||!values.some(v=>v<255))return l;
 const worn=imgCanvas(W,H),paint=worn.getContext('2d');
 const im=l.c.getContext('2d').getImageData(0,0,W,H);
 for(let p=0;p<values.length;p++)im.data[p*4+3]*=values[p]/255;
 paint.putImageData(im,0,0);
 return {...l,mask:values,worn,wornSrc:worn.toDataURL()};
}
function isWorn(l,mask=l.mask){
 if(!mask)return false;
 const person=stacks.find(v=>v.ordinal===1);
 return !!(person?.visible&&person.opacity>0&&stacks.indexOf(person)<stacks.indexOf(l));
}
// Light follows the visible sample garments. Shadow maps stay local to
// the contact area. The original pixels and alpha of a cutout never change.
function softContact(source,x,y,width,height,passes){
 const field=imgCanvas(width,height),ctx=field.getContext('2d');
 const stencil=imgCanvas(width,height),ink=stencil.getContext('2d');
 ink.drawImage(source,-x,-y);
 ink.globalCompositeOperation='source-in';
 ink.fillStyle='#311a12';ink.fillRect(0,0,width,height);
 for(const [dx,dy,radius,strength] of passes){
  ctx.globalAlpha=strength;
  ctx.filter='blur('+radius+'px)';
  ctx.drawImage(stencil,dx,dy);
 }
 return {field,x,y};
}
function prepareContacts(item){
 const top=item.ordinal===2,variant=item.variant,worn=item.worn;
 const cast=(...args)=>softContact(worn,...args);
 const body=[];
 if(top){
  // Narrow shadows on the inner collar, wider penumbra under the sleeves.
  // Confine the collar's penumbra to the neck, below the face.
  body.push(cast(345,205,160,97,[[-1,1,1.6,.25],[-3,2,5,.14]]));
  const sleeves=variant==='red'?[[0,2,2,.15],[-2,6,5,.13]]:
                 [[-1,3,1.6,.21],[-3,8,5,.23],[-4,13,10,.12]];
  if(variant==='denim'){
   // One cuff moves with the prop, the other sits just above the hip.
   const cuffs=[[-1,2,1.5,.27],[-2,5,4,.19],[-3,9,7,.08]];
   body.push(cast(190,534,166,121,cuffs),cast(492,462,111,101,cuffs));
  }else body.push(cast(255,303,107,221,sleeves),cast(495,303,93,205,sleeves));
 }else{
  // Follow the hem of the fitted garment even when the cuff height changes.
  // Preserve the original, registered cast region for the pleated skirt.
  const hem=variant==='pleat'?777:item.box[1]+item.box[3]-60;
  const trouser=trouserPoses.includes(variant);
  body.push(cast(256,hem,trouser?326:283,91,[[-1,3,2,.22],[-3,9,6,.27],[-5,17,10,.18]]));
  // The occlusion mask is already registered to this portrait. Its
  // inverse gives the fingers casting onto fabric without a hand layer.
  const occlusion=imgCanvas(worn.width,worn.height),ctx=occlusion.getContext('2d');
  const block=ctx.createImageData(338,265);
  for(let y=0;y<265;y++)for(let x=0;x<338;x++)
   block.data[4*(y*338+x)+3]=255-item.mask[(y+469)*worn.width+x+260];
  ctx.putImageData(block,260,469);
  item.handShade=softContact(occlusion,253,455,356,301,[[0,1,1.4,.39],[-3,4,3.7,.32],[-5,8,8,.20]]);
 }
 const waist=top?[[0,2,1.5,.31],[-1,5,3.6,.22],[-4,9,7,.14]]:
                  [[0,-1,1.2,.25],[0,-2,3,.21]];
 // Only a shirt beneath the belt should receive a belt shadow. Normal
 // ordering puts structured outerwear in front of the waistband.
 item.contact={body,waist:cast(313,419,239,116,waist)};
}
// Live draws immediately consume the canvas, so even a complete gallery
// can share one working surface. PSD layers need independent pixel buffers.
let lightBuffer;
function onlyGarment(l,layers){
 return l.alternate&&!layers.some(a=>a.ordinal===5-l.ordinal&&a.visible&&a.opacity>0);
}
function surfaceFor(l,layers,forPSD=false){
 const person=layers.find(v=>v.ordinal===1);
 if(!person?.visible||!person.opacity)return l.c;
 const layerIndex=layers.indexOf(l),bodyIndex=layers.indexOf(person);
 // Restore the exposure's exact lighting on the backdrop only for a full
 // outfit. Removing a layer reveals a cleared studio, without its outline.
 if(l.lit&&layers.every(v=>v.visible&&v.opacity===100&&v.lookKey===l.lookKey))return l.lit;
 if(layerIndex<bodyIndex)return l.c;
 if(l===person&&l.portrait){
  const wearing=ordinal=>layers.some((v,i)=>i>bodyIndex&&v.ordinal===ordinal&&v.visible&&v.opacity>0);
  return l.portrait(wearing(2),wearing(3));
 }
 const fitted=l.mask&&layerIndex>bodyIndex;
 const image=onlyGarment(l,layers)&&!l.drape?l.alternate:l;
 const source=layerIndex>bodyIndex&&!forPSD&&(image.mask||image.drape)?image.worn:image.drape||image.registered||image.c;
 const shadows=[];
 if(fitted&&l.handShade)shadows.push([l.handShade,person.opacity]);
 if(l===person||l.contact){
  for(const other of layers.slice(layerIndex+1)){
   if(!other.contact||!other.mask||!other.visible||!other.opacity)continue;
   if(l===person){
    for(const field of other.contact.body)shadows.push([field,other.opacity]);
   }else if(fitted){
    shadows.push([other.contact.waist,other.opacity]);
   }
  }
 }
 if(!shadows.length)return source;
 if(!forPSD&&(!lightBuffer||lightBuffer.width!==source.width||lightBuffer.height!==source.height))
  lightBuffer=imgCanvas(source.width,source.height);
 const dst=forPSD?imgCanvas(source.width,source.height):lightBuffer,g=dst.getContext('2d');
 g.save();
 g.clearRect(0,0,dst.width,dst.height);
 g.drawImage(source,0,0);
 g.globalCompositeOperation='source-atop';
 for(const [{field,x,y},opacity] of shadows){
  g.globalAlpha=opacity/100;g.drawImage(field,x,y);
 }
 g.restore();
 return dst;
}

function psdLayer(l){
 const spec={name:l.label,canvas:surfaceFor(l,stacks,true),hidden:!l.visible,opacity:l.opacity/100};
 if(l.menswear&&l===part(1)&&spec.canvas!==l.c){
  // Keep the intact figure and both hands recoverable in the PSD. Only
  // mask out base clothing that would peek beyond the current garment.
  const whole=imgCanvas(w,h),g=whole.getContext('2d');
  g.drawImage(spec.canvas,0,0);
  const im=g.getImageData(0,0,w,h);
  g.globalCompositeOperation='destination-over';g.drawImage(l.c,0,0);spec.canvas=whole;
  const canvas=imgCanvas(w,h),visible=whole.getContext('2d').getImageData(0,0,w,h).data;
  for(let i=0;i<visible.length;i+=4){
   im.data[i]=im.data[i+1]=im.data[i+2]=visible[i+3]?255*im.data[i+3]/visible[i+3]:255;
   im.data[i+3]=255;
  }
  canvas.getContext('2d').putImageData(im,0,0);
  spec.mask={canvas,top:0,left:0,right:w,bottom:h,defaultColor:255,disabled:false,positionRelativeToLayer:false};
  return spec;
 }
 const visibility=onlyGarment(l,stacks)&&!l.drape?l.alternate.mask:l.mask;
 if(!visibility)return spec;
 const canvas=imgCanvas(w,h),cx=canvas.getContext('2d'),im=cx.createImageData(w,h);
 for(let p=0,k=0;p<visibility.length;p++,k+=4){
  im.data[k]=im.data[k+1]=im.data[k+2]=visibility[p];im.data[k+3]=255;
 }
 cx.putImageData(im,0,0);
 spec.mask={canvas,top:0,left:0,right:w,bottom:h,defaultColor:255,disabled:!isWorn(l,visibility),positionRelativeToLayer:false};
 return spec;
}
function sampleMasks(img){
 const W=img.naturalWidth,H=img.naturalHeight;
 const ctx=imgCanvas(W,H).getContext('2d');ctx.drawImage(img,0,0);
 const pixels=ctx.getImageData(0,0,W,H).data;
 return [0,1,2].map(i=>Uint8Array.from({length:W*H},(_,p)=>pixels[4*p+i]));
}
const names=['场景背景','完整人像','雾蓝衬衫','百褶裙与腰带'],labels=['背景','人像','衬衫','半裙'];
let wardrobe=null,detailsOn=false,sampleSet,framePosed=false;
function setFrame(width,height,ref,posed=false){
 w=width;h=height;sourceImg=ref;holdingOriginal=false;framePosed=posed;
 for(const id of ['after','mix']){
  const c=$(id);if(c.width!==w||c.height!==h){c.width=w;c.height=h}
 }
 if(ref)$('before').src=ref.src||ref.toDataURL();else $('before').removeAttribute('src');
 $('before').alt=$('beforeLabel').textContent=posed?'同姿势打底':'原始照片';
 $('hold').querySelector('span').textContent=posed?'按住看打底':'按住看原图';
 document.querySelector('[data-view="compare"]').hidden=!ref;
}
function apply(layers,ref,source,initial=2,choices=null,sex=Room.sex){
 if(layers.length<2||layers.length>8)throw Error('一次需要 2 至 8 张独立图层。请下载各张原图后一起导入。');
 const width=layers[0].c.width,height=layers[0].c.height;
 if(layers.some(l=>l.c.width!==width||l.c.height!==height))throw Error('分层尺寸不一致，请使用同一画布导出的原尺寸图片。');
 if(layers.filter(l=>l.opaque).length>1)throw Error('有多张图缺少透明背景。请确认选择的是透明 PNG 原文件，不要用预览截图。');
 if(layers.some(l=>l.opaque))layers.sort((a,b)=>Number(b.opaque)-Number(a.opaque));
 if(sex!==Room.sex)Room.use(sex,currentWorkspace());
 wardrobe=choices;$('swatches').hidden=!wardrobe;$('customAction').hidden=!!wardrobe||!ref;
 saved={layers,choices,source,ref,sex,initial:Math.min(initial,layers.length-1)};
 $('count').textContent=layers.length;$('busy').hidden=true;
 restore();
}
// Each choice is a full transparent garment, aligned to the sample wearer.
// A separate fitted preview is used only when the portrait is below it.
const styles={
 blue:['雾蓝衬衫','衬衫',2],red:['针织开衫','开衫',2],stripe:['条纹短袖','短袖',2],
 polo:['翻领针织衫','针织衫',2],tweed:['粗花呢外套','外套',2],denim:['牛仔夹克','夹克',2],
 pleat:['百褶裙与腰带','百褶裙',3],jeans:['水洗牛仔裤','牛仔裤',3],ivory:['米白长裙','长裙',3],slacks:['阔腿西裤','西裤',3]
};
const variants=ordinal=>Object.keys(styles).filter(k=>styles[k][2]===ordinal);
const outerwear=new Set(['tweed','denim']);
const trouserPoses=['jeans','slacks'];
let category=2,holdingOriginal=false;
const part=ordinal=>stacks.find(l=>l.ordinal===ordinal);
function currentLook(ordinal=category){
 const l=part(ordinal);
 return l?.visible&&l.opacity?l.variant:'base';
}
// The atlas stores two alternate stances beneath the garment tiles. Rebuild
// each full portrait once so masks, thumbnails and exports share one layer.
function readPoses(atlas,original){
 const poses={};
 for(const [i,key] of trouserPoses.entries()){
  const c=imgCanvas(832,1248),g=c.getContext('2d');
  g.drawImage(original.c,0,0,832,544,0,0,832,544);
  g.drawImage(atlas,i*768,1060,768,704,32,544,768,704);
  poses[key]=layer(c,names[1],labels[1],1);
  DrapeFit.markPose(poses[key],'basic');
 }
 return poses;
}
// Each catalog look uses one complete, aligned portrait. Props are held by
// the model. They never create independent hand layers in the UI or PSD.
const editorial={
 plain:{title:'自然站姿'},
 pearl:{title:'珍珠耳钉',earrings:'pearl'},
 bag:{title:'手提皮包',arm:0,earrings:'gold'},
 shades:{title:'手持墨镜',arm:1,earrings:'pearl'},
 raised:{title:'举起墨镜',arm:2,earrings:'pearl'},
 pearlBag:{title:'提包配珍珠',arm:0,earrings:'pearl'}
};
const suggested={blue:'plain',red:'pearl',stripe:'raised',polo:'shades',tweed:'bag',denim:'pearlBag'};
function stylingFor(top){
 const selected=$('styling').value;
 if(selected==='auto')return suggested[top]||'plain';
 // The raised forearm is fitted to the cap sleeve. Other cuts use the
 // lowered sunglasses pose so the sleeve remains clear of the hand.
 return selected==='shades'&&top==='stripe'?'raised':selected;
}
// Anchor jewelry just behind the original earlobes. No painted pixels can
// cover the face or replace the expression, hair or skin of the model.
function addEarrings(g,kind){
 g.save();
 g.globalCompositeOperation='destination-over';
 for(const [x,y,scale] of [[376.4,175.2,.82],[466.5,166.4,1]]){
  g.save();g.translate(x,y);g.scale(scale,scale);
  if(kind==='gold'){
   const metal=g.createLinearGradient(-3,-3,3,4);
   ['#85613a','#fbe2a1','#966234','#ffe8ae','#975d27'].forEach((color,i)=>metal.addColorStop(i/4,color));
   g.strokeStyle=metal;g.lineWidth=1.7;
   g.beginPath();g.ellipse(0,.1,2.85,4.5,.12,0,Math.PI*2);g.stroke();
  }else{
   const pearl=g.createRadialGradient(-1.1,-1.3,.15,0,0,3.55);
   ['#fffef6','#f9eedf','#e2c9b8','#ac8e7c'].forEach((color,i)=>pearl.addColorStop(i/3,color));
   g.fillStyle=pearl;g.beginPath();g.arc(0,0,3.5,0,Math.PI*2);g.fill();
  }
  g.restore();
 }
 g.restore();
}
function portraitFor(bottom,style='plain',preview=false){
 const {poses,layers,atlas,portraits}=sampleSet;
 const stance=trouserPoses.indexOf(bottom)+1;
 const base=poses[bottom]||layers[1];
 if(style==='plain')return base;
 const key=stance+'-'+style;
 if(portraits.has(key))return portraits.get(key);
 const {arm,earrings}=editorial[style];
 const c=imgCanvas(832,1248),g=c.getContext('2d');
 g.drawImage(base.c,0,0);
 const replace=(x,y,W,H,sx,sy)=>{
  g.clearRect(x,y,W,H);
  g.drawImage(atlas,sx,sy,W,H,x,y,W,H);
 };
 if(arm!==undefined){
  // The arm and raised glasses stay to the left of x=345. Keep the
  // original head, hair and neck even if a new atlas changes them.
  replace(128,170,217,374,arm*512,1764+170);
  replace(128,544,181,316,arm*512,1764+544);
  replace(309,544,37,184,37*stance,2624);
 }
 if(earrings)addEarrings(g,earrings);
 if(preview)return {c,ordinal:1,visible:true,opacity:100};
 const person=layer(c,names[1],labels[1],1);
 DrapeFit.markPose(person,['bag','shades','raised'][arm]||'basic');
 portraits.set(key,person);
 return person;
}
// Only the hand resting on the right hip occludes the skirt or trousers
// when the other hand holds an accessory away from the garment.
function bottomFor(item,style){
 if(editorial[style].arm===undefined||!item.mask)return item;
 const {openMasks}=sampleSet;
 if(!openMasks.has(item)){
  const mask=item.mask.slice();
  for(let y=440;y<781;y++)mask.fill(255,y*832,y*832+410);
  const next=fitLayer(item,mask);
  prepareContacts(next);
  openMasks.set(item,next);
 }
 return openMasks.get(item);
}
function topFor(key,style){
 if(key!=='denim')return wardrobe[key];
 const arm=editorial[style].arm;
 return sampleSet.jackets[arm===0?1:arm===1?2:0];
}
const catalogMode=()=>!!(wardrobe&&sampleSet?.plates&&$('styling').value==='auto'&&part(2)?.variant&&part(3)?.variant);
function registeredLook(top,bottom){
 const key=top+'-'+bottom,cache=sampleSet.cache;
 if(!cache.has(key)){
  const {pieces,masks,portrait,before,lit}=sampleSet.plates(sampleSet.photo(top,bottom),top,bottom);
  const layers=pieces.map((c,i)=>{
   const variant=i===2?top:i===3?bottom:null;
   const l=variant?fitLayer(layer(c,...styles[variant]),masks[i]):layer(c,names[i],labels[i],i);
   return {...l,lookKey:key,variant};
  });
  layers[0].lit=lit;layers[1].portrait=portrait;
  DrapeFit.markPose(layers[1],key);
  before.src=before.toDataURL();
  if(cache.size>=4)cache.delete(cache.keys().next().value);
  cache.set(key,{layers,before});
 }
 return cache.get(key);
}
function syncPose(){
 if(!wardrobe){Room.external();return}
 const top=part(2),bottom=part(3),style=stylingFor(top.variant);
 const posed=catalogMode();
 $('styling').options[0].textContent=sampleSet.plates?'电商造型 · 随搭配':'随款式 · '+editorial[suggested[top.variant]||'plain'].title;
 let sources,ref;
 if(posed){
  const look=registeredLook(top.variant,bottom.variant);
  sources=look.layers;ref=look.before;
 }else{
  const item=wardrobe[bottom.variant]||bottom.original;
  sources=[part(0).lookKey?sampleSet.layers[0]:part(0),portraitFor(bottom.variant||bottom.stance,style),
   top.variant?topFor(top.variant,style):top,item?bottomFor(item,style):bottom];
  ref=sampleSet.ref;
 }
 [sources,ref]=Room.adapt(sources,ref);
 // Keep the user's layer order, selection and visibility when a pose changes.
 const pos=stacks.indexOf(active);
 stacks=stacks.map(l=>({...sources[l.ordinal],visible:l.visible,opacity:l.opacity}));
 active=stacks[pos];
 const c=sources[0].c;
 if(sourceImg!==ref||w!==c.width||h!==c.height)setFrame(c.width,c.height,ref,posed);
}
$('styling').onchange=()=>{
 if(!wardrobe)return;
 const edit=mode==='only'||mode==='book';
 const frame=edit?DrapeCards.capture($('mix')):captureLook();
 syncPose();makeRows();show(edit?'compare':mode);
 animateLook(frame,1);
};
function readWardrobe(im,layers){
 const masks=sampleMasks(im[6]);
 const jackets=[];
 const items={
  blue:fitLayer(layers[2],masks[0]),
  red:fitLayer(layer(im[4],...styles.red),masks[2]),
  pleat:fitLayer(layers[3],masks[1])
 };
 // The atlas holds four 384 × 340 tops and three 512 × 720 bottoms.
 // Its companion texture holds four collar and cuff masks and a shared
 // foreground mask for garments at the same waist and hip coordinates.
 for(const [i,key] of ['stripe','polo','tweed','denim','jeans','ivory','slacks'].entries()){
  const top=i<4,sw=top?384:512,sh=top?340:720,sx=(top?i:i-4)*sw;
  const x=top?224:160,y=top?190:440;
  const c=imgCanvas(832,1248),ctx=c.getContext('2d');
  ctx.drawImage(im[7],sx,top?0:340,sw,sh,x,y,sw,sh);
  const lowerHeight=336,upperHeight=im[8].naturalHeight-lowerHeight;
  const mh=top?upperHeight:lowerHeight,m=imgCanvas(sw,mh).getContext('2d');
  m.drawImage(im[8],top?sx:0,top?0:upperHeight,sw,mh,0,0,sw,mh);
  const data=m.getImageData(0,0,sw,mh).data,values=new Uint8Array(832*1248).fill(255);
  for(let dy=0;dy<mh;dy++)for(let dx=0;dx<sw;dx++)values[(y+dy)*832+x+dx]=data[4*(dy*sw+dx)];
  if(key==='denim'){
   // Below the elbow each 448 × 184 tile includes the complete cuffs
   // and hem for one pose. Use the free space beside the portrait repairs.
   // layer() copies its canvas, so the three fits share only a collar mask.
   for(let pose=0;pose<3;pose++){
    ctx.clearRect(192,456,448,184);
    ctx.drawImage(im[7],192+pose*448,2624,448,184,192,456,448,184);
    jackets.push(fitLayer(layer(c,...styles[key]),values));
   }
   items.denim=jackets[1];
  }else items[key]=fitLayer(layer(c,...styles[key]),values);
 }
 for(const [key,item] of Object.entries(items))item.variant=key;
 for(const jacket of jackets)jacket.variant='denim';
 const garments=[...new Set([...Object.values(items),...jackets])];
 for(const item of garments)prepareContacts(item);
 layers[2]=items.blue;layers[3]=items.pleat;
 return {items,jackets,garments};
}
async function sample(){
 if(!sampleSet){
  const im=await Promise.all(demoFiles.map(decode));
  const book=Promise.all([DrapeLookbook.load(im[1],decode),DrapeLookbook.loadPlates(decode)]).catch(e=>{
   console.warn('造型样片加载失败，仍可试穿和编辑图层。',e);return [];
  });
  const layers=im.slice(0,4).map((img,i)=>layer(img,names[i],labels[i],i));
  DrapeFit.markPose(layers[1],'basic');
  const {items,jackets,garments}=readWardrobe(im,layers);
  const [photo,plates]=await book;
  sampleSet={layers,items,jackets,garments,photo,plates,cache:new Map(),ref:im[5],poses:readPoses(im[7],layers[1]),atlas:im[7],portraits:new Map(),openMasks:new WeakMap()};
  for(const key of Object.keys(styles)){
   const l=items[key],btn=document.createElement('button');
   btn.dataset.style=key;btn.title=l.label;
   const box=document.createElement('span'),img=new Image();
   img.src=l.thumb;img.alt='';box.append(img);btn.append(box,document.createTextNode(key==='pleat'?'炭灰百褶裙':l.label));
   btn.onclick=()=>changeLook(key);
   $(l.ordinal===2?'topChoices':'bottomChoices').append(btn);
  }
 }
 apply(sampleSet.layers,sampleSet.ref,'四层试穿样片 · 24 套搭配',2,sampleSet.items,'female');
}
// The two workspaces share the controls and the preview canvas. Only the
// inactive one needs a snapshot. Keep canvas references, never encode a
// flattened copy or save a user's images or measurements to web storage.
function currentWorkspace(){
 if(!saved||!active)return null;
 const layers=stacks.map(({row,plate,number,hit,...item})=>item);
 return {layers,saved,wardrobe,sourceImg,framePosed,category,mode,spread,zoom,detailsOn,
  activeIndex:stacks.indexOf(active),style:$('styling').value,
  dark:$('singleFrame').classList.contains('dark'),scroll:document.querySelector('aside').scrollTop};
}
function resumeWorkspace(view){
 saved=view.saved;wardrobe=view.wardrobe;stacks=view.layers;
 active=stacks[view.activeIndex];category=view.category;
 $('styling').value=view.style;$('count').textContent=stacks.length;
 $('swatches').hidden=!wardrobe;$('customAction').hidden=!!wardrobe||!view.sourceImg;
 $('singleFrame').classList.toggle('dark',view.dark);
 $('basecolor').textContent=view.dark?'透明格':'深色底';
 $('deck').classList.remove('sliding');
 zoom=view.zoom;spread=view.spread;progress($('distance'),100*spread);
 setFrame(stacks[0].c.width,stacks[0].c.height,view.sourceImg,view.framePosed);
 mode=view.mode;setDetail(view.detailsOn);makeRows();show(mode);
 document.querySelector('aside').scrollTop=view.scroll;
}
const modelPreference='drape.selectedModel';
function rememberModel(clearDemo=false){
 try{sessionStorage.setItem(modelPreference,Room.sex)}catch{}
 // Old bookmarks still choose the requested model. Subsequent switches
 // stay at one address, including after a reload of the tab.
 try{
  const url=new URL(location.href);
  url.searchParams.delete('sex');
  if(clearDemo){
   url.searchParams.delete('try');
   if(['profiles','3d'].includes(url.searchParams.get('view')))url.searchParams.delete('view');
  }
  if(url.href!==location.href)history.replaceState(history.state,'',url);
 }catch{}
}
function startingModel(){
 const params=new URLSearchParams(location.search),model=params.get('sex');
 if(model==='male'||model==='female')return model;
 if(params.has('try'))return 'female';
 try{if(sessionStorage.getItem(modelPreference)==='male')return 'male'}catch{}
 return 'female';
}
let changingModel=false;
async function showModel(sex,{initial=false,reset=false}={}){
 if(changingModel||(!reset&&active&&sex===Room.sex))return;
 changingModel=true;
 const controls=q('[data-model]'),main=document.querySelector('main');
 const previous=active&&mode;
 DrapeCards.cancel();main.inert=true;
 $('modelChoices').setAttribute('aria-busy','true');
 for(const btn of controls){
  btn.disabled=true;
  btn.toggleAttribute('data-pending',btn.dataset.model===sex);
  if(initial)btn.setAttribute('aria-pressed',btn.dataset.model===sex);
 }
 try{
  if(!reset&&Room.hasModel(sex)){
   resumeWorkspace(Room.use(sex,currentWorkspace()));
  }else{
   if(sex==='male')await Menswear.open();else await sample();
   if(!reset&&previous&&previous!==mode&&!document.querySelector('[data-view="'+previous+'"]').hidden)show(previous);
   document.querySelector('aside').scrollTop=0;
  }
  rememberModel(!initial);
 }catch(e){
  if(!active)$('busy').textContent='未能载入样片，请重新选择模特或导入图片。';
  report(e);
 }finally{
  for(const b of controls){
   b.disabled=false;b.removeAttribute('data-pending');
   b.setAttribute('aria-pressed',!!active&&b.dataset.model===Room.sex);
  }
  main.inert=false;changingModel=false;$('modelChoices').setAttribute('aria-busy','false');
 }
}
function modelControls(){
 const buttons=q('[data-model]');
 for(const btn of buttons){
  const male=btn.dataset.model==='male';
  btn.onclick=()=>showModel(btn.dataset.model);
  btn.onkeydown=event=>{
   if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
   event.preventDefault();
   const next=event.key==='Home'?buttons[0]:event.key==='End'?buttons[1]:buttons.find(b=>b!==btn);
   showModel(next.dataset.model).then(()=>next.focus({preventScroll:true}));
  };
  decode(male?(window.transferFiles?.['men/a.png']||'plates/men/a.png'):demoFiles[1]).then(image=>{
   const g=btn.querySelector('canvas').getContext('2d');
   g.imageSmoothingQuality='high';
   g.drawImage(image,...(male?[195,0,162,162]:[337,56,159,159]),0,0,80,80);
  }).catch(()=>{btn.querySelector('canvas').hidden=true});
 }
}
function restore(){
 category=2;holdingOriginal=false;$('styling').value='auto';
 wardrobe=saved.choices;$('swatches').hidden=!wardrobe;$('customAction').hidden=!!wardrobe||!saved.ref;
 Room.resetOrigin(wardrobe?null:saved.layers,saved.ref);
 if(!wardrobe){setFrame(saved.layers[0].c.width,saved.layers[0].c.height,saved.ref);if(saved.layers[saved.initial].trial)category=saved.initial}
 stacks=saved.layers.map(l=>({...l}));active=stacks[saved.initial];zoom=false;spread=1;progress($('distance'),100);
 syncPose();setDetail(false);makeRows();show((wardrobe&&sampleSet.photo)||part(1)?.menswear?'book':sourceImg?'compare':'spread');
}
// Show the catalog only when this exact outfit is fully dressed.
function bookPhoto(){
 if(!wardrobe&&stacks.some(l=>l.trial)&&stacks.every((l,i)=>l.lookKey&&l.ordinal===i&&l.visible&&l.opacity===100))return $('mix');
 if(!catalogMode()||stacks[0].ordinal!==0||stacks[1].ordinal!==1||
    stacks.some(l=>!l.visible||l.opacity!==100||l.lookKey!==currentLook(2)+'-'+currentLook(3)))return null;
 return Room.enabled?$('mix'):sampleSet.photo(currentLook(2),currentLook(3));
}
const productName=key=>key==='pleat'?'炭灰百褶裙':styles[key][0];
function renderBook(photo){
 const top=currentLook(2),bottom=currentLook(3);
 const lower=category===3;
 const name=wardrobe?productName(top)+' × '+productName(bottom):part(1)?.menswear?part(2).label+' × '+part(3).label:stacks.find(l=>l.trial).label;
 for(const id of ['bookPrev','bookNext'])$(id).hidden=!wardrobe&&!part(1)?.series;
 for(const id of ['bookHeading','bookPairs'])$(id).hidden=!wardrobe;
 $('bookChoices').querySelector('p').textContent=wardrobe?'试穿对比和分层展开沿用这套造型。自选配饰时会切换到基础站姿。':'全身和细节使用同一张试穿照。打开身材与尺码，切换试穿码查看松紧。';
 $('bookName').textContent=name;
 if(part(1)?.series)$('bookChoices').querySelector('p').textContent='点上衣或下装单独换款，模特随搭配变换姿势。试穿对比和分层展开沿用当前造型。';
 $('editStyle').innerHTML=icon('stack')+(wardrobe?'编辑图层与配饰':'编辑图层');
 $('bookCanvas').setAttribute('aria-label',name+'，全身与'+(lower?'下装':'上衣')+'细节');
 const item=part(lower?3:2);
 DrapeLookbook.present($('bookCanvas'),photo,item?.focusBox||item?.box);
 if(!wardrobe)return;
 $('bookHeading').textContent=lower?'搭配上衣':'搭配下装';
 const grid=$('bookPairs');
 grid.classList.toggle('tops',lower);
 const other=lower?2:3;
 const fixed=lower?bottom:top;
 if(grid.dataset.fixed!==fixed){
  grid.dataset.fixed=fixed;
  grid.replaceChildren();
  for(const key of variants(other)){
   const btn=document.createElement('button'),preview=imgCanvas(220,lower?253:294);
   btn.dataset.pair=key;
   btn.title=productName(key);
   const target=lower?sampleSet.photo(key,bottom):sampleSet.photo(top,key);
   const g=preview.getContext('2d');
   g.imageSmoothingQuality='high';
   g.drawImage(target,0,lower?0:299,440,preview.height*2,0,0,220,preview.height);
   btn.append(preview,document.createTextNode(productName(key)));
   btn.onclick=()=>changeLook(key,0,true);
   grid.append(btn);
  }
 }
 for(const btn of grid.children)btn.setAttribute('aria-pressed',btn.dataset.pair===currentLook(other));
}
button('bookPrev',()=>stepLook(-1));
button('bookNext',()=>stepLook(1));
button('editStyle',()=>show('compare'));
async function saveBook(){
 const photo=bookPhoto();
 if(!photo)return;
 const name=$('bookName').textContent;
 saveBlob(await toPng(photo),'Drapé-'+name+'.png');
}
button('bookSave',()=>saveBook().catch(report));
function setDetail(next){
 DrapeCards.cancel();detailsOn=next;$('diff').classList.toggle('closeup',next);
 if(mode==='compare')drawPreview();
 $('detail').setAttribute('aria-pressed',next);$('detail').querySelector('span').textContent=next?'看全身':'看穿着细节';
}
button('detail',()=>setDetail(!detailsOn));
function captureLook(){
 if(mode==='book')return DrapeCards.capture($('bookCanvas'));
 return DrapeCards.capture($(mode==='spread'?'compositePreview':mode==='only'?'solo':'after'));
}
function animateLook(frame,dir){
 // On small screens the wardrobe is below the photo. Bring the whole
 // preview back into view if picking a garment scrolled it off screen.
 if(matchMedia('(max-width:900px)').matches&&$('workspace').getBoundingClientRect().top<0)
  $('workspace').scrollIntoView({block:'start'});
 DrapeCards.play(frame,$(mode==='book'?'bookCanvas':mode==='spread'?'photoBox':mode==='only'?'singleFrame':'wornCard'),dir);
}
function syncWardrobe(){
 if(!wardrobe)return;
 $('topChoices').hidden=category!==2;$('bottomChoices').hidden=category!==3;
 q('[data-category]').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.category)===category));
 q('.styles [data-style]').forEach(b=>{
  const key=b.dataset.style;
  b.setAttribute('aria-pressed',key===currentLook(styles[key][2]));
 });
 const base=currentLook()==='base';
 $('plain').setAttribute('aria-pressed',base);
 $('plain').textContent=category===2?'打底背心':'运动短裤';
 const title=category===2?'上衣':'下装';
 for(const [id,prefix] of [['backLook','上一件'],['nextLook','下一件']]){
  $(id).title=prefix+title;$(id).setAttribute('aria-label',prefix+title);
 }
}
function selectLayer(l){
 active=l;
 if(l.ordinal===2||l.ordinal===3)category=l.ordinal;
}
q('[data-category]').forEach(b=>b.onclick=()=>{
 if(!wardrobe)return;
 selectLayer(part(Number(b.dataset.category)));refresh();
});
// Outerwear should cover the waist. Preserve manual ordering through
// changes of bottom and never move the portrait or background slots.
function placeTop(top){
 const i=stacks.indexOf(top),j=stacks.indexOf(part(3));
 if(i<0||j<0||i<stacks.indexOf(part(1))||j<stacks.indexOf(part(1)))return;
 if(outerwear.has(top.variant)!==(i>j))[stacks[i],stacks[j]]=[stacks[j],stacks[i]];
}
function putGarment(key){
 const item=wardrobe[key],slot=stacks.indexOf(part(item.ordinal));
 const next=stacks[slot]={...item,visible:true,opacity:100};
 if(item.ordinal===2)placeTop(next);

 return next;
}
function changeLook(key,dir,keepCategory=false){
 if(!wardrobe)return;
 const model=part(1),ordinal=key==='base'?category:styles[key][2];
 const before=currentLook(ordinal),list=variants(ordinal),target=part(ordinal);
 const changed=before!==key||!model.visible||model.opacity!==100||target.opacity!==100;
 const toCompare=(mode==='only'||mode==='book')&&key==='base';
 const frame=changed?(toCompare?DrapeCards.capture($('mix')):captureLook()):null;
 if(!keepCategory)category=ordinal;
 if(key==='base'){target.visible=false;active=model}
 else{
  const garment=changed?putGarment(key):target;
  active=keepCategory?part(category):garment;
 }
 model.visible=true;model.opacity=100;syncPose();
 makeRows();show(toCompare?'compare':mode);
 animateLook(frame,dir||Math.sign(list.indexOf(key)-list.indexOf(before))||1);
}
function stepLook(dir){
 if(part(1)?.series)return MensCollection.step(dir);
 if(!wardrobe)return;
 const list=variants(category),i=list.indexOf(currentLook());
 changeLook(list[i<0?(dir>0?0:list.length-1):(i+dir+list.length)%list.length],dir);
}
button('plain',()=>changeLook('base'));
function applyOutfit(top,bottom){
 const frame=mode==='only'?DrapeCards.capture($('mix')):captureLook();
 putGarment(top);putGarment(bottom);syncPose();
 part(1).visible=true;part(1).opacity=100;active=part(category);
 makeRows();show(mode==='only'?'compare':mode);animateLook(frame,1);
}
button('shuffle',()=>{
 if(!wardrobe)return;
 const random=ordinal=>{
  const list=variants(ordinal).filter(k=>k!==currentLook(ordinal));
  return list[Math.floor(Math.random()*list.length)];
 };
 applyOutfit(random(2),random(3));
});
button('gallery',()=>{
 if(!wardrobe)return;
 modal('选择一套试穿','<div id="outfitGrid"></div>');
 const grid=$('outfitGrid');
 const photos=catalogMode();
 grid.classList.toggle('photos',photos);
 const preview=imgCanvas(832,1248),g=preview.getContext('2d');
 for(const bottom of variants(3))for(const top of variants(2)){
  const outfit=document.createElement('button'),image=imgCanvas(256,384);
  const style=stylingFor(top),first=topFor(top,style),second=bottomFor(wardrobe[bottom],style);
  const name=first.label+' · '+(bottom==='pleat'?'百褶裙':second.label);
  outfit.setAttribute('aria-label',name);outfit.title=name;
  outfit.setAttribute('aria-pressed',top===currentLook(2)&&bottom===currentLook(3));
  outfit.dataset.outfit=top+'-'+bottom;
  if(photos)scalePreview(image,sampleSet.photo(top,bottom),190,384);
  else{
   const pair=outerwear.has(top)?[second,first]:[first,second];
   g.clearRect(0,0,832,1248);
   const previewLayers=[sampleSet.layers[0],portraitFor(bottom,style,true),...pair];
   for(const item of previewLayers)g.drawImage(surfaceFor(item,previewLayers),0,0);
   scalePreview(image,preview,256,384);
  }
  outfit.append(image);
  outfit.onclick=()=>{dlg.close();applyOutfit(top,bottom)};
  grid.append(outfit);
 }
});
button('backLook',()=>stepLook(-1));button('nextLook',()=>stepLook(1));
for(const el of [$('wornCard'),$('photoBox'),$('bookCanvas')]){
 let start;
 el.onpointerdown=e=>{
  if((!wardrobe&&!part(1)?.series)||!e.isPrimary||e.button!==0)return;
  start={x:e.clientX,y:e.clientY,id:e.pointerId};
  el.setPointerCapture(e.pointerId);
 };
 el.onlostpointercapture=()=>{start=null};
 el.onpointerup=e=>{
  if(!start||start.id!==e.pointerId)return;
  const dx=e.clientX-start.x,dy=e.clientY-start.y;start=null;
  if(Math.abs(dx)>Math.max(28,el.clientWidth*.13)&&Math.abs(dx)>1.3*Math.abs(dy))stepLook(dx<0?1:-1);
 };
}
function captionText(){
 if(part(1)?.menswear)return part(category)?.visible?part(category).label:'打底穿搭';
 if(!wardrobe)return stacks.find(l=>l.trial&&l.visible)?.label||'图层合成';
 if(!part(1)?.visible||!part(1).opacity)return '当前图层';
 const garment=part(category);
 if(!garment.visible||!garment.opacity)return category===2?'打底背心':'运动短裤';
 return garment.label;
}
function makeRows(){
 $('deck').classList.remove('joining');
 $('deck').replaceChildren();$('layers').replaceChildren();
 stacks.forEach((l,i)=>{
 const node=document.createElement('div');node.className='row';l.row=node;
 node.innerHTML='<button class="choose"><img class="thumb" alt=""><span class="desc"><b></b><small></small></span></button><button class="eye"></button>';
 node.querySelector('b').textContent=l.label;node.querySelector('img').src=l.thumb;
 node.querySelector('small').textContent=index(i)+'  /  '+(l.opaque?'不透明':'透明 PNG');
 node.querySelector('.choose').onclick=()=>{selectLayer(l);refresh()};
 node.querySelector('.eye').onclick=()=>{l.visible=!l.visible;if(mode==='only')show(sourceImg?'compare':'spread');else refresh()};
 $('layers').prepend(node);
 const plate=document.createElement('div');plate.className='plane';plate.innerHTML='<div class="glass"><img alt=""></div>';plate.querySelector('img').src=l.src;l.plate=plate;
 const b=document.createElement('button');b.className='num';b.innerHTML='<span>'+index(i)+'</span>';b.append(l.short);b.title='查看'+l.label;b.onclick=()=>{selectLayer(l);show('only')};l.number=b;
 const hit=document.createElement('button');hit.className='hit';hit.tabIndex=-1;hit.setAttribute('aria-hidden','true');hit.onclick=b.onclick;hit.title=b.title;l.hit=hit;
 $('deck').append(plate,b,hit);
 });
 // Scale the combined pixels just once at the closed position. Separately
 // scaled transparent edges otherwise leave hairlines at adjoining seams.
 const closed=imgCanvas(w,h);
 closed.id='closedPreview';closed.hidden=true;
 stacks.at(-1).plate.querySelector('.glass').append(closed);
}
let spreadDirty=true;
function compose(){
 spreadDirty=true;
 const c=$('mix'),cx=c.getContext('2d');cx.clearRect(0,0,w,h);
 for(const l of stacks)if(l.visible&&l.opacity){cx.globalAlpha=l.opacity/100;cx.drawImage(surfaceFor(l,stacks),0,0)}
 cx.globalAlpha=1;
}
// A single large GPU reduction can alias denim and stripes. Halve first
// so every output sample sees the surrounding fabric. Exports stay full size.
const previewSteps=[];
function scalePreview(c,source,pw,ph){
 let level=0;
 while(source.width>pw*2.35&&source.height>ph*2.35){
  const width=Math.ceil(source.width/2),height=Math.ceil(source.height/2);
  const half=previewSteps[level]??=imgCanvas(width,height);
  if(half.width!==width||half.height!==height){half.width=width;half.height=height}
  const ctx=half.getContext('2d');
  ctx.clearRect(0,0,width,height);ctx.drawImage(source,0,0,width,height);
  source=half;level++;
 }
 if(c.width!==pw||c.height!==ph){c.width=pw;c.height=ph}
 const g=c.getContext('2d');g.clearRect(0,0,pw,ph);
 g.imageSmoothingQuality='high';g.drawImage(source,0,0,pw,ph);
}
function drawPreview(){
 const spreadMode=mode==='spread';
 const c=$(spreadMode?'compositePreview':'after'),box=$(spreadMode?'photoBox':'wornCard');
 if(!box.clientWidth)return;
 let magnification=1;
 if(!spreadMode&&detailsOn){
  const item=part(category)||part(2)||active;
  const [x,y,cw,ch]=DrapeFit.frameBox(item.focusBox||item.box,w,h,w/h,1.06);
  magnification=w/cw;
  const css=$('diff').style;
  css.setProperty('--detail-scale',magnification);
  css.setProperty('--detail-x',(w-cw>.01?100*x/(w-cw):50)+'%');
  css.setProperty('--detail-y',(h-ch>.01?100*y/(h-ch):50)+'%');
 }
 const scale=Math.min(1,box.clientWidth*devicePixelRatio*magnification/w);
 const pw=Math.max(1,Math.round(w*scale)),ph=Math.max(1,Math.round(h*scale));
 if(spreadMode&&!spreadDirty&&c.width===pw&&c.height===ph)return;
 scalePreview(c,!spreadMode&&holdingOriginal&&sourceImg?sourceImg:$('mix'),pw,ph);
 if(spreadMode)spreadDirty=false;
}
function refresh(){
 DrapeCards.cancel();compose();Room.status();
 const photo=bookPhoto(),book=mode==='book';
 if(book&&!photo){show('compare');return}
 $('bookTab').hidden=!photo;
 document.querySelector('main').classList.toggle('inBook',book);
 $('pixels').textContent=book?photo.width+' × '+photo.height+' px':w+' × '+h+' px';
 $('source').textContent=catalogMode()?'电商造型 · 24 套搭配':saved.source;
 if(book)renderBook(photo);
 const canSwap=!!(wardrobe||part(1)?.series);
 $('nextLook').hidden=$('backLook').hidden=!canSwap;
 for(const el of [$('photoBox'),$('wornCard')])el.classList.toggle('swipe',canSwap);
 const pos=stacks.indexOf(active);
 $('afterTitle').textContent=captionText();
 syncWardrobe();
 $('selected').textContent=active.label;$('val').textContent=active.opacity+'%';progress($('alpha'),active.opacity);
 $('up').disabled=pos===stacks.length-1;$('down').disabled=pos===0;
 for(const l of stacks){
  const on=l===active;
  l.row.classList.toggle('active',on);l.row.classList.toggle('hiddenLayer',!l.visible);
  l.row.querySelector('.choose').setAttribute('aria-pressed',on);
  const btn=l.row.querySelector('.eye');btn.innerHTML=icon(l.visible?'eye':'hide');btn.title=(l.visible?'隐藏':'显示')+l.label;btn.setAttribute('aria-label',btn.title);btn.setAttribute('aria-pressed',l.visible);
  l.plate.classList.toggle('fresh',on);l.plate.classList.toggle('off',!l.visible);l.plate.querySelector('img').style.opacity=l.opacity/100;
  l.number.setAttribute('aria-pressed',on);l.number.classList.toggle('off',!l.visible);
 }
 $('caption').textContent=stacks.filter(l=>l.visible&&l.opacity>0).length+' 层合成';
 $('hint').textContent=mode==='only'?'单层展示原件。衣物保留完整面料，试穿时自动处理遮挡。':canSwap?'左右滑动试穿照切换'+(category===2?'上衣':'下装')+'，另一件保持不变。':'点眼睛隐藏图层。替换时请选择同尺寸、已对齐的图片。';
 if(mode==='only'){
 // Zoom to the whole size run, so an XL does not shrink to fit the same
 // rectangle as an XS. Allow the compact original layer view for imports.
 const c=$('solo'),[x,y,bw,bh]=zoom?(active.focusBox||active.box).map(Math.round):[0,0,w,h];
 const pad=zoom&&!active.opaque?Math.ceil(Math.max(bw,bh)*.055):0;
 c.width=bw+pad*2;c.height=bh+pad*2;
 c.getContext('2d').drawImage(active.c,pad-x,pad-y);
 $('spec').textContent=active.label+' · '+(active.opaque?'不透明':(100*active.clear/(w*h)).toFixed(1)+'% 像素全透明');
 $('fit').textContent=zoom?'完整画布':'放大主体';$('fit').setAttribute('aria-pressed',zoom);
 }
 layout();
}
function frame(el,W,H,ratio){
 const v=Math.min(W,H*ratio);el.style.width=v+'px';el.style.height=v/ratio+'px';
}
function layout(){
 if(!active)return;
 const rect=$('workspace').getBoundingClientRect(),W=rect.width,H=rect.height,r=w/h,n=stacks.length;
 if(mode==='book'){frame($('bookFrame'),W-(W<610?24:48),H-8,1094/887);return}
 if(mode==='compare'){for(const fig of q('.pair figure'))frame(fig,(W-(W<610?30:64))/2,H-55,r);drawPreview();return}
 if(mode==='only'){frame($('singleFrame'),W-54,H-54,$('solo').width/$('solo').height);return}
 const deck=$('deck'),dw=deck.clientWidth,t=spread,small=W<605;
 const pw=Math.min((W-(small?36:98))*(small?.32:.35),(H-61)*r);
 $('photoBox').parentNode.style.width=pw+'px';
 drawPreview();
 const inner=Math.min(dw*.98,(H-(small?66:100))*r);
 const flat=Math.min(inner,(H-73)*r);
 const maxStep=dw/(n+.58),step=(n<=2?Math.min(dw*.47,maxStep):maxStep)*t;
 const hh=Math.max(20,Math.min(H-(small?66:105),flat/r,(dw-step*(n-1))/(r*(1-.08*t))));
 const ww=hh*r,delta=small?10:17;
 const skid=Math.min(delta,(H-hh-50)/(n+1))*t;
 const labelY=Math.min(H-(small?24:51),H*.5+hh*.5+skid*(n-1)*.5+(small?1:8));
 const closed=$('closedPreview');
 closed.hidden=t>=.02;
 if(!closed.hidden){
  const cx=closed.getContext('2d');cx.clearRect(0,0,w,h);cx.drawImage($('mix'),0,0);
 }
 stacks.forEach((l,i)=>{
   let off=i-(n-1)*.5,x=dw/2+off*step,y=H/2-12+off*skid;
   const node=l.plate;
   Object.assign(node.style,{width:ww+'px',height:hh+'px',left:x+'px',top:y+'px',transform:'translate(-50%,-50%) skewY('+(-5.5*t)+'deg) scaleX('+(1-.08*t)+')'});
   node.classList.toggle('closed',t<.02);
   Object.assign(l.number.style,{left:x+'px',top:(labelY-(n-1-i)*skid)+'px',opacity:t<.44?0:l.visible?1:.45,pointerEvents:t<.44?'none':'auto'});
   l.number.tabIndex=t<.44?-1:0;
   Object.assign(l.hit.style,{left:x+'px',top:y+'px',width:Math.max(0,Math.min(ww,step*.98))+'px',height:hh+'px',pointerEvents:t<.6?'none':'auto'});
 });
}
function show(m){
 mode=m;q('[data-view]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===m));
 for(const [key,els] of Object.entries({book:['book','bookTools','bookChoices'],spread:['full','gaptools'],compare:['diff','comparetools'],only:['isolate','solotools']}))els.forEach(id=>$(id).hidden=m!==key);
 refresh();
}
q('[data-view]').forEach(b=>b.onclick=()=>{if(active)show(b.dataset.view)});
function gap(v,drag=false){
 $('deck').classList.toggle('joining',!drag&&spread>.02&&v===0);
 $('deck').classList.toggle('sliding',drag);spread=v/100;progress($('distance'),v);layout();
}
$('distance').oninput=e=>gap(+e.target.value,true);$('distance').onchange=()=>$('deck').classList.remove('sliding');
button('open',()=>gap(100));button('shut',()=>gap(0));button('restore',()=>saved&&restore());
$('alpha').oninput=e=>{active.opacity=+e.target.value;active.visible=true;refresh()};
for(const [id,d] of [['up',1],['down',-1]])button(id,()=>{
 const pos=stacks.indexOf(active),to=pos+d;
 if(to<0||to>=stacks.length)return;stacks.splice(pos,1);stacks.splice(to,0,active);makeRows();refresh();
});
for(const [id,d] of [['next',1],['prev',-1]])button(id,()=>{selectLayer(stacks[(stacks.indexOf(active)+d+stacks.length)%stacks.length]);refresh()});
button('fit',()=>{zoom=!zoom;refresh()});button('basecolor',()=>{$('basecolor').textContent=$('singleFrame').classList.toggle('dark')?'透明格':'深色底'});
function compareHold(v){
 DrapeCards.cancel();
 if(!sourceImg)return;
 holdingOriginal=v;drawPreview();$('afterTitle').textContent=v?$('beforeLabel').textContent:captionText();
}
$('hold').onpointerdown=e=>{$('hold').setPointerCapture(e.pointerId);compareHold(true)};
$('hold').onlostpointercapture=()=>compareHold(false);$('hold').onkeydown=e=>{if(e.key===' '||e.key==='Enter')compareHold(true)};$('hold').onkeyup=()=>compareHold(false);
new ResizeObserver(layout).observe($('workspace'));
function saveBlob(blob,name){
 const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000)
}
const toPng=c=>new Promise((ok,fail)=>c.toBlob(b=>b?ok(b):fail(Error('无法导出 PNG')),'image/png'));
async function single(l){saveBlob(await toPng(l.c),index(stacks.indexOf(l))+'-'+l.label+'.png')}
button('dl',()=>single(active).catch(report));
function choice(id,iconName,label,sub){return '<button class="choice" id="'+id+'">'+icon(iconName)+'<span>'+label+'<small>'+sub+'</small></span>'+icon('right')+'</button>'}
const dlg=$('dialog');
function modal(title,html){
 $('error').hidden=true;$('title').textContent=title;$('content').innerHTML=html;if(!dlg.open)dlg.showModal();
}
button('close',()=>dlg.close());
dlg.onclose=()=>{controller?.abort();jobPhoto=null;$('outfitGrid')?.remove();$('menGallery')?.remove()};
button('save',()=>{
 if(!active)return;
 if(mode==='book'){
  modal('导出造型',choice('fullPhoto','photo','全身造型 PNG','当前 AI 造型图，配饰和姿势固定')+
   choice('detailPhoto','focus','全身与细节 PNG','保存当前并排预览')+
   choice('layerExport','stack','导出这套造型的图层','保留相同的姿势和穿着，导出 PSD 或透明 PNG'));
  button('fullPhoto',()=>saveBook().then(()=>dlg.close()).catch(report));
  button('detailPhoto',async()=>{
   try{saveBlob(await toPng($('bookCanvas')),'Drapé-造型与细节.png');dlg.close()}catch(e){report(e)}
  });
  button('layerExport',()=>{dlg.close();show('compare');$('save').click()});
  return;
 }
 modal('导出文件',choice('psd','stack','可编辑 PSD','保留完整衣物、可编辑的遮挡蒙版、图层顺序和透明度')+choice('zip','down','独立 PNG 压缩包','保留完整画布与单品，PNG 不含试穿蒙版')+choice('merged','photo','合成 PNG','导出当前可见图层，隐藏背景可得到透明图')+choice('one','focus','当前图层 PNG',active.label)+(wardrobe?choice('allClothes','down','全部单品 PNG','6 件上衣与 4 件下装，均保留完整画布与透明背景'):''));
 if(wardrobe)button('allClothes',async()=>{
  const btn=$('allClothes');btn.disabled=true;
  try{
   const data={},items={...wardrobe,denim:topFor('denim',stylingFor('denim'))};
   for(const [i,key] of Object.keys(styles).entries()){
    const ordinal=styles[key][2],folder=ordinal===2?'上衣':'下装';
    const item=catalogMode()?registeredLook(ordinal===2?key:part(2).variant,ordinal===3?key:part(3).variant).layers[ordinal]:items[key];
    data[folder+'/'+index(i)+'-'+item.label+'.png']=new Uint8Array(await (await toPng(item.c)).arrayBuffer());
   }
   saveBlob(new Blob([PlateIO.zipSync(data,{level:0})],{type:'application/zip'}),'Drape-10件透明单品.zip');
   dlg.close();
  }catch(e){report(e)}finally{btn.disabled=false}
 });
 for(const id of ['psd','zip','merged','one'])button(id,async()=>{
  const btn=$(id);btn.disabled=true;
  try{
   if(id==='psd'){
    const children=stacks.map(psdLayer);
    const a=PlateIO.writePsd({width:w,height:h,canvas:$('mix'),children},{trimImageData:true,noBackground:true});
    saveBlob(new Blob([a],{type:'image/vnd.adobe.photoshop'}),'Drape-图层.psd');
   }else if(id==='zip'){
    const data={};for(const [i,l] of stacks.entries())data[index(i)+'-'+l.label+'.png']=new Uint8Array(await (await toPng(l.c)).arrayBuffer());
    saveBlob(new Blob([PlateIO.zipSync(data,{level:0})],{type:'application/zip'}),'Drape-独立图层.zip');
   }else if(id==='merged'){
    if(!stacks.some(l=>l.visible&&l.opacity))throw Error('当前没有可见图层。');
    saveBlob(await toPng($('mix')),'Drape-合成.png');
   }else await single(active);
   dlg.close();
  }catch(e){report(e)}finally{btn.disabled=false}
 });
});
button('swap',()=>{
 modal('替换图层','<p>请选择与当前画布相同的 '+w+' × '+h+' 像素图片，前景需为带透明通道的原位图层。替换只在本机进行，不会自动调整平铺商品图。</p><button id="pickSwap" class="btn primary">选择替换图片</button>');
 button('pickSwap',()=>$('replacement').click());
});
$('replacement').onchange=async e=>{
 const f=e.target.files[0];e.target.value='';if(!f)return;
 try{
  let l=await loadFile(f,i=>layer(i,active.label,active.short,active.ordinal));
  if(l.c.width!==w||l.c.height!==h)throw Error('尺寸不匹配，请使用 '+w+' × '+h+' 像素的图片。');
  if(l.opaque&&!active.opaque)throw Error('请使用具有真实透明背景的 PNG 图片。');
  if(l.ordinal===1)await DrapeTransfer.identify(l);
  const changing=active.ordinal>=2,frame=changing?captureLook():null,registered=catalogMode();
  if(registered&&active.src===l.src){dlg.close();return}
  if(registered){
   wardrobe=null;$('swatches').hidden=true;$('customAction').hidden=!sourceImg;
  }
  if(changing){
   const mask=active.mask||active.original?.mask||wardrobe?.[active.variant]?.mask;
   if(wardrobe){
    category=active.ordinal;
    const match=sampleSet.garments.find(item=>item.ordinal===category&&item.src===l.src);
    if(match)l={...match};
    else{l.short=category===2?'上衣':'下装';l.label='自选'+l.short}
   }
   if(!l.mask)l=fitLayer(l,mask);
   if(wardrobe&&!l.variant&&l.ordinal===3){
    l.stance=active.variant||active.stance;
    l.original={...l};
   }
  }
  if(active.ordinal===1){
   wardrobe=null;$('swatches').hidden=true;$('customAction').hidden=!sourceImg;
   for(const garment of stacks){delete garment.alternate;delete garment.contact;delete garment.handShade;delete garment.worn;delete garment.wornSrc;delete garment.mask}
  }
  stacks[stacks.indexOf(active)]=l;active=l;
  if(l.ordinal===2&&l.variant)placeTop(l);
  if(part(1)?.menswear){delete part(1).menswear;delete part(1).series;for(const piece of stacks)delete piece.lookKey}
  if(!wardrobe)Room.invalidate();
  else if(changing)syncPose();
  makeRows();refresh();dlg.close();animateLook(frame,1);say('已替换。重置可撤销全部修改。');
 }catch(e){report(e)}
};
function importStack(){
 $('batch').click();
}
function guide(){
 return '<details><summary>查看分层提示词</summary><p style="white-space:pre-line" id="guide"></p><button class="btn" id="copy">复制提示词</button></details>';
}
function bindGuide(){
 $('guide').textContent=plateGuide;
 button('copy',async()=>{
  try{await navigator.clipboard.writeText(plateGuide);$('copy').textContent='已复制'}
  catch{const r=document.createRange();r.selectNodeContents($('guide'));getSelection().removeAllRanges();getSelection().addRange(r);$('copy').textContent='已选中，请手动复制'}
 });
}
button('about',()=>{
 modal('关于透明分层','<p>女模特有 24 套搭配，男模特有 12 套电商造型和 16 种经典工装配色。电商造型、试穿对比和分层展开共用照片。每套的全身照、细节、试穿和合拢图层使用同一张底片。试穿对比左侧展示同姿势打底，右侧可以换装。</p><p>四层分别是场景背景、完整人像、上衣和下装。手和配饰保留在人像上，衣物蒙版处理遮挡。被遮住的打底、布料和背景由 AI 及图像处理补全，单独查看时局部细节可能有差异。PSD 包含可编辑的衣物蒙版。</p><p>身材与尺码使用二维局部形变模拟穿着。网图实测会在本机重新处理两张已生成的试穿照。上传商品时，只有与已核实商品一致的图片才会带出相应资料，其他商品请编辑适穿人体范围。身材数值和尺码表不会随生成请求发送。</p><p>内置造型由 OpenAI 图像工具基于原分层样片预先生成。选择自定义配饰会切换到基础站姿，选回「电商造型 · 随搭配」可恢复。上传的新照片独立处理。关闭前请导出需要保留的修改。</p>'+guide());
 bindGuide();
});
button('new',()=>{
 jobPhoto=null;
 const male=Room.sex==='male';
 modal('新建分层',choice('pick','photo','选择穿搭照',local?'在本机预览，确认后交给 Gemini 网页版分层':'在本机预览，获取 Gemini 分层提示词')+
  choice('take','stack','导入已有图层','按由后到前的文件名顺序，一次选择多张原图')+
  choice('personalPhoto','photo','拍照试衣','在新标签页打开本人照片与单品试穿，保留当前搭配')+
  choice('demo','reset',male?'打开男模特样片':'打开女模特样片',male?'12 套电商造型与 16 种经典工装配色':'6 件上衣和 4 件下装，可离线自由搭配')+
  '<p>载入图层或样片会替换当前模特的画布。需要保留修改请先导出。</p>');
 button('personalPhoto',()=>{
  const query='view=personal&kind='+(male?'men':'women');
  if(local)window.open('index.html?'+query,'_blank','noopener');
  else{
   // The optional camera editor is embedded in the single-file edition.
   const html=JSON.parse($('personalPage').textContent);
   const url=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}));
   window.open(url+'#'+query,'_blank','noopener');
   setTimeout(()=>URL.revokeObjectURL(url),60000);
  }
  dlg.close();
 });
 button('pick',()=>$('picture').click());button('take',importStack);
 button('demo',async()=>{dlg.close();await showModel(Room.sex,{reset:true})});
});
function jobsDialog(){
 modal('人像分层','<img id="inputPreview" alt="待分层的照片"><p id="privacy"></p><div id="generate"></div><button class="btn" id="addFiles">导入 Gemini 图层</button>'+guide()+'<p><a href="https://gemini.google.com/app" target="_blank" rel="noopener noreferrer">打开 Gemini 网页版 ↗</a></p>');
 $('inputPreview').src=jobPhoto.src;bindGuide();button('addFiles',importStack);
 $('privacy').textContent='照片仅在本机预览。请复制提示词并在 Gemini 上传同一张照片，再导入原尺寸图层。';
 if(!local){$('privacy').textContent+=' 运行「启动分层.command」可直接调用网页版。';return}
 const job=jobPhoto;
 fetch('/api/status').then(r=>r.json()).then(st=>{
   if(job!==jobPhoto||!st.plates||!st.web||!$('generate'))return;
   $('privacy').textContent='点击生成后会通过 Ego Lite 将这张照片发给已登录的 Gemini，并使用该账号的图片额度。Gemini 可能保留对话。仅提交你有权使用的照片。';
   $('generate').innerHTML='<button class="btn primary" id="generateWeb">发送至 Gemini 并分层</button>';
   button('generateWeb',runWeb);
 }).catch(()=>{});
}
$('picture').onchange=async e=>{
 const f=e.target.files[0];e.target.value='';if(!f)return;
 try{
  jobPhoto=await loadFile(f,async img=>{
   const scale=Math.min(1,2048/Math.max(img.width,img.height)),c=imgCanvas(Math.round(img.width*scale),Math.round(img.height*scale));
   if(Math.min(c.width,c.height)<160)throw Error('图片过小，请选择清晰的穿搭照。');
   c.getContext('2d').drawImage(img,0,0,c.width,c.height);return decode(c.toDataURL());
  });jobsDialog();
 }catch(e){report(e)}
};
// Merge the old foreground into the portrait once. Its alpha is a mask,
// never a visible layer and never erased from a garment's source pixels.
function joinLegacy(layers){
 if(layers.length!==5||!layers[0].opaque||layers.slice(1).some(l=>l.opaque))return layers;
 const last=layers[4],base=layers[1],W=base.c.width,H=base.c.height;
 if(layers.some(l=>l.c.width!==W||l.c.height!==H))return layers;
 const [x,y,bw,bh]=last.box,area=1-last.clear/(W*H);
 const isOldSample=W===832&&H===1248&&Math.abs(x-277)<4&&Math.abs(y-456)<4&&Math.abs(bw-302)<6&&Math.abs(bh-264)<6;
 if(!isOldSample&&!/手臂|双手|手部|前臂|hands?|forearms?/i.test(last.label))return layers;
 if(area>.16||base.box[3]<H*.42)return layers;
 const merged=imgCanvas(W,H),ctx=merged.getContext('2d');
 ctx.drawImage(base.c,0,0);ctx.drawImage(last.c,0,0);
 const result=[{...layers[0],label:'场景背景',short:'背景'},layer(merged,'完整人像','人像',1)];
 const clothes=layers.slice(2,4).sort((a,b)=>a.box[1]-b.box[1]);
 const fg=last.c.getContext('2d').getImageData(0,0,W,H).data;
 const values=Uint8Array.from({length:W*H},(_,p)=>255-fg[p*4+3]);
 for(const [i,garment] of clothes.entries()){
  const label=i?'下装':'上衣';
  result.push(fitLayer({...garment,label,short:label,ordinal:i+2},values));
 }
 return result;
}
// Locate a misplaced garment by comparing its texture to the *same* source
// photo. Avoid moving a correctly positioned silhouette or a low-confidence
// match. No matching against unrelated product photos.
function registerGarment(garment,person,reference,which){
 const W=garment.c.width,H=garment.c.height;
 const [bx,by,bw,bh]=person.box,[x,y,gw,gh]=garment.box;
 if(bh<H*.38||gw<12||gh<12||!which)return garment;
 const cx=bx+bw*.5,anchor=by+bh*(which===2?.166:.388);
 const range=which===2?.15:.2;
 const mismatch=Math.abs(x+gw/2-cx)>bh*.07||Math.abs(y-anchor)>bh*.09||gw>bh*.39||gw<bw*.55;
 if(!mismatch)return garment;
 const raw=garment.c.getContext('2d').getImageData(0,0,W,H).data;
 const samples=[];
 for(let v=1;v<29;v++)for(let u=1;u<29;u++){
  const px=x+Math.floor(gw*u/29),py=y+Math.floor(gh*v/29),k=(py*W+px)*4;
  if(raw[k+3]<235)continue;
  samples.push([px-x-gw/2,py-y,raw[k],raw[k+1],raw[k+2]]);
 }
 if(samples.length<50)return garment;
 function score(mx,ty,k){
  let diff=0;
  for(const [u,v,r,g,b] of samples){
   const xx=Math.round(mx+u*k),yy=Math.round(ty+v*k);
   if(xx<0||xx>=W||yy<0||yy>=H){diff+=78;continue}
   const p=(yy*W+xx)*4;
   diff+=Math.min(78,(Math.abs(reference[p]-r)+Math.abs(reference[p+1]-g)+Math.abs(reference[p+2]-b))/3);
  }
  return diff/samples.length;
 }
 const orig=score(x+gw/2,y,1);
 if(orig<25)return garment;
 let best=[orig,x+gw/2,y,1];
 function test(mx,ty,k){
  if(k*gw<bh*.16||k*gw>bh*.55||ty+k*gh>H*1.04||k<.27||k>2)return;
  const loss=score(mx,ty,k);
  if(loss<best[0])best=[loss,mx,ty,k];
 }
 for(let m=-3;m<=3;m++)for(let n=-3;n<=3;n++)for(let s=0;s<=12;s++)
   test(cx+m*.023*bh,anchor+n*.025*bh,(.19+s*.019)*bh/gw);
 for(const step of [.012,.005,.002,.0008]){
  const [,mx,ty,k]=best;
  for(let m=-2;m<=2;m++)for(let n=-2;n<=2;n++)for(let s=-2;s<=2;s++)
    test(mx+m*step*bh,ty+n*step*bh,k+s*step*bh/gw);
 }
 const [err,mx,ty,k]=best;
 if(err>26||err>orig*.59||Math.abs(ty-anchor)>range*bh)return garment;
 const c=imgCanvas(W,H),ctx=c.getContext('2d');ctx.imageSmoothingQuality='high';
 ctx.drawImage(garment.c,mx-k*(x+gw/2),ty-y*k,k*W,k*H);
 return {...layer(c,garment.label,garment.short,garment.ordinal),registered:true};
}
function retainDetail(layers,ref){
 const W=layers[0].c.width,H=layers[0].c.height;
 if(!ref||Math.abs(ref.width/ref.height-W/H)>.018||layers.some(l=>l.c.width!==W||l.c.height!==H))return layers;
 const src=imgCanvas(W,H),s=src.getContext('2d');s.imageSmoothingQuality='high';s.drawImage(ref,0,0,W,H);
 const r=s.getImageData(0,0,W,H).data,coverage=new Uint8ClampedArray(W*H);
 const out=layers.slice(),bodyData=layers[1].c.getContext('2d').getImageData(0,0,W,H).data;
 for(let i=layers.length-1;i>0;i--){
  const l=i>1?registerGarment(layers[i],layers[1],r,i):layers[i],c=imgCanvas(W,H),ctx=c.getContext('2d');ctx.drawImage(l.c,0,0);
  const image=ctx.getImageData(0,0,W,H),d=image.data;
  // Preserve every original cloth pixel. Compute occlusion on a working
  // copy, then separate its alpha from the complete single-item layer.
  const mask=i>1?new Uint8Array(W*H).fill(255):null;
  const raw=i>1?d.slice():null;
  if(i>1)preserveOverlap(d,bodyData,r,coverage,W,H,layers[1].box,l.registered,i===2);
  for(let k=0,p=0;k<d.length;k+=4,p++){
   const a=d[k+3];
   if(raw&&raw[k+3]>a){
    mask[p]=Math.round(255*a/raw[k+3]);
    d[k+3]=raw[k+3];
    coverage[p]=Math.max(coverage[p],a);
    continue;
   }
   if(!a)continue;
   if(a>225&&coverage[p]===0&&r[k+3]===255){
    const err=Math.max(Math.abs(d[k]-r[k]),Math.abs(d[k+1]-r[k+1]),Math.abs(d[k+2]-r[k+2]));
    const t=Math.max(0,Math.min(1,(47-err)/24))*.84*(a-225)/30;
    for(let j=k;j<k+3;j++)d[j]+=t*(r[j]-d[j]);
   }
   coverage[p]=Math.max(coverage[p],a);
  }
  ctx.putImageData(image,0,0);
  out[i]=fitLayer({...layer(c,l.label,l.short,l.ordinal),registered:l.registered},mask);
 }
 return out;
}
function matchCatalog(layers){
 if(!sampleSet?.plates||layers.length!==4||layers.some(l=>l.c.width!==440||l.c.height!==887))return;
 // The head is unchanged in the exported base portrait. Use a small area
 // to narrow the search, then require every PNG to match before restoring.
 const patch=c=>c.getContext('2d').getImageData(208,92,12,10).data;
 const candidates=layers.filter(l=>!l.opaque).map(l=>patch(l.c)).filter(data=>data[3]===255);
 for(const top of variants(2))for(const bottom of variants(3)){
  const target=patch(sampleSet.photo(top,bottom));
  if(!candidates.some(data=>data.every((v,i)=>target[i]===v)))continue;
  const look=registeredLook(top,bottom);
  const same=layers.map(l=>look.layers.find(o=>o.src===l.src));
  if(same.every(Boolean)&&new Set(same).size===4)return same.map((l,i)=>({...l,label:layers[i].label}));
 }
}
async function imported(items,ref,web=false){
 let layers=joinLegacy(items);
 const count=layers.length;
 if(count<2)throw Error('需要多张独立图层。若只收到一张拼图，请要求 Gemini 逐层导出透明 PNG。');
 if(web){
  if(![3,4].includes(count)||!layers[0].opaque||layers.slice(1).some(l=>l.opaque))throw Error('需要空场景、完整人像和一至两件衣物。请检查 Gemini 原图，人物和双手应在同一层。');
  const label=['场景背景','完整人像',count===3?'连体装':'上衣','下装'];
  layers.forEach((l,i)=>{l.label=label[i];l.short=['背景','人像',label[2],'下装'][i]});
 }
 // Reattach masks for a round-trip of the bundled PNGs only when the
 // exact original portrait and clothes match, regardless of stack order.
 const catalog=!web&&items.length===count&&matchCatalog(layers);
 if(catalog)layers=catalog;
 else if(!web&&sampleSet&&count===4&&items.length===count){
  const originals=[sampleSet.layers[0],...sampleSet.garments];
  const restored=layers.map(l=>originals.find(o=>o.src===l.src));
  const bottom=restored.find(o=>o?.ordinal===3),top=restored.find(o=>o?.ordinal===2);
  const unknown=restored.indexOf(undefined);
  if(top&&bottom&&unknown!==-1&&restored.some(o=>o?.ordinal===0)){
   // Only restore masks after an exact portrait match. Never overwrite a
   // custom portrait with one of the sample stances.
   const candidates=new Set([suggested[top.variant],...Object.keys(editorial)]);
   for(const style of candidates){
    const body=portraitFor(bottom.variant,style);
    if(body.src!==layers[unknown].src)continue;
    restored[unknown]=body;
    layers=restored.map((o,i)=>({...(o===bottom?bottomFor(o,style):o),label:layers[i].label}));
    break;
   }
  }
 }
 const aligned=!layers.some(l=>l.mask)&&ref&&[3,4].includes(count)&&layers[0].opaque&&layers[1].box[3]>layers[0].c.height*.4;
 if(items.length===count&&(web||aligned))layers=retainDetail(layers,ref);
 if([3,4].includes(count)&&layers[0].opaque)await DrapeTransfer.identify(layers.find(l=>l.ordinal===1));
 apply(layers,ref,web?(layers.some(l=>l.registered)?'Gemini 网页版 · 已校正衣物位置':'Gemini 网页版 · 新生成'):'导入的图层');
 dlg.close();say(items.length!==count?'已将旧版遮挡内容并入完整人像。':'已载入 '+count+' 层，请检查图层顺序和边缘。');
}
$('batch').onchange=async e=>{
 const files=[...e.target.files].sort((a,b)=>a.name.localeCompare(b.name,'zh-CN',{numeric:true}));e.target.value='';
 try{
  if(files.length<2||files.length>8)throw Error('请同时选择 2 至 8 个独立图片文件。');
  const result=[];
  for(const [i,f] of files.entries()){
   const name=f.name.replace(/\.[^.]*$/,'').replace(/^[0-9]+[-_ ]*/,'').replace(/[^\p{L}\p{N}_ -]/gu,'').slice(0,25)||'图层 '+index(i);
   result.push(await loadFile(f,img=>layer(img,name,name.startsWith('图层 ')?'图层':name.slice(0,4),i)));
  }
  await imported(result,jobPhoto);
 }catch(e){report(e)}
};
async function runWeb(){
 if(!jobPhoto||controller)return;
 const c=controller=new AbortController();
 const job=jobPhoto;
 modal('Gemini 正在分层','<p>正在通过网页版生成并读取原尺寸图层，可能需要几分钟。请保持页面打开。</p><p>关闭此窗口会停止本地等待，已经提交的请求可能继续生成。</p>');
 try{
  const r=await fetch('/api/web',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mode:'split',plates:true,photo:job.src}),signal:c.signal});
  const output=await r.json();
  if(!r.ok)throw Error(output.error||'Gemini 未完成分层。');
  const items=[];
  for(const [i,src] of output.images.entries())items.push(layer(await decode(src),'图层 '+index(i),'图层',i));
  if(!c.signal.aborted)await imported(items,job,true);
 }catch(e){
  if(c.signal.aborted)return;
  jobsDialog();report(e);
 }finally{if(controller===c)controller=null}
}
// A flat product photo needs a new photograph. Keep the editable layers
// untouched when showing, saving or dismissing a generated result.
const garmentLabels={top:'上衣',bottom:'下装',dress:'连衣裙或连体装'};
function chooseGarment(){
 if(!sourceImg)return;
 if(!stacks.some(l=>l.ordinal===1&&l.visible&&l.opacity===100)){say('请先显示完整人像并将不透明度调至 100%。');return}
 $('garment').click();
}
button('tryOwn',chooseGarment);button('tryCustom',chooseGarment);
function referencePNG(img,max=1600){
 const ratio=Math.min(1,max/Math.max(img.width,img.height));
 const c=imgCanvas(Math.round(img.width*ratio),Math.round(img.height*ratio));
 const ctx=c.getContext('2d');ctx.fillStyle='#f6f5f3';ctx.fillRect(0,0,c.width,c.height);
 ctx.drawImage(img,0,0,c.width,c.height);return c.toDataURL();
}
$('garment').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return;
 try{
  const [product,key]=await Promise.all([loadFile(file,im=>referencePNG(im)),DrapeFit.productKey(file).catch(()=>undefined)]);
  const photo=referencePNG($('mix'));
  showTryOn(photo,product,DrapeFit.products[key]?.role||$('garmentKind')?.value||(category===3?'bottom':'top'),key);
 }catch(e){report(e)}
};
function showTryOn(photo,product,role,key=Room.next()){
 modal('试穿自己的衣服','<div class="refs"><figure><img id="wearer" alt="当前人物">当前人物</figure><figure><img id="product" alt="服装参考">服装参考</figure></div><label class="line">替换部位<select id="garmentKind"><option value="top">上衣</option><option value="bottom">下装</option><option value="dress">连衣裙或连体装</option></select></label><button class="btn" id="trialFit">身材与试穿尺码</button><p id="trialInfo"></p><button id="trialSubmit" class="btn primary" hidden>发送到 Gemini 生成试穿照</button><button class="btn" id="trialSelect">更换衣服照片</button><details id="byHand"><summary>在 Gemini 中手动生成</summary><p id="trialText"></p><button class="btn" id="refOut">下载当前人物</button><p><a href="https://gemini.google.com/app" target="_blank" rel="noopener noreferrer">打开 Gemini 网页版 ↗</a></p></details><button class="btn" id="loadResult">导入已有试穿照并自动分层</button><input type="file" accept="image/jpeg,image/png,image/webp" hidden id="trialImport">');
 $('wearer').src=photo;$('product').src=product;
 const selector=$('garmentKind');selector.value=role;
 const item=()=>Room.pending(key,selector.value);
 const back=()=>showTryOn(referencePNG($('mix')),product,selector.value,key);
 button('trialFit',()=>Room.open(item(),back));
 button('loadResult',()=>$('trialImport').click());
 $('trialImport').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  const ref=Room.anchor(),garment=item();
  try{await loadFile(f,im=>Room.review(ref,im,garment,back))}catch(e){report(e)}
 };
 selector.onchange=()=>{
  const selected=Room.sizing(item())?.[0];
  const known=DrapeFit.products[item().id];
  $('trialFit').textContent=selected?'身材与尺码 · '+selected.size+' 码 · '+Room.fitText[selected.fit]:known?known.name+' · 查看尺码与身材':'调整身材与试穿尺码';$('trialText').textContent='图一为人物照片，图二为'+garmentLabels[selector.value]+'。只替换对应衣物，输出自然完整的单张照片。保持同一张脸、原体型、姿态与双手。衣领顺着颈部，袖子自然包裹手臂，保留布料的受力褶皱、腰带处的堆叠、手指在衣服前方产生的柔和接触阴影。保持人物和双手完整，场景与光线不变。请保留商品款式、颜色和纹理。'+(selected?'试穿 '+selected.size+' 码，松紧表现为'+Room.fitText[selected.fit]+'。':'')};
 selector.onchange();
 button('trialSelect',chooseGarment);
 button('refOut',()=>{const a=document.createElement('a');a.href=photo;a.download='试穿人物.png';a.click()});
 $('trialInfo').textContent='图片在本机预览。请将两张图与下方提示词一起交给 Gemini，或用「启动分层.command」连接网页版。';
 $('byHand').open=true;
 if(!local)return;
 fetch('/api/status').then(r=>r.json()).then(st=>{
  if(!st.web||selector!==$('garmentKind')||!dlg.open)return;
  $('byHand').open=false;
  $('trialInfo').textContent='确认后会将上面两张图片发送到已登录的 Gemini 网页版，可能使用账号额度并保留对话。如已选码，会附带尺码和松紧要求。身材数值留在本机。返回后自动保留原脸并分层。';
  $('trialSubmit').hidden=false;
  button('trialSubmit',()=>naturalTrial(photo,product,item(),back));
 }).catch(()=>{});
}
async function naturalTrial(photo,product,item,back){
 const ref=Room.anchor(),sizing=Room.sizing(item),role=item.role;
 if(controller)return;
 const c=controller=new AbortController();
 modal('正在生成试穿照','<p>Gemini 正在将服装穿到当前人物身上。请保持窗口打开。关闭窗口会停止本地等待，已经发送的请求仍可能继续。</p>');
 try{
  const response=await fetch('/api/web',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({mode:'whole',photo,studio:false,sizing,garments:[{role,image:product}]}),signal:c.signal});
  const result=await response.json();
  if(!response.ok||result.images?.length!==1)throw Error(result.error||'未能获取完整试穿照，请在 Gemini 中查看。');
  const im=await decode(result.images[0]);
  if(c.signal.aborted)return;
  await Room.review(ref,im,item,back);
 }catch(e){
  if(!c.signal.aborted){back();report(e)}
 }finally{if(controller===c)controller=null}
}

Room.bind();
modelControls();
showModel(startingModel(),{initial:true}).then(()=>{
 if(active&&Room.sex==='female')return Room.initialExample();
}).catch(report);
