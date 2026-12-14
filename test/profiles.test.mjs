import test from 'node:test';
import assert from 'node:assert/strict';
import '../public/plates/fit.js';

const F=globalThis.DrapeFit;
const base=F.base;
const linked=(weight,name='balanced')=>F.linked({...base,weight},name);

test('Each photographed model has a neutral scale and a separate demonstration garment chart',()=>{
  for(const [sex,body] of Object.entries(F.bases)){
    assert.deepEqual(F.linked(body,'balanced',{},body),body);
    assert.deepEqual(F.geometry(body,null,null,body),F.geometry(base));
    const gain=F.linked({...body,weight:body.weight+12},'balanced',{shoulder:true},body);
    assert.equal(gain.shoulder,body.shoulder);
    assert.ok(gain.waist>body.waist&&gain.chest>body.chest);
    for(const role of ['top','bottom']){
      const rows=F.chart('example',role,sex);
      const pick=F.choice(body,rows,role,null,body);
      assert.equal(pick.scale,1);assert.equal(pick.relative,1);
      assert.ok(F.choice(body,rows,role,'XL',body).scale>1);
    }
  }
  assert.notDeepEqual(F.chart('example','top','male'),F.chart('example','top','female'));
  assert.deepEqual(F.chart('rib','top','male'),F.chart('rib','top','female'));
});

test('Body profiles at one weight have distinct proportions and do not accumulate edits',()=>{
  const single=linked(68);
  const upper=linked(68,'upper'),middle=linked(68,'middle'),lower=linked(68,'lower');
  assert.ok(upper.shoulder>single.shoulder&&upper.chest>single.chest&&upper.hips<single.hips);
  assert.ok(middle.waist>single.waist&&middle.waist>lower.waist);
  assert.ok(lower.hips>single.hips&&lower.chest<single.chest);
  for(const m of [upper,middle,lower]){
    assert.equal(m.height,165);assert.equal(m.weight,68);
    assert.deepEqual(F.linked(m),single);
    assert.deepEqual(F.linked({...m,weight:54}),base);
  }
  for(const name of Object.keys(F.profiles)){
    for(const height of [130,165,220]){
      let last;
      for(let weight=30;weight<=200;weight+=2){
        const m=F.linked({...base,height,weight},name);
        F.validate(m);
        if(last)for(const key of F.keys.dress)assert.ok(m[key]>=last[key]);
        last=m;
      }
    }
  }
});

test('Measurements entered by hand take priority over reference values and weight',()=>{
  const pinned={...base,waist:70.8,hips:97.1,shoulder:36.7,chest:90.2};
  const first=F.linked({...pinned,height:171,weight:63},'middle',{waist:true,hips:true});
  assert.equal(first.waist,pinned.waist);assert.equal(first.hips,pinned.hips);
  assert.notEqual(first.shoulder,pinned.shoulder);
  const locked=Object.fromEntries(F.keys.dress.map(k=>[k,true]));
  const second=F.linked({...pinned,weight:80},'upper',locked);
  assert.deepEqual({...second,weight:pinned.weight},pinned);
  const diff=F.diff(F.geometry(second),F.geometry(pinned));
  for(const k of ['shoulder','bust','waist','hips'])assert.equal(diff[k],0);
  assert.ok(diff.arms>0&&diff.legs>0);
  assert.deepEqual(F.linked(second),linked(80));
  assert.throws(()=>F.validate(F.linked({...base,weight:NaN})),/体重/);
});

test('Weight changes the arms, torso and thighs together and preserves the face and both grips',()=>{
  const f={W:440,H:887,top:22,height:852,upper:227.5,lower:198.5,waist:231};
  F.markPose(f,'denim-ivory');
  const samples=[[145,185,235],[185,290,250],[182,285,330],[156,303,425],[182,277,533]];
  let previous;
  for(const weight of [43,54,72,91,117]){
    const map=F.grid(f,F.diff(F.geometry(linked(weight)),F.geometry(base)));
    const dest=(x,y)=>{
      const a=map?.rows.find(r=>r.y===y)?.xmap;
      if(!a)return x;
      const k=a.findIndex(v=>v>=x);
      return k-1+(x-a[k-1])/(a[k]-a[k-1]);
    };
    const widths=samples.map(([x1,x2,y])=>dest(x2,y)-dest(x1,y));
    if(previous)assert.ok(widths.every((w,i)=>w>previous[i]+1));
    previous=widths;
    for(const [x1,x2,y] of [[140,260,118],[237,258,254],[370,401,410],[155,246,851]]){
      assert.ok(Math.abs(dest(x2,y)-dest(x1,y)-(x2-x1))<.3);
    }
    for(const row of map?.rows??[]){
      for(let i=1;i<f.W;i++)if(!(row.xmap[i]>row.xmap[i-1]))assert.fail([weight,i,row.y].join(' '));
    }
  }
});

test('A bag beside a knee does not replace either leg when tracing the stance',()=>{
  const width=440,height=887,data=new Uint8ClampedArray(width*height*4);
  const canvas={width,height,getContext:()=>({getImageData:()=>({data})})};
  for(let y=0;y<height;y++){
    const t=(y-22)/848;
    const runs=t<.52?[[150,315]]:[[144,202],[240,296]];
    if(t>.59&&t<.68)runs.push([72,137]);
    for(const [lo,hi] of runs)for(let x=lo;x<hi;x++)data[(y*width+x)*4+3]=255;
  }
  const path=F.frame(canvas,[72,22,243,848]).legs;
  for(const [cx,gap] of path.slice(10,20)){
    assert.ok(Math.abs(cx-220.5)<1);
    assert.ok(gap>38);
  }
});
