// Profile and product charts live only in the current tab. A saved look keeps the chosen label and fit.
const measures={kind:'women',shape:'even',fit:'regular'},productTables=new WeakMap();
function sizeChoices(rows){
  return rows.filter(l=>l.visible&&l.opacity&&l.sizing&&DrapeSize.fields[l.role]).map(l=>({role:l.role,size:l.sizing.size,fit:l.sizing.fit}));
}
function sizeSummary(rows){return sizeChoices(rows).map(c=>roleNames[c.role]+' '+c.size+' · '+DrapeSize.fitNames[c.fit]).join(' / ')}
function wearable(rows){return rows.filter(l=>l.visible&&l.opacity&&DrapeSize.fields[l.role])}
function preferred(rows){return rows.find(l=>l.id===selection)||rows.find(l=>l.role===tab)||rows[0]}
function refreshSizes(){
  $('#sizeBtn').disabled=!wearable(layers).length;
  $('#sizeBtn span').textContent=sizeSummary(layers)?'换尺码':'推荐尺码';
  const text=sizeSummary(layers);$('#chosenSizes').hidden=!text;$('#chosenSizes').textContent=text;
}
function makeTrial(mode,rows=layers,draft=null){
  const copy=rows.map(l=>({...l}));
  return {mode,rows:copy,draft,base:lookKey(),target:preferred(copy.filter(l=>l.visible&&l.opacity&&['top','bottom','dress','extra'].includes(l.role)))};
}
function commitTrial(job){
  const t=job.trial;if(!t)return;
  layers=t.rows;
  if(t.draft){
    for(const l of layers)if(!getItem(l.item.id))items.push(l.item);
    original=layers.find(l=>l.role==='person').item.img;tab='mine';captureDraft=null;
  }
  selection=null;viewChoice='natural';fitted=null;
}
function beginTrial(mode='whole',trial=makeTrial(mode),focus=null,force=false){
  const rows=wearable(trial.rows);
  const chosen=focus||(mode==='fit'?trial.target:preferred(rows));
  const confirm=()=>prepareAI(mode,null,trial);
  if(!rows.includes(chosen)||(!force&&chosen.sizing))return confirm();
  function proceed(val){
    chosen.sizing=val;
    if(trial.draft){trial.draft.sizing=val;trial.draft.chart=productTables.get(chosen.item)}
    if(mode==='fit')trial.target=chosen;
    confirm();
  }
  const back=trial.draft?()=>{trial.draft.chart=productTables.get(chosen.item);tryMe(trial.draft)}:close;
  sizePanel(chosen,rows,proceed,back,trial);
}
function requestSizing(){
  if(!canDress())return toast('请先显示一张人像和要试穿的衣服。');
  beginTrial('whole',makeTrial('whole'),null,true);
}
function sizePanel(chosen,rows,proceed,back,trial){
  const {role,item}=chosen,keys=DrapeSize.fields[role],p=measures;
  const opts=(values,now)=>values.map(([k,v])=>'<option value="'+k+'" '+(now===k?'selected':'')+'>'+esc(v)+'</option>').join('');
  const selectField=(id,label,values,now)=>'<label class="field">'+label+'<select id="'+id+'">'+opts(values,now)+'</select></label>';
  const number=k=>'<label class="field">'+DrapeSize.names[k]+' ('+(k==='weight'?'kg':'cm')+')<input type="number" inputmode="decimal" autocomplete="off" step="0.1" data-measure="'+k+'" id="measure-'+k+'" placeholder="选填" value="'+esc(p[k]||'')+'"></label>';
  const byRole=rows.length>1?selectField('garmentSize','试穿单品',rows.map((l,i)=>[i,roleNames[l.role]+' · '+l.item.name]),rows.indexOf(chosen)):'<div class="size-product"><span>'+esc(roleNames[role])+' · '+esc(item.name)+'</span></div>';
  const custom=productTables.get(item);
  let chartData=custom?.rows||DrapeSize.chart(p.kind),pick=chosen.sizing?.size,option;
  show('推荐尺码',`<div class="size-form">
    <div class="size-intro"><div id="sizeThumb"></div>${byRole}</div>
    <div class="sgrid">${selectField('sizeChart','尺码表',[['women','女装 · 示例'],['men','男装 · 示例'],['custom','商品尺码表']],custom?.active?'custom':p.kind)}${selectField('fitStyle','想穿得怎样',[['snug','贴身'],['regular','合身'],['relaxed','宽松']],p.fit)}</div>
    <div class="sgrid">${number('height')}${number('weight')}</div>
    ${selectField('bodyShape','身形特点 · 仅用于身高体重粗估',[['even','无特别偏好'],...keys.map(k=>[k,{chest:'上身较宽',waist:'腰腹较宽',hips:'臀腿较宽'}[k]])],p.shape)}
    <div class="sgrid bodymeasures" style="--cols:${keys.length}">${keys.map(number).join('')}</div>
    <div class="shelp">实测围度优先。胸臀量最丰满处，腰围量自然腰线。身体数据仅在本页计算。</div>
    <details id="limits"><summary>查看尺码表与估算方式</summary><div id="chartContent"></div></details>
    <section id="sizeResult" aria-live="polite"></section></div>
    <div class="size-footer">${action('按所选尺码试穿',null,'useSize')}<div class="inline">${action(trial.draft?'返回照片':'取消',null,'backSize','')}${action('跳过尺码',null,'skipSize','')}${action('清空数据',null,'clearSize','')}</div></div>`);
  $('#sizeThumb').append(thumb(item,112));
  if($('#garmentSize'))$('#garmentSize').onchange=e=>beginTrial(trial.mode,trial,rows[+e.target.value],true);
  const isCustom=()=>$('#sizeChart').value==='custom';
  function renderTable(){
    const edit=isCustom(),data=edit?chartData:DrapeSize.chart(p.kind);
    const field=(r,k,i)=>edit?`<input type="${k==='label'?'text':'number'}" aria-label="第${i+1}行${DrapeSize.names[k]||'尺码'}" data-i="${i}" data-col="${k}" value="${esc(r[k]??'')}" ${k==='label'?'maxlength="6"':'step="0.1" inputmode="decimal"'}>`:esc(r[k]);
    $('#chartContent').innerHTML='<div class="shelp">'+(edit?'按从小到大填写商品对应的人体围度上限（cm），可删除缺货尺码。整列留空可忽略该部位。':'成人示例表，数值为适穿人体围度上限（cm）。')+'请勿填入平铺宽度或成衣尺寸。</div><table><thead><tr><th>尺码</th>'+keys.map(k=>'<th>'+DrapeSize.names[k]+'</th>').join('')+(edit?'<th></th>':'')+'</tr></thead><tbody>'+data.map((r,i)=>'<tr>'+['label',...keys].map(k=>'<td>'+field(r,k,i)+'</td>').join('')+(edit?`<td><button data-rm="${i}" aria-label="移除第${i+1}行">×</button></td>`:'')+'</tr>').join('')+'</tbody></table>'+(edit?'<div class="inline"><button id="moreSize">添加尺码</button><button id="resetTable">清空表格</button></div>':'<div class="shelp">仅填身高体重时，按体重 × 参考身高 ÷ 身高估算。'+(p.kind==='men'?'男装参考 175 cm，各档体重上限依次为 47、54、62、71、80、91、103、117、133、151 kg。':'女装参考 165 cm，各档体重上限依次为 40、46、52、59、67、77、88、101、116、134 kg。')+'这是演示规则，未经品牌验证。身形偏宽时相应部位上调一档。</div>');
    if(!edit)return;
    const tableChange=()=>{productTables.set(item,{active:true,rows:chartData});pick=null;update()};
    $$('[data-col]').forEach(e=>e.oninput=()=>{chartData[+e.dataset.i][e.dataset.col]=e.value.trim().toUpperCase();tableChange()});
    $$('[data-rm]').forEach(b=>b.onclick=()=>{chartData.splice(+b.dataset.rm,1);renderTable();tableChange()});
    $('#moreSize').onclick=()=>{chartData.push({label:''});renderTable();tableChange();$$('[data-col="label"]').at(-1).focus()};
    $('#resetTable').onclick=()=>{chartData=[{label:'S'},{label:'M'},{label:'L'}];renderTable();tableChange()};
  }
  function update(){
    const out=$('#sizeResult'),go=$('#useSize');
    const result=DrapeSize.recommend({...p,shape:$('#bodyShape').value},role,isCustom()?chartData:null);
    $('#bodyShape').parentElement.hidden=isCustom()||keys.some(k=>p[k]);
    go.disabled=!!result.error;option=null;
    out.classList.toggle('bad',!!result.error&&!result.empty);
    if(result.error){out.textContent=result.error;go.textContent='按所选尺码试穿';return}
    const {range,best,options,reason}=result;
    option=options.find(s=>s.size===pick)||options.find(s=>s.size===best);
    const label=range.length>1?range[0]+' – '+range.at(-1):best;
    out.innerHTML='<div class="rangeTitle"><strong>'+esc(label)+'</strong><span>'+(result.approx?'粗估范围':'匹配范围')+' · 首选 '+esc(best)+'</span></div><div class="shelp">'+esc(reason)+'</div><div class="size-options">'+options.map((s,i)=>`<button data-opt="${i}" aria-pressed="${s===option}"><b>${esc(s.size)}</b> ${DrapeSize.fitNames[s.fit]}</button>`).join('')+'</div>';
    $$('[data-opt]').forEach(b=>b.onclick=()=>{pick=options[+b.dataset.opt].size;update()});
    go.textContent=`按 ${option.size} 码试穿 · ${DrapeSize.fitNames[option.fit]}`;
  }
  $$('[data-measure]').forEach(e=>e.oninput=()=>{p[e.dataset.measure]=e.validity.badInput?'invalid':e.value;pick=null;update()});
  $('#fitStyle').onchange=e=>{p.fit=e.target.value;pick=null;update()};
  $('#bodyShape').onchange=e=>{p.shape=e.target.value;pick=null;update()};
  $('#sizeChart').onchange=e=>{
    if(!isCustom())p.kind=e.target.value;
    if(isCustom()&&!productTables.has(item))chartData=[{label:'S'},{label:'M'},{label:'L'}];
    if(isCustom()||productTables.has(item))productTables.set(item,{active:isCustom(),rows:chartData});
    $('#limits').open=isCustom();pick=null;renderTable();update();
  };
  $('#backSize').onclick=back;
  $('#clearSize').onclick=()=>{for(const k of Object.keys(DrapeSize.names))delete p[k];p.shape='even';p.fit='regular';chosen.sizing=null;beginTrial(trial.mode,trial,chosen,true)};
  $('#skipSize').onclick=()=>proceed(null);
  $('#useSize').onclick=()=>{if(option)proceed({...option})};
  renderTable();update();
}
