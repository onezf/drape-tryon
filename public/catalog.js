// The demo is authored in the 1024 by 1536 reference portrait coordinate system.
// Atlas cells are rendered at runtime. Rows link fabric landmarks to the fixed pose.
const W=1024,H=1536;
function canvas(w=W,h=H){const c=document.createElement('canvas');c.width=w;c.height=h;return c}
async function decode(src){const i=new Image();i.src=src;await i.decode();return i}
function section(img,x,y,w,h){
  const c=canvas(w,h);c.getContext('2d').drawImage(img,x,y,w,h,0,0,w,h);return c;
}
const tops=[
  ['樱桃红针织开衫',262,[53,47,415,411],[[45,270,1.04],[83,300,1.07],[144,367,1.12],[220,452,1.12],[276,506,1.11],[320,551,1.1],[353,582,1.05],[390,617,1.08],[460,674,1.17]],'M205 43 Q214 87 262 91 Q308 88 319 43Z'],
  ['海魂条纹短袖',256,[62,62,386,399],[[60,280,1.03],[100,315,1.05],[170,391,1.08],[230,446,1.08],[310,522,1.09],[360,573,1.08],[462,677,1.06]],'M141 53 Q176 84 256 84 Q335 84 371 53Z'],
  ['雾蓝牛津衬衫',254,[52,28,404,445],[[28,252,1.04],[65,280,1.05],[106,311,1.08],[174,398,1.13],[244,460,1.1],[306,511,1.08],[352,554,1.12],[404,614,1.1],[474,684,1.15]],'M203 25 Q201 48 230 70 Q248 93 255 111 Q268 83 288 68 Q308 48 300 24Z'],
  ['黑色翻领针织衫',262,[73,34,379,443],[[33,254,1.03],[76,286,1.08],[110,315,1.08],[180,399,1.06],[248,461,1.05],[316,525,1.07],[360,560,1.05],[430,620,1.08],[477,666,1.12]],'M212 30 Q215 75 262 99 Q302 78 312 30Z'],
  ['奶油白粗花呢外套',257,[47,47,420,432],[[48,270,1.03],[88,301,1.04],[139,364,1.07],[209,430,1.09],[266,485,1.05],[329,543,1.08],[383,602,1.06],[478,688,1.07]],'M192 44 Q191 96 258 101 Q320 94 320 44Z'],
  ['深蓝短款牛仔衣',253,[30,29,442,448],[[30,252,1],[73,283,1.06],[111,319,1.12],[176,394,1.15],[241,467,1.12],[290,509,1.09],[353,576,.995],[393,614,1.065],[476,678,1.15]],'M209 26 Q204 49 229 87 L255 123 L286 79 Q304 50 295 26Z']
];
const bottoms=[
  ['炭灰百褶裙',334,[124,80,421,426],[[80,561,1.08],[130,610,1.10],[190,676,1.11],[256,741,1.08],[310,801,1.04],[405,914,1.025],[506,1020,1]],
  ],
  ['水洗直筒牛仔裤',294,[158,13,270,586],[[13,557,1.68],[54,620,1.71],[116,716,1.69],[170,804,1.69],[232,910,1.65],[395,1165,1.65],[595,1464,1.6]]],
  ['米白伞摆长裙',332,[112,24,442,586],[[24,560,1.59],[62,614,1.59],[113,688,1.55],[172,757,1.45],[245,850,1.38],[356,989,1.36],[606,1318,1.32]]],
  ['黑色阔腿西裤',294,[139,16,313,603],[[16,556,1.57],[58,621,1.62],[118,719,1.64],[178,813,1.61],[290,978,1.55],[420,1198,1.48],[619,1465,1.39]]]
];
function garment(img,i,role,definition,forWear=false){
  const [name,cx,box,keys,neck]=definition, size=role==='top'?512:627, cols=role==='top'?3:2;
  const tile=section(img,(i%cols)*size,Math.floor(i/cols)*size,size,size);
  const product=section(tile,...box);
  if(neck&&forWear){
    const t=tile.getContext('2d');t.globalCompositeOperation='destination-out';t.fill(new Path2D(neck));
  }
  const c=canvas(),g=c.getContext('2d');
  // Map each horizontal strip, so that changing sleeve length doesn't move the collar.
  for(let k=1;k<keys.length;k++){
    const [y0,p0,s0]=keys[k-1], [y1,p1,s1]=keys[k];
    for(let y=p0;y<p1;y++){
      const v=(y-p0)/(p1-p0), sy=y0+(y1-y0)*v,scale=s0+(s1-s0)*v;
      const x=508-cx*scale;
      const sh=(y1-y0)/(p1-p0);
      if(role==='top' && i===0 && sy>250 && sy<387){
        const offset=19*Math.min(1,(sy-250)/90),a=154,b=369;
        g.drawImage(tile,0,sy,a,sh,x+offset,y,a*scale-offset*.55,1);
        g.drawImage(tile,a,sy,b-a,sh,x+a*scale,y,(b-a)*scale,1);
        g.drawImage(tile,b,sy,size-b,sh,x+b*scale-offset*.45,y,(size-b)*scale-offset*.55,1);
      }else g.drawImage(tile,0,sy,size,sh,x,y,size*scale,1);
    }
  }
  const full=inset(c);
  if(forWear)return full;
  // Keep collar backs in the downloaded PNG, apply the opening only on the model.
  const worn=neck?garment(img,i,role,definition,true):null;
  return {id:role+i,role,name,img:full,worn,product,registered:true,template:true};
}
const scenes=[
  ['暖光影棚','#d5cdc1','#eeeae3','#fbf9f5'],
  ['柔雾灰','#bdc1c2','#e2e4e4','#f5f5f4'],
  ['燕麦杏','#c29f87','#e0c6af','#f5e8d9'],
  ['薄荷绿','#a1b5aa','#cbdacf','#f0f5ef'],
  ['浅云蓝','#96afc7','#c3d3e3','#eff5fa'],
  ['樱花粉','#caa8af','#ead2d3','#fff4f1']
];
function drawScene(g,idx,w,h){
  const [,a,b,c]=scenes[idx];
  const bg=g.createLinearGradient(0,0,w,.26*h);bg.addColorStop(0,a);bg.addColorStop(.6,b);bg.addColorStop(1,a);
  g.fillStyle=bg;g.fillRect(0,0,w,h);
  g.save();g.scale(w,h);
  // Diffuse daylight and long window shadows on a seamless studio sweep.
  const haze=g.createRadialGradient(.42,.33,.01,.42,.33,.68);haze.addColorStop(0,c+'db');haze.addColorStop(1,c+'00');
  g.fillStyle=haze;g.fillRect(0,0,1,1);
  const beam=g.createLinearGradient(0,.15,.84,.68);
  [[0,0],[.035,0],[.092,.54],[.29,.43],[.32,.12],[.344,.08],[.37,.38],[.65,.36],[.7,0],[1,0]].forEach(([x,o])=>beam.addColorStop(x,'rgba(255,255,249,'+o+')'));
  g.fillStyle=beam;g.fillRect(0,0,1,1);
  const floor=g.createLinearGradient(0,.71,0,1);floor.addColorStop(0,c+'00');floor.addColorStop(.55,c+'77');floor.addColorStop(1,c+'b0');
  g.fillStyle=floor;g.fillRect(0,.71,1,.29);g.restore();
}
function ellipse(g,x,y,rx,ry,alpha){
  g.save();g.translate(x,y);g.scale(rx,ry);const grad=g.createRadialGradient(0,0,0,0,0,1);
  grad.addColorStop(0,'rgba(55,39,25,'+alpha+')');grad.addColorStop(1,'rgba(55,39,25,0)');
  g.fillStyle=grad;g.fillRect(-1,-1,2,2);g.restore();
}
const insetFactor=.91;
function inset(c){
  const dest=canvas(),g=dest.getContext('2d');g.translate(W/2,H/2);g.scale(insetFactor,insetFactor);
  g.drawImage(c,-W/2,-H/2);return dest;
}
async function initCatalog(){
  const [model,tee,pants]=await Promise.all(['model','tops','bottoms'].map(id=>decode(window.atlas?.[id]||'assets/'+id+'.png')));
  const person=canvas(),ctx=person.getContext('2d');
  ellipse(ctx,570,1504,350,31,.18);ellipse(ctx,381,1511,82,12,.43);ellipse(ctx,623,1511,89,12,.44);
  ctx.drawImage(model,0,0,W,H);
  const choices=[...tops.map((d,i)=>garment(tee,i,'top',d)),...bottoms.map((d,i)=>garment(pants,i,'bottom',d)),...scenes.map(([name],i)=>{
    const img=canvas();drawScene(img.getContext('2d'),i,W,H);
    return {id:'bg'+i,name,role:'bg',scene:i,img,product:img,registered:true};
  }),{id:'person0',role:'person',name:'示例模特',img:inset(person),product:model,registered:true,template:true}];
  // Cut only the fitted preview against the intact model's alpha. No
  // body fragment is stored, exposed in the layer list or exported.
  for(const item of choices.filter(q=>q.role==='bottom')){
    const worn=section(item.img,0,0,W,H),g=worn.getContext('2d');
    g.save();g.translate(W/2,H/2);g.scale(insetFactor,insetFactor);g.translate(-W/2,-H/2);
    g.clip(new Path2D('M255 708H354L340 768V940H255Z M660 708H752V940H676V772Z'));
    g.globalCompositeOperation='destination-out';g.drawImage(model,0,0,W,H);g.restore();
    item.worn=worn;
  }
  return choices;
}
