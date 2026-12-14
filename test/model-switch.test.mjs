import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {makeServer} from '../server.mjs';
import '../public/plates/fit.js';

const read=path=>readFile(new URL('../public/'+path,import.meta.url),'utf8');

test('The menswear catalog serves all four transparent studio sheets and matching before photos',async()=>{
 const server=makeServer({key:''}).listen(0,'127.0.0.1');
 await once(server,'listening');
 const url='http://127.0.0.1:'+server.address().port;
 try{
  const html=await (await fetch(url+'/')).text();
  assert.ok(html.includes('id="menNew"')&&html.includes('id="menClassic"'));
  const order=['collections','menswear','room','studio'].map(f=>html.indexOf('src="plates/'+f+'.js"'));
  assert.ok(order.every((n,i)=>n>=0&&(!i||n>order[i-1])));
  const code=await (await fetch(url+'/plates/collections.js')).text();
  const cells=[...code.matchAll(/key:'([a-d][012])',top:(\d),bottom:(\d),pose:'([^']+)'/g)];
  assert.equal(cells.length,12);
  assert.equal(new Set(cells.map(m=>m[4])).size,12);
  for(let top=0;top<4;top++)for(let bottom=0;bottom<3;bottom++)
   assert.ok(cells.some(m=>+m[2]===top&&+m[3]===bottom));
  for(const key of 'abcd'){
   for(const column of '012')assert.ok(cells.some(m=>m[1]===key+column));
   for(const suffix of ['','-base']){
    const png=await fetch(url+'/plates/men/'+key+suffix+'.png');
    assert.equal(png.status,200);
    assert.equal(png.headers.get('content-type'),'image/png');
    const data=Buffer.from(await png.arrayBuffer());
    assert.deepEqual([data.readUInt32BE(16),data.readUInt32BE(20),data[25]],[1536,1024,6]);
   }
  }
 }finally{server.close()}
});

test('One fitting page serves both models, including the old direct model links',async()=>{
 const server=makeServer({key:''}).listen(0,'127.0.0.1');
 await once(server,'listening');
 const url='http://127.0.0.1:'+server.address().port;
 try{
  const home=await read('plates.html');
  for(const path of ['/','/?sex=male','/plates.html?sex=female&v=19','/plates.html?sex=male&v=19']){
   const page=await fetch(url+path);
   assert.equal(page.status,200);
   assert.equal(await page.text(),home);
  }
  const header=home.match(/<header>([\s\S]*?)<\/header>/)[1];
  assert.equal((home.match(/data-model=/g)||[]).length,2);
  for(const model of ['male','female'])assert.ok(header.includes('data-model="'+model+'"'));
  for(const path of ['/index.html?view=personal&kind=men','/?view=personal','/?view=size']){
   assert.equal(await (await fetch(url+path)).text(),await read('index.html'));
  }
 }finally{server.close()}
});

test('Each model restores its own original plates before the next sizing adjustment',async()=>{
 let rendered;
 const ctx={DrapeFit:globalThis.DrapeFit,stacks:[],setFrame:(w,h,ref)=>{rendered=ref}};
 ctx.part=id=>ctx.stacks.find(l=>l.ordinal===id);
 const room=runInNewContext((await read('plates/room.js'))+'\nRoom',ctx);
 function setup(sex,w,h){
  const ref={sex},layers=[0,1,2,3].map(ordinal=>({ordinal,c:{width:w,height:h,sex},opaque:!ordinal,box:[0,0,w,h],opacity:100,visible:true}));
  room.resetOrigin(layers,ref);
  room.adapt(layers,ref);
  return {layers,ref};
 }
 const female=setup('female',440,887);
 const women={mode:'compare',style:'denim',opacity:42};
 const men={mode:'spread',style:'navy',opacity:78};
 assert.equal(room.use('male',women),undefined);
 const male=setup('male',1024,1536);
 for(const [sex,target,other,original] of [['female',women,men,female],['male',men,women,male],['female',women,men,female]]){
  assert.ok(room.hasModel(sex));
  assert.equal(room.use(sex,other),target);
  assert.ok(!room.hasModel(sex));
  ctx.stacks=[3,1,2,0].map(ordinal=>({ordinal,visible:ordinal!==3,opacity:target.opacity}));
  ctx.active=ctx.stacks[2];room.external();
  assert.equal(rendered,original.ref);
  assert.equal(ctx.active.c,original.layers[2].c);
  assert.equal(ctx.stacks[0].visible,false);
  assert.equal(ctx.active.opacity,target.opacity);
  assert.equal(ctx.stacks.every(l=>l.c.sex===sex),true);
 }
});
