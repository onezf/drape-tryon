import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildRequest, generate, readResult, MODEL} from '../gemini.mjs';
import {promptFor, viaWeb} from '../web.mjs';
const png=readFileSync(new URL('../public/demo/1.png',import.meta.url)).toString('base64');
const photo='data:image/png;base64,'+png;
const block={type:'image',data:png,mime_type:'image/png'};
const split={mode:'split',photo};
const fit={mode:'fit',role:'top',photo,product:photo};
test('Layering keeps the background and uses stateless PNG outputs',()=>{
  const p=buildRequest(split);
  assert.equal(p.model,'gemini-nano-banana-3');
  assert.equal(p.store,false);
  assert.equal(p.response_format.mime_type,'image/png');
  assert.equal(p.response_format.background,undefined);
  assert.equal(p.input.length,2);
});
test('Fitting requests a single transparent overlay on a 2:3 canvas',async()=>{
  const fake=async(url,{body,headers})=>{
    assert.equal(url,'https://generativelanguage.googleapis.com/v1beta/interactions');
    assert.equal(headers['x-goog-api-key'],'test-only');
    const p=JSON.parse(body);
    assert.equal(p.model,MODEL);
    assert.equal(p.response_format.background,'transparent');
    assert.equal(p.input.length,3);
    assert.equal(p.response_format.aspect_ratio,'2:3');
    return {ok:true,json:async()=>({status:'completed',steps:[{type:'thought',content:[block]},{type:'model_output',content:[block]}]})};
  };
  const images=await generate(fit,'test-only',fake);
  assert.deepEqual(images,[photo]);
});
test('Rejects missing alpha format, invalid roles, and missing layers',()=>{
  assert.throws(()=>buildRequest({...fit,role:'__proto__'}));
  assert.throws(()=>buildRequest({...fit,product:'file:///invalid'}));
  assert.throws(()=>readResult({status:'failed'},'fit'));
  assert.throws(()=>readResult({steps:[{type:'model_output',content:[block]}]},'split'));
  assert.throws(()=>readResult({steps:[{type:'model_output',content:[{...block,mime_type:'image/jpeg'}]}]},'fit'));
});
test('Does not leak upstream messages or secrets on failure',async()=>{
  await assert.rejects(generate(split,'testing',async()=>({ok:false,status:429})),e=>e.message.includes('额度')&&!e.message.includes('testing'));
});
test('Web relay has fixed prompts and safe no-browser behavior',async()=>{
  assert.match(promptFor('fit','bottom'),/下装/);
  assert.match(promptFor('split'),/4 张/);
  assert.throws(()=>promptFor('fit','invalid'));
  await assert.rejects(viaWeb(fit,undefined,async()=>null),/未找到/);
});
import {browserTask} from '../web.mjs';
import {mkdtemp,writeFile,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
test('Web relay submits once, preserves all layers, and reports on disk',async()=>{
  const folder=await mkdtemp(join(tmpdir(),'drape-qa-'));
  const calls=[];
  let finished=false;
  const page={goto:async url=>assert.equal(url,'https://gemini.google.com/app'),
    url:async()=>'https://gemini.google.com/app',
    waitForSelector:async()=>{},evaluate:async(fn,selector)=>selector?4:true,
    setInputFiles:async(s,files)=>assert.deepEqual(files,[join(folder,'1-person.png')]),
    fill:async(s,t)=>assert.match(t,/4 张/),waitForFunction:async()=>{},
    click:async s=>calls.push(s),waitForEvent:async()=>({saveAs:async path=>writeFile(path,'downloaded')})};
  globalThis.taskSpace=async()=>({page:()=>page,finish:async()=>{finished=true}});
  try{
    await browserTask({folder,count:1,prompt:promptFor('split'),label:'test'});
    assert.equal(finished,true);assert.equal(calls.length,5);
    assert.deepEqual(JSON.parse(await readFile(join(folder,'status.json'),'utf8')),{n:4});
    for(let i=0;i<4;i++)assert.equal(await readFile(join(folder,'out-'+i),'utf8'),'downloaded');
  }finally{delete globalThis.taskSpace;await rm(folder,{recursive:true,force:true})}
});

const refs=[{role:'top',image:photo},{role:'bottom',image:photo}];
test('Natural try-on sends the person and separate products and expects a single opaque photograph',()=>{
  const request=buildRequest({mode:'whole',photo,garments:refs});
  assert.equal(request.response_format.background,'opaque');
  assert.equal(request.input.filter(p=>p.type==='image').length,3);
  assert.equal(request.input.at(-1).text,promptFor('whole',null,refs));
  assert.match(request.input.at(-1).text,/图2是上衣，图3是下装/);
  assert.match(request.input.at(-1).text,/严格保留图1人物/);
  assert.equal(readResult({steps:[{type:'model_output',content:[block]}]},'whole').length,1);
  assert.throws(()=>readResult({steps:[{type:'model_output',content:[block,block]}]},'whole'));
  for(const garments of [[],null,[...refs,...refs,...refs],[{role:'person',image:photo}],[{role:'top',image:'a'}]]){
    assert.throws(()=>buildRequest({mode:'whole',photo,garments}));
  }
});
test('Gemini web gets three distinct local filenames in the intended order',async()=>{
  const folder=await mkdtemp(join(tmpdir(),'drape-natural-'));
  let names,submitted=0;
  const page={goto:async()=>{},url:async()=>'https://gemini.google.com/app',
    waitForSelector:async()=>{},evaluate:async(fn,selector)=>selector?1:true,
    setInputFiles:async(s,files)=>{names=files},
    fill:async(s,t)=>assert.match(t,/图2是上衣，图3是下装/),waitForFunction:async()=>{},
    click:async s=>{if(s.includes('发送消息'))submitted++},
    waitForEvent:async()=>({saveAs:async path=>writeFile(path,'downloaded')})};
  globalThis.taskSpace=async()=>({page:()=>page,finish:async()=>{}});
  try{
    await browserTask({folder,count:3,prompt:promptFor('whole',null,refs),label:'test'});
    assert.deepEqual(names,['1-person','2-product','3-product'].map(n=>join(folder,n+'.png')));
    assert.equal(submitted,1);assert.equal(JSON.parse(await readFile(join(folder,'status.json'),'utf8')).n,1);
  }finally{delete globalThis.taskSpace;await rm(folder,{recursive:true,force:true})}
});
