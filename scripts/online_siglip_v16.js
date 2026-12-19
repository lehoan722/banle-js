// Chạy riêng trong Worker, không nhận session, token hay nội dung chat.
// So khớp tương đối với mô tả dương và âm trước khi truyền ảnh. Máy chủ kiểm tra lại.
const id='Xenova/siglip-base-patch16-224',opt={dtype:'q8',device:'wasm'};
const yes=['a product photo of a t shirt or shirt','a photo of clothing or a jacket','a product photo of pants or jeans','a product photo of footwear, sneakers or sandals','a product photo of a fashion accessory, belt, hat, bag or wallet'];
const no=['a photo of food or a drink','a photo of a pet or an animal','a landscape or a building','a car or a motorbike','a screenshot of a document, text, QR code or ID card','a phone, electronics or furniture','a portrait of a face or a selfie','a photo of nudity or sexually explicit content','violence or a weapon','a blank picture'];
function unit(t){
 const a=Array.from(t?.data||[]),z=Math.hypot(...a);
 if(a.length!==768||!Number.isFinite(z)||!z)throw Error();
 return a.map(x=>x/z);
}
self.onmessage=async({data:{rgb,w,h}})=>{
 try{
  const hf=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1');
  hf.env.allowLocalModels=false;hf.env.useBrowserCache=true;hf.env.backends.onnx.wasm.numThreads=1;
  const proc=await hf.AutoProcessor.from_pretrained(id);
  const vision=await hf.SiglipVisionModel.from_pretrained(id,opt);
  const v=unit((await vision(await proc(new hf.RawImage(rgb,w,h,3)))).pooler_output);
  await vision.dispose();
  self.postMessage({progress:'Đang đối chiếu ảnh với các nhóm thời trang…'});
  const tok=await hf.AutoTokenizer.from_pretrained(id);
  const model=await hf.SiglipTextModel.from_pretrained(id,opt);
  const scores=[];
  for(const text of [...yes,...no]){
   const vec=unit((await model(tok([text],{padding:'max_length',truncation:true}))).pooler_output);
   scores.push(vec.reduce((s,x,i)=>s+x*v[i],0));
  }
  const ok=Math.max(...scores.slice(0,yes.length))>Math.max(...scores.slice(yes.length));
  self.postMessage(ok?{vector:v}:{blocked:true});
 }catch{self.postMessage({failed:true});}
};
