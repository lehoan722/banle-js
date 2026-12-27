// Only public product image GET requests. No API, no customer data.
const CACHE='ht-smartshop-public-images-v14a',TTL=7*86400000,MAX_IMAGE=3*1024*1024,MAX_BYTES=100*1024*1024,MAX_ITEMS=200;
const allowed=u=>/^https:\/\/rddjrmbyftlcvrgzlyby\.supabase\.co\/storage\/v1\/(?:object|render\/image)\/public\/anhsanpham\/[^/?#]+\.JPG(?:\?width=440&height=586&quality=75&resize=contain)?$/i.test(u);
let chain=Promise.resolve(),index;
const productKey=u=>new URL(u).pathname.split('/').pop().toUpperCase();
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
function save(c,url,r){
 return (async()=>{const len=Number(r.headers.get('content-length'));if(len>MAX_IMAGE)return;
 const type=r.headers.get('content-type')||'';if(!/^image\//i.test(type))return;
 // Read only the bounded cache copy. The display response is returned separately.
 const reader=r.body?.getReader();if(!reader)return;let n=0;const chunks=[];
 try{while(true){const x=await reader.read();if(x.done)break;n+=x.value.byteLength;if(n>MAX_IMAGE){void reader.cancel();return;}chunks.push(x.value);}}catch{return;}
 if(!n)return;const b=new Blob(chunks,{type});
 chain=chain.catch(()=>{}).then(async()=>{
  await c.put(url,new Response(b,{headers:{'Content-Type':type,'X-HT-Time':String(Date.now()),'X-HT-Bytes':String(n)}}));
  if(!index){index=new Map();for(const k of await c.keys()){const v=await c.match(k);index.set(k.url,{t:Number(v?.headers.get('X-HT-Time'))||0,n:Number(v?.headers.get('X-HT-Bytes'))||0});}}
  index.set(url,{t:Date.now(),n});let bytes=[...index.values()].reduce((s,x)=>s+x.n,0);
  const counts=new Map();for(const k of index.keys()){const p=productKey(k);counts.set(p,(counts.get(p)||0)+1);}
  for(const [k,x] of [...index].sort((a,b)=>a[1].t-b[1].t)){if(Date.now()-x.t>TTL||bytes>MAX_BYTES||counts.size>MAX_ITEMS){await c.delete(k);index.delete(k);bytes-=x.n;const p=productKey(k),n=(counts.get(p)||1)-1;if(n===0)counts.delete(p);else counts.set(p,n);}}
 });await chain;
 })().catch(()=>{});
}
async function serve(r){
 let c;try{c=await caches.open(CACHE);const hit=await c.match(r.url);if(hit&&Date.now()-Number(hit.headers.get('X-HT-Time'))<TTL)return {response:hit};}catch{}
 const response=await fetch(r);return {response,writing:c&&response.ok?save(c,r.url,response.clone()):null};
}
self.addEventListener('fetch',e=>{
 const r=e.request;if(r.method!=='GET'||r.destination!=='image'||r.mode!=='cors'||!allowed(r.url))return;
 const p=serve(r);e.respondWith(p.then(x=>x.response));e.waitUntil(p.then(x=>x.writing).catch(()=>{}));
});
