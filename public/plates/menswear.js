'use strict';
// Two registered, fully clothed photographs. These contours belong only to
// the bundled 1024 x 1536 studio pair. User uploads use DrapeTransfer.
const Menswear=(()=>{
 const W=1024,H=1536,make=()=>imgCanvas(W,H);
 const cuts={
  2:{name:'工装外套',box:'maleTop',palette:[['松柏绿','#263f34'],['藏青','#2b3b56'],['酒红','#67373f'],['咖棕','#694e3d']]},
  3:{name:'休闲长裤',box:'maleBottom',palette:[['卡其','#dabf9d'],['灰蓝','#657890'],['炭灰','#545356'],['橄榄','#787b61']]}
 };
 const read=c=>c.getContext('2d').getImageData(0,0,W,H);
 const surface=image=>{const c=make();c.getContext('2d').drawImage(image,0,0);return c};
 const imageCanvas=data=>{const c=make();c.getContext('2d').putImageData(data,0,0);return c};
 const source=f=>decode(window.transferFiles?.[f]||'plates/'+f);
 let material;
 // Fill behind the subject from the studio walls. Preserve the low floor
 // shadow and a coherent contact patch under the two sneakers.
 function background(shot){
  const c=surface(shot),g=c.getContext('2d');
  const wall=make(),p=wall.getContext('2d');
  p.drawImage(shot,68,0,174,1480,0,0,W,1480);
  p.globalCompositeOperation='destination-in';
  const fade=p.createLinearGradient(0,0,W,0);
  for(const [pos,alpha] of [[0,0],[.24,1],[.75,1],[1,0]])fade.addColorStop(pos,'rgba(255,255,255,'+alpha+')');
  p.fillStyle=fade;p.fillRect(0,0,W,H);
  g.drawImage(wall,0,0);
  for(const x of [403,610]){
   g.save();g.translate(x,1470);g.scale(1,.115);
   const grad=g.createRadialGradient(0,0,0,0,0,102);
   grad.addColorStop(0,'#4a331d59');grad.addColorStop(1,'#4a331d00');
   g.fillStyle=grad;g.fillRect(-106,-106,212,212);g.restore();
  }
  return c;
 }
 function separate(shot,base){
  const from=read(surface(shot)).data,body=read(surface(base)),top=new ImageData(W,H);
  const target=body.data,cloth=top.data;
  const raw=make(),ctx=raw.getContext('2d');
  // The trouser path continues underneath the fingers, across the fly
  // and up to the waistband hidden by the untucked overshirt.
  const pants=new Path2D('M384 666 Q508 685 634 665 Q656 713 664 772 Q670 810 665 866 Q666 925 658 978 Q659 993 653 1022 L649 1068 Q652 1096 646 1129 Q653 1164 650 1207 L648 1237 Q652 1278 647 1302 Q657 1338 645 1380 L646 1413 Q614 1394 584 1411 L554 1417 L545 1336 Q534 1270 538 1225 L537 1155 Q529 1134 534 1093 L530 1026 Q518 979 511 919 L507 874 Q499 925 489 973 L482 1037 Q473 1093 464 1168 Q460 1273 455 1336 L441 1415 Q399 1392 352 1417 Q342 1366 347 1292 L351 1168 L356 1096 Q347 1051 354 1017 L360 978 Q348 930 352 888 L354 811 L361 770 Q365 718 384 666Z');
  ctx.clip(pants);ctx.drawImage(shot,0,0);
  const leg=read(raw),p=leg.data,mask=new Uint8Array(W*H).fill(255),uncovered=mask.slice();
  // The left hand overlaps only the outside seam. Occlusion is a mask
  // attached to the trousers. The person always includes both hands.
  const tmp=make(),pen=tmp.getContext('2d');
  pen.fill(new Path2D('M278 766 L338 768 Q362 790 366 818 L374 856 Q371 870 359 859 L349 823 L343 827 L348 851 L347 865 L363 890 Q366 895 357 904 L307 913 Z'));
  const hand=read(tmp).data;
  for(let i=0,k=0;i<W*H;i++,k+=4){
   const x=i%W,y=i/W|0,r=from[k],g=from[k+1],b=from[k+2];
   const alpha=target[k+3];
   target[k+3]=alpha<16?0:alpha>237?255:alpha;
   // Same head pixels in both photos, including the hairline.
   if(y<237&&alpha>140){
    target[k]=r;target[k+1]=g;target[k+2]=b;
   }
   const coat=y>=234&&y<794&&x>250&&x<765&&(g>r+1&&g>=b||r<102&&g<105&&b<100&&r-g<14);
   if(coat){
    cloth[k]=r;cloth[k+1]=g;cloth[k+2]=b;cloth[k+3]=255;
   }
   if(!p[k+3])continue;
   const underHand=hand[k+3]>36&&target[k+3]>140&&target[k]-target[k+1]>13;
   if(coat||y<745||underHand)mask[i]=0;
   if(underHand)uncovered[i]=0;
   // Continue the denim grain behind the hand. Feather the sample at
   // both ends of the repair so a solid rectangle never appears.
   if(x<407&&y<930){
    const weight=Math.min(1,Math.max(0,(407-x)/24),Math.max(0,(930-y)/22));
    const offset=4*(W*(938+Math.round((y-840)*.28))+x+12);
    for(let a=0;a<3;a++)p[k+a]+=(from[offset+a]-p[k+a])*weight;
   }
  }
  // The full waistband is needed when the jacket is hidden. Continue
  // the folds parallel to the fly and roll the shadow off at the seam.
  const exposed=new ImageData(p.slice(),W,H);
  for(let y=664;y<828;y++)for(let x=354;x<670;x++){
   const k=4*(y*W+x);
   if(!p[k+3])continue;
   const u=(x-509)/126,depth=y-675+9*u*u;
   const mix=Math.min(1,(828-y)/45);
   const sampleY=810+Math.floor((808-y)*.28),sx=Math.min(657,Math.max(365,x));
   const offset=4*(W*sampleY+sx);
   const factor=depth<1?.66:depth<4?.87:depth<22?.96:depth<24?.73:depth<26?1.04:1;
   for(let a=0;a<3;a++){
    const continued=p[offset+a]*factor;
    exposed.data[k+a]+=(continued-p[k+a])*mix;
    if(!mask[k/4])p[k+a]=exposed.data[k+a];
   }
  }
  const bg=layer(background(shot),'摄影棚背景','背景',0);
  const model=layer(imageCanvas(body),'完整人像','人像',1);
  model.menswear=true;
  model.joints=[363,338,659,337,305,539,707,545,315,768,715,769,328,853,712,852,425,781,597,781,34];
  const wearing=read(model.c);
  // Recover the exposed V neckline, retaining the same intact wearer.
  for(let y=236;y<348;y++)for(let x=458;x<570;x++){
   const k=4*(W*y+x);
   if(!cloth[k+3]&&from[k]-from[k+1]>6&&from[k+1]-from[k+2]>2){
    for(let a=0;a<4;a++)wearing.data[k+a]=from[k+a];
   }
  }
  // The overshirt replaces the tee and forearms even when sizing down.
  // Retain skin inside the cuffs so the wrist stays joined at any size.
  for(let y=265;y<770;y++)for(let x=248;x<770;x++){
   if(y<348&&x>447&&x<579||y<312&&x>390&&x<627)continue;
   if(y>=666&&x>371&&x<644)continue;
   if(y>711&&(Math.abs(x-316)<20||Math.abs(x-714)<20))continue;
   if(y>755&&(Math.abs(x-316)<25||Math.abs(x-714)<25))continue;
   wearing.data[(y*W+x)*4+3]=0;
  }
  const neck=imageCanvas(wearing),poses=new Map([[0,model.c],[1,neck]]);
  // Draw the unclothed parts of the pose only where the garment leaves
  // them visible. The original wearer stays intact in the single layer.
  model.portrait=(upper,lower)=>{
   const key=+upper+2*Number(lower);
   if(!poses.has(key)){
    const dressed=read(upper?neck:model.c),d=dressed.data;
    for(let y=695;y<1375;y++)for(let x=322;x<678;x++){
     const k=(y*W+x)*4;
     if(y<914&&(x<380||x>651)&&d[k]-d[k+1]>13)continue;
     if(y>1290&&(Math.abs(x-381)<20||Math.abs(x-592)<20))continue;
     if(y<820&&(x<354||x>669))continue;
     if(y<931&&(x<342||x>666))continue;
     if(y>782||p[k+3]>145)d[k+3]=0;
    }
    poses.set(key,imageCanvas(dressed));
   }
   return poses.get(key);
  };
  return {bg,model,ref:DrapeFit.composeOn(bg.c,model.c),fabric:[null,null,top,leg],exposed,mask,uncovered};
 }
 function colorize(data,shade,hex,ord){
  const copy=new ImageData(data.data.slice(),W,H);
  if(shade){
   const rgb=hex.slice(1).match(/../g).map(v=>parseInt(v,16)),d=copy.data;
   const middle=ord===2?47:192;
   for(let i=0;i<d.length;i+=4)if(d[i+3]){
    const lum=d[i]*.26+d[i+1]*.62+d[i+2]*.12;
    const shadow=Math.min(1,lum/middle),shine=Math.max(0,lum-middle);
    for(let j=0;j<3;j++)d[i+j]=rgb[j]*shadow+shine*.90;
   }
  }
  return imageCanvas(copy);
 }
 function garment(ord,shade){
  const {name,palette}=cuts[ord],[color,hex]=palette[shade];
  const c=colorize(material.fabric[ord],shade,hex,ord),piece=layer(c,color+name,ord===2?'外套':'长裤',ord);
  let item=piece;
  if(ord===3){
   item=fitLayer(piece,material.mask);
   const full=colorize(material.exposed,shade,hex,ord);
   const {worn,mask}=fitLayer({c:full},material.uncovered);
   item.alternate={c:full,mask,worn};
   item={...item,...layer(full,piece.label,piece.short,ord)};
  }
  return {...item,fitKey:ord===2?'mens-jacket':'mens-chinos',fitRole:ord===2?'top':'bottom',shade,trial:true};
 }
 const uniform=layers=>layers.map(l=>({...l,lookKey:'mens-photo'}));
 let shades=[0,0];
 async function classic(){
  if(!material)material=separate(...await Promise.all([source('male-look.png'),source('male-base.png')]));
  apply(uniform([material.bg,material.model,garment(2,shades[0]),garment(3,shades[1])]),material.ref,'经典工装 · 16 种配色',2,null,'male');
 }
 async function open(){
  try{await MensCollection.open()}
  catch(e){
   console.warn('男装造型载入失败',e);
   await classic();
   say('男装造型未能载入，已先打开经典工装。');
  }
 }
 function choose(ord,shade){
  if(!part(1)?.menswear||part(1).series)return;
  const original=part(ord),frame=original.shade!==shade?captureLook():null;
  Room.changePiece(garment(ord,shade));
  for(const l of [part(1),part(ord)]){l.visible=true;l.opacity=100}
  selectLayer(part(ord));makeRows();refresh();animateLook(frame,shade>original.shade?1:-1);
 }
 function sync(){
  const catalog=!!part(1).series;
  $('menCatalog').hidden=!catalog;$('menColors').hidden=catalog;
  $('menNew').setAttribute('aria-pressed',catalog);
  $('menClassic').setAttribute('aria-pressed',!catalog);
  if(catalog){MensCollection.sync();return}
  shades=[part(2).shade,part(3).shade];
  for(const ord of [2,3]){
   const item=part(ord);
   for(const b of $(cuts[ord].box).children)b.setAttribute('aria-pressed',item.visible&&+b.dataset.shade===item.shade);
  }
 }
 function bind(){
  MensCollection.bind();
  for(const [id,load] of [['menNew',MensCollection.open],['menClassic',classic]]){
   button(id,async()=>{
    if($(id).getAttribute('aria-pressed')==='true')return;
    const main=document.querySelector('main'),previous=mode,frame=captureLook();
    main.inert=true;
    try{
     await load();
     if(mode!==previous)show(previous);
     animateLook(frame,id==='menNew'?-1:1);
    }catch(e){report(e)}finally{main.inert=false}
   });
  }
  for(const ord of [2,3]){
   const v=cuts[ord];
   v.palette.forEach(([color,tint],i)=>{
    const b=document.createElement('button');
    b.dataset.shade=i;b.style.background=tint;b.title=color+v.name;
    b.setAttribute('aria-label',b.title);b.onclick=()=>choose(ord,i);$(v.box).append(b);
   });
  }
 }
 return {open,bind,sync};
})();
