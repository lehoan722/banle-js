// Cung model va tokenizer da nghiem thu V3/C2. Chi nap khi tim mo ta.
let promise;
async function nap(){
 if(!promise)promise=(async()=>{const hf=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1');hf.env.allowLocalModels=false;hf.env.useBrowserCache=true;const id='Xenova/siglip-base-patch16-224';const tokenizer=await hf.AutoTokenizer.from_pretrained(id);const model=await hf.SiglipTextModel.from_pretrained(id,{dtype:'q8',device:'wasm'});return {tokenizer,model};})().catch(e=>{promise=null;throw e});
 return promise;
}
export async function taoVector(t){const {tokenizer,model}=await nap();const o=await model(tokenizer([t],{padding:'max_length',truncation:true}));return Array.from(o.pooler_output.data);}
