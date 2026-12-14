// All ranges below describe the wearer, never the circumference of a garment.
globalThis.DrapeFit=(()=>{
 const base={height:165,weight:54,shoulder:38,chest:86,waist:68,hips:92};
 const bases={female:base,male:{height:178,weight:73,shoulder:45,chest:97,waist:81,hips:98}};
 const maleChart=[
  ['XXS',35,39,72,81,54,64,73,83],['XS',37,41,80,87,62,70,81,89],
  ['S',39,43,86,93,69,77,88,95],['M',42,46,92,99,76,84,94,101],
  ['L',44,48,98,106,83,91,100,108],['XL',46,50,105,114,90,100,107,117],
  ['2XL',48,53,113,124,99,111,116,127],['3XL',51,56,123,135,110,124,126,139]
 ];
 const fields={height:['身高',130,220],weight:['体重',30,200],shoulder:['肩宽',25,65],chest:['胸围',55,180],waist:['腰围',40,175],hips:['臀围',60,185]};
 const keys={top:['shoulder','chest','waist'],bottom:['waist','hips'],dress:['shoulder','chest','waist','hips']};
 const example=[
  ['XXS',[31,35],[68,77],[49,59],[73,83]],
  ['XS',[33,36],[75,82],[56,64],[80,88]],
  ['S',[35,38],[80,86],[61,68],[86,92]],
  ['M',[37,40],[85,92],[66,74],[90,98]],
  ['L',[39,42],[91,99],[73,81],[97,105]],
  ['XL',[41,44],[98,106],[80,89],[104,114]],
  ['2XL',[43,46],[105,114],[88,98],[113,123]],
  ['3XL',[45,49],[113,124],[97,108],[122,132]]
 ];
 // Body Size from the US product page for 462612. Convert inches to cm.
 const rib=[
  ['XXS',null,[29.5,32],[22.5,24.75]],['XS',null,[31,33.5],[24,26.5]],
  ['S',null,[32.75,35],[25.5,28]],['M',null,[34.25,36.5],[27.25,29.5]],
  ['L',null,[36.5,39],[29.5,32]],['XL',null,[39,41.25],[32,34.25]]
 ];
 const products={
  rib:{role:'top',name:'宽罗纹针织衫',source:'优衣库美国站 · 462612 人体尺码表',url:'https://www.uniqlo.com/us/en/products/E462612-000/00?colorDisplayCode=25&sizeDisplayCode=001'},
  belt:{role:'bottom',name:'系带阔腿裤',source:'优衣库美国站 · 452598 仅核实了尺码名称',url:'https://www.uniqlo.com/us/en/products/E452598-000/00'}
 };
 // A product chart must never follow a similar-looking item or file name.
 // Recognize only the exact source JPEGs and their local PNG conversions.
 const catalog={
  '2e3a9252a1398ff9d57405279bba9df55cb001231b8ecf480e350d928f2a1f8a':'rib',
  '6154fd76656e6a635152343f68fa0f045df3355125dbc0e7aca92ab82514e1d9':'rib',
  '818844573ed459be841b646e862b0d27a47cc2b7acc988acf3e15639841ce16d':'belt',
  'b9ad163f3aae2da8c1857770ac77672edeb42bb4af350d4aa813c820a5deb621':'belt'
 };
 async function productKey(file){
  if(!globalThis.crypto?.subtle||file.size>16000000)return;
  const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer()));
  return catalog[Array.from(hash,v=>v.toString(16).padStart(2,'0')).join('')];
 }
 function chart(id,role,sex='female'){
  const demo=sex==='male'&&!products[id]?maleChart.map(([label,...v])=>[label,v.slice(0,2),v.slice(2,4),v.slice(4,6),v.slice(6,8)]):example;
  return (id==='rib'?rib:demo).map(([label,...cols],i)=>{
   const r={label:id==='belt'?String(i*2):label};
   for(const k of keys[role]){
    let range=cols[keys.dress.indexOf(k)];
    if(range)r[k]=range.map(n=>id==='rib'?Math.round(n*25.4)/10:n);
   }
   return r;
  });
 }
 const clamp=(x,l=0,h=1)=>Math.max(l,Math.min(x,h));
 // Art-directed proportions for the sample portrait. These are alternative
 // silhouettes at the same weight, not anthropometric measurements.
 const profiles={
  balanced:{name:'均衡',offset:[0,0,0,0]},
  upper:{name:'肩胸偏宽',offset:[.065,.085,-.018,-.057]},
  middle:{name:'腰腹偏宽',offset:[-.018,.015,.119,-.033]},
  lower:{name:'臀腿偏宽',offset:[-.042,-.056,-.026,.084]}
 };
 // A starting point for width is the square root of volume per unit
 // length. Limit extrapolation as the pose moves far from the source.
 function volume(m,reference=base){
  const area=Math.log(m.weight/reference.weight)-Math.log(m.height/reference.height);
  return .46*Math.tanh(area/.92);
 }
 function linked(model,profile='balanced',locked={},reference=base){
  const m={...model};
  for(const k of ['height','weight']){
   if(!Number.isFinite(m[k])||m[k]<fields[k][1]||m[k]>fields[k][2])return m;
  }
  const v=volume(m,reference),h=Math.log(m.height/reference.height);
  const growth=[.38*v+.48*h,.9*v+.14*h,1.17*v,.84*v+.22*h];
  const offsets=profiles[profile].offset;
  // Always start at the same reference. Repeated preset changes or moving
  // a slider back to the start must not accumulate rounding differences.
  keys.dress.forEach((k,i)=>{
   if(locked[k])return;
   const width=reference[k]*Math.exp(growth[i]+offsets[i]);
   m[k]=clamp(Math.round(width*2)/2,fields[k][1],fields[k][2]);
  });
  return m;
 }
 const validLabel=s=>typeof s==='string'&&/^(?:[1-9]?[XSML]{1,5}|[0-9]{1,3})$/.test(s);
 function check(rows,role){
  if(!Object.hasOwn(keys,role)||!Array.isArray(rows)||!rows.length||rows.length>18)throw Error('尺码表需要 1 至 18 行。');
  const cols=keys[role].filter(k=>rows.some(r=>r[k]!=null));
  if(!cols.length)throw Error('请填写至少一列适穿范围。');
  const seen=new Set();
  for(const [i,r] of rows.entries()){
   if(!validLabel(r.label)||seen.has(r.label))throw Error('请使用不重复的尺码，例如 S、XL 或 38。');
   seen.add(r.label);
   for(const k of cols){
    const [a,b]=r[k]||[];
    if(!Number.isFinite(a)||!Number.isFinite(b)||a<10||b>260||a>b||i&&(a<rows[i-1][k][0]||b<rows[i-1][k][1]))
     throw Error('请按从小到大填写每个尺码的'+fields[k][0]+'范围，或将该列全部留空。');
   }
  }
  return cols;
 }
 function validate(model){
  for(const [k,[n,lo,hi]] of Object.entries(fields))
   if(!Number.isFinite(model[k])||model[k]<lo||model[k]>hi)throw Error(n+'应为 '+lo+'–'+hi+(k==='weight'?' kg':' cm')+'。');
 }
 function assess(model,rows,role){
  validate(model);
  const cols=check(rows,role);
  const options=rows.map(row=>{
   const above=[],below=[];let distance=0,slack=0;
   for(const k of cols){
    const [a,b]=row[k],value=model[k],step=Math.max(k==='shoulder'?2:5,b-a);
    if(value>b)above.push(k);if(value<a)below.push(k);
    const deviation=((a+b)/2-value)/step;
    distance+=Math.abs(deviation);
    slack+=deviation;
   }
   const fits=!above.length&&!below.length;
   const fit=above.length?'snug':below.length?(slack/cols.length>1.55?'oversized':'relaxed'):'regular';
   const explain=(list,text)=>list.length?list.map(k=>fields[k][0]).join('、')+text:'';
   const note=[explain(above,'超出上限'),explain(below,'低于下限')].filter(Boolean).join('，');
   return {size:row.label,role,distance,fit,fits,note,slack:slack/cols.length};
  });
  const matches=options.filter(o=>o.fits).sort((a,b)=>a.distance-b.distance);
  const nearest=options.reduce((a,b)=>a.distance<b.distance?a:b);
  return {options,cols,best:matches[0]?.size,range:options.filter(o=>o.fits).map(o=>o.size),nearest:nearest.size};
 }
 function choice(model,rows,role,label,sampleBody=base){
  const r=assess(model,rows,role);
  const normal=r.best||r.nearest;
  const opt=r.options.find(o=>o.size===label)||r.options.find(o=>o.size===normal);
  const sample=assess(sampleBody,rows,role);
  const reference=sample.best||sample.nearest;
  const scale=grade(rows,role,opt.size,reference);
  let relative=1;
  if(rows.length>1){
   // The chart chooses a label. Once chosen, only the wearer's dimensions
   // and the garment grade determine ease. Switching from automatic to the
   // same manual size must not change the fit or move a trouser hem.
   const growth=r.cols.reduce((sum,k)=>sum+Math.log(model[k]/sampleBody[k]),0)/r.cols.length;
   const ease=.105*Math.tanh(.54*growth/.105);
   relative=clamp(scale*Math.exp(-ease),.76,1.29);
  }
  return {...opt,reference,relative,scale};
 }
 // Body space, garment size and the camera have separate transforms.
 const smooth=t=>(t=clamp(t),t*t*(3-2*t));
 // The midpoint ratio estimates a whole-piece scale when only wearer ranges
 // are available. A monotone curve limits extrapolation far from the sample.
 function grade(rows,role,label,reference){
  const current=rows.find(r=>r.label===label),baseRow=rows.find(r=>r.label===reference);
  if(!current||!baseRow||current===baseRow)return 1;
  const cols=keys[role].filter(k=>current[k]&&baseRow[k]);
  const mid=(r,k)=>r[k][0]+r[k][1];
  const ratio=cols.reduce((v,k)=>v+Math.log(mid(current,k)/mid(baseRow,k)),0)/Math.max(1,cols.length);
  const steps=rows.indexOf(current)-rows.indexOf(baseRow);
  const log=.82*ratio+.18*steps*.065;
  return Math.exp(.245*Math.tanh(log/.245));
 }
 function geometry(m,upper,lower,sampleBody=base){
  const t=(m.height-sampleBody.height)/sampleBody.height;
  const volumeChange=Math.expm1(volume(m,sampleBody));
  const ratio=key=>m[key]/sampleBody[key]-1;
  const shoulder=ratio('shoulder'),bust=ratio('chest');
  // Linked girths already include weight. Adding it here again also
  // changes a measured waist when its user explicitly holds it fixed.
  const waist=easeLimit(ratio('waist')*.88,.26,.23);
  const hips=easeLimit(ratio('hips')*.89,.245,.21);
  const legs=clamp(.59*volumeChange+.55*hips,-.31,.52);
  const arms=clamp(.87*volumeChange+.32*bust+.18*shoulder,-.30,.51);
  // The top of the head changes elevation. Keep a fixed area above the
  // default model, then compress the very tall end without clipping hair.
  const rise=t<.085?t:.085+.068*(1-Math.exp(-14.7*(t-.085)));
  return {shoulder,bust,waist,hips,legs,arms,height:rise,camera:.865,
   upper:upper?.relative??1,lower:lower?.relative??1};
 }
 const neutral={...geometry(base),camera:1};
 function diff(to,from=neutral){
  // Never include the garment allowance in the projection of the person.
  return Object.fromEntries(Object.keys(neutral).map(k=>[k,
   k==='upper'||k==='lower'||k==='camera'?to[k]/from[k]-1:(to[k]-from[k])/(1+from[k])]));
 }
 const read=c=>c.getContext('2d').getImageData(0,0,c.width,c.height);
 const make=(width,height)=>Object.assign(document.createElement('canvas'),{width,height});
 function bounds(c){
  const {width:W,height:H}=c,d=read(c).data;
  let left=W,top=H,right=-1,bottom=-1;
  for(let i=0;i<W*H;i++)if(d[i*4+3]>=32){
   const x=i%W,y=i/W|0;
   if(x<left)left=x;if(x>right)right=x;
   if(y<top)top=y;if(y>bottom)bottom=y;
  }
  return [left,top,right-left+1,bottom-top+1];
 }
 function frame(person,box){
  const {width:W,height:H}=person,[left,top,width,height]=box;
  const pixels=read(person).data;
  // Use the thickest uninterrupted run, so a bag or raised arm cannot move
  // the axis of the waist and chest when selecting a different outfit.
  function center(pos){
   const values=[];
   for(let d=-3;d<=3;d++){
    const row=W*(Math.round(top+pos*height)+d);
    let start=0,longest=0,best=0;
    for(let x=0;x<=W;x++){
     if(x<W&&pixels[4*(x+row)+3]>128)continue;
     if(x-start>longest){longest=x-start;best=(start+x-1)*.5}
     start=x+1;
    }
    if(longest)values.push(best);
   }
   return values.length?values.sort((a,b)=>a-b)[values.length>>1]:left+width/2;
  }
  // Use only the person's alpha, before a skirt or wide trousers cover
  // the knees. Track the centre of the stance and where the legs part.
  const legPath=[];
  let tracked;
  for(let i=0;i<=44;i++){
   const y=Math.round(top+height*(.5+i*.01)),runs=[];
   for(let x=0,start=0;x<=W;x++){
    if(x<W&&pixels[4*(y*W+x)+3]>128)continue;
    if(x-start>height*.019)runs.push({start,end:x,w:x-start,c:(start+x)*.5});
    start=x+1;
   }
   if(!runs.length){legPath.push(legPath.at(-1)||[left+width/2,0,.09*height]);continue}
   // A handbag can be wider than the leg next to it. Follow the previous
   // pair downwards, even when an accessory briefly joins the silhouette.
   const cost=run=>tracked?Math.min(...tracked.map(x=>Math.abs(run.c-x)))-.22*run.w:-run.w;
   let [a,b]=runs.sort((a,b)=>cost(a)-cost(b));
   if(b&&Math.min(a.w,b.w)<.34*Math.max(a.w,b.w)){if(b.w>a.w)a=b;b=null}
   if(b&&a.start>b.start)[a,b]=[b,a];
   if(b){
    for(const [run,index] of [[a,0],[b,1]]){
     if(tracked)run.c=clamp(run.c,tracked[index]-height*.011,tracked[index]+height*.011);
    }
    tracked=[a.c,b.c];
   }else tracked=[a.c-a.w*.25,a.c+a.w*.25];
   const split=b?smooth((b.start-a.end)/(height*.06)):0;
   const apart=b?split*(b.c-a.c)*.5:0;
   const rad=b?(b.c-a.c)*.5-apart+Math.min((a.w+b.w)*.25,Math.min(a.w,b.w)*.62):a.w*.5;
   legPath.push([(tracked[0]+tracked[1])*.5,apart,rad]);
  }
  const legs=legPath.map((pair,i)=>pair.map((_,k)=>{
   let sum=0;
   for(let j=-5;j<=5;j++)sum+=(6-Math.abs(j))*legPath[clamp(i+j,0,44)][k];
   return sum/36;
  }));
  return {W,H,top,height,upper:center(.217),lower:center(.418),waist:center(.345),legs};
 }
 // Source-pixel landmarks from the bundled local pose model, registered
 // once on the 24 studio portraits (440 × 887) and accessory poses
 // (832 × 1248). Pairs run screen left/right for shoulder, elbow, wrist,
 // index knuckle and hip. Last value indicates the shoulder depth offset.
 const fittings={
  'blue-jeans':[168,194,292,194,113,294,301,287,174,352,306,349,197,366,295,364,199,410,272,410,65],
  'blue-pleat':[170,192,289,203,149,316,308,309,127,419,310,228,125,453,297,200,195,404,270,404,148],
  'blue-ivory':[166,199,299,199,141,320,312,310,91,423,338,402,87,449,339,430,196,406,274,404,40],
  'blue-slacks':[169,198,294,196,161,323,291,304,156,434,318,352,158,466,326,368,213,409,293,404,75],
  'red-jeans':[166,201,296,199,140,321,312,298,103,419,303,346,102,448,294,358,199,409,274,410,-28],
  'red-pleat':[167,194,297,195,145,303,291,292,172,389,271,371,185,412,268,396,196,400,270,403,92],
  'red-ivory':[175,197,287,199,196,319,301,302,284,398,312,393,306,419,316,424,201,414,266,416,270],
  'red-slacks':[169,196,295,198,114,297,326,287,150,384,307,314,167,398,287,325,203,406,281,406,-37],
  'stripe-jeans':[163,192,295,195,149,312,302,292,128,417,298,340,125,451,292,355,194,399,268,398,23],
  'stripe-pleat':[170,189,288,200,144,298,291,316,113,204,349,406,109,177,367,432,198,404,260,409,188],
  'stripe-ivory':[164,189,288,200,145,299,293,316,112,199,332,414,103,177,340,444,192,398,267,400,92],
  'stripe-slacks':[167,188,302,195,119,285,300,293,194,318,306,335,214,322,300,355,199,408,278,411,27],
  'polo-jeans':[169,192,291,198,118,281,299,297,171,350,331,380,192,364,335,405,205,407,274,409,204],
  'polo-pleat':[168,198,297,203,148,325,317,307,109,438,359,377,103,472,366,405,196,410,271,411,112],
  'polo-ivory':[159,197,279,203,123,315,287,319,156,245,328,414,167,215,339,443,180,415,251,414,195],
  'polo-slacks':[163,198,302,198,141,324,306,299,105,434,321,365,106,465,323,378,202,415,285,411,40],
  'tweed-jeans':[172,200,300,200,142,307,315,295,171,225,310,351,180,200,299,367,200,415,277,417,31],
  'tweed-pleat':[166,203,296,207,146,332,300,311,106,442,326,341,104,473,336,351,195,416,275,417,-5],
  'tweed-ivory':[173,200,286,207,200,325,302,317,262,421,305,413,285,445,304,444,197,413,258,412,191],
  'tweed-slacks':[166,200,292,203,159,325,294,298,136,436,308,335,133,469,312,347,203,403,279,400,5],
  'denim-jeans':[167,196,299,198,147,326,306,296,123,443,304,357,123,472,298,370,198,409,280,412,26],
  'denim-pleat':[177,197,292,197,195,313,297,305,236,412,276,403,251,440,269,436,193,401,258,405,204],
  'denim-ivory':[174,194,291,198,158,311,305,312,230,267,365,386,260,255,383,413,196,408,264,411,251],
  'denim-slacks':[167,194,296,196,145,326,290,303,113,435,315,360,108,465,321,374,208,417,291,413,55],
  'basic':[336,274,513,281,315,458,528,434,301,620,564,542,308,667,565,583,379,575,485,576,253],
  'raised':[333,272,512,279,311,439,526,433,257,297,562,542,247,252,564,578,376,574,481,575,172],
  'bag':[336,276,512,282,311,459,528,434,262,612,562,541,252,658,564,578,376,571,482,573,245],
  'shades':[335,277,510,281,310,464,526,430,274,620,564,539,275,670,566,577,377,569,481,572,257]
 };
 // Attach landmarks to the immutable source, never to the last preview.
 // Imported photos use the on-device detector. An undetected joint falls
 // back to a conservative standing pose based on the visible silhouette.
 function markPose(body,key){
  if(!body)return;
  if(typeof key==='string'){
   if(Object.hasOwn(fittings,key))body.joints=fittings[key];
   return;
  }
  if(!key?.[24]||!body.c)return;
  const {width:W,height:H}=body.c;
  const left=key[12].x<key[11].x?12:11,right=23-left;
  const order=[left,right,left+2,right+2,left+4,right+4,left+8,right+8,left+12,right+12];
  const coords=order.flatMap(i=>[key[i].x*W,key[i].y*H]);
  const span=coords[2]-coords[0],height=body.box[3];
  if(!coords.every(Number.isFinite)||span<height*.065||span>height*.31||
    Math.min(key[left].visibility,key[right].visibility)<.55||
    (coords[17]+coords[19]-coords[1]-coords[3])/2<.12*height)return;
  coords.push(((key[right].z-key[left].z)||0)*W);
  body.joints=coords;
 }
 // Width is measured between the shoulders. A girth, instead, is the
 // perimeter of a section. Fit an ellipse with both lateral and depth
 // changes, then project it at this portrait's turn to the camera.
 function section(ratio,turn){
  const perimeter=(a,b)=>Math.PI*(3*(a+b)-Math.sqrt((3*a+b)*(a+3*b)));
  const b0=.72,rest=perimeter(1,b0),a=Math.pow(ratio,.63);
  let lo=.05,hi=3;
  for(let i=0;i<18;i++){
   const b=(lo+hi)/2;
   if(perimeter(a,b)<rest*ratio)lo=b;else hi=b;
  }
  const b=ratio===1?b0:(lo+hi)*.5;
  const radius=(x,y)=>Math.sqrt(x*x*(1-turn*turn)+y*y*turn*turn);
  return {width:radius(a,b)/radius(1,b0),depth:b/b0};
 }
 function fallback(f){
  const {upper:x,lower:c,height:h,top}=f,s=top+h*.202,r=h*.077;
  return [x-r,s,x+r,s,x-r*1.27,s+.14*h,x+r*1.27,s+.14*h,
   x-r*1.4,s+.27*h,x+r*1.4,s+.27*h,x-r*1.4,s+.31*h,x+r*1.4,s+.31*h,
   c-r*.63,top+h*.46,c+r*.63,top+h*.46,0];
 }
 // Smooth the outer end of the slider range. A single frontal exposure
 // has only so much visible material between the neck and sleeve seam.
 function easeLimit(v,linear,room){
  return Math.abs(v)<=linear?v:Math.sign(v)*(linear+room*Math.tanh((Math.abs(v)-linear)/room));
 }
 function upperMesh(f,g){
  const fullness=g.arms||0;
  if(Math.abs(g.shoulder)<1e-6&&Math.abs(g.bust)<1e-6&&!fullness)return;
  const {W,H,height:h,top}=f,J=f.joints||fallback(f);
  const cx=(J[0]+J[2])/2,cy=(J[1]+J[3])/2,half=(J[2]-J[0])/2;
  const hipX=(J[16]+J[18])/2,hipY=(J[17]+J[19])/2;
  const turn=clamp(J[20]/h*1.72,-.60,.60);
  const span=clamp((hipY-cy)/h,.21,.31)*h;
  const shoulder=easeLimit(g.shoulder,.17,g.shoulder>0 ? .16 : .095);
  const girth=section(1+easeLimit(g.bust,.22,g.bust>0 ? .215 : .11),turn);
  const radius=clamp(half*.94,h*.067,h*.087);
  const side=radius*(girth.width-1),front=radius*(girth.depth-1);
  const arms=[0,2].map(i=>{
   const sign=i===0?-1:1;
   const sx=J[i],sy=J[i+1],ex=J[i+4],ey=J[i+5],wx=J[i+8],wy=J[i+9];
   const kx=J[i+12],ky=J[i+13];
   const raised=wy<ey-.014*h,across=Math.abs(wx-cx)<half*.84;
   // Keep an occupied wrist still. Let the elbow follow the joint instead
   // of thickening the arm at the height of a larger bust.
   const sd=sign*half*shoulder,yd=(sy-cy)*shoulder;
   const room=sign*side+turn*front*.43;
   const elbow=(raised||across) ? .135 : .53;
   const ed=elbow*sd+(raised ? .24 : .59)*room;
   const ux=ex-sx,uy=ey-sy,len2=Math.max(1,ux*ux+uy*uy);
   const angle=clamp(((elbow-1)*sd*uy+yd*ux)/len2,-.24,.24);
   const vx=wx-ex,vy=wy-ey,v2=Math.max(1,vx*vx+vy*vy);
   const hx=kx-wx,hy=ky-wy,h2=Math.max(1,hx*hx+hy*hy);
   return {sx,sy,ex,ey,wx,wy,ux,uy,len2,vx,vy,v2,hx,hy,h2,sd,yd,ed,angle,room,raised,across,sign};
  });
  // Solve on a 2-D lattice in the source pose. The shoulder tips and arm
  // segments move as joints. The torso has its own outline and a stable
  // collar. The same inverse map is sampled by every RGBA layer and mask.
  const step=Math.max(1,Math.round(h/175)),left=Math.max(0,Math.floor(cx-h*.32));
  const start=Math.max(0,Math.floor(top+.134*h));
  const cols=2+Math.ceil((Math.min(W,cx+h*.32)-left)/step);
  const rows=2+Math.ceil((Math.min(H,cy+.221*h)-start)/step);
  if(rows<4||cols<4)return;
  const n=cols*rows,dx=new Float32Array(n),dy=new Float32Array(n),pin=new Float32Array(n);
  for(let r=1;r<rows-1;r++){
   const y=start+r*step,v=(y-cy)/span;
   const axis=cx+(hipX-cx)*clamp(v,0,1);
   for(let c=1;c<cols-1;c++){
    const x=left+c*step,k=r*cols+c,u=(x-axis)/radius;
    const a=x<cx?arms[0]:arms[1],s=(y-a.sy)/h;
    const outward=Math.abs(x-cx)/half;
    const edge=smooth((Math.min(x,W-1-x))/(h*.049))*smooth((.29-Math.abs(x-cx)/h)/.075);
    const head=smooth((y-top-h*.143)/(.031*h));
    const collar=smooth((outward-.41)/.53);
    const clavicle=collar*smooth((s+.064)/.046)*(1-smooth((s-.003)/.126));
    const round=smooth((v+.03)/.264)*(1-smooth((v-.276)/.371));
    const wall=clamp(u,-1,1);
    // The placket at center front stays nearly straight. Volume rolls
    // around the sides and takes up a little vertical fabric as well.
    let tx=a.sd*clavicle*(1-.54*round)+round*(side*wall+turn*front*.43);
    let ty=a.yd*clavicle+round*front*.125*(1-wall*wall);
    const ax=x-a.sx,ay=y-a.sy;
    const along=clamp((ax*a.ux+ay*a.uy)/a.len2);
    const rx=ax-a.ux*along,ry=ay-a.uy*along;
    const distance=Math.hypot(rx,ry)/h;
    const cap=(1-smooth((distance-.021)/.043))*smooth((outward-.40)/.47);
    // Rotate each arm's cross-section around its bone. Add volume across
    // the limb, not along its length or through the hand.
    // Give the upper arm clearance beside the ribcage, with a little more
    // room on the far side when the torso is turned towards the camera.
    const room=a.room*(a.raised ? .56 : .70+.21*a.sign*turn);
    const muscle=fullness*(.78+.22*Math.sin(along*Math.PI))*(1-smooth((distance-.029)/.03));
    const armX=a.sd+(a.ed-a.sd)*along+a.angle*ry+round*(room-a.room*(a.raised ? .24 : .59)*along)*smooth(s/.033)+rx*muscle;
    const armY=a.yd*(1-along)-a.angle*rx+ry*muscle;
    tx+=(armX-tx)*cap;ty+=(armY-ty)*cap;
    let fixed=0,handX=0;
    for(const b of arms){
     const wx=x-b.wx,wy=y-b.wy;
     const digit=clamp((wx*b.hx+wy*b.hy)/b.h2,0,1.33);
     const hand=Math.hypot(wx-b.hx*digit,wy-b.hy*digit)/h;
     // Wrist to fingertips is one rigid area, not an exported hand layer.
     const rigid=1-smooth((hand-.028)/.029);
     if(rigid>fixed){
      fixed=rigid;
      // A hand in front of the bust shifts as a whole with the new
      // depth. The original hand width and finger spacing stay fixed.
      handX=b.across&&b.raised?turn*front*.44:0;
     }
     const rel=clamp(((x-b.ex)*b.vx+(y-b.ey)*b.vy)/b.v2);
     const fx=x-b.ex-b.vx*rel,fy=y-b.ey-b.vy*rel;
     const dist=Math.hypot(fx,fy)/h;
     const forearm=(1-smooth((dist-.015)/.031))*smooth((rel+.16)/.39);
     const follow=b.ed*(1-smooth(rel/.91));
     const tissue=fullness*.65*(1-smooth((rel-.25)/.67));
     tx+=forearm*(follow+fx*tissue-tx);ty+=forearm*(fy*tissue-ty);
    }
    const keep=head*edge*(1-smooth((v-.565)/.255));
    dx[k]=(tx*(1-fixed)+handX*fixed)*keep;dy[k]=ty*(1-fixed)*keep;
    const tip=Math.hypot(ax,ay)/h;
    if(tip<.009&&fixed<.01){
     dx[k]=a.sd+a.angle*ry;
     dy[k]=a.yd-a.angle*rx;
    }
    pin[k]=fixed>.985||!head||!edge||tip<.009?1:Math.max(0,1-distance/.016);
   }
  }
  // Relax the cloth between constraints. Limit local strain so adjacent
  // vertices cannot swap places even at the ends of the measurement range.
  const limit=step*.45;
  for(let round=0;round<10;round++)for(let r=1;r<rows-1;r++){
   for(let k=r*cols+1,end=(r+1)*cols-1;k<end;k++){
    const w=.21*(1-pin[k]);
    if(w===0)continue;
    dx[k]+=w*(dx[k-1]+dx[k+1]+dx[k-cols]+dx[k+cols]-4*dx[k]);
    dy[k]+=w*(dy[k-1]+dy[k+1]+dy[k-cols]+dy[k+cols]-4*dy[k]);
    const lo=Math.max(dx[k-1],dx[k+1])-limit,hi=Math.min(dx[k-1],dx[k+1])+limit;
    dx[k]=lo>hi?(lo+hi)*.5:clamp(dx[k],lo,hi);
   }
  }
  // At a raised wrist, two constraints can be only a few pixels apart.
  // Distribute the excess over neighboring cells instead of pinching a
  // cuff into a fold or stretching a finger at an extreme setting.
  function limitEdge(i,j,maxX,maxY){
   const a=dx[j]-dx[i],b=dy[j]-dy[i];
   if(Math.abs(a)<=maxX&&Math.abs(b)<=maxY)return;
   const x=a-clamp(a,-maxX,maxX),y=b-clamp(b,-maxY,maxY);
   const k=(1.01-pin[i])/(2.02-pin[i]-pin[j]);
   dx[i]+=k*x;dx[j]-=(1-k)*x;
   dy[i]+=k*y;dy[j]-=(1-k)*y;
   return true;
  }
  for(let pass=0;pass<12;pass++){
   let count=0;
   for(let j=cols+1;j<n-cols-1;j++){
    if(j%cols===0)continue;
    if(limitEdge(j,j-1,limit,step*.14))count++;
    if(limitEdge(j,j-cols,step*.51,step*.17))count++;
   }
   if(!count)break;
  }

  // A final constrained sweep prevents any combination of two adjacent
  // pins from inverting a cell. Keep both edges fixed in source space.
  for(let r=1;r<rows-1;r++){
   const first=r*cols,last=first+cols-1;
   for(let k=first+1;k<last;k++){
    dx[k]=clamp(dx[k],dx[k-1]-limit,dx[k-1]+limit);
    dy[k]=clamp(dy[k],dy[k-1]-step*.115,dy[k-1]+step*.115);
   }
   for(let k=last-1;k>first;k--){
    dx[k]=clamp(dx[k],dx[k+1]-limit,dx[k+1]+limit);
    dy[k]=clamp(dy[k],dy[k+1]-step*.115,dy[k+1]+step*.115);
   }
  }
  // The picture may end between mesh columns. The outside columns
  // remain pinned even after the scanline constraint passes.
  for(let i=0;i<n;i++){
   const x=left+i%cols*step,room=Math.max(0,Math.min(x,W-step-1-x)*.41);
   dx[i]=clamp(dx[i],-room,room);
  }
  return {left,start,step,cols,rows,dx,dy,neck:top+.16*h,waist:top+.389*h,blend:.059*h};
 }
 // Intersect each projected mesh column with this scanline. Sampling
 // between the intersections gives one well-ordered inverse map even
 // where the upper arm meets a bent wrist. Use the same subpixel
 // coordinates for the person, clothing, accessories and masks.
 function invert(mesh,xmap,sy,H,W){
  const {left,start,step,cols,rows,dx,dy}=mesh;
  const v=(sy-start)/step;
  if(v<0||v>=rows-1)return;
  // Fade the elbow motion out before the waistband. The skirt, belt
  // and the base of a handbag must stay put when only the top changes.
  // Relaxation can move mesh cells just below the chin. Keep the entire
  // rigid head interval used by grid(), then blend into the shoulders.
  const lock=smooth((sy-mesh.neck)/(3*step))*smooth((mesh.waist-sy)/mesh.blend);
  if(!lock)return;
  let prevX=left,prevY=sy,x=0,changed=false;
  const ymap=new Float64Array(W);ymap.fill(sy);
  for(let c=1;c<cols;c++){
   let r=Math.floor(v),i=r*cols+c;
   while(r>0&&r*step+dy[i]>sy-start){r--;i-=cols}
   while(r<rows-2&&(r+1)*step+dy[i+cols]<=sy-start){r++;i+=cols}
   const f=clamp((sy-start-r*step-dy[i])/(step+dy[i+cols]-dy[i]));
   const sx=left+c*step,xx=sx+dx[i]*(1-f)+dx[i+cols]*f;
   const yy=sy-(dy[i]*(1-f)+dy[i+cols]*f);
   while(x<W&&xmap[x]<prevX)x++;
   while(x<W&&xmap[x]<=xx){
    if(xx!==sx||prevX!==sx-step||prevY!==sy||yy!==sy){
     const t=(xmap[x]-prevX)/Math.max(.0001,xx-prevX);
     xmap[x]=clamp(xmap[x]+lock*(sx+(t-1)*step-xmap[x]),0,W-1.001);
     ymap[x]=clamp(sy+lock*(prevY+(yy-prevY)*t-sy),0,H-1.001);
     changed=true;
    }
    x++;
   }
   prevX=xx;prevY=yy;
  }
  if(changed)return ymap;
 }
 // Anchors are measured on the source portrait. Use one height projection for
 // the wearer and everything they wear, with a level floor and a rigid head.
 function grid(f,g){
  const {W,H,top,height,upper}=f;
  const {shoulder,bust,waist,hips,legs,arms=0}=g;
  const camera=1+(g.camera||0),rise=g.height||0;
  if([shoulder,bust,waist,hips,legs,arms,rise,camera-1].every(n=>Math.abs(n)<1e-6))return null;
  const mesh=upperMesh(f,g);
  // A bag or an arm touching the waist can join its silhouette. Prefer
  // actual joint centres at the hip and constrain the waist to that axis.
  const J=f.joints,lower=J?(J[16]+J[18])/2:f.lower;
  const spine=J?((J[0]+J[2])/2+lower)/2:(upper+lower)/2;
  const mid=clamp(f.waist??spine,spine-height*.012,spine+height*.012);
  const bands=[[.245,0],[.315,.42*waist],[.366,.94*waist+.06*hips],[.43,hips*.81+.19*waist],[.493,hips],[.585,legs],[.697,legs*.74],[.787,legs*.81],[.864,legs*.39],[.929,0]];
  function widthAt(t){
   if(t<=.245||t>=.929)return 0;
   let j=1;
   while(t>bands[j][0])j++;
   const [a,p]=bands[j-1],[b,q]=bands[j];
   return clamp(p+(q-p)*smooth((t-a)/(b-a)),-.33,.64);
  }
  // A lowered hand can lie level with the hips, outside the shoulder mesh.
  // Translate the whole grip with its wrist. Follow the forearm between
  // elbow and wrist without pinching fingers against the edge of the photo.
  const grips=J&&(waist||hips)?[0,2].map(i=>{
   const wx=J[8+i],wy=J[9+i],hx=J[12+i]-wx,hy=J[13+i]-wy;
   const ex=J[4+i],ey=J[5+i],t=(wy+.4*hy-top)/height;
   const center=mid+(lower-mid)*smooth((t-.345)/.105);
   const limit=.084*height,hand=wx+.5*hx;
   const room=Math.max(0,Math.min(hand,W-hand)-Math.abs(hx)-.023*height);
   const move=clamp(clamp(hand-center,-limit,limit)*widthAt(t),-room*.39,room*.39);
   const from=clamp(ex-mid,-limit,limit)*widthAt((ey-top)/height);
   const ax=wx+move-ex-from,ay=wy-ey;
   return {x:wx+move,wy,hx,hy,h2:Math.max(1,hx*hx+hy*hy),ax,ay,a2:Math.max(1,ax*ax+ay*ay),
    move,from,lo:Math.min(ey,wy,wy+1.55*hy)-height*.063,hi:Math.max(ey,wy,wy+1.55*hy)+height*.063};
  }).filter(b=>b.wy>=top+.225*height):[];
  const rows=[],floor=top+height-1,axis=W*.5,dim=height*camera;
  const lift=Math.round(rise*dim)/dim;
  for(let y=0;y<H;y++){
   const u=1+(y-floor)/dim;
   const t=u<.16-lift?u+lift:u>=.925?u:.16+(u-.16+lift)*.765/(.765+lift);
   const sourceY=floor+(t-1)*height;
   const sy=clamp(sourceY,0,H-1.001),sy0=Math.floor(sy);
   const strength=widthAt(t);
   const active=grips.filter(b=>sy>=b.lo&&sy<=b.hi&&t>.245);
   const armBlend=smooth((t-.27)/.086),gripBlend=smooth((t-.245)/.022);
   const still=!strength&&Math.abs(sourceY-y)<1e-6&&camera===1;
   if(still&&!active.length&&(!mesh||sy<mesh.start||sy>=mesh.start+mesh.step*(mesh.rows-1)))continue;
   let cx=t<.345?upper+(mid-upper)*smooth((t-.23)/.115):mid+(lower-mid)*smooth((t-.345)/.105);
   let split=0,radius=height*(.101+.018*smooth((.31-t)/.1));
   if(f.legs&&t>.5&&t<.929){
    const index=(t-.5)*100,i=Math.floor(index),a=f.legs[i],b=f.legs[i+1];
    const mix=smooth((t-.5)/.12);
    cx+=mix*(a[0]+(b[0]-a[0])*(index-i)-cx);
    split=mix*(a[1]+(b[1]-a[1])*(index-i));
    radius+=mix*(Math.min(radius,(a[2]+(b[2]-a[2])*(index-i))*1.17)-radius);
   }
   const xmap=new Float32Array(W);
   let last=0;
   for(let x=0;x<W;x++){
    const orig=axis+(x-axis)/camera,dx=orig-cx,r=Math.abs(dx);
    // Keep the lower torso deformation away from the edge of the canvas.
    const taper=smooth((.325*height-r)/(.17*height))*smooth(Math.min(orig,W-1-orig)/(.067*height));
    // Separated calves gain thickness around their own axes, so changing
    // weight does not also widen the stance or pull the shoes apart.
    const local=split?dx-split*clamp(dx/(.70*split+.007*height),-1,1):dx;
    let shift=clamp(local,-radius,radius)*strength/(1+strength)*taper;
    for(const b of active){
     const px=orig-b.x,py=sy-b.wy;
     const fore=clamp(-(px*b.ax+py*b.ay)/b.a2);
     const fx=px+fore*b.ax,fy=py+fore*b.ay;
     const near=1-smooth((Math.sqrt(fx*fx+fy*fy)/height-.015)/.037);
     const follow=b.move+(b.from-b.move)*fore;
     shift+=armBlend*near*(follow+fx*arms*.42*(1-fore*.4)-shift);
     const along=clamp((px*b.hx+py*b.hy)/b.h2,0,1.55);
     const rx=px-along*b.hx,ry=py-along*b.hy;
     const grip=1-smooth((Math.sqrt(rx*rx+ry*ry)/height-.025)/.037);
     shift+=gripBlend*grip*(b.move-shift);
    }
    if(active.length){
     const room=Math.max(0,Math.min(orig,W-1-orig)*.68);
     shift=clamp(clamp(shift,-room,room),last-.85/camera,last+.54/camera);
     last=shift;
    }
    xmap[x]=clamp(orig-shift,0,W-1.001);
   }
   const ymap=mesh&&invert(mesh,xmap,sy,H,W);
   if(!still||ymap||active.length)rows.push({y,sy0,fy:sy-sy0,xmap,ymap});
  }
  return {W,H,rows};
 }
 function warp(src,map){
  if(!map)return src;
  const {W,H,rows}=map,c=Object.assign(document.createElement('canvas'),{width:W,height:H});
  const ctx=c.getContext('2d');ctx.drawImage(src,0,0,W,H);
  const image=ctx.getImageData(0,0,W,H),dst=image.data,s=dst.slice(),stride=W*4;
  for(const {y,sy0,fy:baseY,xmap,ymap} of rows){
   for(let x=0;x<W;x++){
    const row=ymap?ymap[x]|0:sy0,fy=ymap?ymap[x]-row:baseY;
    const sx=xmap[x],j=sx|0,fx=sx-j,i=(row*W+j)*4,k=(y*W+x)*4;
    const v0=(1-fx)*(1-fy)*s[i+3],v1=fx*(1-fy)*s[i+7],v2=(1-fx)*fy*s[i+stride+3],v3=fx*fy*s[i+stride+7],alpha=v0+v1+v2+v3;
    dst[k+3]=alpha;
    if(alpha>.01)for(let a=0;a<3;a++)dst[k+a]=(s[i+a]*v0+s[i+4+a]*v1+s[i+stride+a]*v2+s[i+stride+4+a]*v3)/alpha;
   }
  }
  ctx.putImageData(image,0,0);return c;
 }
 function mask(src,map,cloth){
  if(!map||!src)return src;
  const {W,rows}=map,dst=src.slice();
  // A mask lives on fabric, so fully transparent texels must not introduce
  // opaque slivers at a finger or a cuff when the fabric gets resampled.
  const pixels=cloth?.getContext('2d').getImageData(0,0,W,cloth.height).data;
  const weight=i=>pixels?pixels[i*4+3]:1;
  for(const {y,sy0,fy:baseY,xmap,ymap} of rows)for(let x=0;x<W;x++){
   const row=ymap?ymap[x]|0:sy0,fy=ymap?ymap[x]-row:baseY;
   const j=xmap[x]|0,i=row*W+j,fx=xmap[x]-j;
   const a=weight(i)*(1-fx)*(1-fy),b=weight(i+1)*fx*(1-fy),c=weight(i+W)*(1-fx)*fy,d=weight(i+W+1)*fx*fy;
   const alpha=a+b+c+d;
   dst[y*W+x]=alpha?Math.round((src[i]*a+src[i+1]*b+src[i+W]*c+src[i+W+1]*d)/alpha):255;
  }
  return dst;
 }
 function composeOn(bg,fg){
  const c=make(bg.width,bg.height),g=c.getContext('2d');g.drawImage(bg,0,0);g.drawImage(fg,0,0);return c;
 }
 function withMask(c,mask){
  if(!mask)return {c};
  const im=read(c),worn=make(c.width,c.height);
  for(let i=0;i<mask.length;i++)im.data[i*4+3]=im.data[i*4+3]*mask[i]/255;
  worn.getContext('2d').putImageData(im,0,0);
  return {c,mask,worn};
 }
 // A single body projection is shared by every size, both previews, and
 // the export. The clean scene is never passed through a deformation map.
 // The registered full-body portrait includes hidden backing pixels copied
 // from a different exposure. They must not reappear through the sides of
 // narrower pants, or as a seam across the shins under a shorter skirt.
 function prepareUnderlay(layers,fig){
  const model=layers[1];
  if(!layers[2]||!model.portrait||model.menswear)return;
  const {W,H,top,height}=fig,prior=model.portrait;
  const topCloth=read(layers[2].worn||layers[2].c).data;
  const lower=layers[3],bottom=lower?read(lower.worn||lower.c).data:null;
  const trousers=lower&&isPants(lower,fig);
  const views=new Map([[0,model.c]]);
  model.portrait=(u,d)=>{
   const key=Number(u)+2*Number(d);
   if(views.has(key))return views.get(key);
   const c=make(W,H),full=read(prior(u,d)),v=full.data,base=read(model.c).data;
   const rgb=new Uint32Array(v.buffer),clean=new Uint32Array(base.buffer);
   for(let y=0;y<H;y++){
    const t=(y-top)/height;
    for(let x=0,i=y*W;x<W;x++,i++){
     const a=i*4+3;
     if(d&&lower){
      if(trousers?t>=.839:t>.554){
       if(t>.69||!lower.mask||lower.mask[i]>199)rgb[i]=clean[i];
      }else if(bottom[a]>14&&(!lower.mask||lower.mask[i]>165))rgb[i]=0;
     }
     if(u&&topCloth[a]>24&&t>.155&&t<.54&&(!layers[2].mask||layers[2].mask[i]>165))rgb[i]=0;
    }
   }
   c.getContext('2d').putImageData(full,0,0);views.set(key,c);return c;
  };
 }
 function isPants(item,fig){
  return ['slacks','jeans'].includes(item.variant)||item.fitKey==='belt'||
    (!['pleat','ivory'].includes(item.variant)&&item.box[1]+item.box[3]>fig.top+fig.height*.865);
 }
 // A long sweater is drawn in front of a retained skirt. Recompute that
 // overlap from its new hem rather than reusing the old waist cut line.
 function joinHems(layers,pose){
  const top=layers[2],bottom=layers[3];
  if(!bottom?.alternate||!top?.trial||!top.drape&&!bottom.drape)return layers;
  const {fig,original}=pose,{W,H,height}=fig;
  const upper=read(top.worn||top.c).data,before=read(original[2].worn||original[2].c).data;
  const fabric=bottom.drape||bottom.c;
  const map=bottom.mask?.slice()||new Uint8Array(W*H).fill(255);
  // The longer field jacket ends below the pocket opening. Follow its
  // entire hem when a smaller jacket reveals more of the waistband.
  const depth=top.fitKey==='mens-field' ? .17 : .125;
  const start=Math.max(0,Math.floor(original[3].box[1]-.02*height)),end=Math.min(H,Math.ceil(start+depth*height));
  const pixels=read(fabric),lower=pixels.data,retained=read(bottom.alternate.worn||bottom.alternate.c).data;
  for(let i=W*start;i<W*end;i++){
   const j=4*i,a=j+3;
   // If a shorter knit uncovers the original hem, restore the skirt a
   // few rows beyond the old antialiased seam as well.
   const retreat=top.ratio<1&&(before[a]>4||before[a-4*W*5]>85);
   if((retreat||before[a]>4&&(map[i]<249||lower[a]<254))&&upper[a]<254&&retained[a]>140){
    for(let k=0;k<4;k++)lower[j+k]=retained[j+k];
    map[i]=255;
   }
   if(upper[a]&&lower[a]&&map[i])map[i]=Math.round(map[i]*(1-upper[a]/255));
  }
  const c=make(W,H);c.getContext('2d').putImageData(pixels,0,0);
  const part=withMask(c,map);
  layers[3]={...bottom,mask:map,worn:part.worn,drape:c};
  return layers;
 }
 function project(sources,desired){
  const body=sources[1],anchor=body.fitAnchor||neutral;
  const g=diff(desired,anchor);
  const f=frame(body.c,body.box);
  f.joints=body.joints;
  const map=grid(f,g);
  const original=sources.map(l=>{
   if(l.ordinal===0)return {...l,lit:undefined};
   const c=warp(l.registered||l.c,map);
   const item={...l,...withMask(c,mask(l.mask,map,l.c)),box:map?bounds(c):l.box};
   if(l.registered){
    item.registered=c;
    item.c=warp(l.c,map);
   }
   delete item.contact;delete item.handShade;
   if(l.alternate){
    const a=l.alternate;
    item.alternate=withMask(warp(a.c,map),mask(a.mask,map,a.c));
   }
   if(l.portrait){
    const views=new Map([[0,c]]);
    item.portrait=(u,d)=>{
     const key=Number(u)+2*Number(d);
     if(!views.has(key))views.set(key,warp(l.portrait(u,d),map));
     return views.get(key);
    };
   }
   return item;
  });
  const model=original[1],fig=frame(model.c,model.box);
  prepareUnderlay(original,fig);
  return {original,fig,anchor,desired,map,cache:new Map()};
 }
 // Reserve the largest size's envelope for all sizes. Changing selection
 // must not move the camera or cancel the difference in garment size.
 function focusBox([x,y,w,h],largest=1){
  const extra=Math.max(0,largest-1),padX=w*(.015+extra*.72);
  return [x-padX,y-h*(.02+extra*.11),w+2*padX,h*(1.04+extra*1.11)];
 }
 // Set the detail camera from source measurements, before applying the
 // shoulders, girth and clothing grade. Otherwise a wider shoulder can
 // cause the camera to pull back, making the head and hands look smaller.
 function fitView(item,person,delta,largest){
  const [x,y,w,h]=item.box,[,top,,height]=person.box;
  const scale=1+delta.camera,dim=scale*height,mid=item.c.width*.5;
  const floor=top+height-1,rise=Math.round(delta.height*dim);
  const at=v=>floor+(v-floor)*scale-rise*clamp((.925-(v-top)/height)/.765);
  const base=[mid+(x-mid)*scale,at(y),w*scale,at(y+h)-at(y)];
  const box=focusBox(base,largest);
  const room=Math.max(0,.048*dim-(base[0]-box[0]));
  box[0]-=room;box[2]+=2*room;
  return box;
 }
 function frameBox(box,W,H,aspect,margin=1.11){
  const [x,y,bw,bh]=box;
  const width=Math.min(Math.max(W,H*aspect),Math.max(bw,bh*aspect)*margin);
  const height=width/aspect;
  // Center the image with padding if a tall pair of pants would otherwise
  // be clipped by the wider lookbook inset.
  const start=(mid,crop,span)=>crop>=span?(span-crop)/2:clamp(mid-crop/2,0,span-crop);
  return [start(x+bw/2,width,W),start(y+bh/2,height,H),width,height];
 }
 function scaled(item,ratio,anchorX,anchorY){
  const {width:W,height:H}=item.c;
  const [x,y,w,h]=item.box;
  const s=Math.min(ratio,(W-2)/w,(H-2)/h);
  const left=clamp(anchorX+(x-anchorX)*s,1,W-w*s-1);
  const top=clamp(anchorY+(y-anchorY)*s,1,H-h*s-1);
  const c=make(W,H),p=c.getContext('2d');
  p.imageSmoothingQuality='high';
  p.setTransform(s,0,0,s,left-x*s,top-y*s);p.drawImage(item.c,0,0);
  return c;
 }
 // Distance from a skin / garment contact or an overlap. Use the original
 // pose to keep a hand in front without moving it or creating a hand layer.
 function contacts(projected,item,lower,trousers){
  const {original,fig}=projected,{W,H,height}=fig;
  const n=W*H,full=original[1].portrait?.(true,original.length===4)||original[1].c;
  const body=read(full).data;
  const top=read(original[2].worn||original[2].c).data;
  const bottom=original[3]?read(original[3].worn||original[3].c).data:null;
  const dist=new Uint16Array(n).fill(6000),cacheX=new Float32Array(H);
  const [,y0,,bh]=item.box;
  const waist=original[3]?.box[1]??fig.top+height*.37;
  for(let y=0;y<H;y++){
   const t=(y-fig.top)/height;
   // Recover the changing axis of a bent leg instead of pushing the shoe
   // sideways when a longer pair of trousers is selected.
   let lo=W,hi=0;
   for(let x=0;x<W;x++){
    const i=y*W+x,j=i*4+3,upper=top[j],below=bottom?.[j]||0;
    if(below>150){if(x<lo)lo=x;hi=x}
    if(item.mask&&item.mask[i]<230&&t<.695){dist[i]=0;continue}
    if(upper>105||below>105)continue;
    if(body[j]>110&&(t<.53||t<.67&&Math.abs(x-fig.lower)>height*.105)&&(!lower||t>.22))dist[i]=0;
   }
   cacheX[y]=lo<hi?(lo+hi)*.5:fig.lower;
  }
  // Two short chamfer passes. The distance field is reused while sizing.
  for(let y=1;y<H;y++)for(let x=1,i=y*W+1;x<W-1;x++,i++)
   if(dist[i])dist[i]=Math.min(dist[i],dist[i-1]+3,dist[i-W]+3,dist[i-W-1]+4,dist[i-W+1]+4);
  for(let y=H-2;y>=0;y--)for(let x=W-2,i=y*W+x;x>0;x--,i--)
   if(dist[i])dist[i]=Math.min(dist[i],dist[i+1]+3,dist[i+W]+3,dist[i+W-1]+4,dist[i+W+1]+4);
  const centers=cacheX.slice();
  for(let y=y0;y<Math.min(H,y0+bh);y++){
   let center=0,count=0;
   for(let k=Math.max(y0,y-12);k<=Math.min(H-1,y0+bh-1,y+12);k++){center+=cacheX[k];count++}
   centers[y]=center/count;
  }
  return {dist,waist,centers};
 }
 function sample(src,mask,W,sx,sy,out,i,visibility){
  const x=sx|0,y=sy|0,j=y*W+x,fx=sx-x,fy=sy-y,k=j*4,stride=W*4;
  const a=(1-fx)*(1-fy)*src[k+3],b=fx*(1-fy)*src[k+7],c=(1-fx)*fy*src[k+stride+3],d=fx*fy*src[k+stride+7];
  const alpha=a+b+c+d;
  if(alpha<.5)return;
  out[i*4+3]=alpha;
  for(let v=0;v<3;v++)out[i*4+v]=(a*src[k+v]+b*src[k+4+v]+c*src[k+stride+v]+d*src[k+stride+4+v])/alpha;
  if(mask)visibility[i]=Math.round((a*mask[j]+b*mask[j+1]+c*mask[j+W]+d*mask[j+W+1])/alpha);
 }
 // Grade the complete cutout about its shoulder/waist. Only the dressed
 // copy has attachment constraints, where fabric meets skin, a pocket or a
 // tucked waist. No colors are ever sampled from the backdrop or portrait.
 function tailor(projected,item,ratio){
  if(!item||Math.abs(ratio-1)<1e-5)return item;
  const {fig,cache}=projected,{W,H,top,height}=fig;
  const lower=item.ordinal===3,dress=item.fitRole==='dress';
  const [left,start,width,bh]=item.box,last=start+bh;
  const trousers=lower&&isPants(item,fig);
  const studioPants=trousers&&!!projected.original[1].series;
  const ax=lower?fig.waist:fig.upper,ay=start+Math.min(bh*.11,height*(lower ? .014 : .025));
  const raw=scaled(item,ratio,ax,ay);
  let values=cache.get(item);
  if(!values){
   values=contacts(projected,item,lower,trousers);
   values.src=read(item.registered||item.c).data;cache.set(item,values);
  }
  const {dist,waist,centers,src}=values;
  const fitted=make(W,H),g=fitted.getContext('2d'),im=g.createImageData(W,H);
  const visibility=item.mask?new Uint8Array(W*H).fill(255):null;
  const factor=1-1/ratio;
  const inset=(lower||dress) ? .107 : .078;
  const pad=Math.ceil(height*inset);
  const xx=Math.max(0,left-pad),right=Math.min(W,left+width+pad);
  const loose=!lower&&!dress&&item.trial&&projected.original[3]?.alternate;
  const jacket=['mens-jacket','mens-field','mens-suede'].includes(item.fitKey);
  const overlap=!lower&&!dress&&['tweed','denim'].includes(item.variant);
  const tucked=!lower&&!dress&&!loose&&!overlap;
  for(let y=Math.max(start-pad,0);y<Math.min(H,last+pad);y++){
   const t=(y-top)/height,leg=trousers?smooth((t-.47)/.27):0;
   const cx=ax+leg*(centers[clamp(y,start,last-1)]-ax);
   let travel=(y-ay)*factor;
   const join=1-smooth((y-waist+.085*height)/(.079*height));
   const waistband=smooth((y-waist)/(.085*height));
   if(loose)travel=clamp(travel,-height*.022,height*.043);
   if(!trousers&&lower)travel=clamp(travel,-height*.069,height*.078);
   if(trousers||dress)travel=clamp(travel*.74,-.037*height,Math.min(.043*height,Math.max(height*.01,(top+height-last)*.66)));
   if(studioPants)travel=clamp(travel,-.024*height,.022*height);
   for(let x=xx,i=y*W+x;x<right;x++,i++){
    const dx=x-cx;
    let lateral=dx*factor;
    const reach=Math.max(Math.abs(lateral),Math.abs(travel));
    const free=smooth(dist[i]/(3*(.022*height+reach*1.16)));
    const edge=smooth(Math.min(x,W-1-x)/(.048*height));
    let vertical=travel*free;
    lateral*=free*edge;
    const panel=1-smooth((Math.abs(x-fig.waist)/height-.07)/.07);
    if(trousers&&leg)lateral*=1-.45*leg;
    if(lower){
     vertical*=waistband;
     lateral*=.17+.83*waistband;
     if(studioPants&&ratio<1){
      // A small trouser size takes up the fabric ease first. Keep the
      // pocket, crotch and knee on the pose instead of shifting the calf.
      lateral*=.43;
      vertical*=smooth((t-.55)/.25);
     }
    }else if(!dress){
     if(jacket){
      const sleeve=smooth((Math.abs(x-fig.waist)/height-.074)/.058);
      lateral*=1-sleeve*(.58*smooth((t-.17)/.18)+.38*smooth((t-.37)/.12));
      vertical*=1-sleeve*.90*smooth((t-.27)/.19);
     }
     if(tucked||overlap&&factor<0){
      vertical*=1-panel*(1-join);
      lateral*=1-.84*panel*(1-join);
     }else if(loose&&factor<0)vertical*=1-.53*panel*(1-join);
    }
    const sx=x-lateral,sy=y-vertical;
    if(sx<0||sy<0||sx>=W-1||sy>=H-1)continue;
    sample(src,item.mask,W,sx,sy,im.data,i,visibility);
    if(item.mask&&t<.695)visibility[i]=item.mask[i];
   }
  }
  g.putImageData(im,0,0);
  const result=withMask(fitted,visibility);
  return {...item,...result,c:raw,drape:fitted,worn:result.worn||fitted,box:bounds(raw),ratio};
 }
 return {base,bases,neutral,keys,fields,profiles,linked,products,productKey,chart,check,validate,assess,choice,geometry,diff,frame,grid,warp,mask,grade,bounds,markPose,section,project,tailor,joinHems,composeOn,focusBox,fitView,frameBox};
})();
