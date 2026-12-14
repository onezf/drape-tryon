import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeServer} from '../server.mjs';
import {readFile} from 'node:fs/promises';
import {inflateSync} from 'node:zlib';
import {once} from 'node:events';
import {runInNewContext} from 'node:vm';

function pngChannels(buf,width,height){
  assert.equal(buf.readUInt32BE(16),width);assert.equal(buf.readUInt32BE(20),height);
  assert.equal(buf[25],6);
  let idat=[];
  for(let p=8;p<buf.length;){const size=buf.readUInt32BE(p);if(buf.toString('ascii',p+4,p+8)==='IDAT')idat.push(buf.subarray(p+8,p+8+size));p+=size+12}
  const px=inflateSync(Buffer.concat(idat));
  assert.equal(px.length,(width*4+1)*height);
  return function channel(j){
    const stride=width*4+1;
    const alpha=new Uint8Array(width*height);
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
      const i=width*y+x,f=px[y*stride],left=x?alpha[i-1]:0,above=y?alpha[i-width]:0,corner=x&&y?alpha[i-width-1]:0;
      const p=left+above-corner,pa=Math.abs(p-left),pb=Math.abs(p-above),pc=Math.abs(p-corner);
      const paeth=pa<=pb&&pa<=pc?left:pb<=pc?above:corner;
      alpha[i]=px[y*stride+4*x+1+j]+[0,left,above,Math.floor((left+above)/2),paeth][f];
    }
    return alpha;
  }
}

test('Four co-registered sample plates, the wardrobe and the web-only editor can be opened without credentials',async()=>{
  const s=makeServer({key:''}).listen(0,'127.0.0.1');
  await once(s,'listening');
  try {
    const url='http://127.0.0.1:'+s.address().port;
    const r=await fetch(url+'/api/status');
    assert.equal((await r.json()).plates,true);
    for(const f of ['plates.html','cards.js','overlap.js','plates/guide.js','plates/studio.css','plates/io.js','plates/studio.js','plates/wardrobe.png','plates/fitting.png','looks/cover.jpg']){
      const res=await fetch(url+'/'+f);assert.equal(res.status,200);await res.arrayBuffer();
    }
    assert.equal((await fetch(url+'/plates/4.png')).status,404);
    for(const asset of ['plates/male-base.png','plates/male-look.png','plates/menswear.js']){
      const res=await fetch(url+'/'+asset);assert.equal(res.status,200);
      if(asset.endsWith('.png')){
        const buf=Buffer.from(await res.arrayBuffer());
        assert.equal(buf.readUInt32BE(16),1024);assert.equal(buf.readUInt32BE(20),1536);
      }
    }
    for(const asset of ['shape.js','looks/turn.png','plates/atelier.js','plates/mannequins.js','plates/three-core.js']){
      assert.equal((await fetch(url+'/'+asset)).status,404);
    }
    for(const k of [0,1,2,3,'cardigan','coverage']){
      const buf=Buffer.from(await(await fetch(url+'/plates/'+k+'.png')).arrayBuffer());
      const channel=pngChannels(buf,832,1248);
      assert.equal(channel(3)[0],k===0||k==='coverage'?255:0);
      const skirt=[[318,665],[320,683],[537,624],[319,706]],blue=[[405,227],[430,217],[310,404]],red=[[403,232],[420,237],[430,246]];
      const at=(data,pairs,check)=>{for(const [x,y] of pairs)assert.ok(check(data[832*y+x]),k+' at '+x+','+y)};
      if(k===1)at(channel(3),[[309,400],[300,493],[310,664],[527,481],...skirt,...blue,...red],a=>a>235);
      if(k===2)at(channel(3),blue,a=>a>235);
      if(k===3)at(channel(3),skirt,a=>a>235);
      if(k==='cardigan')at(channel(3),red,a=>a>235);
      if(k==='coverage')for(const [i,points] of [blue,skirt,red].entries()){
        const coverage=channel(i);
        at(coverage,points,a=>a<12);
        at(coverage,[[400,280],[433,625],[0,0]],a=>a===255);
      }
    }
    assert.equal((await fetch(url+'/plates/unknown')).status,404);
    assert.equal((await fetch(url+'/api/web',{method:'POST',headers:{origin:'https://example.org','content-type':'application/json'},body:'{}'})).status,403);
  }finally{s.close()}
});
test('The lookbook serves four aligned portraits for each top and crops details from the same frame',async()=>{
  const server=makeServer({key:''}).listen(0,'127.0.0.1');
  await once(server,'listening');
  try{
    const base='http://127.0.0.1:'+server.address().port+'/plates/';
    const script=await fetch(base+'lookbook.js');
    assert.equal(script.status,200);
    // Record the sources seen by each canvas to catch an incorrect column,
    // an unregistered portrait, or a crop from a different outfit.
    const canvas=()=>{
      const calls=[],ctx=new Proxy({drawImage:(...args)=>calls.push(args)},{
        get:(obj,name)=>obj[name]??(()=>{})
      });
      return {calls,getContext:()=>ctx};
    };
    const scope={window:{},document:{createElement:canvas}};
    runInNewContext(await (await fetch(base+'fit.js')).text(),scope);
    runInNewContext(await script.text(),scope);
    const original=canvas();
    const photo=await scope.DrapeLookbook.load(original,async path=>{
      const response=await fetch(new URL(path,base+'../'));
      assert.equal(response.headers.get('content-type'),'image/webp');
      const bytes=Buffer.from(await response.arrayBuffer());
      assert.equal(bytes.toString('ascii',8,16),'WEBPVP8 ');
      return {path,naturalWidth:bytes.readUInt16LE(26)&16383,naturalHeight:bytes.readUInt16LE(28)&16383};
    });
    const seen=new Set();
    for(const top of ['blue','red','stripe','polo','tweed','denim']){
      for(const [i,bottom] of ['pleat','jeans','ivory','slacks'].entries()){
        const frame=photo(top,bottom);
        seen.add(frame);
        const [[strip,x,y,width,height],[face]]=frame.calls;
        assert.equal(strip.path,'plates/book/'+top+'.webp');
        assert.ok(x>=i*443.5&&x+width<=(i+1)*443.5);
        assert.deepEqual([y,width,height],[0,440,887]);
        assert.equal(face.calls[0][0],original);
        for(const lower of [false,true]){
          const pair=canvas();
          const box=lower?[106,340,206,521]:[80,105,300,270];
          scope.DrapeLookbook.present(pair,frame,box);
          assert.equal(pair.calls.length,2);
          assert.ok(pair.calls.every(([source])=>source===frame));
          const [,dx,dy,dw,dh]=pair.calls[1];
          assert.ok(dx<=box[0]&&dx+dw>=box[0]+box[2]);
          assert.ok(dy<=box[1]&&dy+dh>=box[1]+box[3]);
          assert.ok(Math.abs(dw/dh-640/887)<1e-6);
          assert.equal(dy>200,lower);
        }
      }
    }
    assert.equal(seen.size,24);
    assert.equal(photo('unknown','pleat'),undefined);
    assert.equal((await fetch(base+'book/unknown.webp')).status,404);
  }finally{server.close()}
});

