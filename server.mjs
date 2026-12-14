import {locateBrowser,viaWeb} from './web.mjs';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {execFile} from 'node:child_process';
import {resolve} from 'node:path';
import {generate, MODEL} from './gemini.mjs';

const assets = new Map([
  ['/plates/collections.js',['plates/collections.js','text/javascript; charset=utf-8']],
  ...['a','b','c','d'].flatMap(id=>['','-base'].map(end=>{
    const path='plates/men/'+id+end+'.png';
    return ['/'+path,[path,'image/png']];
  })),
  ['/plates/lookbook.js',['plates/lookbook.js','text/javascript']],
  ...['blue','red','stripe','polo','tweed','denim'].flatMap(key=>
    ['.webp','-under.webp','-map.png'].map(suffix=>{
      const path='plates/book/'+key+suffix;
      return ['/'+path,[path,suffix.endsWith('.png')?'image/png':'image/webp']];
    })),
  ['/overlap.js',['overlap.js','text/javascript']],
  ['/cards.js',['cards.js','text/javascript']],
  ['/plates.html',['plates.html','text/html; charset=utf-8']],
  ...['menswear.js','male-look.png','male-base.png','fit.js','transfer.js','room.js','rib.jpg','belt.jpg','rib-flat.jpg','belt-flat.jpg','studio.js','guide.js','io.js','studio.css','licenses.txt','0.png','1.png','2.png','3.png','cardigan.png','coverage.png','wardrobe.png','fitting.png'].map(n=>['/plates/'+n,['plates/'+n,({'js':'text/javascript; charset=utf-8','css':'text/css','txt':'text/plain; charset=utf-8','jpg':'image/jpeg','png':'image/png'})[n.split('.').at(-1)]]]),
  ['/', ['plates.html','text/html; charset=utf-8']],
  ['/index.html',['index.html','text/html; charset=utf-8']],
  ['/style.css',['style.css','text/css']],
  ['/photo.js',['photo.js','text/javascript']],
  ['/photo-ui.js',['photo-ui.js','text/javascript']],
  ...['vision_bundle.js','vision_wasm_internal.js','vision_wasm_internal.wasm','face.tflite','selfie.tflite','pose.task'].map(n=>['/vision/'+n,['vision/'+n,n.endsWith('.wasm')?'application/wasm':n.endsWith('.js')?'text/javascript':'application/octet-stream']]),
  ['/size.js',['size.js','text/javascript']],
  ['/sizing-ui.js',['sizing-ui.js','text/javascript']],
  ['/personal.js',['personal.js','text/javascript']],
  ['/natural.js',['natural.js','text/javascript']],
  ...['cover','look0','look1','look2','look3'].map(n=>['/looks/'+n+'.jpg',['looks/'+n+'.jpg','image/jpeg']]),
  ['/app.js',['app.js','text/javascript']],
  ['/catalog.js',['catalog.js','text/javascript']],
  ...['0.jpg','1.png','2.png','3.png','fit.png','blue.png','reference.png'].map(n=>['/demo/'+n,['demo/'+n,n.endsWith('jpg')?'image/jpeg':'image/png']]),
  ...['model','tops','bottoms'].map(name => [`/assets/${name}.png`,[`assets/${name}.png`,'image/png']])
]);
export function makeServer({key=process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY, request=fetch}={}) {
  let active=false;
  return createServer(async(req,res)=>{
    const host=req.headers.host;
    const port=req.socket.localPort;
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'");
    const json=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(data))};
    if(!['localhost:'+port,'127.0.0.1:'+port].includes(host))return json(403,{error:'只允许本机访问'});
    const path=req.url.split('?')[0];
    if(req.method==='GET' && path==='/api/status') return json(200,{plates:true,photoSizing:true,configured:Boolean(key),web:Boolean(await locateBrowser()),model:MODEL});
    if(req.method==='GET' && assets.has(path)){
      // Personal camera and size bookmarks retain their dedicated workflow.
      const legacy=path==='/'&&['personal','size'].includes(new URL(req.url,'http://localhost').searchParams.get('view'));
      const [name,type]=assets.get(legacy?'/index.html':path);
      try {const file=await readFile(new URL('./public/'+name,import.meta.url));res.writeHead(200,{'Content-Type':type});res.end(file)}
      catch {json(404,{error:'缺少本地文件'})}
      return;
    }
    if(req.method!=='POST' || !['/api/generate','/api/web'].includes(path))return json(404,{error:'无此页面'});
    if(req.headers.origin!=='http://'+host || req.headers['content-type']?.split(';')[0]!=='application/json')return json(403,{error:'请从本机试衣间发起请求'});
    if(active)return json(429,{error:'正在处理上一次请求，请稍后重试。'});
    active=true;
    const ctrl=new AbortController();
    res.on('close',()=>ctrl.abort());
    try{
      let size=0;const chunks=[];
      for await (const chunk of req){
        size+=chunk.length;
        if(size>24*1024*1024)return json(413,{error:'图片过大，请压缩后再试。'});
        chunks.push(chunk);
      }
      let body;
      try{body=JSON.parse(Buffer.concat(chunks).toString())}catch{return json(400,{error:'请求格式有误'})}
      if(path==='/api/web'){
        const images=await viaWeb(body,ctrl.signal);
        if(!res.destroyed)json(200,{images});
        return;
      }
      const secret=key || body?.key;
      if(typeof secret!=='string'||!secret.trim()||secret.length>256||!/^\S+$/.test(secret))return json(400,{error:'请先配置有效的 Gemini API 密钥。'});
      const images=await generate(body,secret,request,ctrl.signal);
      if(!res.destroyed)json(200,{images});
    }catch(e){
      if(!res.destroyed)json(e.status||502,{error:e.status?e.message:'无法连接 Google，请检查网络后重试。'});
    }finally{active=false}
  })
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const layers=process.argv.includes('--layers');
  const port=Number(process.env.PORT || (layers?4917:4873));
  const s=makeServer();
  s.on('error',e=>{
    if(e.code==='EADDRINUSE' && !process.env.PORT) s.listen(0,'127.0.0.1');
    else {console.error('本机服务启动失败',e.message);process.exitCode=1}
  });
  s.on('listening',()=>{
    const url='http://127.0.0.1:'+s.address().port+'/';
    console.log('Drapé 在线试衣间  '+url+'\n按 Control + C 关闭服务。');
    if(process.argv.includes('--open') && process.platform==='darwin')execFile('/usr/bin/open',[url],()=>{});
  });
  s.listen(port,'127.0.0.1')
}
