import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=path=>readFileSync(new URL('../public/'+path,import.meta.url),'utf8');

test('A rapid outfit change retires the previous snapshot and the last card survives a late finish',()=>{
  const overlays=new Set(),motions=[],listeners={};
  function node(){
    return {
      style:{},offsetWidth:320,offsetHeight:480,width:832,height:1248,
      getContext:()=>({drawImage(){}}),querySelector(){},setAttribute(){},append(){},
      after(child){overlays.add(child)},remove(){overlays.delete(this)},
      animate(frames,timing){
        const motion={frames,timing,cancel(){this.cancelled=true}};
        motions.push(motion);return motion;
      }
    };
  }
  const control={type:'checkbox',addEventListener(k,fn){listeners[k]=fn}};
  const context=vm.createContext({
    document:{getElementById:()=>control,createElement:node},
    matchMedia:()=>({matches:true}),window:{addEventListener(k,fn){listeners[k]=fn}},
    getComputedStyle:()=>({borderRadius:'10px',backgroundColor:'#fff',boxShadow:'none'})
  });
  vm.runInContext(read('cards.js'),context);
  const cards=context.DrapeCards,card=node();
  assert.equal(cards.capture(card),undefined);
  listeners.click();
  cards.play(cards.capture(card),card,1);
  assert.equal(overlays.size,1);
  const oldFinish=motions[1].onfinish;
  cards.play(cards.capture(card),card,-1);
  assert.ok(motions[0].cancelled&&motions[1].cancelled);
  assert.notEqual(motions[0].frames[1].transform,motions[2].frames[1].transform);
  oldFinish();
  assert.equal(overlays.size,1);
  motions[3].onfinish();
  assert.equal(overlays.size,0);
  cards.play(cards.capture(card),card);
  listeners.resize();assert.equal(overlays.size,0);
  listeners.click();assert.equal(cards.capture(card),undefined);
});

test('A reference can place fingers in front of a skirt without removing original fabric',()=>{
  const overlap=vm.runInNewContext(read('overlap.js')+'\npreserveOverlap');
  const surface=rgb=>Uint8ClampedArray.from({length:100*100*4},(_,k)=>[...rgb,255][k%4]);
  const cloth=surface([62,60,58]),body=surface([214,162,143]),reference=cloth.slice();
  for(let y=42;y<57;y++)for(let x=13;x<19;x++){
    const k=4*(100*y+x);reference.set(body.subarray(k,k+4),k);
  }
  const fitted=cloth.slice(),k=4*(100*48+15);
  overlap(fitted,body,reference,new Uint8Array(10000),100,100,[0,0,100,100],false,false);
  assert.equal(fitted[k+3],0);
  assert.equal(cloth[k+3],255);
  assert.equal(fitted[k+4*20+3],255);
});
