// Load the pose detector only when the user asks to measure. No remote URLs.
globalThis.PhotoPose=(()=>{
  let model;
  const url=file=>window.photoFiles?.[file]||'vision/'+file;
  async function load(){
    if(!window.Vision)await new Promise((resolve,reject)=>{
      const tag=document.createElement('script');
      tag.src=url('vision_bundle.js');tag.onload=resolve;tag.onerror=reject;
      document.head.appendChild(tag);
    });
    const config={wasmLoaderPath:url('vision_wasm_internal.js'),wasmBinaryPath:url('vision_wasm_internal.wasm')};
    const result=await fetch(url('pose.task'));
    if(!result.ok)throw Error('缺少本地模型文件');
    const bytes=new Uint8Array(await result.arrayBuffer());
    return Vision.PoseLandmarker.createFromOptions(config,{
      baseOptions:{modelAssetBuffer:bytes,delegate:'CPU'},numPoses:2,
      runningMode:'IMAGE',outputSegmentationMasks:true,minPoseDetectionConfidence:.5
    });
  }
  async function detect(src){
    let net;
    try{net=await (model??=load())}catch(e){model=null;throw e}
    const result=net.detect(src);
    try{
      const masks=result.segmentationMasks||[],mask=masks[0];
      return {poses:result.landmarks,width:mask?.width,height:mask?.height,mask:mask?.getAsFloat32Array().slice()};
    }finally{result.close()}
  }
  return {detect};
})();