test('Every catalog portrait has an aligned base, backdrop, occluded fabric and four visible pixel regions',async()=>{
  const server=makeServer({key:''}).listen(0,'127.0.0.1');
  await once(server,'listening');
  try{
    const base='http://127.0.0.1:'+server.address().port+'/plates/book/';
    for(const top of ['blue','red','stripe','polo','tweed','denim']){
      const map=await fetch(base+top+'-map.png'),under=await fetch(base+top+'-under.webp');
      assert.equal(map.headers.get('content-type'),'image/png');
      assert.equal(under.headers.get('content-type'),'image/webp');
      const bytes=Buffer.from(await under.arrayBuffer());
      assert.equal(bytes.toString('ascii',8,16),'WEBPVP8 ');
      assert.equal(bytes.readUInt16LE(26)&16383,440*4);
      assert.equal(bytes.readUInt16LE(28)&16383,887*3);
      const channels=pngChannels(Buffer.from(await map.arrayBuffer()),440*4,887);
      const ids=channels(0),baseBody=channels(1),patches=channels(2);
      for(let col=0;col<4;col++){
        const count=[0,0,0,0],hidden=[0,0,0,0],start=col*440;
        let invalid=0,body=0;
        for(let y=0;y<887;y++)for(let x=0;x<440;x++){
          const i=y*1760+start+x,id=ids[i],patch=patches[i];
          if(id>3||patch>3||patch===1||(patch&&patch===id))invalid++;
          count[id]++;hidden[patch]++;if(baseBody[i]>127)body++;
        }
        const label=top+' '+col;
        assert.equal(invalid,0,label);
        assert.ok(count.every(n=>n>10000)&&body>40000,label);
        assert.equal(ids[102*1760+start+220],1,label);
        assert.equal(ids[225*1760+start+240],2,label);
        assert.equal(ids[430*1760+start+210],3,label);
        assert.ok(hidden[2]>250,label);
      }
    }
    assert.equal((await fetch(base+'unknown-under.webp')).status,404);
  }finally{server.close()}
});

