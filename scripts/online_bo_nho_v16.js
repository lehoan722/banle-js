// Only public product card snapshots, per authorized shopping space/device.
const DB='ht-smartshop-shopping-v16',STORE='gan_day',ACTIVE='ht_ss16_active',MAX=200;
const code=x=>String(x||'').trim().toUpperCase();
export function theAnToan(c){
 const masp=code(c?.masp);if(!masp||masp.length>100)return null;
 const text=(x,n=120)=>String(x??'').slice(0,n);
 const num=x=>x!=null&&Number.isFinite(Number(x))?Number(x):null;
 return {masp,...(c.mau_chia_se_v19a2===true?{mau_chia_se_v19a2:true}:{}),ten:text(c.ten||masp),nhom:text(c.nhom||c.nhom_v17,100),nhom_ten:text(c.nhom_ten),size:text(c.size,8),size_hien_thi:text(c.size_hien_thi,30),gia_bao:num(c.gia_bao),gia_sau_km:num(c.gia_sau_km),giam_pct20:num(c.giam_pct20),tinh_trang:'hoi_shop'};
}
export function gopAnhCuoi(old,cards,limit=MAX){
 const map=new Map();for(const raw of [...old,...cards]){const c=theAnToan(raw);if(c){map.delete(c.masp);map.set(c.masp,c);}}
 return [...map.values()].slice(-Math.max(40,Math.min(MAX,Number(limit)||MAX)));
}
function openDB(){return new Promise((resolve,reject)=>{if(!globalThis.indexedDB)return reject(Error('No IndexedDB'));const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore(STORE);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
async function transact(mode,fn){
 const db=await openDB();try{return await new Promise((resolve,reject)=>{const tx=db.transaction(STORE,mode);let val;const r=fn(tx.objectStore(STORE));if(r)r.onsuccess=()=>{val=r.result;};tx.oncomplete=()=>resolve(val);tx.onabort=tx.onerror=()=>reject(tx.error||Error('IndexedDB'));});}finally{db.close();}
}
export async function maBoNho(token,secret){
 if(!globalThis.crypto?.subtle)return null;
 const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('ss16|'+token+'|'+secret));
 return Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
}
export async function xoaBoNhoKhiDoiV16(){
 try{localStorage.removeItem(ACTIVE);await transact('readwrite',s=>localStorage.getItem(ACTIVE)===null?s.clear():null);}catch{}
}
export function taoBoNhoV16(keyPromise,limitFn=()=>MAX,onSwitch=()=>{}){
 let key=null,mem=[],ready=null,queue=Promise.resolve(),persistent=false,revoked=false;
 const active=()=>{if(revoked||!key)return false;try{return localStorage.getItem(ACTIVE)===key;}catch{return false;}};
 function revoke(){revoked=true;mem=[];onSwitch();}
 globalThis.addEventListener?.('storage',e=>{if(e.key===ACTIVE&&key&&e.newValue!==key)revoke();});
 async function init(){
  if(ready)return ready;
  ready=(async()=>{try{key=await keyPromise;if(!key)return;
   const prev=localStorage.getItem(ACTIVE);localStorage.setItem(ACTIVE,key);
   if(prev!==key)await transact('readwrite',s=>active()?s.clear():null);
   if(!active())return;
   const d=await transact('readonly',s=>s.get('current'));
   if(!active())return;
   if(d?.key===key&&Array.isArray(d.cards))mem=gopAnhCuoi([],d.cards,limitFn());
   persistent=true;
  }catch{persistent=false;}})();return ready;
 }
 function save(cards){
  queue=queue.catch(()=>{}).then(async()=>{await init();if(revoked||persistent&&!active())return;
   mem=gopAnhCuoi(mem,cards,limitFn());
   if(persistent&&active())try{const data={key,cards:mem};await transact('readwrite',s=>active()?s.put(data,'current'):null);}catch{persistent=false;}
  });return queue;
 }
 return {init,save,async read(){await init();await queue;if(revoked||persistent&&!active())return [];return mem.slice(-limitFn());},count:()=>revoked?0:Math.min(mem.length,limitFn()),clear:async()=>{mem=[];if(persistent&&active())await transact('readwrite',s=>active()?s.clear():null).catch(()=>{});revoked=true;}};
}
