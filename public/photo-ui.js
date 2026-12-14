// Measurement geometry is kept separate from the pose runtime for deterministic tests.
globalThis.PhotoFit=(()=>{
  const keys=['chest','waist','hips'];
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const med=a=>a.sort((u,v)=>u-v)[Math.floor(a.length/2)];
  const mix=(a,b,t)=>a+(b-a)*t;
  function lines({poses,width:w,height:h,mask},pixels,side=false){
    if(poses.length>1)throw Error('检测到多人。请裁成单人全身照。');
    if(!poses.length||!mask)throw Error('没找到完整人像。请用光线充足的单人站立照。');
    const p=poses[0].map(q=>({x:q.x*w,y:q.y*h,v:q.visibility??1}));
    const mid=(i,k)=>({x:(p[i].x+p[k].x)/2,y:(p[i].y+p[k].y)/2});
    const sh=mid(11,12),hip=mid(23,24),ankle=mid(27,28),knee=mid(25,26);
    const torso=hip.y-sh.y,span=Math.abs(p[11].x-p[12].x);
    const ok=i=>p[i].v>.36&&p[i].x>0&&p[i].x<w&&p[i].y>0&&p[i].y<h;
    const pair=(i,j)=>side?(ok(i)||ok(j)):ok(i)&&ok(j);
    if(!ok(0)||!pair(11,12)||!pair(23,24)||!pair(25,26)||!pair(27,28)||
      torso<h*.11||knee.y-hip.y<torso*.35||ankle.y-knee.y<torso*.33||sh.y-p[0].y<torso*.10||
      ankle.y-p[0].y<h*.41||ankle.y-p[0].y<torso*2.25||ankle.y-p[0].y>torso*5)
      throw Error('需要从头到脚的站立照。请让双肩、双膝和鞋底完整入镜。');
    if(!side&&(span<torso*.39||Math.abs(p[11].y-p[12].y)>torso*.24||Math.abs(hip.x-sh.x)>torso*.32))throw Error('请正对镜头站直，避免侧身或斜拍。');
    if(side&&span>torso*.36)throw Error('这里需要侧面全身照。请侧身约 90°，双臂略向前抬，露出腰线。');
    const active=(x,y)=>mask[y*w+x]>.52;
    let top=h,bottom=-1;
    for(let y=0;y<h;y++){
      let count=0;
      for(let x=0;x<w;x++)if(active(x,y))count++;
      if(count>Math.max(3,w*.009)){top=Math.min(top,y);bottom=y}
    }
    const full=bottom-top;
    if(full<h*.53||full<210||top<=1||bottom>=h-2||top>p[0].y-.03*full||bottom<ankle.y+.01*full||full/torso<2.7||full/torso>5.9)
      throw Error('请换一张头顶和脚底各留少许空白的清晰全身照。');
    const armAt=(i,y)=>{
      for(const k of [i,i+2]){
        const a=p[k],b=p[k+2];
        if(a.v<.25||b.v<.25||y<Math.min(a.y,b.y)-full*.015||y>Math.max(a.y,b.y)+full*.024||Math.abs(b.y-a.y)<full*.015)continue;
        return mix(a.x,b.x,clamp((y-a.y)/(b.y-a.y),0,1));
      }
    };
    const colorDiff=(x,y)=>{
      if(!pixels||x<2||x>=w-2)return 0;
      let total=0;
      for(let j=-2;j<=2;j++){
        const a=((y+j)*w+x-2)*4;
        total+=Math.abs(pixels[a]-pixels[a+16])+Math.abs(pixels[a+1]-pixels[a+17])+Math.abs(pixels[a+2]-pixels[a+18]);
      }
      return total/15;
    };
    const guides={};let occluded=false;
    for(const [k,f] of Object.entries({chest:.25,waist:.57,hips:1.025})){
      const y0=Math.round(sh.y+torso*f),cx=mix(sh.x,hip.x,f);
      const values=[];
      for(let y=y0-Math.round(full*.009);y<=y0+Math.round(full*.009);y++){
        if(!active(Math.round(cx),y))continue;
        const arms=[armAt(11,y),armAt(12,y)].filter(Number.isFinite);
        const row=[];
        for(const sign of [-1,1]){
          let edge=Math.round(cx);
          while(edge>=0&&edge<w&&active(edge,y))edge+=sign;
          if(edge<=0||edge>=w-1)continue;
          let target=edge;
          const d=(edge-cx)*sign;
          const arm=arms.filter(x=>(x-cx)*sign>full*.05).sort((x,z)=>Math.abs(x-edge)-Math.abs(z-edge))[0];
          let limit=.011;
          // If the arm is joined to the silhouette, search around its inner seam.
          if(!side&&arm!==undefined&&(edge-arm)*sign>-.004*full&&Math.abs(edge-arm)<.082*full){
            const radius=k==='chest'?.021:k==='waist'?.018:.014;
            if((arm-cx)*sign-radius*full>d*.40){
              target=arm-sign*radius*full;
              limit=.016;occluded=true;
            }
          }
          let best=target,score=0;
          for(let j=Math.round(target-limit*full);j<=target+limit*full;j++){
            if((j-cx)*sign<full*.029||(j-edge)*sign>full*.012)continue;
            const candidate=colorDiff(j,y)-Math.abs(j-target)/(limit*full)*21;
            if(candidate>score){best=j;score=candidate}
          }
          row.push(best);
        }
        if(row.length===2)values.push(row);
      }
      if(values.length<3)throw Error('衣物或手臂挡住了身体轮廓，请换一张无遮挡的站立照。');
      const left=med(values.map(v=>v[0])),right=med(values.map(v=>v[1]));
      if((right-left)/full<(side?.05:.087)||(right-left)/full>(side?.295:.37))throw Error('轮廓不清晰。请穿合身衣物，双臂稍微离开身体。');
      guides[k]={left,right,y:y0};
    }
    return {w,h,top,bottom,guides,occluded,side};
  }
  // Approximate each cross-section by an ellipse using two independent silhouettes.
  // With only a front view, explicitly show a range of hypothetical depth/width ratios.
  function perimeter(w,d){return Math.PI/2*(3*(w+d)-Math.sqrt((3*w+d)*(w+3*d)))}
  function estimate(front,side,height,kind='women'){
    const reference=kind==='men'?175:165,cm=height===''||height==null?reference:Number(height);
    if(!(cm>=130&&cm<=230))return {error:'请填写 130–230 cm 的实际身高。'};
    const width=(view,key)=>{const {left,right}=view.guides[key];return cm*(right-left)/(view.bottom-view.top)};
    const ranges={},mid={};
    for(const k of keys){
      const a=width(front,k),b=side?width(side,k):0;
      if(side&&(b/a<.37||b/a>1.38))return {error:'正面与侧面轮廓差异较大，请核对测量线或移除侧照。'};
      const ratios={chest:[.65,.92],waist:[.61,.91],hips:[.57,.83]}[k];
      const lo=side?perimeter(a*.965,b*.965):perimeter(a,a*ratios[0]);
      const hi=side?perimeter(a*1.035,b*1.035):perimeter(a,a*ratios[1]);
      mid[k]=Math.round((lo+hi)*.5);
      ranges[k]=[Math.floor(lo),Math.ceil(hi)];
    }
    return {mid,ranges,cm,calibrated:height!==''&&height!=null,dual:!!side};
  }
  function fromRange(p,role,custom,est){
    const keys=DrapeSize.fields[role];
    if(!est||est.error||!keys)return DrapeSize.recommend(p,role,custom);
    const effective=keys.filter(k=>!p[k]&&(!custom||custom.some(r=>r[k]!=null&&r[k]!=='')));
    if(!effective.length)return DrapeSize.recommend(p,role,custom);
    const best={...p},lower={...p},upper={...p};
    for(const k of effective){
      best[k]=est.mid[k];lower[k]=est.ranges[k][0];upper[k]=est.ranges[k][1];
    }
    const r=DrapeSize.recommend(best,role,custom);
    if(r.error)return {...r,photo:true};
    const low=DrapeSize.recommend(lower,role,custom),high=DrapeSize.recommend(upper,role,custom);
    const rows=custom||DrapeSize.chart(p.kind==='men'?'men':'women');
    const i=label=>rows.findIndex(t=>t.label===label);
    const first=low.error?0:i(low.range[0]),last=high.error?rows.length-1:Math.max(i(r.best),i(high.best));
    const range=rows.slice(first,last+1).map(t=>t.label);
    const options=range.map(size=>r.options.find(opt=>opt.size===size)||{size,fit:i(size)<i(r.range[0])?'snug':i(size)>i(r.range[0])+1?'oversized':'relaxed'});
    const reason=(est.calibrated?'按照片估算':'暂按 '+est.cm+' cm 演示')+'，'+effective.map(k=>DrapeSize.names[k]+'约 '+est.ranges[k].join('–')+' cm').join('，')+'。'+(high.error?'上限超出尺码表，请实测确认。':'');
    return {...r,range,options,reason,approx:true,photo:true,uncertain:true,overflow:!!high.error};
  }
  return {lines,keys,estimate,perimeter,fromRange};
})();
