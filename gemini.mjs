import './public/size.js';
export const sizeHint=globalThis.DrapeSize.prompt;
// Stateless Gemini Interactions API. No credential, input or output is saved.
export const MODEL = 'gemini-nano-banana-3';
const URL = 'https://generativelanguage.googleapis.com/v1beta/interactions';
const ROLES = { top: 'upper-body garment', bottom: 'lower-body garment', extra: 'accessory or garment', dress:'one-piece dress or jumpsuit' };
function fail(status,message){throw Object.assign(new Error(message),{status})}
function png(src){
  if(typeof src!=='string'||!/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]+=*$/.test(src))fail(400,'请使用有效的 PNG 图片。');
  const data=src.split(',')[1], header=Buffer.from(data.slice(0,44),'base64');
  if(header.length<26||header.readUInt32BE(16)>3072||header.readUInt32BE(20)>3072)fail(400,'图片尺寸超出范围。');
  return {type:'image',mime_type:'image/png',data};
}
// Both channels receive the untouched portrait and separate product references.
export function outfitPrompt(garments,studio=false){
  if(!Array.isArray(garments)||!garments.length||garments.length>4||garments.some(g=>!Object.hasOwn(ROLES,g?.role)))fail(400,'请选择一至四件可见单品。');
  const labels=garments.map(({role},i)=>'图'+(i+2)+'是'+({top:'上衣',bottom:'下装',extra:'配饰',dress:'连衣裙或连体装'})[role]).join('，');
  const pose=studio?'让这位成年模特放松站立，重心偏向一侧，另一腿自然微曲，肩线略倾斜，手轻触衣料，保留发型、五官、神态、体型和拍摄背景。':'严格保留图1人物的身份、五官、发型、身材比例、肤色、姿势、手指位置、原场景和取景。不要美颜、瘦身或改变年龄。';
  return '请用 Nano Banana 3 制作一张完整、自然、可信的试穿照片。图1是唯一的人物和环境参考，'+labels+'。后续图片只提供商品款式，忽略其中的背景、衣架和其他人物。让图1的人真实穿上所有指定单品，完整替换对应原衣物，未指定的衣物和鞋履保持不变。'+pose+'根据身体透视重建衣服的空间形态，忠实还原每件的面料、廓形、长短、颜色、图案、扣子和缝线。领口绕过颈部，肩线贴合肩膀，袖口包住手臂，在腋下、肘部和腰间有受力产生的不规则褶皱，考虑裤腰与衣摆的合理遮挡。手指和头发自然压在衣物前方，左右手和肩臂连续连贯。保持真实肩宽和上臂围度，布料在锁骨、肩峰和腰带处有松紧变化，袖口带厚度，内沿形成椭圆。统一环境光和接触阴影，保留皮肤和织物的真实纹理。人物始终完整着装。只输出一张2:3竖幅不透明成片，保持图1的完整人物范围。不要透明背景、拼贴、前后对比图、文字、额外配饰或商品平铺。';
}
export function buildRequest({mode,photo,product,role,garments,studio=false,sizing}){
  const input=[png(photo)];
  const format={type:'image',mime_type:'image/png',aspect_ratio:'2:3',image_size:'1K'};
  if(mode==='whole'){
    const text=outfitPrompt(garments,studio===true);
    for(const g of garments)input.push(png(g.image));
    input.push({type:'text',text});
    format.background='opaque';
  }else if(mode==='split'){
    input.push({type:'text',text:'Decompose this fashion photo into separate full-canvas registered raster layers, back to front, as individual PNGs. Preserve the exact original coordinates, framing, pose, lighting and scale. Do not re-center, crop or combine them into a sheet. Return (1) one clean opaque inpainted background without the person, then (2) the same fully clothed person in simple opaque fitted base clothes including a plain tank top and mid-thigh shorts, with shoes, face, limbs and hair preserved, (3) the original lower garment only, (4) the original upper garment only. Keep both arms, wrists, hands and fingers intact and attached to the same full person layer. Never return an isolated body part or extra occlusion layer. All layers after the background must be isolated on transparent backgrounds. Reconstruct complete garments with continuous edges, including the back collar, cuffs, waistband and hems. Continue the fabric under hands, forearms, hair and other garments. Never punch out a foreground silhouette. Keep the fabric folds at the waist, collar and sleeves, and preserve soft contact shadows on the cloth. Do not generate any nudity, exposed intimate areas or undressed person. Never include other objects in garment layers. No text or contact sheet.'});
  }else if(mode==='fit' && Object.hasOwn(ROLES,role)){
    input.push(png(product));
    input.push({type:'text',text:`Image 1 is the base 2:3 fashion photograph. Image 2 is the product reference for the ${ROLES[role]}. Virtually fit the exact product to the clothed person in image 1. Return ONLY ONE full-canvas transparent RGBA cutout containing the complete worn ${ROLES[role]} from image 2, in its final position at the exact pixel coordinates and scale of image 1. It will be alpha-composited over image 1. Keep the exact colors, logos, prints, buttons, fabrics and silhouette. Match the body, perspective, light, volume, gravity, seams, folds and neck or waist, preserving the entire garment. Reconstruct fabric covered by fingers, hair or other clothing without cutting out those silhouettes. Preserve woven texture, gravity folds and soft contact shadows at the collar, cuffs and waist. All regions outside this garment must have zero alpha including face, hair, skin, hands, other clothes, background and props. Never output the person or a nudity image. No hanging product, no recentering, no crop or montage.`});
    format.background='transparent';
  }else fail(400,'不支持的试衣操作。');
  if(mode!=='split')input.at(-1).text+=sizeHint(sizing);
  return {model:MODEL,store:false,input,generation_config:{thinking_level:'high'},response_format:format};
}
export function readResult(result,mode){
  if(!result || (result.status && result.status!=='completed'))fail(422,'模型未完成生成，原有搭配已保留。请检查输入图片。');
  const blocks=(result.steps || []).filter(s=>s.type==='model_output').flatMap(s=>s.content||[]);
  const images=blocks.filter(b=>b.type==='image'&&!b.thought&&b.data).map(b=>{
    if((b.mime_type && b.mime_type!=='image/png') || typeof b.data!=='string' || !b.data.startsWith('iVBORw0KGgo'))fail(422,'模型未返回 PNG，已保留原搭配。');
    return 'data:image/png;base64,'+b.data;
  });
  if(mode==='whole'&&images.length!==1)fail(422,'需要一张完整的试穿照片，请重新选择图片。');
  if(mode!=='split' ? images.length!==1 : (images.length<2 || images.length>10))fail(422,mode==='fit'?'未收到单独的衣物图层，请换一张清晰的商品图。':'未收到一组可编辑的图层，请换一张背景简单的全身照。');
  return images;
}
export async function generate(body,key,request=fetch,signal){
  const payload=buildRequest(body);
  let response;
  try{
    response=await request(URL,{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key,'Api-Revision':'2026-05-20'},body:JSON.stringify(payload),signal:AbortSignal.any([signal,AbortSignal.timeout(300000)].filter(Boolean))});
  }catch(e){
    if(e.name==='TimeoutError')fail(504,'等待 Google 返回结果超时，请先检查用量再决定是否重试。');
    throw e;
  }
  if(!response.ok)fail(502,({
    400:'Google 未接受请求，请检查密钥、图片和模型权限。',
    401:'Gemini 密钥无效，请重新配置。',403:'密钥无权调用此模型，请检查地区、项目和结算设置。',
    404:'此项目暂未开放 Nano Banana 3。',429:'Gemini 额度或频率达到上限，请稍后再试。'
  })[response.status] || 'Google 暂时不可用，错误码 '+response.status);
  return readResult(await response.json(),body.mode);
}
