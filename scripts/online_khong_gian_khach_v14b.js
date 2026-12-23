const uid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,hex=/^[0-9a-f]{64}$/,phone=/^0[0-9]{9}$/;
let task=Promise.resolve();
export async function apiKhongGian(op,args){
 const r=await fetch('/api/online/session',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',cache:'no-store',body:JSON.stringify({action:'khong_gian_khach_v14b',args:{op,...args}}),signal:typeof AbortSignal.timeout==='function'?AbortSignal.timeout(12000):undefined});
 if(!r.ok)throw Error('Chưa kết nối được shop.');return (await r.json()).data;
}
export function khoiTaoNhanThe(gio){
 const moi=new URLSearchParams(location.hash.slice(1)).get('the');
 if(!uid.test(gio||'')||!hex.test(moi||''))return task;
 const note=document.getElementById('ht14b-invite-status');
 const say=t=>{if(note){note.hidden=false;note.textContent=t;}};
 task=(async()=>{
  try{
   const k='ht14b_nonce_'+gio;let nonce=sessionStorage.getItem(k);
   if(!hex.test(nonce||'')){nonce=Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('');sessionStorage.setItem(k,nonce);}
   say('Đang chuẩn bị thẻ khách hàng…');
   const d=await apiKhongGian('claim',{link:gio,moi,thiet_bi:nonce});
   if(!phone.test(d?.makh||'')){say('Link nhận thẻ đã dùng hoặc hết hạn. Bạn vẫn có thể mua sắm; nhờ shop gửi lại link thẻ nếu cần.');return;}
   const old=localStorage.getItem('ht_the_nhan_dien_v14');
   if(old&&old!==d.makh&&!confirm('Thiết bị đang lưu thẻ khác. Bạn muốn chuyển sang thẻ shop vừa gửi?')){say('Đã giữ nguyên thẻ cũ trên thiết bị.');return;}
   localStorage.setItem('ht_the_nhan_dien_v14',d.makh);
   localStorage.setItem('ht_v14b_gio',JSON.stringify({makh:d.makh,gio}));
   history.replaceState(history.state,'',location.pathname+location.search);
   sessionStorage.removeItem(k);
   say('Thẻ khách hàng của bạn đã sẵn sàng.');
  }catch{say('Chưa lưu được thẻ. Bạn có thể tải lại trang hoặc nhờ shop gửi lại link.');}
 })();return task;
}
export const choNhanThe=()=>task;
export function dangKyDemAnh(){if('serviceWorker' in navigator)navigator.serviceWorker.register('/online_anh_sw_v14b.js',{scope:'/hoantuyet_gio_tuvan.html'}).catch(()=>{});}
