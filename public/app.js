'use strict';

const $=s=>document.querySelector(s),$$=s=>Array.from(document.querySelectorAll(s));
const glyphs={
 camera:'M3 7h4l2-3h6l2 3h4a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1Zm13 6a4 4 0 1 1-8 0 4 4 0 1 1 8 0',

 undo:'M9 5 4 10l5 5M4 10h10a6 6 0 0 1 6 6v2',
 redo:'m15 5 5 5-5 5M20 10H10a6 6 0 0 0-6 6v2',
 book:'M5 3h14v18l-7-4.5L5 21z',
 download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
 upload:'M12 16V4M7 9l5-5 5 5M4 15v5h16v-5',
 person:'M15 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM3 20v-1c0-3 3-5 8-5 1.5 0 2.5.2 3 .5M19 13v7m-3.5-3.5h7',
 expand:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
 compact:'M9 4v5H4m11-5v5h5m0 6h-5v5m-6 0v-5H4',
 compare:'M12 2v20M8 5H4v14h4m8-14h4v14h-4',
 shuffle:'m17 3 4 4-4 4M3 7h2c6 0 7 10 13 10h3m-4-4 4 4-4 4M3 17h2c2.5 0 4-2 4-2m6-7c1-.7 2-1 3-1h3',
 plus:'M5 12h14m-7-7v14',x:'M6 6l12 12M18 6 6 18',check:'m5 12 4 4L19 6',
 heart:'M20 5.5c-2.8-3-6-1.7-8 1-2-2.7-5.2-4-8-1-3.5 3.8-1.2 8.1 8 15 9.2-6.9 11.5-11.2 8-15Z',
 spark:'M10 4c1.3 6.2 2.5 7.3 8 8.5-5.5 1.1-6.8 2.6-8 8.5-1.2-6-2.4-7.4-8-8.5C7.5 11.3 8.6 10.3 10 4Zm9-3v6m-3-3h6m-2 13v4m-2-2h4',
 eye:'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
 off:'m3 3 18 18M5.6 6.5C3 8.5 2 12 2 12s3 7 10 7c1.7 0 3-.5 4-1m-6-4c-2-2 .1-3.9.1-3.9M9.7 5.2c7.9-1.7 12.3 6.8 12.3 6.8s-.7 1.9-2.5 3.8',
 up:'M12 20V5m-6 6 6-6 6 6',down:'M12 4v15m-6-6 6 6 6-6',
 reset:'M4 11a8 8 0 1 1 2 6m-2-6V5m0 6h6',
 trash:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15m-8 4v7m4-7v7',
 tape:'M3 6h18v12H3z M7 6v5 M11 6v3 M15 6v5 M18 6v3',
 layers:'M2 8 12 3l10 5-10 5zm0 4 10 5 10-5M2 16l10 5 10-5',
 pic:'M3 4h18v16H3zm0 12 6-6 5 5 3-3 4 4M17 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0'
};
function icon(id){return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+glyphs[id]+'"/></svg>'}
$$('[data-icon]').forEach(b=>b.insertAdjacentHTML('afterbegin',icon(b.dataset.icon)));
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const roleNames={top:'上衣',bottom:'下装',extra:'配饰',dress:'连体装',person:'人像',bg:'背景'};
const el=(tag,cls='')=>{const e=document.createElement(tag);e.className=cls;return e};
let counter=0;
const uid=()=> 'u'+Date.now().toString(36)+(++counter);
let tab='top',selection=null,seeingBefore=false,items=[],layers=[],original=null;
const historyBack=[],historyForward=[],stage=$('#stage'),studio=$('#studio'),dialog=$('#dialog');
const neutral={x:0,y:0,scale:100,width:100,angle:0,opacity:100};
function layer(item){return {id:uid(),item,role:item.role,visible:true,...neutral,...item.initial}}
const current=()=>layers.find(l=>l.id===selection);
const forRole=role=>layers.find(l=>l.role===role);
const getItem=id=>items.find(i=>i.id===id);
const inline=location.protocol==='file:'||Boolean(window.atlas);
let toastTimer;
function toast(msg){const t=$('#toast');t.textContent=msg;t.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('show'),2900)}
function show(title,body){
  clearCapture();
  $('#dTitle').textContent=title;$('#body').innerHTML=body;
  if(!dialog.open)dialog.showModal();dialog.scrollTop=0;
}
function errorMsg(s){const e=$('#error');if(!e)return toast(s);e.textContent=s;e.hidden=false}
function close(){dialog.close()}
$('#dClose').onclick=close;
dialog.onclick=e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()}};
function action(label,ico,id,cls='black wide'){return '<button class="'+cls+'" id="'+id+'">'+(ico?icon(ico):'')+label+'</button>'}
function choice(id,ico,label,hint){return '<button class="choice" id="'+id+'">'+icon(ico)+'<span><strong>'+label+'</strong><small>'+hint+'</small></span></button>'}
function snapshot(){return {layers:layers.map(l=>({...l})),original,viewChoice,fitted}}
function record(s=snapshot()){historyBack.push(s);if(historyBack.length>28)historyBack.shift();historyForward.length=0;historyUI()}
function historyUI(){$('#undo').disabled=!historyBack.length;$('#redo').disabled=!historyForward.length}
function recover(from,to){if(!from.length)return;to.push(snapshot());const s=from.pop();layers=s.layers;original=s.original;viewChoice=s.viewChoice;fitted=s.fitted;selection=null;refresh()}
$('#undo').onclick=()=>recover(historyBack,historyForward);$('#redo').onclick=()=>recover(historyForward,historyBack);
function bounds(c){
  const w=c.width,h=c.height,a=c.getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,h).data;
  let l=w,t=h,r=0,b=0,clear=0,count=0;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const alpha=a[(y*w+x)*4+3];if(alpha<20){clear++;continue}if(alpha<65)continue;
    count++;if(x<l)l=x;if(y<t)t=y;if(x>r)r=x;if(y>b)b=y;
  }
  return {x:l,y:t,w:r-l+1,h:b-t+1,clear:clear/w/h,count};
}
function box(item){return item.box??=bounds(item.img)}
function renderLayer(ctx,l,tucked=false,wear=false){
  const {item}=l,{scene}=item,img=wear&&item.worn?item.worn:item.img;
  const b=box(item);
  const ax=b.x+b.w/2,ay=b.y+b.h/2;
  ctx.save();
  ctx.globalAlpha=l.opacity/100;
  ctx.translate(l.x+ax,l.y+ay);ctx.rotate(l.angle*Math.PI/180);ctx.scale(l.scale*l.width/1e4,l.scale/100);ctx.translate(-ax,-ay);
  if(scene!==undefined){
    const extra=1800;
    ctx.drawImage(img,0,0,W,H);
    // Extend the default backdrop for wide viewports, without stretching the clothing.
    ctx.drawImage(img,0,0,1,H,-extra,0,extra,H);ctx.drawImage(img,W-1,0,1,H,W,0,extra,H);
  }else{
    if(item.template&&l.role==='top'){ctx.shadowColor='rgba(36,22,14,.16)';ctx.shadowBlur=5;ctx.shadowOffsetY=3}
    if(tucked)ctx.clip(new Path2D("M0 0H1024V653H623V611H394V653H0Z"));
    ctx.drawImage(img,0,0,W,H);
  }
  ctx.restore();
}
function needsFit(l,rows=layers){
  if(!['top','bottom','dress','extra'].includes(l.role)||l.placed)return false;
  const human=rows.find(r=>r.role==='person'&&r.visible);
  if(l.item.fittedTo&&human&&human.item.id!==l.item.fittedTo)return true;
  if(l.item.mine&&l.item.product&&!l.item.fittedLayer&&!l.item.registered)return true;
  return Boolean(l.item.template&&human&&!human.item.template);
}
function compose(c,{before=false,omit=null,only=null,screen=false,over=layers,white=false}={}){
  const g=c.getContext('2d'),w=c.width,h=c.height;
  g.clearRect(0,0,w,h);
  if(white){g.fillStyle='#f4f1ec';g.fillRect(0,0,w,h)}
  const portraitMode=over.some(l=>l.visible && (l.role==='person'||l.role==='bg') && l.item.mine)||before&&original;
  const scale=screen?Math.min(h/H,w/(W*(portraitMode?1:.69))):1;
  const dx=(w-W*scale)/2,dy=(h-H*scale)/2;
  g.save();g.translate(dx,dy);g.scale(scale,scale);g.imageSmoothingQuality='high';
  if(before && original)g.drawImage(original,0,0,W,H);
  else for(const l of over){
    if(only?l!==only:(!l.visible||l===omit||before&&!['bg','person'].includes(l.role)))continue;
    if(!only&&needsFit(l,over))continue;
    if(l.item.scene!==undefined && l.x===0&&l.y===0&&l.scale===100&&l.width===100&&!l.angle){
      g.save();g.resetTransform();g.globalAlpha=l.opacity/100;drawScene(g,l.item.scene,w,h);g.restore();
     }else {
      const aligned=a=>a?.visible&&a!==omit&&a.item.template&&!a.x&&!a.y&&a.scale===100&&a.width===100&&!a.angle&&a.opacity===100;
      const lower=over.find(a=>a.role==='bottom'),base=over.find(a=>a.role==='person');
      const tuck=!only&&l.role==='top'&&aligned(l)&&aligned(lower)&&over.indexOf(lower)>over.indexOf(l);
      const paired=base?.visible&&base.opacity&&base!==omit&&over.indexOf(base)<over.indexOf(l);
      const wear=paired&&!only&&(l.item.template?aligned(base)&&(l.role==='top'||aligned(l)):l.item.fittedTo===base.item.id);
      renderLayer(g,l,tuck,wear);
    }
  }
  g.restore();
  return c;
}
function paint(){
  DrapeCards.cancel();
  const d=Math.min(2,Math.max(1.5,window.devicePixelRatio||1)),w=Math.round(stage.clientWidth*d),h=Math.round(stage.clientHeight*d);
  if(!w||!h)return;
  if(stage.width!==w||stage.height!==h){stage.width=w;stage.height=h}
  drawView(stage);
}
function thumb(it,side=256){
  const c=canvas(side,side),g=c.getContext('2d');g.imageSmoothingQuality='high';
  if(it.scene!==undefined)drawScene(g,it.scene,side,side);
  else{
    const img=it.product||it.img;
    const b=it.product?{x:0,y:0,w:img.width,h:img.height}:box(it);
    const s=(it.role==='top'?.81:.86)*side/Math.max(b.w,b.h);
    g.drawImage(img,b.x,b.y,b.w,b.h,(side-b.w*s)/2,(side-b.h*s)/2,b.w*s,b.h*s);
  }
  return c;
}
function putItem(item,{target=null,add=false,edit=false}={}){
  const old=target||(!add&&item.role!=='extra'&&forRole(item.role));
  if(old&&old.item.id===item.id&&old.visible){if(viewChoice==='layers'){selection=old.id;refresh()}return}
  const frame=['top','bottom','dress','extra'].includes(item.role)?DrapeCards.capture(stage):null;
  const dir=old&&items.indexOf(old.item)>items.indexOf(item)?-1:1;
  record();
  if(item.role==='dress'&&!add&&!target)layers=layers.filter(l=>!['top','bottom'].includes(l.role));
  else if(['top','bottom'].includes(item.role)&&!target)layers=layers.filter(l=>l.role!=='dress');
  const next=layer(item);
  if(old){next.id=old.id;layers[layers.indexOf(old)]=next}
  else if(item.role==='bg')layers.unshift(next);
  else if(item.role==='person')layers.splice(layers[0]?.role==='bg'?1:0,0,next);
  else if(item.role==='top'&&forRole('bottom'))layers.splice(layers.indexOf(forRole('bottom')),0,next);
  else layers.push(next);
  if(item.role==='person'){original=item.mine?item.img:null;for(const r of layers){delete r.sizing;delete r.placed}}
  if(!getItem(item.id))items.push(item);
  if(item.role==='bg'&&viewChoice==='natural'&&!naturalFrame()){
    viewChoice='layers';toast('已切换到图层编辑，可选择「自然试穿」生成新背景下的穿搭。');
  }
  if(!edit&&canDress()&&layers.some(r=>needsFit(r)))viewChoice='natural';
  selection=edit?next.id:null;
  refresh();if(!needsFit(next)&&!naturalPending())DrapeCards.play(frame,stage,dir);if(edit)revealEditor();
}
function renderGrid(){
  $$('.tabs button').forEach(b=>{b.classList.toggle('active',b.dataset.tab===tab);b.setAttribute('aria-pressed',b.dataset.tab===tab)});
  const grid=$('#grid'),old=grid.scrollTop;grid.replaceChildren();
  const options=tab==='mine'?items.filter(i=>i.mine).reverse():items.filter(i=>!i.mine&&i.role===tab);
  if(!options.length){
    grid.innerHTML='<button class="empty">'+icon('upload')+'上传你的第一件单品</button>';grid.firstChild.onclick=()=>pick('top');return;
  }
  for(const it of options){
    const b=el('button','tile'),on=layers.some(l=>l.visible&&l.item.id===it.id);
    if(on)b.classList.add('on');b.setAttribute('aria-pressed',on);
    b.innerHTML='<span class="picture">'+(on?'<span class="tick">'+icon('check')+'</span>':'')+'</span><span class="name">'+esc(it.name)+'</span>';
    b.firstChild.prepend(thumb(it,360));
    b.onclick=()=>putItem(it,{target:layers.find(l=>l.item.id===it.id)});grid.append(b);
  }
  grid.scrollTop=old;
}
function changeTab(t){tab=t;$('#grid').scrollTop=0;renderGrid()}
$$('[data-tab]').forEach(b=>b.onclick=()=>changeTab(b.dataset.tab));
function revealEditor(){if(innerWidth<=860&&studio.getBoundingClientRect().top<0)studio.scrollIntoView({block:'start',behavior:'smooth'})}
function toggleSelect(l){
  selection=selection===l.id?null:l.id;refresh();if(selection)revealEditor();
}
function renderStack(){
  const stack=$('#layers'),old=stack.scrollLeft;stack.replaceChildren();
  for(const l of [...layers].reverse()){
    const row=el('div','layer'+(selection===l.id?' active':'')+(!l.visible?' off':''));
    const name=roleNames[l.role],title=esc(l.item.name);
    row.innerHTML='<button class="select" title="编辑 '+title+'" aria-label="编辑'+name+' · '+title+'"><b>'+name+'</b></button><button class="eye" aria-label="'+(l.visible?'隐藏':'显示')+name+'" title="'+(l.visible?'隐藏':'显示')+name+'">'+icon(l.visible?'eye':'off')+'</button>';
    row.firstChild.prepend(thumb(l.item,96));
    row.firstChild.onclick=()=>toggleSelect(l);
    row.lastChild.onclick=()=>{record();l.visible=!l.visible;viewChoice='layers';refresh()};
    stack.append(row);
  }
  stack.scrollLeft=old;
}
function refresh(){refreshSizes();updateMode();paint();renderGrid();renderStack();inspector();historyUI()}
function inspector(){
  const l=current(),panel=$('#inspector');panel.hidden=!l;stage.classList.toggle('edit',!!l);stage.classList.remove('reference-edit');
  if(!l){panel.replaceChildren();return}
  if(needsFit(l)){
    stage.classList.add('reference-edit');
    panel.innerHTML='<div class="row"><h3 class="clip">'+esc(l.item.name)+'</h3><button class="icon" aria-label="收起编辑器" id="endEdit">'+icon('x')+'</button></div><p class="ref-info">这是单品参考图。请先适配当前人像，再调整图层。</p>'+action('生成透明衣层','layers','fitRef')+action('自然试穿','spark','wearRef','outline wide')+'<div class="inline">'+action('手动叠加',null,'placeRef','')+action('替换',null,'replace','')+action('移除',null,'removeRef','')+'</div>';
    $('#endEdit').onclick=()=>toggleSelect(l);
    $('#placeRef').onclick=()=>{record();l.placed=true;l.visible=true;refresh()};
    $('#replace').onclick=()=>pick(l.role,{target:l});
    $('#removeRef').onclick=()=>{record();layers=layers.filter(a=>a!==l);selection=null;refresh()};
    for(const [id,mode] of [['fitRef','fit'],['wearRef','whole']])$('#'+id).onclick=()=>{
      if(!l.visible||!l.opacity||!canDress())return toast('请先显示人像和这件单品。');
      prepareAI(mode);
    };
    return;
  }
  const controls=[['scale','大小',10,250,'%'],['width','宽度',35,200,'%'],['angle','旋转',-180,180,'°'],['opacity','不透明度',0,100,'%']];
  const buttons=[['up','上移一层'],['down','下移一层'],['reset','恢复位置'],['download','导出本层 PNG'],['trash','移除本层']];
  panel.innerHTML='<div class="row"><h3 class="clip">'+esc(l.item.name)+'</h3><button id="endEdit" class="icon" aria-label="收起编辑器">'+icon('x')+'</button></div><p class="help">'+(l.visible?'拖动画布移位，方向键微调':'此图层已隐藏')+'</p>'+
   controls.map(([k,t,min,max,unit])=>'<label class="range">'+t+'<input type="range" aria-label="'+t+'" min="'+min+'" max="'+max+'" value="'+l[k]+'" data-key="'+k+'"><output>'+l[k]+unit+'</output></label>').join('')+
   '<div class="tools">'+buttons.map(([i,t])=>'<button class="icon" id="tool-'+i+'" title="'+t+'" aria-label="'+t+'">'+icon(i)+'</button>').join('')+'</div><div class="inline">'+action('替换图片',null,'replace','outline')+action('完成','check','done','black')+'</div>';
  $('#endEdit').onclick=$('#done').onclick=()=>toggleSelect(l);
  $$('.range input').forEach(r=>{
    let moving=false;
    r.oninput=()=>{if(!moving)record();moving=true;
      const key=r.dataset.key;l[key]=Number(r.value);r.nextElementSibling.textContent=r.value+(key==='angle'?'°':'%');paint()};
    r.onchange=()=>{moving=false};
  });
  const pos=layers.indexOf(l);
  for(const [i,d] of [['up',1],['down',-1]]){
    const b=$('#tool-'+i);b.disabled=!layers[pos+d];b.onclick=()=>{record();layers.splice(pos,1);layers.splice(pos+d,0,l);refresh()};
  }
  $('#tool-reset').onclick=()=>{record();Object.assign(l,neutral,l.item.initial);l.visible=true;refresh()};
  $('#tool-download').onclick=()=>download(compose(canvas(),{only:l}),'Drape-'+roleNames[l.role]);
  $('#tool-trash').onclick=()=>{record();layers=layers.filter(a=>a!==l);if(l.role==='person')original=null;selection=null;refresh()};
  $('#replace').onclick=()=>pick(l.role,{target:l});
}
let drag;
stage.onpointerdown=e=>{
  const l=current();if(!l?.visible||needsFit(l)||e.button!==0)return;
  stage.setPointerCapture(e.pointerId);
  drag={l,x:e.clientX,y:e.clientY,oldX:l.x,oldY:l.y,changed:false};
};
stage.onpointermove=e=>{
  if(!drag)return;
  const s=Math.min(stage.clientHeight/H,stage.clientWidth/(W*(layers.some(l=>l.visible&&(l.role==="person"||l.role==="bg")&&l.item.mine)?1:.69)));
  if(!drag.changed){record();drag.changed=true}
  drag.l.x=drag.oldX+Math.round((e.clientX-drag.x)/s);drag.l.y=drag.oldY+Math.round((e.clientY-drag.y)/s);paint();
};
stage.onlostpointercapture=stage.onpointerup=stage.onpointercancel=()=>{drag=null};
function compare(yes){seeingBefore=yes;paint()}
const compareBtn=$('#compare');
compareBtn.onpointerdown=e=>{compareBtn.setPointerCapture(e.pointerId);compare(true)};
compareBtn.onpointerup=compareBtn.onpointercancel=compareBtn.onlostpointercapture=()=>compare(false);
compareBtn.onkeydown=e=>{if([' ','Enter'].includes(e.key))compare(true)};compareBtn.onkeyup=()=>compare(false);
window.addEventListener('blur',()=>{if(seeingBefore)compare(false)});
$('#expand').onclick=()=>{
  const on=document.body.classList.toggle('zoom');const b=$('#expand');
  b.innerHTML=icon(on?'compact':'expand');b.title=on?'退出预览':'放大预览';b.setAttribute('aria-label',b.title);paint();
};
document.addEventListener('keydown',e=>{
  if(dialog.open||['INPUT','SELECT'].includes(e.target.tagName))return;
  if(e.key==='Escape'){if(selection){selection=null;refresh()}else if(document.body.classList.contains('zoom'))$('#expand').click()}
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();$(e.shiftKey?'#redo':'#undo').click()}
  const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
  if(d&&current()&&!needsFit(current())){e.preventDefault();if(!e.repeat)record();const step=e.shiftKey?10:1;current().x+=d[0]*step;current().y+=d[1]*step;paint()}
});
$('#shuffle').onclick=()=>{
  const frame=DrapeCards.capture(stage);
  record();
  layers=layers.filter(l=>l.role!=='dress');
  for(const role of ['top','bottom']){
    const l=forRole(role),choices=items.filter(i=>!i.mine&&i.role===role&&l?.item.id!==i.id);
    const next=layer(choices[Math.floor(Math.random()*choices.length)]);
    if(l)layers[layers.indexOf(l)]=next;else layers.push(next);
  }
  selection=null;refresh();if(!naturalPending())DrapeCards.play(frame,stage);
};
function download(c,name){
  const a=el('a');a.download=name+'.png';a.href=c.toDataURL('image/png');document.body.append(a);a.click();a.remove();
}
$('#export').onclick=()=>naturalPending()?prepareAI('whole'):download(viewedImage(),'Drape-穿搭');
$('#sizeBtn').onclick=requestSizing;
$('#editMode').onclick=()=>setView('layers');
$('#naturalMode').onclick=()=>setView('natural');
$('#generatePhoto').onclick=()=>{
  if(viewChoice==='natural')return prepareAI('whole');
  const t=makeTrial('fit');t.target=t.rows.find(l=>l.visible&&needsFit(l,t.rows));beginTrial('fit',t);
};
new ResizeObserver(paint).observe(studio);
function mount(){
  layers=['bg0','person0','top0','bottom0'].map(id=>layer(getItem(id)));
  refresh();$('#loading').hidden=true;
  const params=new URLSearchParams(location.protocol==='blob:'?location.hash.slice(1):location.search),start=params.get('view');
  if(params.get('kind')==='men')measures.kind='men';
  if(start==='size')requestSizing();
  if(start==='personal')tryMe();
}
Promise.all([initCatalog(),loadPhotographs()]).then(([list])=>{items=list;mount()}).catch(e=>{$('#loading').textContent='素材载入失败，请重新打开试衣间。';console.error(e)});