test('A dedicated decomposition prompt keeps source framing and works independently from wardrobe requests',async()=>{
  const p=globalThis.plateGuide;
  assert.match(p,/每一件衣物必须完整/);assert.match(p,/补全被手指/);assert.match(p,/独立图片/);assert.match(p,/Alpha/);assert.match(p,/连续衔接/);assert.match(p,/不得单独输出手部/);assert.doesNotMatch(p,/第5层/);
  assert.ok((await readFile(new URL('../web.mjs',import.meta.url),'utf8')).includes('body.plates===true?globalThis.plateGuide'));
});

test('All seven new garments preserve fabric behind the neck and hands in the original PNG',async()=>{
  const load=name=>readFile(new URL('../public/plates/'+name+'.png',import.meta.url));
  const cloth=pngChannels(await load('wardrobe'),1536,2808)(3);
  const mask=pngChannels(await load('fitting'),1536,544)(0);
  const check=(tile,x,y,visible)=>{
    const top=tile<4;
    const u=x-(top?224:160),v=y-(top?190:440);
    const a=top?u+384*tile+1536*v:u+512*(tile-4)+1536*(v+340);
    const m=top?a:u+1536*(v+208);
    assert.equal(cloth[a],255,'missing fabric in tile '+tile);
    assert.equal(mask[m],visible?255:0,'wrong occlusion in tile '+tile);
  };
  for(const [i,[x,y]] of [[456,248],[424,233],[435,243],[424,235]].entries()){
    check(i,x,y,false);
    check(i,432,291,true);
  }
  // The inner rim of the tweed sleeve sits behind the upper arm.
  check(2,310,368,false);
  for(const i of [4,5,6]){
    check(i,323,663,false);
    check(i,537,624,false);
    check(i,430,620,true);
  }
  // The fitted midi still extends behind fingers on either side.
  check(5,314,672,false);
  check(5,548,599,false);
});

test('Denim covers both elbows and follows each wrist without covering the hands',async()=>{
  const load=name=>readFile(new URL('../public/plates/'+name+'.png',import.meta.url));
  const atlas=pngChannels(await load('wardrobe'),1536,2808)(3);
  const model=pngChannels(await load('1'),832,1248)(3);
  for(const [pose,wrist] of [297,251,266].entries()){
    const cloth=(x,y)=>y<456?atlas[(y-190)*1536+1152+x-224]:
      atlas[(2624+y-456)*1536+448*pose+x];
    const person=(x,y)=>pose&&x<(y<544?345:309)?
      atlas[(1764+y)*1536+(pose-1)*512+x-128]:model[y*832+x];
    // Check the entire elbow, including the inner edges at the waist.
    for(let y=275;y<=480;y++)for(let x=250;x<585;x++){
      if(person(x,y)>127)assert.equal(cloth(x,y),255,`pose ${pose} elbow at ${x},${y}`);
    }
    // Below the hem, trace the arm up to the first gap before the hip.
    for(let y=481;y<=593;y++){
      let x=212;
      while(x<350&&person(x,y)<=127)x++;
      assert.ok(x<300);
      for(;x<350&&person(x,y)>127;x++)
        assert.equal(cloth(x,y),255,`pose ${pose} forearm at ${x},${y}`);
    }
    assert.equal(cloth(wrist,601),255);
    assert.equal(cloth(wrist,620),0);
    assert.equal(cloth(553,504),255);
    assert.equal(cloth(560,535),0);
    for(let x=192;x<640;x++)assert.equal(cloth(x,639),0);
  }
});

