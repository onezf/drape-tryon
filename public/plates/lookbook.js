// Each photograph and its four editable layers use the same 440 × 887 frame.
// Use the original portrait for the facial features at every resolution.
globalThis.DrapeLookbook=(()=>{
 const columns=['pleat','jeans','ivory','slacks'];
 // Per photograph: eye midpoint in the strip, scale and tilt in radians.
 const frames={
  blue:[[225,103.7212,0.7061,-0.0262],[660.625,104.0962,0.7015,-0.1012],[1106,103.4712,0.7107,-0.021],[1544.75,103.9712,0.7015,-0.0945]],
  red:[[223.75,104.0962,0.7107,-0.0157],[666.25,104.0962,0.7061,-0.021],[1110,104.0962,0.7061,-0.021],[1553.25,103.9712,0.7061,-0.0157]],
  stripe:[[218.875,103.8462,0.7154,-0.0787],[661.125,101.9712,0.7107,-0.0682],[1104.875,103.2212,0.7107,-0.0577],[1553.5,102.0962,0.7061,-0.0802]],
  polo:[[224.375,103.3462,0.7061,-0.0157],[664.75,105.3462,0.6969,-0.021],[1090.875,103.5962,0.7061,-0.0525],[1552.75,104.8462,0.7061,-0.0157]],
  tweed:[[221.125,103.2212,0.7246,-0.0105],[664.375,103.2212,0.72,-0.0157],[1107.875,103.3462,0.7246,-0.0157],[1551.5,103.0962,0.72,-0.0105]],
  denim:[[218.75,102.9712,0.7061,-0.0682],[666.25,104.2212,0.6969,-0.042],[1108,102.2212,0.7015,-0.0473],[1551.125,105.0962,0.6922,-0.021]]
 };
 const canvas=(width,height)=>Object.assign(document.createElement('canvas'),{width,height});
 function faceFrom(original){
  const face=canvas(100,132),g=face.getContext('2d');
  g.drawImage(original,364,88,100,132,0,0,100,132);
  const mask=canvas(100,132),m=mask.getContext('2d');
  m.filter='blur(3.5px)';
  m.beginPath();
  m.moveTo(18,60);m.bezierCurveTo(19,28,30,21,47,17);
  m.bezierCurveTo(58,14,79,40,87,62);
  m.bezierCurveTo(91,83,69,109,56,113);
  m.bezierCurveTo(40,118,17,84,18,60);
  m.fill();
  g.globalCompositeOperation='destination-in';g.drawImage(mask,0,0);
  return face;
 }
 async function load(original,decode){
  const face=faceFrom(original),photos=new Map();
  await Promise.all(Object.entries(frames).map(async ([key,row])=>{
   const strip=await decode(window.bookFiles?.[key]||'plates/book/'+key+'.webp');
   if(strip.naturalWidth!==1774||strip.naturalHeight!==887)throw Error('造型图尺寸不匹配');
   row.forEach(([cx,cy,s,angle],i)=>{
    const photo=canvas(440,887),g=photo.getContext('2d');
    const x=Math.round((i+.5)*strip.naturalWidth/4-220);
    g.drawImage(strip,x,0,440,887,0,0,440,887);
    g.save();g.translate(cx-x,cy);g.rotate(angle);g.scale(s,s);
    g.imageSmoothingQuality='high';g.drawImage(face,-50,-56);g.restore();
    photos.set(key+'-'+columns[i],photo);
   });
  }));
  return (top,bottom)=>photos.get(top+'-'+bottom);
 }
 function present(canvas,photo,box){
  const g=canvas.getContext('2d');
  g.fillStyle='#f6f4f0';g.fillRect(0,0,canvas.width,canvas.height);
  g.imageSmoothingQuality='high';
  const scale=Math.min(440/photo.width,887/photo.height);
  g.drawImage(photo,(440-photo.width*scale)/2,(887-photo.height*scale)/2,photo.width*scale,photo.height*scale);
  // Use one frame for the whole size run, including the longest hem.
  const {width:w,height:h}=photo;
  g.drawImage(photo,...DrapeFit.frameBox(box||[0,0,w,h],w,h,640/887,1.06),454,0,640,887);
 }
 // A lossless map stores visible layer, undergarment silhouette and hidden
 // fabric in R/G/B. Each column in the WebP holds a matching base portrait,
 // reconstructed backdrop and fabric behind the hands or accessories.
 async function loadPlates(decode){
  const rows=new Map();
  await Promise.all(Object.keys(frames).map(async key=>{
   const [map,under]=await Promise.all(['-map.png','-under.webp'].map(suffix=>
    decode(window.bookFiles?.[key+suffix]||'plates/book/'+key+suffix)));
   if(map.naturalWidth!==1760||map.naturalHeight!==887||
      under.naturalWidth!==1760||under.naturalHeight!==2661)throw Error('造型图层尺寸不匹配');
   rows.set(key,{map,under});
  }));
  return (photo,top,bottom)=>{
   const {width:w,height:h}=photo,x=w*columns.indexOf(bottom);
   const {map,under}=rows.get(top);
   const scratch=canvas(w,h).getContext('2d',{willReadFrequently:true});
   const read=(img,y=0)=>{
    scratch.drawImage(img,x,y,w,h,0,0,w,h);
    return scratch.getImageData(0,0,w,h);
   };
   const original=photo.getContext('2d').getImageData(0,0,w,h);
   const ids=read(map).data,body=read(under),scene=read(under,h),fabric=read(under,2*h);
   const lit=new ImageData(scene.data.slice(),w,h);
   const pixels=[lit,body,new ImageData(w,h),new ImageData(w,h)];
   const masks=[null,null,new Uint8Array(w*h).fill(255),new Uint8Array(w*h).fill(255)];
   const rgb=image=>new Uint32Array(image.data.buffer);
   const color=rgb(original),patch=rgb(fabric),layers=pixels.map(rgb);
   const output=image=>{
    const c=canvas(w,h);c.getContext('2d').putImageData(image,0,0);return c;
   };
   for(let i=0;i<w*h;i++){
    const j=i*4,id=ids[j],extra=ids[j+2];
    if(id!==1)layers[id][i]=color[i];
    if(i<144*w)layers[1][i]=id===1?color[i]:0;
    else body.data[j+3]=ids[j+1];
    if(extra){
     layers[extra][i]=patch[i];
     masks[extra][i]=0;
    }
   }
   pixels[0]=scene;
   const pieces=pixels.map(output),before=canvas(w,h),g=before.getContext('2d');
   g.drawImage(pieces[0],0,0);g.drawImage(pieces[1],0,0);
   // The portrait has the original exposed skin, fingers, bag and contact
   // shadows when dressed. Reveal its same-pose base as items are removed.
   // No part of the visible garment is painted on the person.
   const views=new Map([[0,pieces[1]]]);
   function portrait(upper,lower){
    const key=(upper?1:0)+(lower?2:0);
    if(views.has(key))return views.get(key);
    const fitted=new ImageData(body.data.slice(),w,h),dest=rgb(fitted);
    for(let i=144*w;i<w*h;i++){
     const j=4*i,id=ids[j];
     if(id>=2)continue;
     if(key!==3){
      const y=i/w|0;
      const boundary=Math.abs(i%w-w*.5)>82?411:329;
      if((y<boundary)!==upper)continue;
     }
     dest[i]=id===1?color[i]:0;
    }
    const c=output(fitted);views.set(key,c);return c;
   }
   return {pieces,masks,portrait,before,lit:output(lit)};
  };
 }
 return {load,present,loadPlates};
})();