// A local file is only decoded into a canvas. No network request occurs on upload.
function clampPhoto(img,max=1800){
  const scale=Math.min(1,max/Math.max(img.width,img.height));
  const c=canvas(Math.max(1,Math.round(img.width*scale)),Math.max(1,Math.round(img.height*scale)));
  c.getContext('2d').drawImage(img,0,0,c.width,c.height);return c;
}
async function fromFile(file){
  if(!file||file.size>25*1024*1024||!['image/png','image/webp','image/jpeg'].includes(file.type))throw Error('请使用小于 25 MB 的 PNG、JPG 或 WebP。');
  const url=URL.createObjectURL(file);
  try{return clampPhoto(await decode(url))}catch{throw Error('无法读取图片，请换用 PNG 或 JPG。')}finally{URL.revokeObjectURL(url)}
}
function fitImage(source,role,registered=false){
  const c=canvas(),g=c.getContext('2d');
  g.imageSmoothingQuality='high';
  if(registered){g.drawImage(source,0,0,W,H);return c}
  if(role==='person'||role==='bg'){
    const s=(role==='bg'?Math.max:Math.min)(W/source.width,H/source.height);
    const w=s*source.width,h=s*source.height;g.drawImage(source,(W-w)/2,(H-h)/2,w,h);return c;
  }
  const {x,y,w,h}=bounds(source);if(w<=0||h<=0)return c;
  const [maxW,maxH,top]=role==='dress'?[470,1000,298]:role==='bottom'?[470,812,582]:role==='top'?[414,493,320]:[275,325,531];
  const s=Math.min(maxW/w,maxH/h);g.drawImage(source,x,y,w,h,508-s*w/2,top,s*w,s*h);return c;
}
// Only erase similarly colored pixels connected to the outside edge.
function removeBorder(source){
  const w=source.width,h=source.height,c=section(source,0,0,w,h),g=c.getContext('2d');
  const frame=g.getImageData(0,0,w,h),a=frame.data,seen=new Uint8Array(w*h),q=new Int32Array(w*h);
  const R=a[0],G=a[1],B=a[2];let head=0,tail=0;
  function visit(k){
    if(seen[k])return;seen[k]=1;
    const p=k*4;const d=Math.hypot(a[p]-R,a[p+1]-G,a[p+2]-B);
    if(d>48&&a[p+3]>15)return;
    a[p+3]=Math.round(a[p+3]*Math.min(1,Math.max(0,(d-25)/23)));q[tail++]=k;
  }
  for(let x=0;x<w;x++){visit(x);visit(w*(h-1)+x)}
  for(let y=0;y<h;y++){visit(y*w);visit((y+1)*w-1)}
  while(head<tail){
    const p=q[head++];if(p%w)visit(p-1);if(p%w<w-1)visit(p+1);if(p>=w)visit(p-w);if(p<w*(h-1))visit(p+w);
  }
  g.putImageData(frame,0,0);return c;
}
function chooseFiles(fn,multiple=false){
  const input=$('#file');input.value='';input.multiple=multiple;
  input.onchange=async()=>{if(!input.files.length)return;try{await fn([...input.files])}catch(e){if(dialog.open)errorMsg(e.message);else toast(e.message)}};
  input.click();
}
const roles=(role,ignore=false)=>Object.entries(roleNames).map(([v,t])=>'<option value="'+v+'" '+(role===v?'selected':'')+'>'+t+'</option>').join('')+(ignore?'<option value="ignore">忽略</option>':'');
function pick(role,opts={}){chooseFiles(async([file])=>editUpload(await fromFile(file),file.name.replace(/\.[^.]+$/,'').slice(0,24),role,opts))}
function editUpload(source,name,start,{target,add=false}={}){
  const portrait=start==='person'&&!target&&!add,originalBox=bounds(source),alpha=originalBox.clear>.01;
  const exact=alpha&&Math.abs(source.width/source.height-W/H)<.012;
  show(portrait?'导入人像':target?'替换'+roleNames[start]:add?'添加图层':'上传单品',
    '<div class="preview checker" id="preview"></div>'+
    (!target&&!portrait?'<label class="field">放到哪一层<select id="role">'+roles(start)+'</select></label>':'')+
    '<label class="check" '+(alpha?'hidden':'')+'><input type="checkbox" id="cut">去除纯色背景</label>'+
    '<label class="check" '+(portrait?'hidden':'')+'><input type="checkbox" id="reg" '+(exact?'checked':'')+'>按整张画布对齐，保留透明留白</label>'+
    '<p>'+(portrait?'建议用光线均匀的全身照。可直接使用整套试穿，或先把照片拆成透明图层。':'单品图会按类别初步定位。整幅透明图建议使用 2:3，导入后可拖动微调。')+'</p>'+
    '<p class="error" id="error" hidden></p>'+
    (portrait?action('用 Gemini 拆分照片','spark','photoAI'):'')+
    action(portrait?'使用这张人像':'应用到画布','check','applyUpload',portrait?'outline wide':'black wide'));
  let image=source;
  const preview=()=>{$('#preview').replaceChildren(image)};
  preview();
  $('#cut').onchange=e=>{image=e.target.checked?removeBorder(source):source;preview()};
  if(portrait)$('#photoAI').onclick=()=>prepareAI('split',fitImage(source,'person'));
  $('#applyUpload').onclick=()=>{
    const role=$('#role')?.value||start;
    const img=fitImage(image,role,$('#reg').checked);
    if(!bounds(img).count)return errorMsg('图像为空，请关闭去背景。');
    const item={id:uid(),role,name:name||roleNames[role],img,mine:true,registered:$('#reg').checked,product:$('#reg').checked?null:image};
    if(item.registered&&DrapeSize.fields[role])item.fittedTo=forRole('person')?.item.id;
    const edit=viewChoice==='layers'||add||Boolean(target)||role==='bg';
    close();putItem(item,{target,add,edit});changeTab('mine');
    if(!edit&&naturalPending()){
      toast('已选好素材。点击「生成试穿效果」预览并确认。');
      if(innerWidth<=860)studio.scrollIntoView({block:'start'});
    }
  };
}
$('#portrait').onclick=()=>{
  show('更换人像',choice('capturePortrait','camera','拍摄全身照','取景、倒计时或直接拍摄，拍好后可以重拍。')+choice('pickPhoto','upload','上传全身照','支持 JPG、PNG、WebP，可选 Gemini 分层。')+choice('sample','person','使用示例模特','恢复示例人像，保留当前单品。'));
  $('#capturePortrait').onclick=()=>openCapture(img=>editUpload(img,'我的照片','person'),()=>$('#portrait').click());
  $('#pickPhoto').onclick=()=>pick('person');
  $('#sample').onclick=()=>{close();putItem(getItem('person0'))};
};
$('#upload').onclick=()=>pick(tab==='mine'?'top':tab);
$('#add').onclick=()=>pick('extra',{add:true});
studio.ondragover=e=>{e.preventDefault()};
studio.ondrop=async e=>{
  e.preventDefault();const f=e.dataTransfer.files[0];if(!f)return;
  try{editUpload(await fromFile(f),f.name.slice(0,20),current()?.role||(tab==='mine'?'top':tab),{target:current()})}catch(err){toast(err.message)}
};
// The lookbook uses local IndexedDB only on explicit save.
function book(action,value){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open('Drape-Looks',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('looks',{keyPath:'id'});
    req.onerror=()=>reject(req.error);
    req.onsuccess=()=>{
      const db=req.result,t=db.transaction('looks',action==='getAll'?'readonly':'readwrite'),s=t.objectStore('looks');
      const op=action==='getAll'?s.getAll():s[action](value);
      t.oncomplete=()=>{db.close();resolve(op.result)};
      t.onabort=()=>{db.close();reject(t.error)};
    };
  });
}
const blobOf=c=>new Promise((res,rej)=>c.toBlob(b=>b?res(b):rej(Error('图片编码失败')),'image/png'));
async function restored(blob){
  const url=URL.createObjectURL(blob);
  try{const img=await decode(url);return section(img,0,0,img.width,img.height)}finally{URL.revokeObjectURL(url)}
}
$('#save').onclick=async()=>{
  if(naturalPending())return prepareAI('whole');
  if(!layers.length)return toast('请先添加图层。');
  $('#save').disabled=true;
  try{
    const state=snapshot(),small=canvas(252,378),photo=customResult();small.getContext('2d').drawImage(viewedImage(),0,0,252,378);
    const rows=await Promise.all(state.layers.map(async({item,...l})=>({...l,itemId:item.id,asset:item.mine?{name:item.name,fittedLayer:item.fittedLayer,fittedTo:item.fittedTo,registered:item.registered,initial:item.initial,worn:item.worn?await blobOf(item.worn):null,img:await blobOf(item.img),product:item.product?await blobOf(item.product):null}:null})));
    await book('put',{id:uid(),time:Date.now(),rows,viewChoice:state.viewChoice,photo:photo?await blobOf(photo):null,original:state.original?await blobOf(state.original):null,preview:small.toDataURL('image/jpeg',.88)});
    toast('已保存到此浏览器的搭配册');
  }catch{toast('浏览器存储不可用或空间不足，请导出图片。')}finally{$('#save').disabled=false}
};
async function loadLook(look){
  const next=[];
  for(const {itemId,asset,...props} of look.rows){
    let item=getItem(itemId);
    if(!item&&asset){item={id:itemId,mine:true,role:props.role,name:asset.name,fittedLayer:asset.fittedLayer,fittedTo:asset.fittedTo,registered:asset.registered,initial:asset.initial,worn:asset.worn?await restored(asset.worn):null,img:await restored(asset.img),product:asset.product?await restored(asset.product):null};items.push(item)}
    if(!item)throw Error('无法找到这件单品。');
    next.push({...props,item});
  }
  const reference=look.original?await restored(look.original):null;
  const photo=look.photo?await restored(look.photo):null;
  record();layers=next;original=reference;selection=null;
  fitted=photo?{key:lookKey(),img:photo}:null;viewChoice=look.viewChoice||'layers';close();refresh();
}
$('#looks').onclick=async()=>{
  try{
    const all=(await book('getAll')).sort((a,b)=>b.time-a.time);
    show('搭配册',all.length?'<p>点击恢复可编辑图层。仅保存在当前浏览器中。</p><div class="lookGrid"></div>':'<p>还没有搭配。选好衣服后点击「保存搭配」，就可以在这里随时恢复。</p>');
    for(const look of all){
      const card=el('div','look');
      card.innerHTML='<button class="tile" aria-label="恢复搭配"><span class="picture"><img alt="已保存的穿搭" src="'+look.preview+'"></span></button><div class="row"><span>'+new Date(look.time).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})+'</span><button class="icon" title="删除搭配" aria-label="删除搭配">'+icon('trash')+'</button></div>';
      card.querySelector('.tile').onclick=()=>loadLook(look).catch(()=>toast('读取失败'));
      card.querySelector('.icon').onclick=async e=>{
        const b=e.currentTarget;
        if(!b.dataset.sure){b.dataset.sure='yes';b.textContent='确认';return}
        await book('delete',look.id);$('#looks').click();
      };
      $('.lookGrid').append(card);
    }
  }catch{toast('无法读取搭配册，请允许浏览器本地存储。')}
};