test('The three fitted bottoms share the pleated skirt waist and keep distinct leg and hem widths',async()=>{
  const load=name=>readFile(new URL('../public/plates/'+name+'.png',import.meta.url));
  const pleat=pngChannels(await load('3'),832,1248)(3);
  const cloth=pngChannels(await load('wardrobe'),1536,2808)(3);
  function row(tile,y){
    const xs=[];
    for(let x=160;x<672;x++){
      const alpha=tile===-1?pleat[832*y+x]:cloth[1536*(340+y-440)+tile*512+x-160];
      if(alpha>=128)xs.push(x);
    }
    return {left:xs[0],right:xs.at(-1),width:xs.length};
  }
  for(const y of [482,512]){
    const ref=row(-1,y);
    for(const tile of [0,1,2]){
      const r=row(tile,y);
      assert.ok(Math.abs(r.left-ref.left)<=6 && Math.abs(r.right-ref.right)<=6);
    }
  }
  const jeans=y=>row(0,y).width,skirt=y=>row(1,y).width,slacks=y=>row(2,y).width;
  // Separate legs expose both knees, so measure fabric rather than the outside span.
  assert.ok(jeans(842)>=148 && jeans(842)<=164);
  assert.ok(slacks(842)>jeans(842) && slacks(842)<=185);
  assert.ok(jeans(1078)<=142 && slacks(1078)<=180);
  assert.ok(slacks(1078)>jeans(1078)+20);
  assert.ok(skirt(610)<skirt(842) && skirt(842)<skirt(963) && skirt(963)<=320);
  assert.equal(skirt(1021),0);
});


test('Each pair of trousers follows its own uncrossed portrait down to the shoes',async()=>{
  const load=name=>readFile(new URL('../public/plates/'+name+'.png',import.meta.url));
  const original=pngChannels(await load('1'),832,1248)(3);
  const atlas=pngChannels(await load('wardrobe'),1536,2808)(3);
  for(const [i,feet] of [[[304,1206],[510,1196]],[[348,1197],[548,1204]]].entries()){
    const cloth=(x,y)=>atlas[i*1024+x-160+1536*(340+y-440)];
    const body=(x,y)=>atlas[i*768+x-32+1536*(1060+y-544)];
    for(const [x,y] of [[323,663],[537,624],[310,664]])assert.equal(body(x,y),original[832*y+x]);
    for(let y=731;y<=1088;y++)for(let x=258;x<600;x++)
      if(body(x,y)>220)assert.ok(cloth(x,y)>230,'exposed leg at '+[x,y]);
    for(const y of [842,954,1080]){
      for(const get of [body,cloth]){
        let runs=0,inside=false;
        for(let x=240;x<624;x++){
          const filled=get(x,y)>=128;
          if(filled&&!inside)runs++;
          inside=filled;
        }
        assert.equal(runs,2,'expected two separate legs at '+y);
      }
    }
    for(const [x,y] of feet){
      const a=body(x,y);assert.ok(a>30&&a<210,'soft shadow below the shoe');
      assert.equal(body(x,y-23),255);
    }
    for(let x=235;x<602;x++)assert.equal(cloth(x,1150),0);
    // Jeans shift weight to the right and angle the left foot outward.
    assert.equal(body(307,1080),i===0?255:0);
    assert.equal(body(519,1080),i===1?255:0);
  }
  // Skirts keep the original bent-knee photograph.
  assert.equal(original[832*842+420],255);
  for(const [x,y] of [[343,1201],[456,1206]]){
    const a=original[832*y+x];assert.ok(a>30&&a<210,'soft shadow below the shoe');
  }
});

test('Accessory poses keep the hand on the hip and free up the opposite side for clothing',async()=>{
  const atlas=pngChannels(await readFile(new URL('../public/plates/wardrobe.png',import.meta.url)),1536,2808)(3);
  const at=(tile,x,y)=>atlas[(1764+y)*1536+512*tile+x-128];
  for(const tile of [0,1,2]){
    assert.equal(at(tile,553,559),255,'the hand by the hip stays on the portrait');
    assert.equal(at(tile,292,667),0,'no duplicate hand');
    assert.equal(at(tile,466,145),255);
  }
  assert.equal(at(0,209,781),255,'handbag');
  assert.equal(at(1,252,736),255,'lowered sunglasses');
  assert.equal(at(2,247,260),255,'raised sunglasses');
  for(const [i,x,y] of [[1,209,781],[0,252,736],[0,247,260],[2,252,775]])assert.equal(at(i,x,y),0);
});

test('Every accessory tile keeps the original portrait from the hair through the chin',async()=>{
  const load=name=>readFile(new URL('../public/plates/'+name+'.png',import.meta.url));
  const source=pngChannels(await load('1'),832,1248);
  const wardrobe=pngChannels(await load('wardrobe'),1536,2808);
  for(let channel=0;channel<4;channel++){
    const original=source(channel),tiles=wardrobe(channel);
    for(let tile=0;tile<3;tile++)for(let y=0;y<230;y++){
      const head=y*832+345;
      const posed=(1764+y)*1536+tile*512+217;
      assert.deepEqual(tiles.subarray(posed,posed+160),original.subarray(head,head+160),
        'head changed at tile '+tile+', channel '+channel+', row '+y);
    }
  }
});
