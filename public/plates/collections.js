'use strict';
// The coordinates below describe only the twelve paired studio photographs.
// Each 512 px column has its own neckline, hands, trouser hems and stance.
// The user-photo workflow is independent of these coordinates.
const MensCollection=(()=>{
 const tops=[
  ['oxford','牛津纺白衬衫','白衬衫'],['knit','黑色针织 Polo','针织 Polo'],
  ['field','橄榄绿工装夹克','工装夹克'],['suede','驼色麂皮夹克','麂皮夹克']
 ];
 const lowers=[
  ['jean','水洗直筒牛仔裤','直筒牛仔裤'],['pleat','燕麦色打褶长裤','打褶长裤'],['tailored','炭灰垂坠西裤','垂坠西裤']
 ];
 // waist = [centre, depth, half-width]. Head registration is independent
 // of the matte. All four visible layers use one common coordinate system.
 const looks=[
  {key:'a0',top:0,bottom:0,pose:'单手插袋',waist:[280,413,86],align:1,
   hem:'M0 430H199 Q216 429 259 410 L302 410 347 407 370 410H512',
   feet:'M0 967H227 Q253 936 300 963 L307 911 Q321 925 349 921H512',
   skin:'M138 380H201V592H132Z M290 457L321 405 384 318 460 331 410 420 370 460Z',
   arm:[177,223,391,203,171,374,416,333,168,508,372,408,178,555,339,437],
   ground:[[248,999,68],[341,978,56]]},
  {key:'a1',top:1,bottom:1,pose:'侧望开立',waist:[247,393,81],align:0,
   hem:'M0 389H151 Q241 397 333 392H512',
   feet:'M0 964H132 Q152 931 197 962 L335 969 Q369 959 389 943 Q408 939 427 962H512',
   skin:'M100 312L167 324 150 436 151 586 88 581Z M334 299H423L403 386 349 456 334 421 360 363Z',
   arm:[154,214,352,211,132,364,386,334,121,500,359,417,134,542,350,444],
   ground:[[154,996,62],[397,997,81]]},
  {key:'a2',top:2,bottom:2,pose:'抬手理领',waist:[230,397,88],align:27,
   hem:'M0 487L114 490 201 496 215 396 266 395 285 503 333 502 333 522 405 529H512',
   feet:'M0 949H89 Q130 948 171 955 L213 943 Q248 935 281 945H512',
   skin:'M173 261L206 215 246 219 244 285 190 295Z M324 514H379V592H322Z',
   arm:[120,213,327,211,93,333,341,377,182,277,348,517,216,252,346,555],
   ground:[[112,994,86],[263,989,69]]},
  {key:'b0',top:0,bottom:1,pose:'低头挽袖',waist:[279,407,83],align:1,
   hem:'M0 402H192 Q263 412 355 405H512',
   feet:'M0 962H215 Q249 929 279 959 L288 909 332 925H512',
   skin:'M128 333L240 331 326 309 371 322 408 336 402 383 338 486 277 475 295 427 330 389 333 366 241 383 164 397 132 380Z',
   arm:[176,223,388,225,171,369,378,363,286,345,334,419,332,338,315,455],
   ground:[[239,1001,61],[326,977,66]]},
  {key:'b1',top:1,bottom:2,pose:'双手插袋',waist:[246,402,84],align:1,
   hem:'M0 398H160 Q236 407 340 396H512',
   feet:'M0 917H171L188 894Q210 891 230 868L229 960Q267 937 310 959H512',
   skin:'M74 293L154 307 148 379 158 443 135 480 87 400Z M341 310L410 295 411 395 355 484 334 431 355 372Z',
   arm:[145,210,348,210,120,352,383,350,138,431,356,437,141,461,352,462],
   ground:[[204,985,52,.32],[275,1000,72]]},
  {key:'b2',top:2,bottom:0,pose:'迎面迈步',waist:[238,414,84],align:0,
   hem:'M0 524L101 529 112 503 196 508 214 414 263 414 279 513 349 505 359 474 425 482H512',
   feet:'M0 970H204 Q228 924 266 959H512',
   skin:'M46 520H107V606H41Z M353 447H421V542H340Z',
   arm:[131,217,349,217,101,377,385,349,76,526,383,457,74,568,377,498],
   ground:[[224,1000,78]]},
  {key:'c0',top:0,bottom:2,pose:'手持眼镜',waist:[283,407,82],align:1,
   hem:'M0 410H200 Q250 405 299 408L364 405H512',
   feet:'M0 960H225Q267 928 308 954L308 904L341 922H512',
   skin:'M129 388H204L184 503 184 606 129 605Z M353 474L360 420 400 335 464 342 432 407 385 478Z',
   prop:'M130 576L187 579 192 611 186 675H134Z',
   arm:[177,220,389,211,171,383,431,345,163,512,389,416,161,570,375,447],
   ground:[[255,997,74],[347,979,64]]},
  {key:'c1',top:1,bottom:0,pose:'轻松走步',waist:[239,410,80],align:2,
   hem:'M0 411H148 Q212 417 318 404H512',
   feet:'M0 854H170 Q189 882 217 855 L224 960 Q251 924 297 966H512',
   skin:'M82 305L153 305 151 444 184 523 114 526 87 371Z M328 320L390 314 409 588H347L358 471Z',
   arm:[141,215,337,213,121,358,368,379,131,434,379,490,146,482,375,541],
   ground:[[192,982,56,.26],[263,999,68]]},
  {key:'c2',top:2,bottom:1,pose:'侧插衣袋',waist:[216,404,84],align:22,
   hem:'M0 493L87 497 165 510 183 403 243 401 264 508 320 507 320 522 406 533H512',
   feet:'M0 958H73 Q99 928 136 962L222 963Q259 928 296 952H512',
   skin:'M316 519L372 517V601H311Z',
   arm:[112,211,314,219,57,339,343,371,100,412,341,519,125,427,336,559],
   ground:[[84,997,69],[271,995,73]]},
  {key:'d0',top:3,bottom:0,pose:'转身远望',waist:[284,414,85],align:1,
   hem:'M0 514L190 507 194 473 225 479 237 414 283 413 289 467 290 505 297 504 296 470 390 452H512',
   feet:'M0 969H223Q251 929 302 960L307 903Q316 918 347 919H512',
   prop:'M148 510 Q172 503 187 509L193 589H148Z M359 360 Q376 365 379 386L367 397Z',
   arm:[188,218,397,207,175,379,443,315,171,504,391,368,173,550,369,377],
   ground:[[243,996,70],[333,979,60]]},
  {key:'d1',top:3,bottom:1,pose:'轻提拉链',waist:[253,408,83],align:1,
   hem:'M0 508L144 505 149 463 215 471 228 408 282 409 291 470 292 504 298 503 297 470 367 460H512',
   feet:'M0 963H130 Q158 930 190 963L327 964Q362 932 406 952H512',
   prop:'M99 509Q121 499 142 503L158 583H97Z M269 212Q257 210 260 224Q252 229 259 235Q252 239 258 246Q251 254 263 259Q277 271 290 273Q308 267 315 248L302 231Q292 224 281 218Z',
   arm:[146,219,350,211,126,376,393,331,125,501,313,261,132,547,279,241],
   ground:[[151,998,63],[380,995,85]]},
  {key:'d2',top:3,bottom:2,pose:'交叉站姿',waist:[218,406,85],align:27,
   hem:'M0 508L118 505 124 470 190 476 192 511 200 512 198 470 205 406 287 404 313 438 340 477H512',
   feet:'M0 950H174Q211 931 243 950L281 905L305 877Q331 858 331 818H512',
   prop:'M78 511Q98 502 119 502L132 524 133 590H77Z M313 439Q334 442 338 463L326 485Q325 452 313 439Z',
   arm:[110,220,315,215,91,363,346,348,105,507,329,443,107,548,324,460],
   ground:[[212,995,79],[311,991,49,.34]]}
 ];
 const W=548,H=1104,Y=40,N=W*H;
 const make=()=>imgCanvas(W,H);
 const from=data=>{const c=make();c.getContext('2d').putImageData(data,0,0);return c};
 const lookKey=l=>'mens-'+l.key;
 const offset=l=>Math.round(W/2-(l.waist[0]*.76+(l.arm[0]+l.arm[2])*.12));
 const current=()=>looks.find(l=>l.key===part(1)?.series);
 const cache=new Map(),sheets=new Map();
 let last=looks[0],loading;
 function load(){
  if(!loading)loading=Promise.all(['a','b','c','d','a-base','b-base','c-base','d-base'].map(async id=>{
   const path='men/'+id+'.png';
   const image=await decode(window.transferFiles?.[path]||'plates/'+path);
   if(image.naturalWidth!==1536||image.naturalHeight!==1024)throw Error('男装造型样片尺寸不正确');
   sheets.set(id,image);
  })).catch(e=>{loading=null;throw e});
  return loading;
 }
 function draw(g,l,base=false){
  const img=sheets.get(l.key[0]+(base?'-base':'')),start=512*Number(l.key[1]);
  const x=offset(l)+(base?l.align:0);
  // In these two paired frames the shoulders match while the pocket
  // sits a few pixels east or west. Align the base from the chest down.
  const drift=base?({c2:8,d2:-17}[l.key]||0):0;
  if(!drift){g.drawImage(img,start,0,512,1024,x,Y,512,1024);return}
  g.drawImage(img,start,0,512,170,x,Y,512,170);
  for(let y=170;y<416;y++){
   const t=(y-170)/246,dx=Math.round(t*t*(3-2*t)*drift);
   g.drawImage(img,start,y,512,1,x+dx,Y+y,512,1);
  }
  g.drawImage(img,start,416,512,608,x+drift,Y+416,512,608);
 }
 function studio(g,l){
  const light=g.createRadialGradient(W*.26,H*.43,15,W*.34,H*.45,H*.79);
  light.addColorStop(0,'#f9f7f3');light.addColorStop(.61,'#eae6e0');light.addColorStop(1,'#d7d1c9');
  g.fillStyle=light;g.fillRect(0,0,W,H);
  const floor=g.createLinearGradient(0,H*.67,0,H);
  floor.addColorStop(0,'#f6f4f000');floor.addColorStop(.67,'#f2f0ede8');floor.addColorStop(1,'#e5e1db');
  g.fillStyle=floor;g.fillRect(0,0,W,H);
  function shadow(x,y,w,h,alpha){
   g.save();g.translate(x,y);g.scale(w,h);g.globalAlpha=alpha;
   const s=g.createRadialGradient(0,0,0,0,0,1);
   s.addColorStop(0,'#453b31');s.addColorStop(1,'#453b3100');g.fillStyle=s;g.fillRect(-1,-1,2,2);g.restore();
  }
  shadow(W*.55,H-62,W*.48,39,.12);
  for(const [x,y,width,a=1] of l.ground){
   shadow(offset(l)+x+36,Y+y,width*1.7,15,.21*a);
   shadow(offset(l)+x,Y+y,width,8,.48*a);
  }
 }
 // Restore the hidden waistband from another angle of the same trousers.
 // Only missing pixels under a jacket or a hand are replaced. Keeping the
 // original fly and the cloth below the hem preserves each leg's motion.
 const donors=new Map();
 function panel(key){
  if(!donors.has(key)){
   const ctx=imgCanvas(512,1024).getContext('2d');
   ctx.drawImage(sheets.get(key[0]),Number(key[1])*512,0,512,1024,0,0,512,1024);
   donors.set(key,ctx.getImageData(0,0,512,1024).data);
  }
  return donors.get(key);
 }
 // Each pair gives the left and right seams, including fabric hidden by
 // the hands, at the belt and at rows 475, 520, 560 and 610.
 const seams={
  a0:[196,362,190,379,187,390,187,397,188,406],
  a1:[168,329,147,348,142,356,139,361,140,366],
  a2:[146,310,129,330,121,329,114,327,108,324],
  b0:[198,361,182,376,182,385,183,395,185,404],
  b1:[164,330,140,355,141,350,139,347,138,344],
  b2:[158,311,141,329,141,326,144,322,146,319],
  c0:[210,364,190,386,189,391,189,402,192,415],
  c1:[157,320,145,337,143,337,140,335,144,333],
  c2:[129,293,114,322,109,320,104,320,101,320],
  d0:[202,366,198,381,196,387,195,392,195,398],
  d1:[172,337,149,354,142,363,139,368,138,373],
  d2:[129,287,124,319,120,321,119,318,120,314]
 };
 function outline(l){
  const rows=[l.waist[1],475,520,560,610],p=seams[l.key],edges=[];
  for(let y=380;y<=610;y++){
   let seg=0;
   while(seg<3&&y>rows[seg+1])seg++;
   const v=Math.max(0,(y-rows[seg])/(rows[seg+1]-rows[seg]));
   edges[y]=[0,1].map(i=>Math.round(p[2*seg+i]*(1-v)+p[2*seg+i+2]*v));
  }
  return edges;
 }
 function fillWaist(l,pants,v,free,tags,base){
  const [,waist]=l.waist,ox=offset(l),edges=outline(l);
  const [ref,xc,yc,span]=[['c1',238,415,78],['a1',247,396,79],['b1',245,405,76]][l.bottom];
  const donor=panel(ref),full=new ImageData(pants.slice(),W,H),exposed=full.data;
  for(let y=waist;y<608;y++){
   const u=Math.min(1,(y-waist)/100),[min,max]=edges[y];
   for(let x=min;x<max;x++){
    const i=(y+Y)*W+x+ox,a=i*4;
    let q=(x-min)/(max-min)*2-1;
    if(!l.bottom&&q<-.67)q=-q;
    let sy=yc+y-waist,sx=Math.round(xc+q*(span+u*(ref==='a1'?15:10)));
    if(y>waist+119&&Math.abs(q)<.18)continue;
    const d=4*(sy*512+sx);
    if(donor[d+3]<150)continue;
    const edge=x<(min+max)/2?1:-1;
    let sample=a;
    if(!pants[a+3]){
     // Continue a pocket from the nearest covered part of the same leg.
     if(y>=510)for(let j=1;j<35;j++){
      const k=a+4*edge*j;
      if(pants[k+3]>220&&v[k/4]){sample=k+edge*4*(j%9);break}
     }
     for(let c=0;c<3;c++)pants[a+c]=pants[sample+3]>160?pants[sample+c]:donor[d+c];
     pants[a+3]=255;v[i]=0;
    }
    const t=Math.max(0,Math.min(1,(y-(l.top===2?506:474))/49));
    const blend=t*t*(3-2*t);
    for(let c=0;c<3;c++)exposed[a+c]=Math.round(donor[d+c]*(1-blend)+pants[a+c]*blend);
    exposed[a+3]=255;
    if(l.top>=2&&y>425&&(x<min+22||x>max-22)&&base[a+3]>164&&base[a]-base[a+1]>16)free[i]=0;
   }
  }
  return full;
 }
 function fabrics(l,tags,items,base){
  const [,waist]=l.waist,ox=offset(l);
  const [u,v]=items.map(()=>new Uint8Array(N).fill(255));
  const pants=items[1].data,shirt=items[0].data,free=v.slice();
  const uncovered=fillWaist(l,pants,v,free,tags,base);
  // Raised hands cross the front panel. Continue the button placket or
  // jacket lapel from a clear region of the same garment.
  const patch={
   b0:['c0',193,363,314,406,0,0],
   a2:['b2',179,244,214,296,9,-1],
   d1:['d0',251,316,203,283,17,0],
   d0:['d1',352,382,353,404,-18,0]
  }[l.key];
  if(patch){
   const [ref,x0,x1,y0,y1,dx,dy]=patch,donor=panel(ref);
   for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
    const i=(Y+y)*W+ox+x,k=i*4;
    if(tags[i]!==1||shirt[k+3]||y>waist)continue;
    const d=4*((y+dy)*512+x+dx);
    if(donor[d+3]<150)continue;
    shirt[k]=donor[d];shirt[k+1]=donor[d+1];shirt[k+2]=donor[d+2];shirt[k+3]=255;u[i]=0;
   }
  }
  return items.map((item,i)=>{
   const [key,label]=(i?lowers:tops)[i?l.bottom:l.top];
   const piece=fitLayer(layer(from(item),label,i?'下装':'上衣',i+2),i?v:u);
   if(!i&&l.key==='b0'){
    // Shade under the folded forearm belongs to the worn photograph.
    // The standalone shirt continues its own unshadowed button placket.
    const flat=piece.c.getContext('2d').getImageData(0,0,W,H);
    const clear=panel('c0');
    for(let y=316;y<405;y++)for(let x=193;x<359;x++){
     const k=4*((Y+y)*W+ox+x),s=4*(y*512+x);
     if(!flat.data[k+3])continue;
     const blend=Math.min(1,(y-316)/14,(405-y)/9,(x-193)/10,(359-x)/12);
     for(let c=0;c<3;c++)flat.data[k+c]+=(clear[s+c]-flat.data[k+c])*blend;
    }
    piece.registered=piece.c;
    Object.assign(piece,layer(from(flat),label,'上衣',2));
   }
   if(i&&l.top>=2){
    const whole=from(uncovered);
    piece.alternate=fitLayer({c:whole},free);
    piece.registered=piece.c;
    Object.assign(piece,layer(whole,label,'下装',3));
   }
   return {...piece,fitKey:'mens-'+key,fitRole:i?'bottom':'top',trial:true};
  });
 }
 // The boundary is explicit at a skin-coloured belt, shadowed cuff or
 // overlapping sunglasses. Skin colour alone is ambiguous at these edges.
 const details={
  a0:'M135 392Q175 381 197 394L187 508 200 576 199 596H134Z M395 342Q415 319 449 346L373 461 311 459 298 454 312 439 342 418 356 416Z',
  a1:'M91 326L160 331 145 493 154 561 151 584H90Z M350 313L409 296 404 395 357 456 337 422 362 384Z',
  a2:'M333 527L371 526V594H328Z M180 260L208 222 234 217 243 237 239 268 218 282 194 289Z',
  b0:'M146 370Q162 342 188 336L228 341 288 331 323 316Q343 318 361 334L371 335Q382 333 400 352L390 402 341 462 333 472 319 481 298 472 283 462 297 441 312 421 330 413 348 356 336 361 296 365 280 363 214 388 156 393Z',
  b1:'M89 303L147 319 136 392 155 444 136 476 87 377Z M350 326L411 307 404 412 356 476 342 434 359 371Z',
  b2:'M29 524L98 529 101 605H30Z M357 477Q369 442 395 461L403 530H346Z',
  c0:'M130 397L197 403 188 466 187 583 191 631 182 674H125Z M382 469L363 434 407 350 455 354 424 418Z',
  c1:'M93 321L146 324 144 431 168 457 172 487 158 484 174 510 159 518 118 518 91 416Z M342 338L381 326 414 445 407 590H349Z',
  c2:'M322 526L365 529V605H315Z'
 };
 function separate(l){
  const ox=offset(l),[cx,waist,half]=l.waist;
  const bg=make();studio(bg.getContext('2d'),l);
  const scratch=make().getContext('2d',{willReadFrequently:true});
  const read=()=>scratch.getImageData(0,0,W,H);
  const clear=()=>scratch.clearRect(0,0,W,H);
  draw(scratch,l);const styled=read().data;clear();
  draw(scratch,l,true);const plain=read(),base=plain.data;clear();
  function stencil(path){
   if(!path)return null;
   scratch.save();scratch.translate(ox,Y);scratch.fill(new Path2D(path));scratch.restore();
   const map=read().data;clear();return map;
  }
  const below='V1024H0Z',leg=stencil(l.hem+below),foot=stencil(l.feet+below),arm=stencil(l.skin),prop=stencil(l.prop||details[l.key]);
  const bounds=outline(l),tags=new Uint8Array(N),items=[new ImageData(W,H),new ImageData(W,H)];
  const skin=(r,g,b)=>r>52&&r-g>10&&g-b>2&&r-g>(g-b)*.72;
  const neckX=[275,252,230,266,254,223,261,245,203,269,246,234][looks.indexOf(l)];
  // Suede can resemble skin in the shadows. Use the photographed collar
  // edge and the exact contours of each hand for this fabric.
  const collar=stencil({
   d0:'M234 113H310L306 147 292 179 Q272 191 254 184Z',
   d1:'M214 114H279L278 150 273 173Q254 186 227 178Z',
   d2:'M186 118H259L251 161 245 178 Q223 190 201 178Z'
  }[l.key]);
  for(let i=0,k=0;i<N;i++,k+=4){
   const x=i%W-ox,y=(i/W|0)-Y,a=k+3;
   if(base[a]<16)base[a]=0;else if(base[a]>236)base[a]=255;
   if(styled[a]<16)styled[a]=0;else if(styled[a]>236)styled[a]=255;
   // Both comparison frames use one face. The boundary lies in the
   // unbroken neck above the shirt collar, not across the eyes or hair.
   if(y<128)base.set(styled.subarray(k,k+4),k);
   if(y>=128&&y<146&&Math.abs(x-neckX)>37&&base[a]&&base[k]<85&&!styled[a])base[a]=0;
   if(!styled[a])continue;
   const face=y<(l.top===0?143:135)||(collar?collar[a]>100:
    y<(l.top>=2?190:235)&&Math.abs(x-neckX)<62&&skin(styled[k],styled[k+1],styled[k+2]));
   const r=styled[k],g=styled[k+1],b=styled[k+2],dx=Math.abs(x-cx);
   const chroma=skin(r,g,b)&&!(y>=waist&&l.bottom===1&&r-g<r*.165&&r-g<26);
   const hand=arm?.[a]>90&&chroma||l.top===1&&y>333&&y<waist&&dx>92;
   const belowHem=leg[a]>127;
   // Below the cuff and beyond the outside seam only the model is
   // visible. Keep dark finger shadows on the same portrait, too.
   const wrist=belowHem&&y<601&&(x<bounds[y][0]-14||x>=bounds[y][1]+14||
    (l.bottom===0?r>b+8:l.bottom===2?r>g+9&&r>b+4:false));
   if(face||hand||wrist||prop?.[a]>110||foot[a]>127){tags[i]=1;continue}
   const lower=belowHem;
   tags[i]=lower?3:2;
   const dst=items[+lower].data;
   dst[k]=styled[k];dst[k+1]=styled[k+1];dst[k+2]=styled[k+2];dst[a]=styled[a];
  }
  const model=layer(from(plain),'完整人像','人像',1),background=layer(bg,'摄影棚背景','背景',0);
  const clothes=fabrics(l,tags,items,base);
  const before=DrapeFit.composeOn(bg,model.c);before.src=before.toDataURL();
  model.series=l.key;model.menswear=true;
  model.joints=[...l.arm,cx-58,waist+70,cx+58,waist+70].map((v,i)=>v+(i%2?Y:ox));
  model.joints.push((cx-neckX)*1.3);
  model.portrait=portraitFor(l,model.c,tags,styled,base);
  const layers=[background,model,...clothes].map(piece=>({...piece,lookKey:lookKey(l)}));
  return {layers,before};
 }
 // A portrait is always one complete editable object. Occlusion comes
 // from the combination of garments and never creates a floating hand.
 function portraitFor(l,c,tags,styled,base){
  const stored=new Map([[0,c]]),[cx,waist,half]=l.waist,mid=offset(l)+cx;
  return (upper,lower)=>{
   const key=Number(upper)+2*Number(lower);
   if(stored.has(key))return stored.get(key);
   const image=new ImageData(W,H),dst=image.data;
   for(let i=0,k=0;i<N;i++,k+=4){
    const y=(i/W|0)-Y,x=i%W,dx=Math.abs(x-mid),a=k+3;
    let src=null;
    if(upper&&lower){
     if(tags[i]===1)src=styled;
    }else if(upper){
     // Keep the exposed sleeves/arms from the styled photograph and
     // the original shorts and whole legs from the registered base.
     if(y>=waist-5&&base[a]&&(y>604||dx<half+29||base[k]-base[k+1]<10))src=base;
     if(y<=677&&tags[i]===1)src=styled;
    }else{
     if(y<waist+8||l.key==='d2'&&y<500&&x>mid||y<593&&base[k]-base[k+1]>10&&base[k+1]>base[k+2]+3&&
       (dx>half+1||l.key==='b0'&&y<489||l.key==='c1'&&y<518))src=base;
     if(tags[i]===1&&(y>=800||l.top<2&&y>=waist&&y<596&&dx<half+13))src=styled;
    }
    // Retain real ankles and shoe uppers under the trouser hem. This
    // region is invisible at the photographed length and stays attached
    // to the portrait when a shorter leg is selected.
    if(lower&&tags[i]===3&&y>775&&styled[a]===255&&base[a]){
     // A foot can be lifted or angled. Limit support to the last few
     // centimetres directly above the shoe, never the whole calf.
     for(let d=1;d<=33;d++)if(tags[i+d*W]===1){src=base;break}
    }
    if(src){dst[k]=src[k];dst[k+1]=src[k+1];dst[k+2]=src[k+2];dst[a]=src[a]}
   }
   const result=from(image);stored.set(key,result);return result;
  };
 }
 function mount(l,ord=2,direction=1,change=false){
  const frame=change&&current()!==l?captureLook():null;
  const previous=mode,detail=detailsOn,amount=spread;
  if(!cache.has(l.key)){
   if(cache.size>=3)cache.delete(cache.keys().next().value);
   cache.set(l.key,separate(l));
  }
  const {layers,before}=cache.get(l.key);
  const label='男装 · '+index(looks.indexOf(l))+' / '+looks.length+' · '+l.pose;
  apply(layers,before,label,ord,null,'male');
  if(change){
   if(previous!==mode)show(previous);
   if(detail)setDetail(true);
   if(previous==='spread')gap(amount*100);
   animateLook(frame,direction);
  }
 }
 async function open(){await load();mount(last)}
 function choose(l,ord,dir){
  const prior=current();
  if(!prior)return;
  if(l===prior){
   selectLayer(part(ord));active.visible=true;active.opacity=100;refresh();return;
  }
  mount(l,ord,dir||Math.sign(looks.indexOf(l)-looks.indexOf(prior)),true);
 }
 function pair(l,ord,i){
  return looks.find(v=>ord===2?v.top===i&&v.bottom===l.bottom:v.top===l.top&&v.bottom===i);
 }
 function step(dir){
  const l=current(),length=category===2?tops.length:lowers.length;
  const slot=category===2?l.top:l.bottom;
  choose(pair(l,category,(slot+dir+length)%length),category,dir);
 }
 function paintThumb(c,l,ord){
  if(c.dataset.key===l.key)return;
  const g=c.getContext('2d'),x=l.waist[0],col=Number(l.key[1])*512;
  g.clearRect(0,0,c.width,c.height);g.imageSmoothingQuality='high';
  const size=ord===2?373:421;
  g.drawImage(sheets.get(l.key[0]),col+Math.max(0,Math.min(512-size,x-size/2)),ord===2?125:392,
    size,ord===2?414:620,0,0,c.width,c.height);
  c.dataset.key=l.key;
 }
 function sync(){
  const l=current();
  last=l;
  $('menPoseText').textContent=index(looks.indexOf(l))+' · '+l.pose;
  $('menPose').setAttribute('aria-label','当前姿势为'+l.pose+'，下一套造型');
  for(const [id,ord,names] of [['menUppers',2,tops],['menLowers',3,lowers]]){
   const idx=ord===2?l.top:l.bottom;
   $(ord===2?'menUpperName':'menLowerName').textContent=names[idx][1];
   Array.from($(id).children).forEach((b,i)=>{
    b.setAttribute('aria-pressed',idx===i&&part(ord).visible);
    paintThumb(b.firstChild,pair(l,ord,i),ord);
   });
  }
  for(const [id,verb] of [['bookPrev','上一件'],['bookNext','下一件'],['backLook','上一件'],['nextLook','下一件']]){
   const title=verb+(category===2?'上衣':'下装');
   $(id).title=title;$(id).setAttribute('aria-label',title);
  }
 }
 function gallery(){
  modal('男装造型 · 12 套','<div id="menGallery"></div>');
  for(const l of looks){
   const b=document.createElement('button'),c=imgCanvas(W/2,H/2),g=c.getContext('2d');
   g.scale(.5,.5);g.imageSmoothingQuality='high';studio(g,l);draw(g,l);
   const label=document.createElement('small');
   label.textContent=tops[l.top][2]+' · '+lowers[l.bottom][2];
   b.append(c,document.createTextNode(l.pose),label);
   b.setAttribute('aria-pressed',l===current());b.dataset.look=l.key;
   b.onclick=()=>{dlg.close();choose(l,2)};
   $('menGallery').append(b);
  }
  dlg.scrollTop=0;
 }
 function bind(){
  button('menAll',gallery);
  button('menPose',()=>choose(looks[(looks.indexOf(current())+1)%looks.length],2,1));
  for(const [id,ord,items] of [['menUppers',2,tops],['menLowers',3,lowers]]){
   items.forEach(([key,name,short],i)=>{
    const b=document.createElement('button');
    b.setAttribute(ord===2?'data-men-top':'data-men-bottom',key);b.title=name;
    b.setAttribute('aria-label',name);
    b.append(ord===2?imgCanvas(187,207):imgCanvas(211,310),document.createTextNode(short));
    b.onclick=()=>choose(pair(current(),ord,i),ord);
    $(id).append(b);
   });
  }
 }
 return {open,bind,sync,step};
})();
