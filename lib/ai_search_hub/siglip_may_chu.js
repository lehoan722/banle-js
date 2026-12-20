// Same model, tokenizer, quantization and pooling as V2 V1.3. Runtime CPU (not browser WASM).
export const THONG_TIN_MODEL=Object.freeze({model:'Xenova/siglip-base-patch16-224',thu_vien:'4.3.2',dtype:'q8',device:'cpu',so_chieu:768,chi_muc:'python-fp32-v1'});
let dangNap;
async function nap(){
 if(!dangNap) dangNap=(async()=>{
  const hf=await import('@huggingface/transformers');
  hf.env.allowLocalModels=false; hf.env.useFSCache=true; hf.env.cacheDir='/tmp/hoantuyet-siglip-v10';
  const id=THONG_TIN_MODEL.model;
  const tokenizer=await hf.AutoTokenizer.from_pretrained(id);
  const model=await hf.SiglipTextModel.from_pretrained(id,{dtype:'q8',device:'cpu'});
  return {tokenizer,model};
 })().catch(e=>{dangNap=null;throw e;});
 return dangNap;
}
export async function taoVectorMayChu(t){
 const {tokenizer,model}=await nap();
 const o=await model(tokenizer([t],{padding:'max_length',truncation:true}));
 const v=Array.from(o.pooler_output?.data||[]);
 if(v.length!==768||!v.every(Number.isFinite)||!v.some(x=>x!==0))throw Error('VECTOR_KHONG_HOP_LE');
 return v;
}
// Anh tham khao V18, cung checkpoint SigLIP voi chi muc anh. Khong goi trong luong gui.
let dangNapAnh;
export async function taoVectorAnhMayChu(jpeg){
 if(!dangNapAnh)dangNapAnh=(async()=>{
  const hf=await import('@huggingface/transformers');
  hf.env.allowLocalModels=false;hf.env.useFSCache=true;hf.env.cacheDir='/tmp/hoantuyet-siglip-v10';
  const processor=await hf.AutoProcessor.from_pretrained(THONG_TIN_MODEL.model);
  const model=await hf.SiglipVisionModel.from_pretrained(THONG_TIN_MODEL.model,{dtype:'q8',device:'cpu'});
  return {hf,processor,model};
 })().catch(e=>{dangNapAnh=null;throw e;});
 const {hf,processor,model}=await dangNapAnh;
 const {default:sharp}=await import('sharp');
 const {data,info}=await sharp(Buffer.from(jpeg,'base64'),{limitInputPixels:1280*1280}).resize(960,960,{fit:'inside',withoutEnlargement:true}).removeAlpha().toColourspace('srgb').raw().toBuffer({resolveWithObject:true});
 if(info.channels!==3)throw Error('RGB');
 const out=await model(await processor(new hf.RawImage(new Uint8ClampedArray(data),info.width,info.height,3)));
 const v=Array.from(out.pooler_output?.data||[]),n=Math.hypot(...v);
 if(v.length!==768||!Number.isFinite(n)||!n)throw Error('VECTOR');
 return v.map(x=>x/n);
}
