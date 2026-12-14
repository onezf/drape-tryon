// Runs the visible Gemini website with the user's existing Ego Lite profile.
// The request can select only these fixed tasks. No commands or URLs from the browser.
import './public/plates/guide.js';
import {access, mkdtemp, readFile, writeFile, rm} from 'node:fs/promises';
import {constants} from 'node:fs';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {join} from 'node:path';
import {homedir,tmpdir} from 'node:os';
import {sizeHint,buildRequest,outfitPrompt} from './gemini.mjs';
const run=promisify(execFile);
const splitPrompt=globalThis.plateGuide.replace(/3\. ([^\n]+)\n4\. ([^\n]+)/,(_,top,bottom)=>'3. '+bottom+'\n4. '+top).replace('单件连衣裙则只输出前 3 张','单件连衣裙则跳过下装并把连衣裙作为第 3 张');
const fitPrompt="请用 Nano Banana 3 生成一张用于试衣间叠加的透明 PNG。图1是穿好基础服装的模特和底图，图2是需要试穿的上衣。将图2的上衣自然穿在图1人物身上，精准贴合原人物的双肩、手臂和腰线，保留款式、颜色、纹理和扣子，合乎实际光线与褶皱。只输出穿好后的上衣图层，保持和图1相同的 2:3 竖版完整画布、原坐标和比例，图层放回原图无需移动就会对齐。先建立肩线的真实受力、袖口透视、腰部堆褶和面料接触阴影。保留完整领口、袖口和衣摆，补全被手指、头发或其他衣物挡住的面料，禁止挖出手形缺口或输出手部。衣服轮廓外和真实空隙必须全透明。不含人、皮肤、脸、手、下装、背景、文字或阴影底板。请勿将单品移到画面中心或放大，不裁去四周透明留白。";
function fail(message){throw Object.assign(new Error(message),{status:422})}
export async function locateBrowser(){
  for(const p of [join(homedir(),'.local/bin/ego-browser'),'/opt/homebrew/bin/ego-browser','/usr/local/bin/ego-browser']){
    try{await access(p,constants.X_OK);return p}catch{}
  }
  return null;
}
export function promptFor(mode,role,garments,studio,sizing){
  return basePrompt(mode,role,garments,studio)+(mode==='split'?'':sizeHint(sizing));
}
function basePrompt(mode,role,garments,studio){
  if(mode==='whole')return outfitPrompt(garments,studio===true);
  if(mode==='split')return splitPrompt;
  if(mode!=='fit'||!['top','bottom','extra','dress'].includes(role))fail('请先选择要试穿的单品。');
  const word={top:'上衣',bottom:'下装',extra:'配饰',dress:'连衣裙或连体装'}[role];
  if(role==='top')return fitPrompt;
  return '请用 Nano Banana 3 生成一张用于试衣间叠加的透明 PNG。图1是模特底图，图2是需要试穿的'+word+'。只输出穿好后的'+word+'图层。把图2单品以符合原图人物姿势、透视、轮廓和光照的方式放在精确位置，保留实际款式、色彩和面料。结合人物姿态呈现布料垂坠和轻柔接触阴影，补全手指、前臂及其他衣物覆盖的布料，保留完整单品，不能有手形缺口。输出与图1画布对齐的 2:3 竖版完整画面，单品之外所有像素全透明，不含其他衣物、人物、皮肤、手、背景或文字。不可居中、放大或裁去留白。';
}
// Serialized to the local browser CLI, never passed through a shell.
export async function browserTask(config){
  const {folder,count,prompt,label}=config;
  const filesys=await import('node:fs/promises');
  const report=info=>filesys.writeFile(folder+'/status.json',JSON.stringify(info));
  const task=await taskSpace(label);
  const page=task.page('p1');
  let step='open';
  try{
    await page.goto('https://gemini.google.com/app',{timeout:60000});
    const input='[contenteditable=true][role=textbox]';
    await page.waitForSelector(input,{timeout:35000});
    if(!/^https:\/\/gemini\.google\.com\/(?:u\/\d+\/)?app(?:[?#]|$)/.test(await page.url()))throw Error('navigation');
    step='login';
    const ok=await page.evaluate(()=>!!document.querySelector('a[href*="accounts.google.com/SignOutOptions"],[aria-label^="Google Account:"],[aria-label^="Google 账号"]')&&!!document.querySelector('input[type=file][multiple]'));
    if(!ok)throw Error('login');
    step='upload';
    const files=Array.from({length:count},(_,i)=>i?(i+1)+'-product':'1-person');
    await page.setInputFiles('input[type=file][multiple]',files.map(name=>folder+'/'+name+'.png'));
    await page.fill(input,prompt);
    const send='button[aria-label="发送消息"],button[aria-label="Send message"],button[aria-label="Submit"],button[aria-label="发送"]';
    await page.waitForFunction(({files,send})=>{
      const button=document.querySelector(send);
      const names=[...document.querySelectorAll('form [aria-label]')].map(el=>el.getAttribute('aria-label'));
      return files.every(f=>names.some(n=>n.startsWith(f+'.'))) && !document.querySelector('form')?.innerText.includes('progress_activity') && button&&!button.disabled&&button.getAttribute('aria-disabled')!=='true';
    },{files,send},{timeout:55000});
    step='generate';
    await page.click(send,{label:'提交已确认的试衣任务'});
    const download='button[aria-label*="下载完整尺寸"],button[aria-label*="Download full size" i],button[aria-label*="Download full-size" i]';
    await page.waitForFunction(download=>{
      const finished=!document.querySelector('button[aria-label*="停止回答"],button[aria-label*="Stop response" i]');
      return finished&&(document.querySelector(download)||document.querySelector('[aria-label="回答操作"],[aria-label="Response actions"]'));
    },download,{timeout:260000});
    step='result';
    const n=await page.evaluate(selector=>document.querySelectorAll(selector).length,download);
    if(!n||n>8)throw Error('no images');
    step='download';
    for(let i=0;i<n;i++){
      const pending=page.waitForEvent('download',{timeout:50000});
      await page.click(download+' >> nth='+i,{label:'取回原尺寸试穿结果'});
      await (await pending).saveAs(folder+'/out-'+i);
    }
    await report({n});
    try{await task.finish({keep:[]})}catch{}
  }catch{
    await report({step});
    try{await task.handOff()}catch{}
  }
}
export async function viaWeb(body,signal,cli=locateBrowser){
  const app=await cli();
  if(!app)fail('未找到 Ego Lite，请使用手动导入。');
  const inputs=buildRequest(body).input.filter(i=>i.type==='image');
  const folder=await mkdtemp(join(tmpdir(),'drape-'));
  try{
    for(const [i,img] of inputs.entries())await writeFile(join(folder,i?(i+1)+'-product.png':'1-person.png'),Buffer.from(img.data,'base64'),{mode:0o600});
    const cfg={folder,count:inputs.length,prompt:body.mode==='split'&&body.plates===true?globalThis.plateGuide:promptFor(body.mode,body.role,body.garments,body.studio,body.sizing),label:'Drapé 试穿 '+Date.now().toString(36)};
    const code='const drapeStart='+browserTask.toString()+'; await drapeStart('+JSON.stringify(cfg)+');';
    let report={};
    try{await run(app,['nodejs','-e',code],{signal,timeout:460000,maxBuffer:1024*1024});
      report=JSON.parse(await readFile(join(folder,'status.json'),'utf8'))}
    catch{fail('网页版未完成，请打开 Ego Lite 检查 Gemini 对话。不会自动重复提交。')}
    const n=Number(report.n);
    if(!n||n>8){
      const step=report.step;
      fail(({open:'无法打开 Gemini。请检查网络并确认已在 Ego Lite 登录。',login:'请在 Ego Lite 中登录 Gemini，再回来生成。',upload:'Gemini 未就绪或上传失败。请检查网页提示。',generate:'等待图片超时，请在 Gemini 查看进度。',result:'Gemini 没有返回可下载的图片，请查看网页提示。',download:'原图下载失败，请从 Gemini 下载 PNG 后手动导入。'})[step]||'网页版未返回图片，请查看 Gemini。');
    }
    const images=[];
    for(let i=0;i<n;i++){
      const buf=await readFile(join(folder,'out-'+i));
      if(buf.length>20000000)fail('返回的图片过大，请手动下载导入。');
      const type=buf[0]===137&&buf.toString('ascii',1,4)==='PNG'?'png':buf[0]===255&&buf[1]===216?'jpeg':null;
      if(!type)fail('无法识别图片格式，请下载 PNG 后导入。');
      images.push('data:image/'+type+';base64,'+buf.toString('base64'));
    }
    return images;
  }finally{await rm(folder,{recursive:true,force:true})}
}
