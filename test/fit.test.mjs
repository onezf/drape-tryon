import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {makeServer} from '../server.mjs';
import {promptFor} from '../web.mjs';
import '../public/plates/fit.js';
const F=globalThis.DrapeFit;
const base=F.base;
const body={height:169,weight:65,shoulder:40,chest:94,waist:76,hips:100};
const rib=F.chart('rib','top'),pants=F.chart('belt','bottom');
test('The knit chart converts inches to cm and only uses the recorded girths',()=>{
  assert.deepEqual(rib[2],{label:'S',chest:[83.2,88.9],waist:[64.8,71.1]});
  assert.deepEqual(rib[4],{label:'L',chest:[92.7,99.1],waist:[74.9,81.3]});
  assert.equal(F.assess(base,rib,'top').best,'S');
  assert.equal(F.assess(body,rib,'top').best,'L');
  assert.equal(F.assess({...body,shoulder:55},rib,'top').best,'L');
  assert.equal(F.choice(body,rib,'top','M').fit,'snug');
  assert.equal(F.choice(body,rib,'top','XL').fit,'relaxed');
  assert.deepEqual(F.assess({...body,chest:88,waist:70},rib,'top').range,['S','M']);
  assert.equal(F.assess({...body,chest:110},rib,'top').best,undefined);
});
test('Generic top uses shoulder, custom pants omit unknown columns, dress uses all four',()=>{
  const shirt=F.chart('sample','top');
  assert.deepEqual(F.assess({...base,shoulder:35},shirt,'top').range,['S']);
  assert.deepEqual(F.assess({...base,shoulder:40},shirt,'top').range,['M']);
  assert.deepEqual(F.assess({...base,shoulder:56},shirt,'top').range,[]);
  assert.deepEqual(F.assess(base,F.chart('sample','dress'),'dress').cols,['shoulder','chest','waist','hips']);
  assert.equal(F.assess({...base,hips:130},F.chart('test','dress'),'dress').best,undefined);
  assert.equal(F.assess(base,[{label:'0',waist:[68,69]}],'bottom').best,'0');
  assert.equal(F.choice(base,[{label:'0',waist:[68,69]}],'bottom','0').size,'0');
  assert.deepEqual(pants.map(r=>r.label),['0','2','4','6','8','10','12','14']);
  assert.equal(F.assess(body,pants,'bottom').best,'8');
  assert.match(F.choice(body,pants,'bottom','4').note,/腰围、臀围超出/);
  assert.equal(F.choice(body,pants,'bottom','12').fit,'oversized');
  assert.equal(F.assess({...body,hips:140},pants,'bottom').best,undefined);
});
test('Invalid body data and incomplete, duplicate or non-monotone charts cannot be applied',()=>{
  for(const [k,[,lo,hi]] of Object.entries(F.fields)){
    for(const v of [NaN,lo-.1,hi+.1,Infinity,null])assert.throws(()=>F.validate({...base,[k]:v}));
  }
  const valid={label:'S',waist:[60,71]};
  for(const rows of [[],[valid,valid],[{label:'M',waist:[76,55]}],[{label:'<svg>',chest:[85,89]}],[{label:'M'}],
    [valid,{label:'M',waist:[70,80],chest:[83,87]}],[valid,{label:'L',waist:[59,88]}]]){
    assert.throws(()=>F.check(rows,'top'));
  }
  assert.deepEqual(F.check([valid,{label:'M',waist:[70,80]}],'top'),['waist']);
});
test('A fixed camera places the head at the selected height and preserves the floor and head shape',()=>{
  const f={W:144,H:288,top:8,height:275,upper:72,lower:72};
  assert.ok(!F.grid(f,F.diff(F.neutral)));
  const row=(p,y)=>p.rows.find(r=>r.y===y);
  const sourceY=(p,y)=>{const r=row(p,y);return r?r.sy0+r.fy:y};
  const projectedY=(p,y)=>p.rows.find(r=>r.sy0+r.fy>=y)?.y;
  const views=[140,155,165,180,200,220].map(height=>F.grid(f,F.diff(F.geometry({...base,height}))));
  const heads=views.map(p=>projectedY(p,f.top));
  assert.ok(heads[0]-heads[4]>50);
  assert.ok(heads.every((h,i)=>h>0&&(!i||h<heads[i-1])));
  const floor=f.top+f.height-1;
  for(const [i,p] of views.entries()){
    assert.equal(sourceY(p,floor),floor);
    assert.ok(Math.abs(sourceY(p,heads[i]+20)-sourceY(p,heads[i])-20/.865)<.001);
    for(const r of p.rows){
     assert.ok(r.y>=0&&r.sy0>=0&&r.sy0+1<f.H);
     assert.ok(r.xmap.every(v=>v>=0&&v<f.W-1));
    }
  }
});
test('Manual sizing never enters the body map, each measurement affects its intended section',()=>{
  const f={W:144,H:288,top:8,height:275,upper:72,lower:72,waist:72};
  const small=F.choice(body,rib,'top','M'),big=F.choice(body,rib,'top','XL');
  const a=F.geometry(body,small),b=F.geometry(body,big);
  assert.ok(a.upper<b.upper);
  assert.ok(!F.grid(f,F.diff(b,a)));
  const baseline=F.geometry(base);
  for(const [k,t] of Object.entries({shoulder:.195,chest:.255,waist:.366,hips:.44,weight:.605})){
    const g=F.geometry({...base,[k]:base[k]+5});
    const {rows}=F.grid(f,F.diff(g,baseline));
    const at=rows.find(row=>row.y===Math.round(f.top+f.height*t));
    assert.ok(at?.xmap[95]<94.85,k);
    assert.ok(!rows.some(row=>row.y<45));
  }
  assert.ok(!F.grid(f,F.diff(b,b)));
});
test('Shoulder distance follows the entered ratio, with a stable face, waist and fingers',()=>{
  const f={W:440,H:887,top:22,height:852,upper:227.5,lower:198.5,waist:231};
  F.markPose(f,'denim-ivory');
  const [left,ly,right,ry]=f.joints;
  const project=(shoulder,chest)=>F.grid(f,F.diff(F.geometry({...base,shoulder,chest}),F.geometry(base)));
  for(const [shoulder,chest] of [[32,86],[44,86],[46,86],[38,72],[38,105],[42,98]]){
    const {rows}=project(shoulder,chest);
    const dest=(x,y)=>{
      const row=rows.find(v=>v.y===y);
      if(!row)return x;
      const a=row.xmap,k=a.findIndex(v=>v>=x);
      return k-1+(x-a[k-1])/(a[k]-a[k-1]);
    };
    const shoulderRatio=(dest(right,ry)-dest(left,ly))/(right-left);
    assert.ok(Math.abs(shoulderRatio-shoulder/38)<.012);
    assert.ok(!rows.some(v=>v.y<144||v.y>f.top+.39*f.height));
    assert.ok(Math.abs(dest(262,254)-dest(239,254)-23)<.15);
    if(shoulder===38)assert.ok(Math.abs(dest(298,249)-298)>3);
  }
});
test('Girth is distributed between width and depth, with projection depending on pose',()=>{
  const perimeter=(a,b)=>Math.PI*(3*(a+b)-Math.sqrt((3*a+b)*(a+3*b)));
  for(const k of [.78,.92,1,1.12,1.22,1.4]){
    const {width,depth}=F.section(k,0);
    assert.ok(Math.abs(perimeter(width,depth*.72)/perimeter(1,.72)-k)<.0001);
    assert.ok(Math.abs(width-1)<=Math.abs(k-1));
    if(k!==1)assert.ok(Math.abs(F.section(k,.55).width-1)>Math.abs(width-1));
  }
});
test('Locking an upper size prevents jumps at a different recommended size',()=>{
  for(const [rows,key,start,end] of [[rib,'chest',70,122],[F.chart('denim','top'),'shoulder',30,50]]){
    let last=null;
    const labels=new Set();
    for(let v=start;v<=end;v+=.5){
      const person={...base,[key]:v};
      labels.add(F.choice(person,rows,'top').size);
      const current=F.choice(person,rows,'top','S').relative;
      if(last!==null)assert.ok(Math.abs(last-current)<.004);
      last=current;
    }
    assert.ok(labels.size>1);
  }
});
test('Locking a trouser size is continuous as the suggested size changes',()=>{
  const rows=F.chart('sample','bottom');
  const [a,b]=[62.1,62.2].map(weight=>F.linked({...base,weight}));
  assert.notEqual(F.choice(a,rows,'bottom').size,F.choice(b,rows,'bottom').size);
  const fixed=model=>F.choice(model,rows,'bottom','M').relative;
  assert.ok(Math.abs(fixed(a)-fixed(b))<.004);
  for(const model of [a,b,F.linked({...base,weight:45}),F.linked({...base,weight:75})]){
    for(const [chart,role] of [[rows,'bottom'],[rib,'top'],[F.chart('one','dress'),'dress']]){
      const auto=F.choice(model,chart,role);
      assert.deepEqual(auto,F.choice(model,chart,role,auto.size));
    }
  }
});
test('The whole head including the jaw stays fixed when changing weight and proportions',()=>{
  const reference=F.geometry(base);
  for(const key of ['blue-pleat','denim-ivory','blue-jeans']){
    const f={W:440,H:887,top:22,height:852,upper:228,lower:232,waist:230};
    F.markPose(f,key);
    for(const weight of [45,75]){
      // Hold the preset fixed to isolate weight. A wider-hip preset can
      // legitimately offset a drop in weight around the hips.
      const target=F.linked({...base,weight},'balanced');
      const {rows}=F.grid(f,F.diff(F.geometry(target),reference));
      assert.ok(rows.every(row=>row.y>=f.top+.16*f.height));
      for(const t of [.21,.36,.46,.59,.78]){
        const row=rows.find(r=>r.y===Math.round(f.top+t*f.height));
        assert.ok(row?.xmap.some((x,i)=>Math.abs(x-i)>1),key+' '+t);
      }
    }
  }
});
test('Measured decimals survive a profile or weight change without turning off limb fullness',()=>{
  const inputs={shoulder:40.8,chest:94.4,waist:73.9,hips:95.1};
  const locks=Object.fromEntries(Object.keys(inputs).map(k=>[k,true]));
  const ref=F.geometry({...base,...inputs});
  for(const profile of Object.keys(F.profiles))for(const weight of [45,65,75]){
    const m={...base,weight,...inputs};
    const adjusted=F.linked(m,profile,locks),g=F.geometry(adjusted);
    assert.deepEqual(adjusted,m);
    for(const k of ['shoulder','bust','waist','hips'])assert.equal(g[k],ref[k]);
    for(const k of ['arms','legs'])assert.equal(Math.sign(g[k]-ref[k]),Math.sign(weight-base.weight));
    const partial=F.linked(m,profile,{chest:true,waist:true});
    assert.equal(partial.chest,inputs.chest);
    assert.equal(partial.waist,inputs.waist);
    assert.equal(partial.hips,F.linked(m,profile).hips);
  }
});
test('Raised sleeves and crossed wrists do not fold over at the slider endpoints',()=>{
  for(const key of ['stripe-pleat','blue-pleat','denim-ivory','red-ivory']){
    const f={W:440,H:887,top:24,height:837,upper:225,lower:234,waist:223};
    F.markPose(f,key);
    for(const [shoulder,chest] of [[25,55],[25,180],[65,55],[65,180]]){
      const {rows}=F.grid(f,F.diff(F.geometry({...base,shoulder,chest}),F.geometry(base)));
      for(let i=1;i<rows.length;i++){
        const a=rows[i-1],b=rows[i];
        if(b.y-a.y!==1)continue;
        for(let j=1;j<f.W-1;j++){
          const dx=a.xmap[j]-a.xmap[j-1],dy=a.ymap[j]-a.ymap[j-1];
          const area=dx*(b.ymap[j-1]-a.ymap[j-1])-dy*(b.xmap[j-1]-a.xmap[j-1]);
          if(!(dx>.4&&dx<2.6&&area>.3))assert.fail(key+' '+[shoulder,chest,j,a.y,dx,area]);
        }
      }
    }
  }
});
test('Detail framing is independent of girth and shoulder sliders',()=>{
  const garment={box:[131,159,255,256],c:{width:440}},person={box:[86,22,323,852],c:{width:440,height:887}};
  const frame=(shoulder,chest)=>F.fitView(garment,person,F.diff(F.geometry({...base,shoulder,chest})),1.22);
  assert.deepEqual(frame(32,72),frame(46,104));
  const atypical=Array.from({length:33},()=>({x:.5,y:.2,z:0,visibility:1}));
  F.markPose(person,atypical);
  assert.equal(person.joints,undefined);
});
test('Whole-garment grades use the chart and remain ordered even outside the recommended range',()=>{
  for(const [rows,role] of [[pants,'bottom'],[rib,'top'],[F.chart('one','dress'),'dress']]){
   const scales=rows.map(r=>F.choice(body,rows,role,r.label).scale);
   assert.ok(scales.every((s,i)=>s>.7&&s<1.32&&(!i||s>scales[i-1])));
   assert.equal(F.choice(base,rows,role).relative,1);
   const chosen=F.choice(body,rows,role);
   assert.equal(chosen.relative,F.choice(body,rows,role,chosen.size).relative);
   assert.ok(rows.every((r,i)=>F.choice(base,rows,role,r.label).scale===scales[i]));
  }
  const custom=[{label:'1',chest:[70,80]},{label:'2',chest:[80,90]},{label:'3',chest:[110,120]}];
  assert.ok(F.grade(custom,'top','3','2')>F.grade(custom,'top','2','1'));
});
test('Detail framing fits the entire graded garment without changing the image aspect',()=>{
  for(const [W,H,b] of [[440,887,[107,182,206,213]],[440,887,[110,357,209,490]],[832,1248,[103,112,631,911]]]){
    const box=F.focusBox(b,1.23);
    for(const aspect of [W/H,640/887]){
      const [x,y,w,h]=F.frameBox(box,W,H,aspect,1.06);
      assert.ok(Math.abs(w/h-aspect)<1e-6);
      assert.ok(x<=Math.max(0,box[0])&&y<=Math.max(0,box[1]));
      assert.ok(x+w>=Math.min(W,box[0]+box[2])&&y+h>=Math.min(H,box[1]+box[3]));
      if(aspect===W/H)assert.ok(x>=-1e-6&&y>=-1e-6);
    }
  }
});
test('Resampling a masked wrist does not leak fabric across a transparent edge',()=>{
  const canvas={getContext:()=>({getImageData:()=>({data:Uint8ClampedArray.of(0,0,0,255,0,0,0,0,0,0,0,255,0,0,0,0)})})};
  const map={W:2,rows:[{y:0,sy0:0,fy:.4,xmap:[.6,.8]}]};
  const mask=Uint8Array.of(0,255,0,255);
  assert.equal(F.mask(mask,map,canvas)[0],0);
  assert.equal(F.mask(mask,map)[0],153);
  map.rows[0].ymap=[.125,.5];
  assert.equal(F.mask(Uint8Array.of(0,0,255,255),map)[0],32);
});
test('Unknown image and filenames never select a product chart, prompt contains only size and fit',async()=>{
  const file=new File(['not a recognized product'],'462612.jpg',{type:'image/jpeg'});
  assert.equal(await F.productKey(file),undefined);
  const {role,size,fit}=F.choice(body,rib,'top','XL');
  const text=promptFor('whole',role,[{role}],false,[{role,size,fit}]);
  assert.match(text,/上衣 XL 码，宽松/);
  assert.doesNotMatch(text,/169|94 cm|76 cm|65 kg/);
});
test('The local editor serves its own neural models, sample photos and fitting code',async()=>{
  const s=makeServer({key:''}).listen(0,'127.0.0.1');await once(s,'listening');
  try{
    const url='http://127.0.0.1:'+s.address().port;
    const html=await (await fetch(url+'/plates.html')).text();
    assert.ok(html.includes('id="openFit"')&&html.includes('id="demoRib"')&&html.includes('id="demoBelt"'));
    for(const path of ['vision/pose.task','vision/face.tflite','vision/selfie.tflite','plates/rib.jpg','plates/belt.jpg','plates/rib-flat.jpg','plates/belt-flat.jpg','plates/fit.js','plates/room.js','plates/transfer.js']){
      const res=await fetch(url+'/'+path);assert.equal(res.status,200);
      const buf=Buffer.from(await res.arrayBuffer());assert.ok(buf.length>1024);
      if(path.endsWith('tflite'))assert.equal(buf.toString('ascii',4,8),'TFL3');
      if(path.endsWith('jpg'))assert.equal(res.headers.get('content-type'),'image/jpeg');
      if(path.endsWith('.js'))assert.ok(html.includes(path));
    }
  }finally{s.close()}
});
