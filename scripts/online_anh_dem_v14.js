const CACHE='ht-smartshop-public-images-v14a',TTL=7*86400000;
const allowed=u=>/^https:\/\/rddjrmbyftlcvrgzlyby\.supabase\.co\/storage\/v1\/(?:object|render\/image)\/public\/anhsanpham\/[^/?#]+\.JPG(?:\?width=440&height=586&quality=75&resize=contain)?$/i.test(u);
const tickets=new WeakMap(),callbacks=new WeakMap();let serial=0;
const controller=()=>navigator.serviceWorker?.controller?.scriptURL?.endsWith('/online_anh_sw_v14b.js');
const valid=(im,t)=>tickets.get(im)===t&&!im.hidden&&im.isConnected;
function direct(im,url,t){if(!valid(im,t))return;im.removeAttribute('crossorigin');if(controller()&&allowed(url))im.crossOrigin='anonymous';im.src=url;}
async function load(im,url,t){
 if(!valid(im,t))return;
 if(controller()||!allowed(url)||!globalThis.caches){direct(im,url,t);return;}
 // First visit before service worker takes control: only inspect existing bytes, never prefetch a network blob.
 try{const c=await caches.open(CACHE),r=await c.match(url);if(r&&Date.now()-Number(r.headers.get('X-HT-Time'))<TTL){const blob=await r.blob();if(!valid(im,t))return;const obj=URL.createObjectURL(blob),clean=()=>URL.revokeObjectURL(obj);im.addEventListener('load',clean,{once:true});im.addEventListener('error',clean,{once:true});setTimeout(clean,30000);im.src=obj;return;}}catch{}
 direct(im,url,t);
}
const observer=typeof IntersectionObserver==='function'?new IntersectionObserver(es=>{for(const e of es)if(e.isIntersecting){observer.unobserve(e.target);const f=callbacks.get(e.target);callbacks.delete(e.target);f?.();}},{rootMargin:'240px'}):null;
export function huyAnhDem(im){tickets.delete(im);callbacks.delete(im);observer?.unobserve(im);im.removeAttribute('src');im.removeAttribute('crossorigin');}
let waiting;
function choDemAnh(){
 if(controller()||!navigator.serviceWorker)return Promise.resolve();
 if(!waiting)waiting=new Promise(resolve=>{
  const sw=navigator.serviceWorker;
  const done=()=>{clearTimeout(timer);sw.removeEventListener('controllerchange',done);resolve();};
  const timer=setTimeout(done,1600);sw.addEventListener('controllerchange',done,{once:true});
  if(controller())done();
 });
 return waiting;
}
export function taiAnhDem(im,url,full=url,priority=false,waitForWorker=false){
 huyAnhDem(im);im.dataset.ht14Src=url;im.dataset.ht14Full=full;const t=++serial;tickets.set(im,t);let current=url,retried=false;
 im.onerror=()=>{if(!valid(im,t))return;if(im.crossOrigin==='anonymous'){im.removeAttribute('crossorigin');im.src=current;return;}if(!retried&&current!==full){retried=true;current=full;void load(im,full,t);return;}im.onerror=null;huyAnhDem(im);im.classList.add('ss12-noimage');};
 const run=()=>{if(waitForWorker&&!controller())void choDemAnh().then(()=>load(im,current,t));else void load(im,current,t);};
 if(observer&&!priority){callbacks.set(im,run);observer.observe(im);}else{if(priority)im.fetchPriority='high';requestAnimationFrame(run);}
}
