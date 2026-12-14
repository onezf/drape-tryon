import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {buildRequest} from '../gemini.mjs';
import {promptFor} from '../web.mjs';
const read=f=>readFileSync(new URL('../public/'+f,import.meta.url));
const photo='data:image/png;base64,'+read('demo/1.png').toString('base64');
test('Both pages and the photo workflow only offer photo-based fitting',()=>{
  for(const f of ['index.html','plates.html','app.js','personal.js','natural.js','plates/room.js']){
    assert.doesNotMatch(read(f).toString(),/openAvatar|orbitMode|fit3D|DrapeShape|DrapeAtelier|\.glb|3D 试/);
  }
  for(const mode of ['turn','avatar']){
    assert.throws(()=>buildRequest({mode,photo,role:'top'}),/不支持/);
    assert.throws(()=>promptFor(mode,'top'));
  }
});
test('Closing capture releases the webcam and cancels countdown',()=>{
  let stopped=0,cleared=0;
  const ctx={window:{addEventListener(){}},document:{addEventListener(){}},clearInterval:()=>cleared++};
  vm.createContext(ctx);vm.runInContext(read('personal.js').toString(),ctx);
  const video={srcObject:{}};
  ctx.cam={video,stream:{getTracks(){return [{stop(){stopped++}}]}}};
  vm.runInContext('cameraSession=cam;clearCapture();clearCapture()',ctx);
  assert.equal(stopped,1);assert.equal(cleared,1);assert.equal(video.srcObject,null);
});