// The Gemini web route and the API share a preview and never replace layers on error.
let service={web:false,configured:false},sessionKey='',pendingJob=null,lastMethod='';
const statusPromise=inline?Promise.resolve():fetch('/api/status').then(r=>r.json()).then(v=>{service=v}).catch(()=>{});
const demoURL=f=>window.atlas?.[f]||'demo/'+f;
const aiLabel={whole:'整套自然试穿',split:'照片分层',fit:'单品试穿'};
const aiError='<p id="error" class="error" hidden></p>';
function readable(err){return err.name==='EncodingError'?'图片读取失败，请检查文件格式。':err.message||'本次操作未完成。'}
$('#ai').onclick=async()=>{
  await statusPromise;
  show('Nano Banana 3',
    '<p>'+(service.web?'已找到 Ego Lite。可通过 Gemini 网页版生成，无需 API 密钥。':inline?'离线版可试用真实拆层样例，也能导入 Gemini 生成的图层。自动连接网页版请双击「启动试衣间.command」。':'可以在 Gemini 网页版生成并手动导入，也可使用 API。')+'</p>'+
    choice('whole','spark','整套自然试穿','把人像与选好的单品一起交给 Gemini，生成完整穿搭照。')+
    choice('tryOne','pic','生成透明单品层','只生成选中的衣物，保留人物和其他图层。')+
    choice('split','layers','拆分穿搭照','从当前画布或新照片中提取人物、上衣、下装和背景。')+
    (inline?'':choice('plateStudio','layers','分层工作台','切换两件上衣、对比穿着细节，导出四层 PSD 或 PNG。'))+
    choice('sampleAI','pic','体验 Gemini 分层样例','载入已生成的四张原图，本次不使用生成额度。')+
    choice('blueExample','person','试穿 Gemini 蓝衬衫样例','保留人像及下装，仅替换上衣，不使用生成额度。')+
    '<button id="manual">导入已有图层</button>'+aiError);
  $('#whole').onclick=()=>prepareAI('whole');
  $('#tryOne').onclick=()=>prepareAI('fit');
  $('#split').onclick=()=>{
    show('拆分穿搭照',choice('newImage','upload','选择照片','建议使用单人、正面、光线均匀的全身照。')+choice('nowImage','layers','使用当前画布','拆分目前显示的所有图层。')+aiError);
    $('#newImage').onclick=()=>chooseFiles(async([f])=>prepareAI('split',fitImage(await fromFile(f),'person')));
    $('#nowImage').onclick=()=>prepareAI('split',naturalPending()?poseBase():viewedImage());
  };
  if($('#plateStudio'))$('#plateStudio').onclick=()=>window.open(service.plates?'plates.html':'http://127.0.0.1:4917/plates.html','_blank','noopener');
  $('#sampleAI').onclick=async()=>{
    try{
      const ref=fitImage(await decode(demoURL('reference.png')),'person',true);
      await review({mode:'split',photo:ref,demo:true},['0.jpg','1.png','2.png','3.png'].map(demoURL));
    }catch(e){errorMsg(readable(e))}
  };
  $('#blueExample').onclick=async()=>{
    try{
      const img=fitImage(await decode(demoURL('blue.png')),'top',true);
      const item={name:'Gemini · 蓝衬衫',id:'demo-blue',role:'top',img,mine:true,fittedTo:'person0',initial:{width:110,x:-1}};
      close();viewChoice='layers';putItem(getItem(item.id)||item);changeTab('mine');
    }catch(e){errorMsg(readable(e))}
  };
  $('#manual').onclick=()=>manualImport({mode:'split',photo:null});
};
async function prepareAI(mode,source=null,trial=null){
  await statusPromise;
  const rows=trial?.rows||layers,clothes=rows.filter(l=>['top','bottom','extra','dress'].includes(l.role)&&l.visible&&l.opacity);
  if(mode!=='split'&&(!clothes.length||!rows.some(l=>l.visible&&l.opacity&&l.role==='person')||(mode!=='fit'&&clothes.length>4))){
    show('试穿单品','<p>请先显示人像和一至四件单品，再来试穿。</p>'+action('返回试衣间',null,'back'));$('#back').onclick=close;return;
  }
  if(mode!=='split'&&!trial)return beginTrial(mode);
  const pre=trial?.target||clothes[0];
  const select=mode==='whole'?'<p>核对人像和单品。生成后可预览并决定是否使用。</p>':mode==='fit'?'<label class="field">要替换的图层<select id="target">'+clothes.map(l=>'<option value="'+l.id+'" '+(l===pre?'selected':'')+'>'+roleNames[l.role]+' · '+esc(l.item.name)+'</option>').join('')+'</select></label>':'';
  const method='<label class="field">生成方式<select id="method">'+(service.web?'<option value="web">Gemini 网页版 · 使用 Ego Lite 的登录账号</option>':'')+'<option value="manual">手动转到 Gemini 网页版</option>'+(!inline?'<option value="api">Gemini API</option>':'')+'</select></label>';
  show(aiLabel[mode],select+'<div class="preview" id="pre"></div>'+(mode!=='split'?'<div class="size-note"><span></span><button id="editSizing">调整尺码</button></div>':'')+method+
    '<label id="keyBox" class="field" hidden>Gemini API 密钥<input id="key" type="password" autocomplete="off" placeholder="仅本次页面有效"></label>'+
    '<p id="notice"></p>'+aiError+action('','spark','sendAI')+(trial?.draft?action('返回更换照片',null,'editPhotos','outline'):''));
  if($('#editPhotos'))$('#editPhotos').onclick=()=>tryMe(trial.draft);
  let job;
  const key=lookKey(rows),base=()=>compose(canvas(),{over:rows.filter(l=>['bg','person'].includes(l.role)),white:true});
  const whole=mode==='whole'?{mode,key,photo:base(),studio:rows.some(l=>l.role==='person'&&l.item.id==='person0'),garments:collectGarments(clothes)}:null;
  function update(){
    const target=clothes.find(l=>l.id===$('#target')?.value);
    const photo=mode==='fit'?compose(canvas(),{over:rows,omit:target,white:true}):source;
    job=whole||{mode,photo,target,role:target?.role};job.trial=trial;
    if(target)job.product=collectGarments([target])[0].img;
    if(trial){
      const relevant=target?[target]:rows;
      job.sizing=sizeChoices(relevant);
      const label=sizeSummary(relevant);
      $('.size-note span').textContent=label?label+'。身高、体重和围度数值留在本页。':'未指定尺码，按图片自然适配。';
      const change=$('#editSizing');change.hidden=!wearable(relevant).length;
      change.onclick=()=>beginTrial(mode,trial,target||preferred(wearable(rows)),true);
    }
    const pre=$('#pre');pre.replaceChildren(whole?sourceFigure(whole):clampPhoto(photo,420));if(job.product)pre.append(clampPhoto(job.product,340));
    const method=$('#method').value;
    $('#keyBox').hidden=method!=='api'||service.configured;
    $('#notice').textContent=method==='web'?'确认后，本机会在 Ego Lite 打开 Gemini 新对话，上传上方图片并自动提交一次。会使用账号额度，对话可能保存在 Google。请仅使用有权上传的照片。':method==='api'?'将上方图片发送至 Google Gemini API，可能按输出张数收费。拆层通常会生成多张，确认后才会提交。':'准备好底图、单品图与提示词。由你在 Gemini 提交并下载原图。';
    $('#sendAI').innerHTML=icon('spark')+(method==='web'?'在 Gemini 网页版生成':method==='api'?'通过 API 生成':'准备图片和提示词');
  }
  if(lastMethod&&Array.from($('#method').options).some(o=>o.value===lastMethod))$('#method').value=lastMethod;
  $('#key').value=sessionKey;$('#method').onchange=()=>{lastMethod=$('#method').value;update()};if($('#target'))$('#target').onchange=e=>{trial.target=clothes.find(l=>l.id===e.target.value);beginTrial(mode,trial,trial.target)};
  update();
  $('#sendAI').onclick=()=>{
    const method=$('#method').value;
    if(method==='manual')return manualGuide(job);
    if(method==='api'&&!service.configured){sessionKey=$('#key').value.trim();if(!sessionKey)return errorMsg('请填写密钥，或选择网页版。')}
    submit(job,method);
  };
}
function manualGuide(job){
  if(job.mode==='whole')return manualOutfit(job);
  const split=job.mode==='split',word=roleNames[job.role];
  const prompt=split?'请用 Nano Banana 3 将这张穿搭照分为四张独立、等大且位置对齐的 2:3 全画布图，依次为补全的背景、穿不透明背心和运动短裤的人像、下装、上衣。双手和手臂必须与身体同层，补全手指和其他物件遮住的布料，保留完整衣物，保留衣料褶皱和接触阴影，不得单独输出肢体。后面三张必须是透明 PNG。不要拼图、裸露身体、裁切或居中单品。':'请用 Nano Banana 3 在图一人物上试穿图二的'+word+'，只输出穿好后的'+word+'透明 PNG 图层，与图一 2:3 画布坐标和比例完全对应。保留款式、纹理和颜色，补全被手和其他衣物挡住的布料。人物、其他衣物和背景全部透明，禁止居中或裁切。'+DrapeSize.prompt(job.sizing);
  show('用 Gemini 网页版生成','<p>先下载参考图，然后复制提示词。在 Gemini 中附上图片、粘贴并发送。生成后下载原尺寸图片，回到这里导入。</p><div class="inline">'+action('底图','download','base','outline')+(split?'':action('单品','download','object','outline'))+'</div><p id="prompt">'+esc(prompt)+'</p>'+action('复制提示词，打开 Gemini',null,'openGem','outline')+action('导入结果','upload','importAI')+aiError);
  $('#base').onclick=()=>download(job.photo,'1-person');if(!split)$('#object').onclick=()=>download(job.product,'2-product');
  $('#openGem').onclick=()=>{
    const writing=navigator.clipboard?.writeText(prompt);window.open('https://gemini.google.com/app','_blank','noopener,noreferrer');
    if(writing)writing.catch(()=>errorMsg('无法访问剪贴板，请手动复制上面的提示词。'));else errorMsg('请手动复制上面的提示词。');
  };
  $('#importAI').onclick=()=>manualImport(job);
}
function manualImport(job){
  chooseFiles(async files=>{
    if(files.length>10)throw Error('一次最多导入 10 层。');
    if(files.length===1&&job.mode==='split'){editUpload(await fromFile(files[0]),files[0].name,'extra',{add:true});return}
    const sources=await Promise.all(files.map(fromFile));await review(job,sources);
  },job.mode==='split');
}
dialog.addEventListener('close',()=>{if(dialog.open)return;clearCapture();if(pendingJob)pendingJob.abort();$('#body').replaceChildren()});
async function submit(job,method){
  const ctrl=new AbortController();pendingJob=ctrl;
  const web=method==='web';
  const data={mode:job.mode,role:job.role,sizing:job.sizing,photo:job.photo.toDataURL(),product:job.product?.toDataURL()};
  if(job.mode==='whole'){
    data.studio=job.studio;
    data.garments=job.garments.map(({role,img})=>({role,image:img.toDataURL()}));
  }
  if(!web&&!service.configured)data.key=sessionKey;
  show(job.mode==='whole'?'正在生成整套穿搭':job.mode==='fit'?'正在试穿单品':'正在拆分照片','<div class="spin"></div><p>'+(web?'正在通过 Ego Lite 操作 Gemini 网页版，请勿关闭对应的浏览器窗口。':'正在等待 Google 的生成结果。')+' 这可能需要几分钟。关闭此窗口将停止等待，已提交的任务仍可能消耗额度。</p>');
  try{
    const response=await fetch(web?'/api/web':'/api/generate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal:ctrl.signal});
    const result=await response.json();
    if(!response.ok)throw Error(result.error);
    if(!ctrl.signal.aborted){if(job.mode==='split'&&result.images.length===1)throw Error('Gemini 只返回了一张图，无法完成拆层。可在网页版单独提取透明对象并导入。');await review(job,result.images)}
  }catch(e){
    if(ctrl.signal.aborted)return;
    show('未更改当前搭配','<p>'+esc(readable(e))+'</p>'+action('手动导入 Gemini 结果','upload','manualAgain','outline')+action('返回编辑',null,'leave')+aiError);
    $('#leave').onclick=()=>job.trial?prepareAI(job.mode,null,job.trial):close();$('#manualAgain').onclick=()=>manualImport(job);
  }finally{if(pendingJob===ctrl)pendingJob=null}
}
// Estimate pose-relative anchors only when a full-frame object was re-centered or enlarged.
// Original image pixels remain untouched. The user can always revert the transform.
function align(rows,mode,target,base=layers){
  const human=rows.find(l=>l.role==='person')||(mode==='fit'?base.find(l=>l.role==='person'):null);
  if(!human)return;
  const ref=box(human.item);
  for(const l of rows){
    if(!['top','bottom'].includes(l.role))continue;
    const b=box(l.item),top=l.role==='top',bodyH=ref.h*human.scale/100;
    let width=(top?.276:.285)*bodyH,cy=ref.y+ref.h/2+human.y+bodyH*(top?-.33:-.128),cx=ref.x+ref.w/2+human.x;
    if(mode==='fit'&&human.item.mine&&ref.clear<.05)continue;
    if(mode==='fit'&&target&&!target.item.mine){
      const old=box(target.item);
      cx=old.x+old.w/2+target.x;cy=old.y+old.h/2+target.y-old.h*target.scale/200;width=old.w*target.scale*target.width/10000;
    }
    if(mode==='fit'&&target?.item.template&&human.item.template&&top&&Math.abs(width/b.w-1)<.22){
      l.width=Math.round(100*width/b.w);l.x=Math.round(cx-b.x-b.w/2);l.y=Math.round(cy-b.y);
      continue;
    }
    const drift=Math.abs(b.x+b.w/2-cx)>bodyH*.07||Math.abs(b.y-cy)>bodyH*.05;
    if((top&&(b.w>width*1.26||b.w<width*.72))||drift||b.w>bodyH*.5){
      l.scale=Math.max(15,Math.min(230,Math.round(100*width/b.w)));
      l.x=Math.round(cx-(b.x+b.w/2));l.y=Math.round(cy+b.h*l.scale/200-(b.y+b.h/2));
    }
  }
}
// Only a decomposition has a registered photo of the same fabric on
// the same subject. Product photos cannot serve as that reference.
function prepareOverlap(rows,source){
  const model=rows.find(l=>l.role==='person');
  if(!source||!model||box(model.item).clear<.05)return;
  const {x,y,w,h}=box(model.item);
  const pixels=c=>c.getContext('2d').getImageData(0,0,W,H).data;
  const person=pixels(model.item.img),reference=pixels(fitImage(source,'person',true));
  const cover=new Uint8Array(W*H);
  for(const {item,role} of [...rows].reverse()){
    if(!['top','bottom','dress'].includes(role))continue;
    const worn=section(item.img,0,0,W,H),ctx=worn.getContext('2d'),im=ctx.getImageData(0,0,W,H);
    preserveOverlap(im.data,person,reference,cover,W,H,[x,y,w,h],false,role!=='bottom');
    for(let p=0;p<cover.length;p++)cover[p]=Math.max(cover[p],im.data[p*4+3]);
    ctx.putImageData(im,0,0);item.worn=worn;item.fittedTo=model.item.id;
  }
}
async function review(job,sources){
  if(job.mode==='whole')return reviewPhoto(job,sources);
  const fit=job.mode==='fit',base=job.trial?.rows||layers;
  if(job.mode==='split' && sources.length>4)throw Error('模型返回了多余的图层。请用分层工作台导入，保持人物完整。');
  if(fit&&sources.length!==1)throw Error('收到多张图片，请选择一张透明单品图导入。');
  const rows=[];let ordered=['bg','person','bottom','top'];
  for(const [i,raw] of sources.entries()){
    const src=typeof raw==='string'?await decode(raw):raw;
    if(Math.abs(src.width/src.height-2/3)>.06)throw Error('图片比例偏离 2:3，请通过「添加图层」单独导入并调整。');
    const img=fitImage(src,'person',true),b=bounds(img);
    if(b.count<18)throw Error('有一张图层为空，请重新选择图片。');
    if(fit&&b.clear<.05)throw Error('返回的单品没有透明背景。请在 Gemini 中提取单品并下载原尺寸 PNG。');
    const role=fit?job.role:(sources.length===3&&i===2?'dress':ordered[i]||'extra');
    const item={id:uid(),name:(job.demo?'Gemini 样例':'Gemini')+' · '+roleNames[role],role,img,mine:true,box:b};
    if(fit){item.fittedLayer=true;item.fittedTo=base.find(l=>l.role==='person')?.item.id}
    rows.push({...layer(item),sizing:fit?job.target.sizing:null});
  }
  if(!fit&&rows.every(l=>box(l.item).clear<.05))throw Error('当前结果没有可叠加的透明层。请使用透明 PNG 原图。');
  if(!dialog.open)return;
  if(job.trial&&job.trial.base!==lookKey())return;
  show(fit?'检查试穿效果':'确认图层顺序',
    '<div class="preview checker" id="resultPreview"></div><label class="check" '+(fit&&box(base.find(l=>l.role==='person').item).clear<.05?'hidden':'')+'><input id="autoFit" type="checkbox" checked>自动校正偏移或放大的衣物</label>'+
    (fit?'<p>如看到原衣露边，请改用自然试穿。应用后可点图层微调。</p>':'<p>核对图层类别，可跳过不需要的图片。应用会替换画布，之后可以撤销。</p>')+
    '<div id="results"></div>'+aiError+action('应用到试衣间','check','acceptAI'));
  const out=$('#results'),preview=canvas();$('#resultPreview').append(preview);
  for(const [i,l] of rows.entries()){
    const row=el('div','airow'),opaque=box(l.item).clear<.05;
    row.innerHTML='<span>图层 '+(i+1)+'<br><small>'+(opaque?'不透明':'透明 PNG')+'</small></span>'+(fit?'<button class="outline" id="saveRaw">下载原层</button>':'<select aria-label="第 '+(i+1)+' 层类别">'+roles(l.role,true)+'</select>');
    const sample=thumb(l.item,140);sample.className='checker';row.prepend(sample);out.append(row);
    if(fit)$('#saveRaw').onclick=()=>download(l.item.img,'Drape-单品');
    else row.querySelector('select').onchange=e=>{l.item.role=l.role=e.target.value;l.item.name='Gemini · '+(roleNames[l.role]||'忽略');redraw()};
  }
  let result=[];
  function redraw(){
    for(const l of rows)Object.assign(l,neutral);
    if($('#autoFit').checked)align(rows,job.mode,job.target,base);
    if(fit)result=base.map(l=>l===job.target?rows[0]:l);
    else{
      const order=['bg','person','top','bottom','extra'];
      result=rows.filter(l=>l.role!=='ignore').sort((a,b)=>order.indexOf(a.role)-order.indexOf(b.role));
      prepareOverlap(result,job.photo);
    }
    compose(preview,{over:result});
  }
  $('#autoFit').onchange=redraw;redraw();
  $('#acceptAI').onclick=()=>{
    if(!result.length)return errorMsg('请至少保留一个图层。');
    if(rows.some(l=>!['ignore','bg','person'].includes(l.role)&&box(l.item).clear<.05))return errorMsg('衣物图层需要透明背景，请调整分类或忽略不透明图片。');
    for(const l of rows)l.item.initial={x:l.x,y:l.y,scale:l.scale,width:l.width};
    const frame=fit?DrapeCards.capture(stage):null;
    record();commitTrial(job);layers=result;viewChoice='layers';items.push(...rows.filter(l=>l.role!=='ignore').map(l=>l.item));
    if(!fit){original=job.photo;fitted=null;const owner=layers.find(l=>l.role==='person');if(owner)for(const l of layers)if(DrapeSize.fields[l.role])l.item.fittedTo=owner.item.id}
    if(fit){rows[0].item.fittedLayer=true;rows[0].item.product=job.target.item.product||job.product;const table=productTables.get(job.target.item);if(table)productTables.set(rows[0].item,table)}
    selection=null;close();changeTab('mine');refresh();
    DrapeCards.play(frame,stage);revealEditor();toast('图层已导入。点击穿搭图层可独立调整。');
  };
}
$('#personal').onclick=()=>tryMe();
