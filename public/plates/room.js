'use strict';
// Charts and body measurements stay in this tab. Keep one immutable set of
// source plates per pose so changing sizes never resamples a previous fit.
const Room=(()=>{
 const F=DrapeFit,measurements=Object.entries(F.fields);
 const namesByKind={top:'上衣',bottom:'下装',dress:'连体装'};
 const fitText={regular:'合身',snug:'偏紧',relaxed:'宽松',oversized:'明显宽松'};
 let sex='female';
 const profiles=new Map();
 const defaultBody=()=>({model:{...F.bases[sex]},profile:'balanced',locked:{}});
 let state={...defaultBody(),enabled:false,items:{}},origin=null,serial=0,displayed=F.neutral;
 const clone=object=>JSON.parse(JSON.stringify(object));
 const slot=kind=>kind==='bottom'?3:2;
 // Keep the unscaled plates together with the fit settings. Resizing a
 // returned outfit must always start at the same original pixels.
 function use(next,workspace){
  if(sex===next)return;
  if(workspace)profiles.set(sex,{state,origin,sourceSet,displayed,workspace});
  const previous=profiles.get(next);
  profiles.delete(next);
  sex=next;
  state=previous?.state||{...defaultBody(),enabled:false,items:{}};
  origin=previous?.origin??null;sourceSet=previous?.sourceSet??null;
  displayed=previous?.displayed??F.neutral;latest=null;
  return previous?.workspace;
 }
 function garments(layers){
  return layers.filter(l=>[2,3].includes(l.ordinal)).sort((a,b)=>a.ordinal-b.ordinal).map(l=>({
   role:l.fitRole||(l.ordinal===3?'bottom':layers.length===3?'dress':'top'),
   id:l.fitKey||l.variant,label:l.label,ordinal:l.ordinal
  })).filter(g=>g.id);
 }
 function spec(s,g){return s.items[g.id]??={rows:F.chart(g.id,g.role,sex),manual:null,custom:false}}
 function pick(s,g){const {rows,manual}=spec(s,g);return F.choice(s.model,rows,g.role,manual,F.bases[sex])}
 function shape(s,items){
  if(!s.enabled)return F.neutral;
  const upper=items.find(v=>v.role!=='bottom'),lower=items.find(v=>v.role!=='top');
  return F.geometry(s.model,upper&&pick(s,upper),lower&&pick(s,lower),F.bases[sex]);
 }
 function resetOrigin(layers,ref){
  displayed=F.neutral;origin=null;sourceSet=null;latest=null;
  if(!layers||![3,4].includes(layers.length)||!layers[0].opaque||layers[1].box[3]<layers[0].c.height*.4||
      !layers.every((l,i)=>l.ordinal===i))return;
  const key='set'+(++serial);
  layers.slice(2).forEach(l=>{if(!l.fitKey&&!l.variant)l.fitKey=key+'-'+l.ordinal});
  origin={layers,ref};
 }
 let sourceSet,latest;
 function sourceFor(sources,ref){
  if(sourceSet?.layers!==sources){sourceSet={layers:sources,ref};latest=null}
 }
 function projectFor(s,items){
  const geo=shape(s,items);
  const key=Object.values(s.model).join('/');
  if(!latest||latest.key!==key){
   latest={key,pose:F.project(sourceSet.layers,geo),results:new Map()};
  }
  const {pose,results}=latest;
  const delta=F.diff(geo,pose.anchor);
  const layers=pose.original.map(l=>{
   if(l.ordinal<2)return l;
   const size=1+(l.ordinal===2?delta.upper:delta.lower);
   const hit=results.get(l.ordinal);
   const item=hit?.size===size?hit.item:F.tailor(pose,l,size);
   if(item!==hit?.item)results.set(l.ordinal,{size,item});
   const garment=items.find(v=>v.ordinal===l.ordinal);
   if(!garment)return item;
   const {rows}=spec(s,garment);
   const largest=F.grade(rows,garment.role,rows.at(-1).label,rows[0].label);
   const reference=l.ordinal===2?pose.anchor.upper:pose.anchor.lower;
   return {...item,focusBox:F.fitView(sourceSet.layers[l.ordinal],sourceSet.layers[1],delta,largest/reference)};
  });
  return {layers:F.joinHems(layers,pose),pose,geo};
 }
 function adapt(sources,reference){
  sourceFor(sources,reference);
  if(!state.enabled){displayed=sources[1].fitAnchor||F.neutral;return [sources,reference]}
  const {layers,pose,geo}=projectFor(state,garments(sources));
  displayed=geo;
  const output=layers.map(l=>{
   if(l.ordinal===0)return l;
   const revised={...l,...layer(l.c,l.label,l.short,l.ordinal)};
   if(revised.worn)revised.wornSrc=revised.worn.toDataURL();
   return revised;
  });
  // The comparison photo uses the same camera as the selected outfit.
  // Recompose the wearer on the clean background rather than stretching
  // the wall or floor. Imported user photographs stay as supplied.
  let ref=reference;
  if(reference&&(wardrobe&&catalogMode()||sources[1].menswear))ref=F.composeOn(output[0].c,output[1].c);
  else if(reference&&sources[1].beforeCutout)ref=F.composeOn(output[0].c,F.warp(sources[1].beforeCutout,pose.map));
  return [output,ref];
 }
 function render(s,worn,kind,selected,preview='model'){
  if(preview==='piece'){
   // Use a constant gallery magnification for this SKU. Center the fabric
   // itself, including both sleeves and the hem, even for the largest size.
   const original=sourceSet.layers[selected.ordinal],data=spec(s,selected);
   const {flat}=original;
   const [x,y,width,height]=flat?.box||original.box;
   const result=imgCanvas(original.c.width,original.c.height),ctx=result.getContext('2d');
   const ratio=pick(s,selected).scale;
   const biggest=F.choice(s.model,data.rows,selected.role,data.rows.at(-1).label,F.bases[sex]).scale;
   const k=Math.min(result.width*.93/width,result.height*.92/height)*(ratio/biggest);
   ctx.fillStyle=flat?.background||'#f4f1ed';ctx.fillRect(0,0,result.width,result.height);
   ctx.imageSmoothingQuality='high';
   ctx.drawImage(flat?.photo||original.c,x,y,width,height,(result.width-width*k)/2,(result.height-height*k)/2,width*k,height*k);
   return result;
  }
  const {layers}=projectFor(s,worn);
  if(preview==='body')return F.composeOn(layers[0].c,layers[1].c);
  const image=imgCanvas(layers[0].c.width,layers[0].c.height),paint=image.getContext('2d');
  const visible=stacks.map(l=>{
   const item=layers[l.ordinal];
   return item?{...item,visible:l.ordinal===0||kind?l.visible:true,opacity:l.ordinal===0||kind?l.opacity:100}:null;
  }).filter(Boolean);
  for(const l of visible)if(l.visible&&l.opacity){
   paint.globalAlpha=l.opacity/100;paint.drawImage(surfaceFor(l,visible),0,0);
  }
  if(preview==='detail'){
   const {width:w,height:h}=image,close=imgCanvas(w,h);
   const item=layers[selected.ordinal],box=item.focusBox||item.box;
   const p=close.getContext('2d');p.imageSmoothingQuality='high';
   p.drawImage(image,...F.frameBox(box,w,h,w/h,1.06),0,0,w,h);
   return close;
  }
  return image;
 }
 function external(){
  if(!origin)return;
  const [layers,ref]=adapt(origin.layers,origin.ref),selected=active.ordinal;
  stacks=stacks.map(l=>({...layers[l.ordinal],visible:l.visible,opacity:l.opacity}));
  active=part(selected);
  setFrame(layers[0].c.width,layers[0].c.height,ref,!!layers[1]?.menswear);
 }
 function changePiece(piece){
  if(!origin?.layers[1]?.menswear)return;
  const layers=origin.layers.slice();
  layers[piece.ordinal]={...piece,lookKey:layers[1].lookKey};
  resetOrigin(layers,origin.ref);
  external();
 }
 function invalidate(){
  // A manual PNG replacement has a new geometry. Never restore a stale
  // garment from the original package when the user edits measurements.
  if(!wardrobe&&origin){
   const layers=stacks.slice().sort((a,b)=>a.ordinal-b.ordinal).map(l=>({...l}));
   layers[1].fitAnchor=displayed;
   resetOrigin(layers,sourceImg);sourceFor(layers,sourceImg);displayed=layers[1].fitAnchor;
  }
 }
 function status(){
  const items=garments(stacks);
  $('fittingBar').hidden=!sampleSet?.plates&&!items.length;
  $('openFit').hidden=!items.length||(!origin&&!wardrobe);
  const menswear=!!part(1)?.menswear;
  for(const button of q('[data-model]'))button.setAttribute('aria-pressed',button.dataset.model===sex);
  $('tryExamples').hidden=sex==='male'&&menswear;
  $('tryExamples').querySelector('span').hidden=sex==='male';
  $('returnLooks').hidden=!!wardrobe||menswear;
  $('menswear').hidden=!menswear;
  if(menswear)Menswear.sync();
  for(const id of ['rib','belt']){
   const btn=$(id==='rib'?'demoRib':'demoBelt');
   btn.hidden=sex==='male'||!sampleSet?.plates;
   btn.setAttribute('aria-pressed',items.some(g=>g.id===id));
  }
  $('fitStatus').textContent=state.enabled?[state.model.height+' cm',state.model.weight+' kg',Object.keys(state.locked).length?'自定体型':F.profiles[state.profile].name,...items.map(g=>namesByKind[g.role]+pick(state,g).size)].join(' · '):'调整模特，选择试穿码';
  $('naturalBody').hidden=!state.enabled||$('openFit').hidden;
 }
 function snapshot(c){
  const v=imgCanvas(c.width,c.height);v.getContext('2d').drawImage(c,0,0);return v;
 }
 function open(pending=null,resume=null,profileExample=false){
  const worn=garments(stacks),items=pending?[pending]:worn;
  if(!items.length){say('请先选择一件衣服。');return}
  const draft=clone(state);
  if(profileExample)draft.model.weight=68;
  if(!sourceSet)sourceFor(stacks.slice().sort((a,b)=>a.ordinal-b.ordinal),sourceImg);
  let display='model';
  let selected=pending||items.find(g=>g.ordinal===(wardrobe?category:active.ordinal))||items[0];
  draft.enabled=true;
  modal(pending?'为新衣服选码':'身材与尺码',`<div id="sizeRoom">
   <div class="modelStage">
    <div class="fitSwitch" role="group" aria-label="模特与服装预览">
     <button data-surface="model" aria-pressed="true">穿着</button>
     <button data-surface="body" aria-pressed="false">打底身材</button>
     ${pending?'':'<button data-surface="detail" aria-pressed="false">放大穿着</button><button data-surface="piece" aria-pressed="false">整件衣服</button>'}
    </div><canvas id="sizeCanvas" aria-label="身材与松量预览"></canvas>
    <div id="sizeCaption"></div></div>
   <section class="sizePanel">
    <div class="line strip"><b>模特数据</b>${pending?'<button id="backToTrial">返回上传</button>':'<button id="holdProfile" aria-pressed="false" disabled>按住看调整前</button>'}<button id="resetBody">恢复默认身材</button></div>
    <div class="profileRow"><div id="bodyProfiles" role="group" aria-label="参考体型"></div><button id="compareProfiles">对比体型</button></div>
    <div id="bodyNote"></div>
    <div id="bodyFields"></div>
    <div class="line strip chartTools"><div id="fitTabs"></div><button id="editChart">编辑尺码表</button></div>
    <div id="sizeResult" aria-live="polite"></div>
    <div id="fitTable"></div>
    <div id="fitSource"></div>
    <div id="fitWarning" role="alert" hidden></div>
    <div class="fitActions"><button id="compareSizes" class="btn" hidden>相邻尺码对比</button><button id="autoSize" class="btn">自动选码</button><button id="applySize" class="btn primary">${pending?'确认并返回上传':'应用并试穿'}</button></div>
    <div class="fitFoot">${pending?'预览仅展示当前穿搭。新衣服需另行生成试穿照。':'自动生成的围度仅供试穿预览，选码时请填实测值。'} 二维模拟，数据仅在本页保留。</div>
   </section></div><div id="neighborView" hidden></div>`);
  const canvas=$('sizeCanvas');canvas.width=sourceSet.layers[0].c.width;canvas.height=sourceSet.layers[0].c.height;
  if(resume)button('backToTrial',resume);
  const out=canvas.getContext('2d'),hold=$('holdProfile'),initial=clone(state.model);
  let edit=false,request=0,reviewing=false;
  // Compare the same garment and size on the two bodies. Holding the
  // control changes only what is drawn, never the user's values or chart.
  function review(on){
   if(reviewing===on||!canvas.isConnected||!dlg.open||on&&hold.disabled)return;
   reviewing=on;hold.setAttribute('aria-pressed',String(on));preview();
  }
  if(hold){
   hold.onpointerdown=e=>{
    if(e.button!==0)return;
    hold.setPointerCapture(e.pointerId);review(true);
   };
   hold.onlostpointercapture=hold.onpointerup=hold.onpointercancel=hold.onblur=()=>review(false);
   hold.onkeydown=e=>{
    if(e.key===' '||e.key==='Enter'){e.preventDefault();review(true)}
   };
   hold.onkeyup=e=>{if(e.key===' '||e.key==='Enter')review(false)};
   hold.oncontextmenu=e=>e.preventDefault();
  }
  function showIssue(msg){
   $('fitWarning').hidden=!msg;$('fitWarning').textContent=msg;
   $('compareSizes').disabled=$('applySize').disabled=$('autoSize').disabled=!!msg||edit;
   $('compareProfiles').disabled=!!msg||edit||F.keys.dress.every(k=>draft.locked[k]);
   if(hold)hold.disabled=!!msg||edit||display==='piece'||!measurements.some(([k])=>initial[k]!==draft.model[k]);
  }
  for(const [key,{name}] of Object.entries(F.profiles)){
   const btn=document.createElement('button');
   btn.dataset.profile=key;btn.textContent=name;
   btn.onclick=()=>{draft.profile=key;syncBody();changeBody()};
   $('bodyProfiles').append(btn);
  }
  function syncBody(edited){
   draft.model=F.linked(draft.model,draft.profile,draft.locked,F.bases[sex]);
   for(const [k] of measurements){
    const field=$('body-'+k);
    if(!edited||k!==edited&&F.keys.dress.includes(k)&&!draft.locked[k]){
     field.value=$('slide-'+k).value=draft.model[k];
    }
    field.parentElement.classList.toggle('fixedMeasure',!!draft.locked[k]);
   }
   const note=$('bodyNote'),held=F.keys.dress.filter(k=>draft.locked[k]);
   for(const btn of $('bodyProfiles').children){
    btn.disabled=held.length===4;
    btn.setAttribute('aria-pressed',String(btn.dataset.profile===draft.profile&&!btn.disabled));
   }
   note.replaceChildren();
   if(!held.length)note.textContent='身高、体重联动全身。手动修改的尺寸会固定。';
   else{
    note.append(held.length===4?'全部固定':'已固定');
    for(const k of held){
     const btn=document.createElement('button'),title=F.fields[k][0];
     btn.dataset.release=k;btn.textContent=title+' ×';
     btn.title='恢复'+title+'联动';btn.setAttribute('aria-label',btn.title);
     btn.onclick=()=>{delete draft.locked[k];syncBody();changeBody(k)};
     note.append(btn);
    }
    if(held.length>1){
     const all=document.createElement('button');
     all.textContent='全部联动';all.id='relinkBody';
     all.onclick=()=>{draft.locked={};syncBody();changeBody()};note.append(all);
    }
   }
  }
  function measure(key,value){
   draft.model[key]=value;
   if(F.keys.dress.includes(key))draft.locked[key]=true;
   syncBody(key);changeBody(key);
  }
  for(const [key,[title,min,max]] of measurements){
   const group=document.createElement('div');group.className='measure';
   const unit=key==='weight'?'kg':'cm';
   group.innerHTML=`<label for="body-${key}">${title}<small>${unit}</small></label>
    <input type="number" id="body-${key}" min="${min}" max="${max}" step="0.1">
    <input type="range" aria-label="调整${title}" id="slide-${key}" min="${min}" max="${max}" step=".5">`;
   $('bodyFields').append(group);
   const field=$('body-'+key),slider=$('slide-'+key);
   field.oninput=()=>{slider.value=field.value;measure(key,field.valueAsNumber)};
   slider.oninput=()=>{field.value=slider.value;measure(key,slider.valueAsNumber)};
  }
  syncBody();
  function preview(){
   const m=reviewing?initial:draft.model;
   const garment=pick(draft,selected);
   const title=pending?'当前穿搭':selected.label+' · '+garment.size+' 码';
   const upperOnly=initial.height===draft.model.height&&initial.weight===draft.model.weight&&state.profile===draft.profile&&
    (initial.shoulder!==draft.model.shoulder||initial.chest!==draft.model.chest);
   const ref=reviewing?state:draft;
   const profile=upperOnly?'肩宽 '+m.shoulder+' · 胸围 '+m.chest+' cm':
    m.height+' cm · '+m.weight+' kg · '+(Object.keys(ref.locked).length?'自定':F.profiles[ref.profile].name);
   $('sizeCaption').textContent=reviewing?'调整前  /  '+profile:display==='body'?'打底身材  /  '+profile:
    display==='piece'?title+'  /  约为 '+garment.reference+' 码的 '+Math.round(garment.scale*100)+'%':title+'  /  '+profile;
   cancelAnimationFrame(request);
   request=requestAnimationFrame(()=>{
    if(!canvas.isConnected)return;
    try{
     const source=reviewing?clone(draft):draft;
     if(reviewing){
      for(const g of worn)spec(source,g).manual=pick(draft,g).size;
      source.model=initial;
     }
     const result=render(source,worn,pending,selected,display);
     out.clearRect(0,0,canvas.width,canvas.height);out.drawImage(result,0,0);
    }catch(e){showIssue(e.message)}
   });
  }
  function surface(kind){
   display=kind;
   for(const btn of q('[data-surface]'))btn.setAttribute('aria-pressed',String(btn.dataset.surface===kind));
   update();
  }
  for(const btn of q('[data-surface]'))btn.onclick=()=>surface(btn.dataset.surface);
  function changeBody(key){
   const upper=selected.role!=='bottom'&&(key==='shoulder'||key==='chest');
   if(display==='piece'||display==='detail'&&!upper)surface('model');else update();
  }
  function provenance(){
   const product=F.products[selected.id],target=$('fitSource'),kind=selected.role;
   const data=spec(draft,selected);
   target.replaceChildren();
   const source=data.custom?'自填人体范围':selected.id==='rib'?'官方人体范围 · 英寸换算':selected.id==='belt'?'腰臀范围为演示数据，尚未核实':'示例人体范围 · 请按商品尺码表修改';
   const tag=document.createElement('b');tag.textContent=source;target.append(tag);
   if(product&&!data.custom){
    const link=document.createElement('a');link.href=product.url;link.target='_blank';link.rel='noopener noreferrer';
    link.textContent=product.source+' ↗';target.append(' ',link);
   }
   const missing=F.keys[kind].filter(k=>!data.rows.some(r=>r[k]));
   if(missing.length)target.append(' 未提供'+missing.map(k=>F.fields[k][0]).join('、')+'，不参与选码。');
  }
  function update(){
   cancelAnimationFrame(request);
   for(const [k,[,lo,hi]] of measurements){
    const input=$('slide-'+k);input.style.setProperty('--pct',100*(Number(input.value)-lo)/(hi-lo)+'%');
   }
   try{F.validate(draft.model)}catch(e){showIssue(e.message);$('sizeResult').textContent='请检查模特数据';return}
   showIssue('');
   if(edit){preview();return}
   const {id,role}=selected,data=spec(draft,selected);
   const {options,cols,best,range}=F.assess(draft.model,data.rows,role),current=pick(draft,selected);
   const verdict=cols.some(k=>!draft.locked[k])?'参考':'推荐';
   const table=$('fitTable');table.replaceChildren();
   const grid=document.createElement('div');grid.className='sizeGrid';
   grid.style.setProperty('--cols',cols.length);
   const header=document.createElement('div');header.className='sizeLine';
   for(const name of ['尺码',...cols.map(k=>F.fields[k][0]),'试穿']){
    const span=document.createElement('span');span.textContent=name;header.append(span);
   }
   grid.append(header);
   for(const [i,row] of data.rows.entries()){
    const btn=document.createElement('button'),o=options[i];
    btn.className='sizeLine';btn.dataset.size=row.label;btn.title=o.note||'符合表内全部围度';
    btn.setAttribute('aria-pressed',String(row.label===current.size));
    btn.setAttribute('aria-label',row.label+' 码，'+cols.map(k=>F.fields[k][0]+row[k].join(' 到 ')).join('，')+'，'+fitText[o.fit]);
    for(const value of [row.label,...cols.map(k=>row[k].join('–')),row.label===best?verdict:fitText[o.fit]]){
     const v=document.createElement('span');v.textContent=value;btn.append(v);
    }
    if(o.fits)btn.classList.add('okSize');
    btn.onclick=()=>{data.manual=row.label;surface(display==='body'?'model':display);$('fitTable').querySelector('[aria-pressed="true"]').focus({preventScroll:true})};
    grid.append(btn);
   }
   table.append(grid);
   $('sizeResult').replaceChildren();
   const summary=document.createElement('strong');
   const source=data.custom?'自填表':id==='rib'?'官方表':'示例表';
   summary.textContent=source+' · '+(best?(range.length>1?'适穿 '+range.join(' / ')+' · ':'')+verdict+' '+best:'没有同时符合各项围度的尺码');
   summary.classList.toggle('outOfRange',!best);
   const note=document.createElement('span');
   note.textContent=(data.manual?'已选 ':best?'试穿 ':'就近预览 ')+current.size+' · '+fitText[current.fit]+(current.note?'，'+current.note:'');
   $('sizeResult').append(summary,note);
   $('autoSize').textContent=data.manual?'恢复自动选码':'自动选码 ✓';
   $('fitTable').setAttribute('aria-label',selected.label+'适穿人体范围，单位厘米');
   $('compareSizes').hidden=!!pending||data.rows.length<2;
   provenance();preview();
  }
  function tabs(){
   $('fitTabs').replaceChildren();
   for(const item of items){
    const tab=document.createElement('button');tab.dataset.kind=item.role;tab.textContent=item.label;
    tab.setAttribute('aria-pressed',String(item.id===selected.id));
    tab.disabled=edit;
    tab.onclick=()=>{selected=item;tabs();update()};
    $('fitTabs').append(tab);
   }
  }
  function compare(sizeMode=display==='body'?'model':display){
   const data=spec(draft,selected);
   if(edit||data.rows.length<2)return;
   const m=draft.model,selectedSize=pick(draft,selected).size;
   const {options,cols,best}=F.assess(m,data.rows,selected.role);
   const start=Math.max(0,Math.min(options.length-3,options.findIndex(o=>o.size===selectedSize)-1));
   const group=options.slice(start,start+3);
   const pane=$('neighborView'),box=$('sizeRoom'),source=data.custom?'自填表':selected.id==='rib'?'优衣库 462612 人体表':'示例人体范围';
   pane.replaceChildren();pane.hidden=false;box.hidden=true;
   const summary=document.createElement('div');summary.className='neighborInfo';
   const format=document.createElement('button');format.id='compareSurface';
   format.textContent=sizeMode==='piece'?'看上身效果':'看整件衣服';
   format.onclick=()=>compare(sizeMode==='piece'?'model':'piece');
   const title=document.createElement('b');title.textContent=selected.label;
   const details=document.createElement('span');
   details.textContent=measurements.map(([key,[name]])=>name+(F.keys.dress.includes(key)&&!draft.locked[key]?' 约':' ')+m[key]+(key==='weight'?' kg':' cm')).join('  ·  ');
   summary.append(title,details,format);
   const grid=document.createElement('div');grid.id='neighborGrid';grid.style.setProperty('--n',group.length);
   const footer=document.createElement('div');footer.className='neighborFoot';
   const note=document.createElement('span');note.textContent=source+(sizeMode==='piece'?' · 等比展示整件，比例由尺码表估算':' · 同一身材，点图选择尺码');
   const back=document.createElement('button');back.className='btn';back.textContent='返回调整';back.id='backToSize';
   const confirm=document.createElement('button');confirm.className='btn primary';confirm.id='applyNeighbor';
   footer.append(note,back,confirm);
   pane.append(summary,grid,footer);
   function choose(size){
    for(const b of grid.children)b.setAttribute('aria-pressed',String(b.dataset.size===size));
    confirm.textContent='试穿 '+size+' 码';
    confirm.onclick=()=>{data.manual=size;$('applySize').click()};
   }
   for(const opt of group){
    const s=clone(draft);spec(s,selected).manual=opt.size;
    const result=render(s,worn,null,selected,sizeMode);
    const btn=document.createElement('button');btn.dataset.size=opt.size;
    const shot=imgCanvas(Math.min(600,result.width),Math.round(result.height*Math.min(1,600/result.width)));
    shot.getContext('2d').drawImage(result,0,0,shot.width,shot.height);
    const label=document.createElement('strong');label.textContent=opt.size+' 码 · '+fitText[opt.fit]+(opt.size===best?(cols.some(k=>!draft.locked[k])?'  参考':'  推荐'):'');
    const row=data.rows.find(r=>r.label===opt.size);
    const ranges=document.createElement('span');ranges.textContent=cols.map(k=>F.fields[k][0]+' '+row[k].join('–')).join('  /  ')+' cm';
    const reason=document.createElement('small');reason.textContent=opt.note||'符合表内围度';
    if(!opt.note)reason.className='within';
    btn.append(shot,label,ranges,reason);
    btn.onclick=()=>{data.manual=opt.size;choose(opt.size)};
    grid.append(btn);
   }
   choose(selectedSize);
   back.onclick=()=>{pane.hidden=true;box.hidden=false;$('title').textContent='身材与尺码';pane.replaceChildren();update()};
   $('title').textContent='相邻尺码对比';
   dlg.scrollTop=0;
  }
  button('compareSizes',()=>compare());
  // Compare at one height, weight, pose and set of garment labels. Do not
  // write the temporary size locks or new proportions into the live draft.
  async function compareProfiles(view='body'){
   const pane=$('neighborView'),box=$('sizeRoom'),m=draft.model;
   const fixed=clone(draft);
   for(const g of worn)spec(fixed,g).manual=pick(draft,g).size;
   const locked=F.keys.dress.filter(k=>draft.locked[k]).map(k=>F.fields[k][0]);
   const sizes=worn.map(g=>namesByKind[g.role]+' '+spec(fixed,g).manual).join(' · ');
   pane.innerHTML=`<div class="neighborInfo"><b>${m.height} cm · ${m.weight} kg</b><span id="profileSummary"></span>
    <button id="compareSurface">${view==='body'?'看同码穿着':'看打底身材'}</button></div>
    <div class="profileGrid" id="neighborGrid"></div>
    <div class="neighborFoot"><span>围度为模拟参考值，单位 cm。${view==='body'?'点图选用体型，返回后可继续微调。':'点图选用体型，自动选码会随之更新。'}</span><button id="backToSize" class="btn">返回调整</button></div>`;
   const grid=$('neighborGrid');
   $('profileSummary').textContent=(view==='body'?'打底身材':sizes)+(locked.length?' · 已固定'+locked.join('、'):'');
   $('title').textContent='对比体型';
   pane.hidden=false;box.hidden=true;dlg.scrollTop=0;
   function back(){
    pane.hidden=true;box.hidden=false;pane.replaceChildren();
    $('title').textContent=pending?'为新衣服选码':'身材与尺码';
    dlg.scrollTop=0;
   }
   button('backToSize',()=>{back();update();$('compareProfiles').focus({preventScroll:true})});
   button('compareSurface',()=>compareProfiles(view==='body'?'model':'body'));
   const cards=[];
   for(const [profile,{name}] of Object.entries(F.profiles)){
    const model=F.linked(m,profile,draft.locked,F.bases[sex]);
    const card=document.createElement('button'),shot=imgCanvas(4,8);
    card.dataset.shape=profile;card.setAttribute('aria-pressed',String(profile===draft.profile));
    card.disabled=true;card.append(shot);
    for(const [tag,line] of [['strong',name],['span','肩宽 '+model.shoulder+' · 胸围 '+model.chest],['span','腰围 '+model.waist+' · 臀围 '+model.hips]]){
     const el=document.createElement(tag);el.textContent=line;card.append(el);
    }
    card.onclick=()=>{
     back();draft.profile=profile;syncBody();surface(view);
     $('bodyProfiles').querySelector('[aria-pressed=true]').focus({preventScroll:true});
    };
    grid.append(card);cards.push({card,shot,model});
   }
   // Render a pose per frame so even large uploaded images can be cancelled.
   for(const {card,shot,model} of cards){
    await new Promise(resolve=>requestAnimationFrame(resolve));
    if(!grid.isConnected||!dlg.open)return;
    try{
     const result=render({...fixed,model},worn,pending,selected,view);
     shot.width=Math.min(500,result.width);shot.height=Math.round(result.height*shot.width/result.width);
     shot.getContext('2d').drawImage(result,0,0,shot.width,shot.height);card.disabled=false;
    }catch(e){back();showIssue(e.message);return}
   }
  }
  button('compareProfiles',()=>compareProfiles());
  function editor(){
   const data=spec(draft,selected),cols=F.keys[selected.role];
   edit=true;tabs();showIssue('');$('editChart').textContent='取消编辑';
   $('sizeResult').textContent='按从小到大填写适穿人体范围（cm），如 82-88。没有数据的整列留空。';
   $('fitSource').replaceChildren();
   const table=$('fitTable');table.innerHTML='<div class="chartEditor"></div>';
   const grid=table.firstChild;grid.style.setProperty('--cols',cols.length);
   const line=document.createElement('div');line.className='chartLine';
   for(const v of ['尺码',...cols.map(k=>F.fields[k][0]),'']){const el=document.createElement('span');el.textContent=v;line.append(el)}
   grid.append(line);
   function add(row={}){
    if(grid.childElementCount>18){showIssue('最多支持 18 个尺码。');return}
    const line=document.createElement('div');line.className='chartLine chartEntry';
    for(const col of ['label',...cols]){
     const input=document.createElement('input');input.type='text';input.maxLength=col==='label'?5:18;
     input.value=col==='label'?row.label||'':row[col]?.join('-')||'';
     input.setAttribute('aria-label',col==='label'?'尺码名称':F.fields[col][0]+'范围');line.append(input);
    }
    const remove=document.createElement('button');remove.textContent='×';remove.setAttribute('aria-label','删除该尺码');
    remove.onclick=()=>line.remove();line.append(remove);grid.append(line);
   }
   data.rows.forEach(add);
   const controls=document.createElement('div');controls.className='editorTools';
   controls.innerHTML='<button id="addRow">＋ 添加尺码</button><button id="resetChart">恢复原表</button><button id="saveChart">使用这张表</button>';
   table.append(controls);button('addRow',()=>add());
   button('resetChart',()=>{delete draft.items[selected.id];exitEditor()});
   button('saveChart',()=>{
    try{
     const rows=[...grid.querySelectorAll('.chartEntry')].map(line=>{
      const [label,...cells]=[...line.querySelectorAll('input')].map(input=>input.value.trim());
      const r={label:label.toUpperCase()};
      for(const [i,k] of cols.entries())if(cells[i]){
       const parts=cells[i].split(/\s*[-–—~～至]\s*/);
       if(parts.length!==2||!parts.every(v=>/^\d+(\.\d{1,2})?$/.test(v)))throw Error('范围请填两个数字，例如 84-90。');
       r[k]=parts.map(Number);
      }
      return r;
     });
     F.check(rows,selected.role);draft.items[selected.id]={rows,custom:true,manual:null};exitEditor();
    }catch(e){showIssue(e.message)}
   });
  }
  function exitEditor(){edit=false;$('editChart').textContent='编辑尺码表';tabs();update()}
  button('editChart',()=>edit?exitEditor():editor());
  button('autoSize',()=>{spec(draft,selected).manual=null;update()});
  button('resetBody',()=>{
   Object.assign(draft,defaultBody());syncBody();
   // Reset only the figure. Each item keeps its own manual size and chart.
   changeBody();
  });
  button('applySize',()=>{
   if(edit)return;
   try{
    F.validate(draft.model);
    const oldState=state;
    state=draft;
    try{
     if(!pending&&selected.ordinal){
      selectLayer(part(selected.ordinal));
      for(const l of stacks)if(l.ordinal>0){l.visible=true;l.opacity=100}
     }
     syncPose();makeRows();show(mode==='only'?'compare':mode);
    }catch(e){state=oldState;throw e}
    if(resume)resume();else dlg.close();
   }catch(e){showIssue(e.message)}
  });
  tabs();update();
  if(profileExample)compareProfiles();
 }
 function anchor(){
  const source=snapshot($('mix'));
  const prior=stacks.map(({c,ordinal,label,short,box,variant,fitKey,fitRole,worn,visible,opacity,portrait,mask,flat})=>
   ({c,ordinal,label,short,box,variant,fitKey,fitRole,worn,visible,opacity,portrait,mask,flat}));
  return {source,prior,geometry:displayed};
 }
 function pending(id,role){
  if(F.products[id]?.role===role)return {id,role,label:F.products[id].name};
  return {id:id+'-'+role,role,label:'新衣服 · '+namesByKind[role]};
 }
 function sizing(item){
  if(!state.enabled||!state.items[item.id])return;
  const {role,size,fit}=pick(state,item);
  return [{role,size,fit}];
 }
 async function process(ref,image,item){
  const {role,id}=item;
  if(!ref.prior.some(l=>l.ordinal===0&&l.c.width===ref.source.width)||!ref.prior.some(l=>l.ordinal===1))
   throw Error('请先载入带有背景和完整人像的分层图。');
  const out=await DrapeTransfer.prepare(ref.source,image,ref.prior,role);
  const key='trial'+(++serial),custom=slot(role);
  const layers=out.pieces.map((piece,i)=>{
   const original=ref.prior.find(l=>l.ordinal===i);
   const name=i===custom?F.products[id]?.name||'试穿'+namesByKind[role]:original?.label||['场景背景','完整人像','上衣','下装'][i];
   const short=i===custom?namesByKind[role]:original?.short||['背景','人像','上衣','下装'][i];
   const l=fitLayer(layer(piece,name,short,i),out.masks[i]);l.lookKey=key;
   if(out.keep===i){
    l.alternate={c:original.c,mask:original.mask,worn:original.worn||original.c};
    l.flat=original.flat;
   }
   if(i>1){
    l.fitKey=i===custom?id:original?.fitKey||original?.variant||key+'-'+i;
    l.fitRole=i===custom?role:i===2?'top':'bottom';
    l.trial=i===custom;
   }
   return l;
  });
  // These two SKU-matched catalog photos show the entire garment, without
  // camera pose, hand occlusion or fabric reconstructed behind the bag.
  if(F.products[id]?.role===role){
   const name=id+'-flat.jpg';
   const photo=await decode(window.transferFiles?.[name]||'plates/'+name).catch(()=>null);
   if(photo){
    const ctx=imgCanvas(1,1).getContext('2d');
    ctx.drawImage(photo,0,0,1,1,0,0,1,1);
    const background='rgb('+ctx.getImageData(0,0,1,1).data.slice(0,3).join(',')+')';
    layers[custom].flat={photo,background,box:id==='rib'?[312,155,596,921]:[327,21,546,1158]};
   }
  }
  const before=snapshot(ref.source),g=before.getContext('2d');
  const silhouette=imgCanvas(before.width,before.height),alpha=silhouette.getContext('2d');
  for(const l of ref.prior)if(l.ordinal>0&&l.visible!==false){
   const face=l.ordinal===1?l.portrait?.(true,ref.prior.length===4):null;
   alpha.drawImage(face||l.worn||l.c,0,0);
  }
  g.globalCompositeOperation='destination-in';g.drawImage(silhouette,0,0);
  layers[1].beforeCutout=before;
  if(ref.example)layers[1].joints=ref.prior[1].joints;
  else await DrapeTransfer.identify(layers[1]);
  layers[0].lit=out.lit;layers[1].portrait=out.portrait;layers[1].fitAnchor=ref.example?ref.geometry:shape(state,garments(layers));
  return {layers,custom,source:ref.source,aligned:out.aligned,id,example:!!ref.example};
 }
 function enter(trial){
  const {layers,custom,source,example}=trial;
  apply(layers,source,(example?'网图实测':'试穿结果')+' · 已保留原脸并分层',custom,null,example?'female':sex);
  category=custom;show('compare');dlg.close();
  say('已保留原脸，衣物可独立查看、选码和导出。');
 }
 async function demo(id){
  const [a,b,role]=id==='rib'?['denim','ivory','top']:['blue','jeans','bottom'];
  modal('正在处理'+F.products[id].name,'<p id="demoWait" role="status">使用上次 Gemini 生成的试穿照，在本机对齐原脸并分离衣物。无需重新发送图片。</p>');
  const marker=$('demoWait');
  try{
   const reference={source:sampleSet.photo(a,b),prior:registeredLook(a,b).layers,geometry:F.neutral,example:true};
   const img=await decode(window.transferFiles?.[id+'.jpg']||'plates/'+id+'.jpg');
   const trial=await process(reference,img,{id,role});
   if(marker.isConnected&&dlg.open){enter(trial);return true}
  }catch(e){if(marker.isConnected&&dlg.open){marker.textContent='未能生成可编辑图层，当前穿搭已保留。';report(e)}}
 }
 async function review(ref,im,item,back){
  modal('保留原脸与分层','<p role="status" id="alignProgress">正在本机对齐原脸、识别衣物并处理手部遮挡…</p>');
  const check=$('alignProgress');
  let result,error;
  try{result=await process(ref,im,item)}catch(e){error=e}
  if(!check.isConnected||!dlg.open)return;
  const before=ref.source.toDataURL(),raw=im.src.startsWith('blob:')?snapshot(im).toDataURL():im.src;
  const corrected=result?result.aligned.toDataURL():raw;
  modal('试穿效果','<div class="trialCard"><img id="generated" alt="试穿成片"></div><div id="trialDesc"></div><button id="previewSource" class="btn">查看换装前</button><button id="enterTrial" class="btn primary"></button><button id="exportTrial" class="btn">下载保留原脸的试穿照</button><button id="rawTrial" class="btn">下载试穿原图</button>');
  const img=$('generated');img.src=corrected;
  $('trialDesc').textContent=result?'已保留原脸并分成 '+result.layers.length+' 层。进入后可选码、查看单件或导出 PSD。':'已保留本次原图，未改动工作台。';
  $('enterTrial').textContent=result?'进入 '+result.layers.length+' 层编辑':'返回重试';
  $('exportTrial').hidden=!result;
  if(error)report(error);
  button('enterTrial',()=>{if(result)enter(result);else back()});
  let original=false;
  button('previewSource',()=>{
   const frame=img.naturalWidth?DrapeCards.capture(img):null;original=!original;
   img.src=original?before:corrected;
   $('previewSource').textContent=original?'查看试穿照':'查看换装前';
   if(frame)img.decode().then(()=>{if(img.isConnected)DrapeCards.play(frame,img,original?-1:1)}).catch(()=>{});
  });
  const download=(src,title)=>{const a=document.createElement('a');a.href=src;
   a.download=title+(src.startsWith('data:image/png')?'.png':src.startsWith('data:image/webp')?'.webp':'.jpg');a.click()};
  button('exportTrial',()=>download(corrected,'试穿照-原脸'));
  button('rawTrial',()=>download(raw,'试穿原图'));
 }
 function bind(){
  button('openFit',()=>open());
  button('naturalBody',()=>{
   state.enabled=false;Object.assign(state,defaultBody());
   for(const data of Object.values(state.items))data.manual=null;
   syncPose();makeRows();refresh();
   say('已恢复原始比例，保留已编辑的尺码表。');
  });
  button('demoRib',()=>demo('rib'));button('demoBelt',()=>demo('belt'));
  button('returnLooks',()=>showModel(sex,{reset:true}));
  Menswear.bind();
 }
 async function initialExample(){
  const params=new URLSearchParams(location.search),key=params.get('try');
  if((key==='rib'||key==='belt')&&sampleSet?.plates&&await demo(key))open(null,null,params.get('view')==='profiles');
 }
 return {bind,open,adapt,status,use,hasModel:next=>profiles.has(next),get sex(){return sex},external,changePiece,resetOrigin,invalidate,anchor,pending,sizing,review,fitText,initialExample,
  next:()=>'upload'+(++serial),get enabled(){return state.enabled}};
})();
