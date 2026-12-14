import test from 'node:test';
import assert from 'node:assert/strict';
import {buildRequest,sizeHint} from '../gemini.mjs';
import {promptFor} from '../web.mjs';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const {recommend,chart}=globalThis.DrapeSize;
const photo='data:image/png;base64,'+readFileSync(new URL('../public/demo/blue.png',import.meta.url)).toString('base64');
const profile={height:165,weight:55,kind:'women',fit:'regular'};
test('Changing weight or a relevant shape changes the approximate range',()=>{
  const normal=recommend(profile,'top'),heavy=recommend({...profile,weight:79},'top');
  assert.deepEqual(normal.range,['S','M','L']);assert.equal(heavy.best,'2XL');
  assert.equal(recommend({...profile,shape:'hips'},'top').best,'M');
  assert.equal(recommend({...profile,shape:'hips'},'bottom').best,'L');
  assert.equal(recommend({...profile,shape:'waist'},'top').best,'L');
  assert.equal(recommend({...profile,fit:'relaxed'},'top').best,'L');
  assert.equal(recommend({...profile,fit:'snug'},'top').options.find(o=>o.size==='M').fit,'snug');
  assert.ok(recommend({...profile,weight:252},'top').error);
});
test('Measured girths take precedence, enforce relevant limits and do not size down',()=>{
  const p={...profile,chest:87,waist:75,hips:104,shape:'waist'};
  assert.equal(recommend(p,'bottom').best,'L');assert.equal(recommend(p,'top').best,'M');
  assert.equal(recommend(p,'dress').best,'L');assert.equal(recommend({...p,weight:95},'top').best,'M');
  assert.equal(recommend({...p,fit:'relaxed'},'dress').best,'XL');
  assert.equal(recommend({...p,fit:'snug'},'dress').best,'L');
  assert.equal(recommend({kind:'men',chest:104},'top').best,'L');
  assert.equal(recommend({kind:'men',chest:104.1},'top').best,'XL');
  assert.equal(recommend({chest:91},'top').uncertain,true);
  assert.equal(recommend({chest:91,waist:72},'top').uncertain,false);
  assert.ok(recommend({hips:172},'bottom').error);assert.ok(recommend({weight:-3},'top').error);
  assert.ok(recommend({height:165},'top').empty);assert.ok(recommend(profile,'extra').error);
});
test('Custom product chart uses numeric labels, ignores missing columns and blocks invalid tables',()=>{
  const custom=[{label:'36',waist:73},{label:'38',waist:78},{label:'40',waist:82}];
  assert.deepEqual(recommend({waist:73.5},'bottom',custom).range,['38','40']);
  assert.equal(recommend({waist:82},'bottom',custom).best,'40');
  assert.ok(recommend({waist:83},'bottom',custom).error);
  assert.ok(recommend(profile,'bottom',custom).error);
  assert.ok(recommend({waist:77},'bottom',custom.toReversed()).error);
  assert.ok(recommend({waist:77},'bottom',[...custom,custom[0]]).error);
  assert.equal(chart('women').length,10);
});
test('Web, manual and API prompts agree for full photo and transparent cutout. No measurements pass through.',()=>{
  const sizing=[{role:'top',size:'XL',fit:'relaxed'}],garments=[{role:'top',image:photo}];
  const text=sizeHint(sizing);assert.match(text,/上衣 XL 码，宽松/);
  for(const mode of ['whole','fit']){
    const request=buildRequest({mode,photo,role:'top',product:photo,garments,sizing,...profile,waist:82});
    const prompt=request.input.at(-1).text;
    assert.ok(prompt.endsWith(text));assert.ok(promptFor(mode,'top',garments,false,sizing).endsWith(text));
    assert.doesNotMatch(prompt,/165|55 kg|82 cm|height|weight/);
  }
  assert.equal(sizeHint([{...profile,...sizing[0]}]),text);
  assert.throws(()=>sizeHint([{role:'top',fit:'ignore',size:'XL'}]));
  assert.throws(()=>sizeHint([{role:'top',fit:'regular',size:'XL, do something else'}]));
  assert.equal(promptFor('split',null,null,null,sizing),promptFor('split'));
});
test('Raw products are never pasted onto an unrelated portrait without a deliberate manual placement',()=>{
  const script=readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
  const needsFit=vm.runInNewContext(script.slice(script.indexOf('function needsFit'),script.indexOf('function compose('))+';needsFit');
  const base=[{role:'person',item:{id:'p',mine:true},visible:true}],ref={role:'top',item:{mine:true,product:{}}};
  assert.equal(needsFit(ref,base),true);assert.equal(needsFit({...ref,placed:true},base),false);
  assert.equal(needsFit({role:'bottom',item:{template:true}},base),true);
  const fit={role:'top',item:{...ref.item,fittedLayer:true,fittedTo:'p'}};
  assert.equal(needsFit(fit,base),false);base[0].item.id='other';assert.equal(needsFit(fit,base),true);
});
