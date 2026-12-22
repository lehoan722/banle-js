// Cache ONLY public product image bytes. Never store room data, authorizations, API replies or customer details.
const CACHE='ht-smartshop-public-images-v14a',MAX_ITEMS=160,MAX_BYTES=60*1024*1024,MAX_IMAGE=2*1024*1024,TTL=24*60*60*1000;
const ROOT='https://rddjrmbyftlcvrgzlyby.supabase.co/storage/v1/';
const allowed=url=>typeof url==='string'&&url.startsWith(ROOT)&&/^https:\/\/rddjrmbyftlcvrgzlyby\.supabase\.co\/storage\/v1\/(?:object|render\/image)\/public\/anhsanpham\/[^/?#]+\.JPG(?:\?width=440&height=586&quality=75&resize=contain)?$/i.test(url);
let cp=null,chain=Promise.resolve(),index=null;const pending=new Map(),tickets=new WeakMap();let serial=0;
const getCache=()=>{if(!globalThis.caches)return Promise.resolve(null);if(!cp)cp=caches.open(CACHE).catch(()=>null);return cp;};
async function save(c,url,blob){
 chain=chain.catch(()=>{}).then(async()=>{
  await c.put(url,new Response(blob,{headers:{'Content-Type':blob.type,'X-HT-Time':String(Date.now()),'X-HT-Bytes':String(blob.size)}}));
  if(!index){index=new Map();for(const k of await c.keys()){const r=await c.match(k);index.set(k.url,{k:k.url,n:Number(r?.headers.get('X-HT-Bytes'))||0,t:Number(r?.headers.get('X-HT-Time'))||0});}}
  index.set(url,{k:url,n:blob.size,t:Date.now()});const rows=[...index.values()].sort((a,b)=>a.t-b.t);let bytes=rows.reduce((n,x)=>n+x.n,0),count=rows.length;
  for(const x of rows){if(Date.now()-x.t>TTL||count>MAX_ITEMS||bytes>MAX_BYTES){await c.delete(x.k);index.delete(x.k);bytes-=x.n;count--;}}
 }).catch(()=>{});
 return chain;
}
async function load(url){
 const c=await getCache();if(!c)return null;
 try{const r=await c.match(url);if(r&&Date.now()-Number(r.headers.get('X-HT-Time'))<TTL)return await r.blob();}catch{}
 try{
  const r=await fetch(url,{mode:'cors',credentials:'omit',cache:'default',signal:AbortSignal.timeout(10000)});
  if(!r.ok||!/^image\//i.test(r.headers.get('content-type')||''))return null;
  const declared=Number(r.headers.get('content-length'));if(declared>MAX_IMAGE)return null;
  const blob=await r.blob();if(!blob.size||blob.size>MAX_IMAGE||!/^image\//i.test(blob.type))return null;
  void save(c,url,blob);return blob;
 }catch{return null;}
}
function get(url){let p=pending.get(url);if(!p){p=load(url).finally(()=>pending.delete(url));pending.set(url,p);}return p;}
function assign(im,url,ticket){
 if(tickets.get(im)!==ticket||im.hidden||!im.isConnected)return;
 void get(url).then(blob=>{
  if(tickets.get(im)!==ticket||im.hidden||!im.isConnected)return;
  if(!blob){im.src=url;return;}
  const obj=URL.createObjectURL(blob),clean=()=>URL.revokeObjectURL(obj);
  im.addEventListener('load',clean,{once:true});im.addEventListener('error',clean,{once:true});setTimeout(clean,30000);
  im.src=obj;
 }).catch(()=>{if(tickets.get(im)===ticket&&!im.hidden&&im.isConnected)im.src=url;});
}
const callbacks=new WeakMap();
const observer=typeof IntersectionObserver==='function'?new IntersectionObserver(es=>{for(const e of es)if(e.isIntersecting){observer.unobserve(e.target);const f=callbacks.get(e.target);callbacks.delete(e.target);f?.();}},{rootMargin:'240px'}):null;
export function huyAnhDem(im){tickets.delete(im);callbacks.delete(im);observer?.unobserve(im);im.removeAttribute('src');}
export function taiAnhDem(im,url,full=url,priority=false){
 huyAnhDem(im);im.dataset.ht14Src=url;im.dataset.ht14Full=full;const ticket=++serial;tickets.set(im,ticket);let fallback=false;
 im.onerror=()=>{if(tickets.get(im)!==ticket)return;if(!fallback&&url!==full){fallback=true;if(globalThis.caches&&allowed(full))assign(im,full,ticket);else im.src=full;return;}im.onerror=null;huyAnhDem(im);im.classList.add('ss12-noimage');};
 if(!allowed(url)||!globalThis.caches){im.src=url;return;}
 const run=()=>assign(im,url,ticket);
 if(observer&&!priority){callbacks.set(im,run);observer.observe(im);}else requestAnimationFrame(run);
}
