// Local, editable examples for adult clothing. All columns refer to BODY measurements.
globalThis.DrapeSize=(()=>{
  const names={height:'身高',weight:'体重',chest:'胸围',waist:'腰围',hips:'臀围'};
  const fields={top:['chest','waist'],bottom:['waist','hips'],dress:['chest','waist','hips']};
  const fitNames={snug:'贴身',regular:'合身',relaxed:'宽松',oversized:'明显宽松'};
  const sizes=['XXS','XS','S','M','L','XL','2XL','3XL','4XL','5XL'];
  // Each column starts with the lower boundary for XXS, then the upper limits.
  const sets={
    women:{chest:[68,76,82,88,94,100,108,116,126,136,146],waist:[48,58,64,70,76,82,90,98,108,118,128],hips:[72,82,88,94,100,106,114,122,132,142,152]},
    men:{chest:[72,80,86,92,98,104,112,120,130,140,150],waist:[54,64,70,76,82,88,96,104,114,124,134],hips:[74,84,90,96,102,108,116,124,134,144,154]}
  };
  const limits={height:[130,230],weight:[30,260],chest:[40,220],waist:[35,220],hips:[40,230]};
  const chart=kind=>sizes.map((label,i)=>({label,...Object.fromEntries(['chest','waist','hips'].map(k=>[k,sets[kind][k][i+1]]))}));
  const validLabel=s=>typeof s==='string'&&/^(?:[1-9]?[XSML]{1,5}|[0-9]{1,3})$/.test(s);
  function recommend(p,role,custom){
    const keys=fields[role];
    if(!keys)return {error:'配饰不按身体围度推荐尺码。'};
    const kind=p.kind==='men'?'men':'women',rows=custom||chart(kind);
    const filled=k=>p[k]!=null&&String(p[k]).trim()!=='';
    for(const k of [...keys,'height','weight'])if(filled(k)){
      const [a,b]=limits[k];
      if(!Number.isFinite(+p[k])||+p[k]<a||+p[k]>b)return {error:`请核对${names[k]}，支持 ${a}–${b} ${k==='weight'?'kg':'cm'}。`};
    }
    if(!rows.length||rows.some((r,i)=>!validLabel(r.label)||rows.findIndex(s=>s.label===r.label)!==i))return {error:'尺码名称需唯一，请填写 S、2XL 或 38 等标记。'};
    const cols=keys.filter(k=>rows.some(r=>r[k]!==''&&r[k]!=null));
    if(!cols.length)return {error:'请填写商品表中的适穿人体围度上限。'};
    for(const k of cols)if(rows.some((r,i)=>!(+r[k]>=limits[k][0]&&+r[k]<=limits[k][1])||(i&&+r[k]<=+rows[i-1][k])))return {error:`请从小到大填写每一码的${names[k]}上限，整列留空可忽略。`};
    const measured=cols.filter(filled),approx=!measured.length;
    let base,reason,uncertain=false;
    if(approx){
      if(custom)return {error:'使用商品尺码表时，请填写对应的'+cols.map(k=>names[k]).join('或')+'。'};
      if(!filled('height')||!filled('weight'))return {error:'填写身高和体重，或直接填写'+keys.map(k=>names[k]).join('、')+'。',empty:true};
      // A broad fallback based on equivalent weight at the reference height.
      // This is a deliberately visible heuristic, not a circumference prediction.
      const men=kind==='men',ref=men?175:165;
      const bands=men?[47,54,62,71,80,91,103,117,133,151]:[40,46,52,59,67,77,88,101,116,134];
      const w=+p.weight*ref/+p.height;
      base=bands.findIndex(v=>w<=v);
      if(w<(men?37:33)||base<0)return {error:'身高体重超出示例估算范围，请改填实际围度。'};
      const adjust=keys.includes(p.shape);
      if(adjust)base++;
      reason='仅按身高体重粗估'+(adjust?'，已为'+names[p.shape]+'多留一档空间':'')+'。补充实测围度可缩小范围。';
      uncertain=true;
    }else{
      const matches=measured.map(k=>[k,rows.findIndex(row=>+row[k]>=+p[k])]);
      const out=matches.find(([,i])=>i<0);
      if(out)return {error:`${names[out[0]]}超过表内最大码，请检查商品表或换一款。`};
      base=Math.max(...matches.map(([,i])=>i));
      if(!custom&&measured.every(k=>+p[k]<sets[kind][k][0]))return {error:'实测围度低于示例表范围，请使用商品尺码表。'};
      const main=matches.filter(([,i])=>i===base).map(([k])=>names[k]).join('和');
      const missing=cols.filter(k=>!filled(k));
      uncertain=missing.length>0;
      reason=matches.map(([k,i])=>names[k]+'对应 '+rows[i].label).join('，')+'。'+(new Set(matches.map(r=>r[1])).size>1?'按'+main+'留量。':'')+(uncertain?'还需核对'+missing.map(k=>names[k]).join('、')+'。':'');
    }
    if(base>=rows.length)return {error:'超出当前表格范围，请核对实际围度。'};
    const last=rows.length-1,lo=approx?Math.max(0,base-1):base;
    const best=Math.min(last,base+(p.fit==='relaxed'?1:0));
    const hi=Math.min(last,base+1);
    if(p.fit==='relaxed'&&base===last)reason+=' 已到最大码，宽松度需另行确认。';
    if(custom&&base===0)reason+=' 已到最小码，请核对商家下限。';
    const range=rows.slice(lo,hi+1).map(r=>r.label);
    const options=range.map((size,i)=>{
      const delta=i+lo-base;
      const fit=delta<0?'snug':delta>0?'relaxed':p.fit==='snug'?'snug':'regular';
      return {size,fit};
    });
    return {range,options,best:rows[best].label,reason,approx,uncertain};
  }
  function prompt(choices){
    if(choices==null||(Array.isArray(choices)&&!choices.length))return '';
    const roles={top:'上衣',bottom:'下装',dress:'连体装'};
    const style={snug:'贴身，面料沿身体轮廓轻微受力',regular:'合身，保留自然活动余量',relaxed:'宽松，面料与身体之间有明显余量和自然垂褶',oversized:'明显宽松，衣身更宽、垂坠和堆褶更明显'};
    if(!Array.isArray(choices)||choices.length>4||choices.some(c=>!c||!validLabel(c.size)||typeof c.fit!=='string'||typeof c.role!=='string'||!Object.hasOwn(style,c.fit)||!Object.hasOwn(roles,c.role)))throw Object.assign(Error('请检查所选尺码。'),{status:400});
    return ' 试穿要求为'+choices.map(c=>roles[c.role]+' '+c.size+' 码，'+style[c.fit]).join('。')+'。始终保留原人物的高矮、胖瘦、腰腹和四肢比例。只通过衣物轮廓、接缝、褶皱和松量表现尺码，禁止修改人体或在画面印上尺码文字。';
  }
  return {recommend,chart,fields,names,fitNames,prompt};
})();
