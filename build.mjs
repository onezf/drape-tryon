import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const read=name=>readFile(new URL('./public/'+name,import.meta.url),'utf8');
const atlas={};
atlas['male-look.png']='data:image/png;base64,'+await readFile(new URL('./public/plates/male-look.png',import.meta.url),'base64');
for(const file of ['model','tops','bottoms']){
  atlas[file]='data:image/png;base64,'+(await readFile(new URL('./public/assets/'+file+'.png',import.meta.url))).toString('base64');
}
for(const file of ['0.jpg','1.png','2.png','3.png','fit.png','blue.png','reference.png']){
 atlas[file]='data:image/'+(file.endsWith('jpg')?'jpeg':'png')+';base64,'+(await readFile(new URL('./public/demo/'+file,import.meta.url))).toString('base64');
}
for(const file of ['cover','look0','look1','look2','look3']){
 atlas[file]='data:image/jpeg;base64,'+(await readFile(new URL('./public/looks/'+file+'.jpg',import.meta.url))).toString('base64');
}
const size=await read('size.js'),sizing=await read('sizing-ui.js');
const personal=await read('personal.js');
const overlap=await read('overlap.js'),cards=await read('cards.js'),natural=await read('natural.js');
const style=await read('style.css'),catalog=await read('catalog.js'),app=await read('app.js');
const html=(await read('index.html')).replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+style+'</style>')
.replace('<script src="catalog.js"></script>',()=>'<script>window.atlas='+JSON.stringify(atlas)+';\n'+catalog+'</script>')
.replace('<script src="overlap.js"></script>',()=>'<script>'+overlap+'</script>')
.replace('<script src="cards.js"></script>',()=>'<script>'+cards+'</script>')
.replace('<script src="natural.js"></script>',()=>'<script>'+natural+'</script>')
.replace('<script src="size.js"></script>',()=>'<script>'+size+'</script>')
.replace('<script src="sizing-ui.js"></script>',()=>'<script>'+sizing+'</script>')
.replace('<script src="personal.js"></script>',()=>'<script>'+personal+'</script>')
.replace('<script src="app.js"></script>',()=>'<script>'+app+'</script>');
export {html as personalPage};
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 await writeFile(process.argv[2]||'Drape-拍照试衣.html',html);
}
