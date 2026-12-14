import {readFile,writeFile} from 'node:fs/promises';
import {personalPage} from './build.mjs';
const take=(s,format='utf8')=>readFile(new URL('public/'+s,import.meta.url),format);
const files=await Promise.all(['0','1','2','3','cardigan','ref','coverage','wardrobe','fitting'].map(async f=>'data:image/'+(f==='ref'?'jpeg':'png')+';base64,'+await take(f==='ref'?'looks/cover.jpg':'plates/'+f+'.png','base64')));
const style=await take('plates/studio.css');
const book={};
for(const key of ['blue','red','stripe','polo','tweed','denim']){
 for(const suffix of ['.webp','-under.webp','-map.png']){
  const mime=suffix.endsWith('.png')?'image/png':'image/webp';
  book[suffix==='.webp'?key:key+suffix]='data:'+mime+';base64,'+await take('plates/book/'+key+suffix,'base64');
 }
}
const licenses=await take('plates/licenses.txt');
let page=(await take('plates.html')).replace('<link rel="stylesheet" href="plates/studio.css">',()=>'<style>'+style+'</style>');
for(const f of ['overlap','cards']){
 const src=await take(f+'.js');
 page=page.replace('<script src="'+f+'.js"></script>',()=>'<script>'+src+'</script>');
}
const resources={};
for(const key of ['a','b','c','d'])for(const suffix of ['','-base']){
 const name='men/'+key+suffix+'.png';
 resources[name]='data:image/png;base64,'+await take('plates/'+name,'base64');
}
for(const [path,mime] of [['vision/pose.task','application/octet-stream'],['vision/face.tflite','application/octet-stream'],['vision/selfie.tflite','application/octet-stream'],['vision/vision_wasm_internal.js','text/javascript'],['vision/vision_wasm_internal.wasm','application/wasm'],['plates/male-look.png','image/png'],['plates/male-base.png','image/png'],['plates/rib.jpg','image/jpeg'],['plates/belt.jpg','image/jpeg'],['plates/rib-flat.jpg','image/jpeg'],['plates/belt-flat.jpg','image/jpeg']]){
 resources[path.split('/').pop()]='data:'+mime+';base64,'+await take(path,'base64');
}
const vision=await take('vision/vision_bundle.js');
const notices=(await Promise.all(['README.txt','LICENSE','NOTICE'].map(n=>take('vision/'+n)))).join('\n\n');
page=page.replace('</body>',()=>'<template id="visionLicenses">'+notices.replaceAll('&','&amp;').replaceAll('<','&lt;')+'</template></body>');
page=page.replace('<script src="vision/vision_bundle.js"></script>',()=>'<script>'+vision+'\n</script>');
for(const f of ['io','guide','lookbook','fit','transfer','collections','menswear','room','studio']){
 const code=await take('plates/'+f+'.js');
 const embedded=f==='io'?'/*'+licenses+'*/\nwindow.files='+JSON.stringify(files)+';\n':
  f==='transfer'?'window.transferFiles='+JSON.stringify(resources)+';\n':f==='lookbook'?'window.bookFiles='+JSON.stringify(book)+';\n':'';
 page=page.replace('<script src="plates/'+f+'.js"></script>',()=>'<script>'+embedded+code+'</script>');
}
// Escape the markup as inert JSON. The legacy editor is only instantiated
// when the wearer chooses to open the camera tool.
page=page.replace('</body>',()=>'<script type="application/json" id="personalPage">'+JSON.stringify(personalPage).replaceAll('<','\\u003c')+'</script></body>');
const output=process.argv[2]||new URL('./Drape.html',import.meta.url);
await writeFile(output,page);
