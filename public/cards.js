// Capture the outgoing frame before a synchronous outfit change. Keep snapshots
// out of the layer stack so downloads always see the latest committed outfit.
globalThis.DrapeCards=(()=>{
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const control=document.getElementById('cardMotion');
  let dispose,preference=null;
  try{preference=localStorage.getItem('drape.cardMotion')}catch{}
  const enabled=()=>preference===null?!reduced.matches:preference==='on';
  function update(){
    cancel();
    if(!control)return;
    if(control.type==='checkbox')control.checked=enabled();
    else control.setAttribute('aria-pressed',enabled());
    control.title=enabled()?'关闭切卡动效':'开启切卡动效';
  }
  control?.addEventListener('click',()=>{
    preference=enabled()?'off':'on';
    try{localStorage.setItem('drape.cardMotion',preference)}catch{}
    update();
  });
  update();
  function cancel(){dispose?.()}
  function capture(source){
    cancel();
    if(!source||!enabled()||!source.animate)return;
    const width=source.naturalWidth||source.width,height=source.naturalHeight||source.height;
    if(!width||!height)return;
    const canvas=Object.assign(document.createElement('canvas'),{width,height});
    canvas.getContext('2d').drawImage(source,0,0);
    return canvas;
  }
  function play(frame,card,direction=1){
    cancel();
    if(!frame||!card?.offsetWidth||!enabled())return;
    const old=document.createElement('div'),style=getComputedStyle(card);
    old.className='outgoingCard';
    old.setAttribute('aria-hidden','true');
    Object.assign(old.style,{
      position:'absolute',left:card.offsetLeft+'px',top:card.offsetTop+'px',
      width:card.offsetWidth+'px',height:card.offsetHeight+'px',
      borderRadius:style.borderRadius,overflow:'hidden',pointerEvents:'none',
      background:style.backgroundColor==='rgba(0, 0, 0, 0)'?'#f5f2ee':style.background
    });
    Object.assign(frame.style,{display:'block',width:'100%',height:'100%',objectFit:'contain',borderRadius:'0',boxShadow:'none'});
    if(card.querySelector('#after'))frame.className='checker';
    old.append(frame);
    card.after(old);
    const pose=(x,angle,s,dy=0)=>'translate3d('+x*direction+'%,'+dy+'%,0) rotate('+angle*direction+'deg) scale('+s+')';
    const flat=pose(0,0,1),back=pose(0,0,.915,1);
    const shadow='0 12px 28px -9px #3e2b2059';
    const ease='cubic-bezier(.31,0,.24,1)';
    // Change depth once, while the cards are fanned apart. Neither figure
    // fades through the other and the live canvas is never cleared here.
    const timing={duration:540,fill:'both'};
    const leave=old.animate([
      {transform:flat,zIndex:2,opacity:1,boxShadow:style.boxShadow,easing:'cubic-bezier(.34,0,.4,1)'},
      {transform:pose(-29,-5,.958,-.35),zIndex:2,opacity:1,boxShadow:shadow,offset:.42},
      {transform:pose(-29,-5,.958,-.35),zIndex:0,opacity:1,boxShadow:shadow,offset:.421,easing:ease},
      {transform:back,zIndex:0,opacity:1,offset:.89},
      {transform:back,zIndex:0,opacity:0}
    ],timing);
    const enter=card.animate([
      {transform:back,zIndex:1,boxShadow:style.boxShadow,easing:'cubic-bezier(.36,0,.31,1)'},
      {transform:pose(28,4.2,.95,-.5),zIndex:1,boxShadow:shadow,offset:.42,easing:'cubic-bezier(.24,.72,.18,1)'},
      {transform:flat,zIndex:1,boxShadow:style.boxShadow}
    ],timing);
    function clear(){
      if(dispose!==clear)return;
      dispose=null;
      old.remove();enter.cancel();leave.cancel();
    }
    dispose=clear;
    enter.onfinish=clear;
  }
  reduced.addEventListener?.('change',update);
  window.addEventListener('resize',cancel);
  return {capture,play,cancel};
})();
