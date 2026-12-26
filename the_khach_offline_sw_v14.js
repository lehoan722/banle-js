const CACHE='ht-the-nhan-dien-v15c-1';
const SHELL='/hoantuyet_the_khach.html';
const ASSETS=[SHELL,'/scripts/online_the_khach_v13.css?v=14b','/scripts/qrious.min.js','/scripts/online_trung_tam_v141b.css?v=142b','/scripts/online_tb_khach_v141b.js?v=15c','/scripts/online_the_khach_v14.js?v=15c','/scripts/online_khong_gian_khach_v15c.js?v=15c'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('ht-the-nhan-dien-v')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==self.location.origin)return;
 if(r.mode==='navigate'&&u.pathname===SHELL){e.respondWith((async()=>{let timer;const net=fetch(r);try{return await Promise.race([net,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('slow')),1800);})]);}catch{const local=await caches.match(SHELL,{cacheName:CACHE});return local||net;}finally{clearTimeout(timer);}})());return;}
 if(ASSETS.includes(u.pathname+u.search)&&u.pathname!==SHELL)e.respondWith(caches.match(r,{cacheName:CACHE}).then(b=>b||fetch(r)));
});
