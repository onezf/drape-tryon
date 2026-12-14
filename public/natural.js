// The full-photo view is separate from the compositing surface. Every saved
// photo belongs to the exact source and layer state that produced it.
let viewChoice='natural', fitted=null;
const photographs=new Map();
const previewKeys=['cover','look0','look1','look2','look3'];
async function loadPhotographs(){
  await Promise.allSettled(previewKeys.map(async key=>{
    const source=await decode(window.atlas?.[key]||'looks/'+key+'.jpg');
    photographs.set(key,source);
  }));
}
function lookKey(state=layers){
  return JSON.stringify(state.map(l=>[l.item.id,l.role,l.visible,l.x,l.y,l.width,l.scale,l.angle,l.opacity,!!l.placed,l.sizing?.size,l.sizing?.fit]));
}
function customResult(){return fitted?.key===lookKey()?fitted.img:null}
function stockFrame(){
  if(layers.some(l=>l.sizing)||layers.length!==4||layers.some(l=>!l.visible||l.x||l.y||l.scale!==100||l.width!==100||l.angle||l.opacity!==100))return null;
  const [bg,person,upper,lower]=layers.map(l=>l.item.id);
  if(bg!=='bg0'||person!=='person0'||!/^top[0-5]$/.test(upper)||!/^bottom[0-3]$/.test(lower))return null;
  const i=Number(upper.at(-1)),j=Number(lower.at(-1));
  if(!i&&!j&&photographs.has('cover'))return fullPhoto(photographs.get('cover'),true);
  const img=photographs.get('look'+j);
  if(!img)return null;
  // Each source tile is independent. Inset the sample bounds to avoid sampling
  // a neighbouring tile when the browser scales a portrait down.
  const width=img.width/3, height=img.height/2;
  return {img,x:Math.round((i%3)*width)+3,y:Math.round(Math.floor(i/3)*height)+2,
    w:Math.round(width)-6,h:Math.round(height)-4,stock:true};
}
function fullPhoto(img,stock=false){return {img,x:0,y:0,w:img.width,h:img.height,stock}}
function naturalFrame(){
  const result=customResult();
  return result?fullPhoto(result):stockFrame();
}
function clothesOnStage(){
  return layers.filter(l=>['top','bottom','extra','dress'].includes(l.role)&&l.visible&&l.opacity>0);
}
function canDress(){
  return layers.some(l=>l.role==='person'&&l.visible&&l.opacity>0)&&clothesOnStage().length>0;
}
function poseBase(){
  return compose(canvas(),{over:layers.filter(l=>['bg','person'].includes(l.role)),white:true});
}
function drawPhoto(c,frame,screen=false){
  const g=c.getContext('2d'),Wc=c.width,Hc=c.height;
  const {img,x,y,w,h,stock}=frame;
  g.clearRect(0,0,Wc,Hc);
  g.fillStyle='#eeeae4';g.fillRect(0,0,Wc,Hc);g.imageSmoothingQuality='high';
  if(!screen){
    if(stock||Math.abs(w/h-Wc/Hc)<.012)g.drawImage(img,x,y,w,h,0,0,Wc,Hc);
    else {const s=Math.min(Wc/w,Hc/h);g.drawImage(img,x,y,w,h,(Wc-w*s)/2,(Hc-h*s)/2,w*s,h*s)}
    return c;
  }
  // Keep the complete subject in view on both narrow and wide stages. Only
  // the empty studio margins of the bundled photos extend beyond the frame.
  const scale=Math.min(Hc/h*(stock ? .957 : 1),Wc/w*(stock?1.18:1));
  const dw=Math.round(w*scale),dh=Math.round(h*scale),dx=Math.floor((Wc-dw)/2),dy=Math.floor((Hc-dh)/2);
  if(stock){
    const edge=Math.ceil(w*.12),out=Math.round(edge*scale);
    const outside=Math.max(0,dx+out);
    if(outside){
      g.drawImage(img,x,y,edge,h,0,dy,outside+1,dh);
      g.drawImage(img,x+w-edge,y,edge,h,dx+dw-out-1,dy,Wc-(dx+dw-out)+1,dh);
    }
    const inset=dx>0?out:0;
    g.drawImage(img,x+(inset?edge:0),y,w-(inset?2*edge:0),h,dx+inset,dy,dw-2*inset,dh);
    if(dy>0){
      // Reflect a short studio margin. Blur only the extended area, leaving
      // the face and shoes untouched on unusually tall screens.
      const rim=Math.max(2,Math.round(dh*.007));
      g.save();g.translate(0,dy);g.scale(1,-1);
      g.drawImage(c,0,dy,Wc,rim,0,0,Wc,dy);g.restore();
      g.save();g.translate(0,dy+dh);g.scale(1,-1);
      g.drawImage(c,0,dy+dh-rim,Wc,rim,0,-(Hc-dy-dh),Wc,Hc-dy-dh);g.restore();
      if(dy>rim*1.5){
        const pad=Math.ceil(dy/5);
        g.save();g.beginPath();g.rect(0,0,Wc,dy);g.rect(0,dy+dh,Wc,Hc-dy-dh);g.clip();
        g.filter='blur('+Math.round(dy*.09)+'px)';
        g.drawImage(c,-pad,-pad,Wc+2*pad,Hc+2*pad);g.restore();
      }
    }
  }else g.drawImage(img,x,y,w,h,dx,dy,dw,dh);
  return c;
}
function viewedImage(){
  const frame=viewChoice==='natural'&&naturalFrame();
  return frame?drawPhoto(canvas(),frame):compose(canvas());
}
function naturalPending(){return viewChoice==='natural'&&!naturalFrame()&&canDress()}
function updateMode(){
  if(selection||!canDress())viewChoice='layers';
  const nat=viewChoice==='natural',missing=naturalPending();
  $('#naturalMode').setAttribute('aria-pressed',nat);
  $('#editMode').setAttribute('aria-pressed',!nat);
  const pending=!nat&&!selection&&canDress()&&clothesOnStage().some(l=>needsFit(l));
  $('.wait-render').hidden=!missing&&!pending;
  $('#generatePhoto').innerHTML=icon('spark')+(pending?'原图 · 生成透明衣层':'生成试穿效果');
  $('#compare').disabled=missing;
  $('#stage').setAttribute('aria-label',nat?(missing?'原始人像，等待生成穿搭':'自然试穿效果'):'试衣画布，选中图层后可拖动调整位置');
}
function setView(choice){
  if(choice==='natural'&&!canDress())return toast('请先显示人像和要试穿的衣物。');
  selection=null;viewChoice=choice;refresh();
  if(naturalPending())prepareAI('whole');
}
function drawView(c){
  if(viewChoice!=='natural')return compose(c,{screen:true,before:seeingBefore});
  if(seeingBefore){
    if(original)return drawPhoto(c,fullPhoto(original),true);
    return compose(c,{screen:true,before:true});
  }
  const frame=naturalFrame();
  if(frame)return drawPhoto(c,frame,true);
  return compose(c,{over:layers.filter(l=>['person','bg'].includes(l.role)),screen:true});
}
function collectGarments(clothes){
  return clothes.map(l=>{
    const item=l.item,b=box(item);
    // A registered transparent cutout can have large margins. Show Gemini
    // the isolated product, never the already overlaid paper-doll preview.
    const source=item.product||section(item.img,b.x,b.y,Math.max(1,b.w),Math.max(1,b.h));
    const cropped=source.getContext?bounds(source):null;
    const img=clampPhoto(cropped?.clear>.05&&cropped.count?section(source,cropped.x,cropped.y,cropped.w,cropped.h):source,1100);
    const g=img.getContext('2d');g.globalCompositeOperation='destination-over';g.fillStyle='#f4f3f0';g.fillRect(0,0,img.width,img.height);
    return {role:l.role,name:item.name,img};
  });
}
function sourceFigure(job){
  const stack=el('div','reference-set');
  for(const [img,label] of [[job.photo,'人物底图'],...job.garments.map(g=>[g.img,roleNames[g.role]])]){
    const cell=el('div','reference');cell.append(clampPhoto(img,340),document.createTextNode(label));stack.append(cell);
  }
  return stack;
}
function manualOutfit(job){
  const labels=job.garments.map((g,i)=>'图'+(i+2)+'为'+roleNames[g.role]).join('，');
  const text=('请用 Nano Banana 3 生成一张 2:3 完整试穿照片。图1是唯一的人物参考，'+labels+'。保留原人的脸、发型、身材、姿势、背景与构图。让其自然穿上所有指定单品，原衣物对应部分完整替换。保留服装的面料颜色、版型、图案和纽扣，依据肩线、肘部和腰部生成受力褶皱，处理手与头发遮挡、衣摆层次和光影。只输出一张不透明成片，不要拼图、文字或单独的衣服图。')+DrapeSize.prompt(job.sizing);
  show('手动生成整套穿搭','<p>按顺序下载参考图并附到 Gemini 对话中，再粘贴提示词。将生成的原图下载后导回这里。</p><div class="files"></div><p>'+esc(text)+'</p>'+action('复制提示词，打开 Gemini',null,'toWeb','outline')+action('导入成片','upload','finished')+aiError);
  [job.photo,...job.garments.map(g=>g.img)].forEach((img,i)=>{
    const b=el('button','outline');b.innerHTML=icon('download')+(i+1)+' · '+(i?roleNames[job.garments[i-1].role]:'人像');
    b.onclick=()=>download(img,(i+1)+(i?'-product':'-person'));$('.files').append(b);
  });
  $('#toWeb').onclick=()=>{
    const writing=navigator.clipboard?.writeText(text);window.open('https://gemini.google.com/app','_blank','noopener,noreferrer');
    if(writing)writing.catch(()=>errorMsg('请手动复制上方提示词。'));else errorMsg('请手动复制上方提示词。');
  };
  $('#finished').onclick=()=>manualImport(job);
}
async function reviewPhoto(job,sources){
  if(sources.length!==1)throw Error('请选择单张完整试穿照。');
  const source=typeof sources[0]==='string'?await decode(sources[0]):sources[0];
  if(source.width/source.height<.53||source.width/source.height>.82)throw Error('成片比例不符合竖版试穿照，请在 Gemini 下载单张 2:3 照片。');
  const img=clampPhoto(source,2048),b=bounds(img);
  if(b.clear>.10)throw Error('收到的是透明图层，请选择完整人物照片。');
  if(!dialog.open||(job.trial?.base??job.key)!==lookKey())return;
  show('整套试穿效果'+(job.sizing?.length?' · '+sizeSummary(job.trial.rows):''),'<div class="photo-review"></div><p>左侧为人像底图，右侧为整套试穿效果。应用后可随时切回图层编辑。</p>'+action('使用这张试穿照','check','acceptAI')+action('仅下载成片','download','rawPhoto','outline'));
  $('.photo-review').append(clampPhoto(job.photo,600),clampPhoto(img,600));
  $('#rawPhoto').onclick=()=>download(img,'Drape-Gemini');
  const apply=()=>{record();commitTrial(job);fitted={key:job.key,img};selection=null;viewChoice='natural';refresh()};
  $('#acceptAI').onclick=()=>{
    const frame=DrapeCards.capture(stage);apply();close();DrapeCards.play(frame,stage);
    if(innerWidth<=860)studio.scrollIntoView({block:'start'});
  };
}
