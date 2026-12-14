'use strict';
// At a collar, arm or fingertip, the underlying person may match the photo
// more closely than a filled-in garment. Keep those pixels on the person.
// Restrict edge extension to the nearby original cloth and never sample
// new anatomy into the garment, even when a gap is found.
function preserveOverlap(data,base,ref,cover,W,H,box,extend,upper){
 const [x0,y0,bw,bh]=box,edge=Math.round(Math.max(3,Math.min(13,bh*.009)));
 const ramp=x=>Math.max(0,Math.min(1,x));
 function distance(d,i,k){
  const r=d[i]-ref[k],g=d[i+1]-ref[k+1],b=d[i+2]-ref[k+2];
  return .6*Math.max(Math.abs(r),Math.abs(g),Math.abs(b))+.4*(Math.max(r,g,b)-Math.min(r,g,b));
 }
 const delta=data.slice();
 for(let y=Math.max(1,y0);y<Math.min(H-1,y0+bh);y++){
  const v=(y-y0)/bh;
  for(let x=Math.max(1,x0);x<Math.min(W-1,x0+bw);x++){
   const p=y*W+x,k=p*4;
   if(cover[p]>40||base[k+3]<160)continue;
   const u=(x-x0)/bw;
   const foreground=(upper&&v<.26&&u>.24&&u<.77)||(v>.20&&v<.63&&(u<.29||u>.71));
   if(foreground&&data[k+3]>0){
    const cloth=distance(data,k,k),person=distance(base,k,k);
    const opening=ramp((cloth-25)/25)*ramp((cloth-person-11)/25)*ramp((77-person)/26);
    data[k+3]*=1-opening;
   }
   if(!extend||delta[k+3]>215||!upper||v<.16||v>.46||distance(base,k,k)<43)continue;
   let err=Infinity;
   for(const offset of [-1,1,W,-W]){
    for(let t=2;t<=edge;t+=2){
     const j=k+4*offset*t;
     if(delta[j+3]>235){err=Math.min(err,distance(delta,j,k));break}
    }
   }
   if(err<28){
    const a=ramp((28-err)/15);
    for(let c=0;c<3;c++)data[k+c]+=(ref[k+c]-data[k+c])*a;
    data[k+3]+=(255-data[k+3])*a;
   }
  }
 }
 // Feather only pixels whose coverage changed near a seam. Isolated
 // outliers do not survive as specks on the neck or between the fingers.
 const alpha=new Uint8Array(W*H);
 for(let p=0;p<alpha.length;p++)alpha[p]=data[4*p+3];
 for(let y=Math.max(1,y0);y<Math.min(H-1,y0+bh);y++)for(let x=Math.max(1,x0);x<Math.min(W-1,x0+bw);x++){
  const p=y*W+x,k=4*p;
  if(delta[k+3]===alpha[p]&&delta[k+7]===alpha[p+1]&&delta[k-1]===alpha[p-1]&&delta[k+3+W*4]===alpha[p+W]&&delta[k+3-W*4]===alpha[p-W])continue;
  if(!delta[k+3]&&!alpha[p])continue;
  const v=(4*alpha[p]+2*(alpha[p-1]+alpha[p+1]+alpha[p-W]+alpha[p+W])+alpha[p-W-1]+alpha[p-W+1]+alpha[p+W-1]+alpha[p+W+1])/16;
  data[k+3]=v<20?0:v>235?255:v;
 }
}
