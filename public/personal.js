// A local capture session is deliberately independent of any Gemini submission.
let cameraSession=null;
function clearCapture(){
  const cam=cameraSession;cameraSession=null;
  if(!cam)return;
  clearInterval(cam.timer);
  cam.stream?.getTracks().forEach(t=>t.stop());
  if(cam.video)cam.video.srcObject=null;
}
function openCapture(receive,back,product=false,front=!product){
  show(product?'拍摄衣服':'拍摄全身照',
    '<div class="camera-box"><video muted autoplay playsinline></video><span class="guides"></span><b id="countdown"></b></div>'+
    '<p id="cameraState">正在请求摄像头权限…</p>'+
    '<div class="inline">'+action('切换镜头','reset','flipCamera','outline')+'<select id="delay" aria-label="拍摄倒计时"><option value="0">立即拍摄</option><option value="3" '+(!product?'selected':'')+'>倒计时 3 秒</option><option value="10">倒计时 10 秒</option></select></div>'+
    action('拍摄','camera','shutter')+'<div class="inline">'+action('从相册选择','upload','altFile','outline')+action('返回',null,'camBack','outline')+'</div>'+aiError);
  const video=$('.camera-box video'),shutter=$('#shutter'),hint=$('#cameraState');
  const cam=cameraSession={video};shutter.disabled=true;
  $('#camBack').onclick=back;
  $('#altFile').onclick=()=>chooseFiles(async ([file])=>{const pic=await fromFile(file);if(cameraSession===cam){clearCapture();receive(pic)}});
  $('#flipCamera').onclick=()=>openCapture(receive,back,product,!front);
  function fallback(){
    if(cam!==cameraSession)return;
    clearCapture();$('.camera-box').hidden=true;shutter.hidden=true;$('#flipCamera').parentNode.hidden=true;
    hint.textContent='未能开启摄像头。可以在浏览器允许相机权限后重试，或选择已经拍好的照片。';
    $('#altFile').onclick=()=>chooseFiles(async([file])=>receive(await fromFile(file)));
    const mobile=el('input');mobile.type='file';mobile.accept='image/jpeg,image/png,image/webp';mobile.setAttribute('capture',front?'user':'environment');
    const btn=el('button','black wide');btn.innerHTML=icon('camera')+'使用设备相机或选取图片';
    btn.onclick=()=>mobile.click();mobile.onchange=async()=>{if(!mobile.files[0]||!btn.isConnected)return;try{receive(await fromFile(mobile.files[0]))}catch(e){errorMsg(readable(e))}};
    hint.after(btn);
  }
  if(!navigator.mediaDevices?.getUserMedia)return fallback();
  navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:front?'user':'environment'},width:{ideal:1920},height:{ideal:1440}}}).then(async stream=>{
    if(cameraSession!==cam){stream.getTracks().forEach(t=>t.stop());return}
    cam.stream=stream;video.srcObject=stream;video.muted=true;
    await video.play();
    if(cam!==cameraSession)return;
    video.classList.toggle('mirror',(stream.getVideoTracks()[0]?.getSettings?.().facingMode|| (front?'user':'environment'))==='user');
    hint.textContent=product?'把单件衣物拍全，尽量铺平，避开杂物和强反光。':'让头顶、双手和鞋子都在框内，双臂与身体略微分开。拍照后相机会关闭。';
    shutter.disabled=false;
    stream.getVideoTracks()[0].onended=fallback;
  }).catch(fallback);
  shutter.onclick=()=>{
    if(!video.videoWidth||!video.videoHeight)return errorMsg('相机还未就绪，请稍等。');
    shutter.disabled=true;$('#flipCamera').disabled=true;
    const take=()=>{
      if(cam!==cameraSession)return;
      const w=video.videoWidth,h=video.videoHeight;
      if(!w||!h)return fallback();
      const scale=Math.min(w/2,h/3);
      const frame=canvas(Math.min(1200,Math.round(scale*2)),Math.min(1800,Math.round(scale*3)));
      frame.getContext('2d').drawImage(video,(w-2*scale)/2,(h-3*scale)/2,scale*2,scale*3,0,0,frame.width,frame.height);
      clearCapture();
      show('确认照片','<div class="preview" id="shot"></div><p>照片目前仅在本页中。确认后还可以更换。</p><div class="inline">'+action('重拍','camera','retake','outline')+action('使用照片','check','keepShot','black')+'</div>');
      $('#shot').append(frame);$('#retake').onclick=()=>openCapture(receive,back,product,front);$('#keepShot').onclick=()=>receive(frame);
    };
    let count=Number($('#delay').value);if(!count)return take();
    $('#countdown').textContent=count;
    cam.timer=setInterval(()=>{if(cam!==cameraSession)return;if(--count<1)take();else $('#countdown').textContent=count},1000);
  };
}
window.addEventListener('pagehide',clearCapture);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&cameraSession){const back=$('#camBack');clearCapture();back?.click()}});
function neutralPortrait(image){
  const img=fitImage(image,'person');
  const c=img.getContext('2d');c.globalCompositeOperation='destination-over';c.fillStyle='#eeeae5';c.fillRect(0,0,W,H);c.globalCompositeOperation='source-over';
  return img;
}
let captureDraft=null;
function tryMe(draft=captureDraft||{}){
  captureDraft=draft;
  const part=(key,label)=>'<section class="source-card"><strong>'+label+'</strong><button id="'+key+'File" class="source-drop" aria-label="选择'+label+'">'+(draft[key]?'':icon('upload')+'选择照片')+'</button><button id="'+key+'Camera" class="outline">'+icon('camera')+'拍摄'+(key==='me'?'本人':'衣服')+'</button></section>';
  show('拍照试衣','<p>先拍照或选图，再按身形选尺码，最后确认试穿。</p><div class="pair">'+part('me','全身照')+part('cloth','衣服照片')+'</div>'+
    '<label class="field">衣服类型<select id="pieceRole"></select></label>'+
    '<div class="pickmode" role="group" aria-label="试穿方式">'+[['whole','自然试穿'],['fit','透明衣层']].map(([mode,title])=>'<button data-try="'+mode+'">'+title+'</button>').join('')+'</div><p id="explainTry"></p>'+aiError+action('下一步，推荐尺码',null,'goTry')+action(draft.me||draft.cloth?'清空照片':'试用示例照片',null,'samplePair',''));
  $('#samplePair').onclick=async event=>{
    if(draft.me||draft.cloth)return tryMe({mode:draft.mode});
    const button=event.currentTarget;
    let img=photographs.get('cover');
    if(measures.kind==='men'){
      button.disabled=true;
      try{img=await decode(window.atlas?.['male-look.png']||'plates/male-look.png')}
      catch{img=null}
      if(!button.isConnected||!dialog.open)return;
      button.disabled=false;
    }
    if(!img)return errorMsg('未载入示例图片。');
    tryMe({me:clampPhoto(img,1600),cloth:clampPhoto(getItem('top2').product||getItem('top2').img,1100),role:'top',mode:draft.mode,sample:true});
  };
  const role=$('#pieceRole');role.innerHTML=['top','bottom','dress','extra'].map(r=>'<option value="'+r+'">'+(r==='dress'?'连衣裙 / 连体装':roleNames[r])+'</option>').join('');
  role.value=draft.role||'top';role.onchange=()=>{if(draft.role!==role.value){delete draft.chart;delete draft.sizing}draft.role=role.value;$('#goTry').textContent=role.value==='extra'?'下一步，确认图片':'下一步，推荐尺码'};role.onchange();
  for(const key of ['me','cloth']){
    const file=$('#'+key+'File'),set=img=>{draft[key]=img;delete draft.sizing;delete draft.sample;if(key==='cloth')delete draft.chart;tryMe(draft)};
    if(draft[key])file.append(clampPhoto(draft[key],490));
    file.onclick=()=>chooseFiles(async([f])=>{const img=await fromFile(f);if(file.isConnected)set(img)});
    file.ondragover=e=>e.preventDefault();
    file.ondrop=async e=>{e.preventDefault();try{set(await fromFile(e.dataTransfer.files[0]))}catch(err){errorMsg(readable(err))}};
    $('#'+key+'Camera').onclick=()=>openCapture(set,()=>tryMe(draft),key==='cloth');
  }
  const select=mode=>{
    draft.mode=mode;$$('[data-try]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.try===mode));
    $('#explainTry').textContent=({whole:'保留背景和人物姿态，生成整张试穿照。',fit:'生成一张可编辑的透明衣物 PNG，叠在本人照片上。原衣服较宽时可能露边。'})[mode]+' 下一步只预览，不会上传。';
  };
  $$('[data-try]').forEach(b=>b.onclick=()=>select(b.dataset.try));select(draft.mode||'whole');
  $('#goTry').onclick=()=>{
    if(!draft.me||!draft.cloth)return errorMsg(!draft.me?'请先拍摄或选择本人的全身照。':'请拍摄或选择一件衣服。');
    if(!bounds(draft.me).count||!bounds(draft.cloth).count)return errorMsg('图片为空，请重新选择。');
    const kind=role.value;
    const human={id:uid(),name:draft.sample?'示例全身照':'我的全身照',mine:true,role:'person',img:neutralPortrait(draft.me)};
    const cloth={id:uid(),name:(draft.sample?'示例':'我的')+roleNames[kind],mine:true,role:kind,img:fitImage(draft.cloth,kind),product:draft.cloth};
    const t=makeTrial(draft.mode,[layer(human),layer(cloth)],draft);
    if(draft.chart)productTables.set(cloth,draft.chart);
    t.target.sizing=draft.sizing;
    beginTrial(draft.mode,t,t.target,true);
  };
}
