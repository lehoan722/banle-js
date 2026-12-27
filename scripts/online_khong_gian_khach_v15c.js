import {xoaBoNhoKhiDoiV16} from './online_bo_nho_v16.js?v=16';
const hex=/^[a-f0-9]{64}$/,phone=/^0[0-9]{9}$/;
export async function api15c(action,args){
 const r=await fetch('/api/online/session',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',cache:'no-store',body:JSON.stringify({action,args}),signal:typeof AbortSignal.timeout==='function'?AbortSignal.timeout(15000):undefined});
 const j=await r.json().catch(()=>({}));if(!r.ok)throw Error(j.error||'Chưa kết nối được shop.');return j.data;
}
export function clearSpace15c(token){
 try{
  const s=JSON.parse(localStorage.getItem('ht_v14b_gio')||'null');
  if(s?.gio===token){localStorage.removeItem('ht_v14b_gio');localStorage.removeItem('ht_the_nhan_dien_v14');void xoaBoNhoKhiDoiV16();}
  // Public image bytes are deliberately retained; no private list is cached.
 }catch{}
}
export async function open15c(token,{preview=false}={}){
 if(preview)return {status:'preview',album:await api15c('khong_gian_preview_v15c',{link:token})};
 const moi=new URLSearchParams(location.hash.slice(1)).get('the');
 let secret=null;try{secret=localStorage.getItem('ht211_guest_'+token);}catch{}
 const args={link:token,op:hex.test(moi||'')?'claim':'access',...(hex.test(moi||'')?{moi}:{}),...(hex.test(secret||'')?{secret}:{})};
 let d=await api15c('khong_gian_khach_v15c',args);
 if(d.status==='switch_confirm'){
  if(!confirm('Thiết bị đang sử dụng không gian khác. Chuyển sang không gian này sẽ ngắt quyền tài khoản cũ. Bạn có đồng ý?'))return {status:'cancel'};
  d=await api15c('khong_gian_khach_v15c',{...args,doi:true});
 }
 if(d.status==='ok'&&phone.test(d.makh||'')){
  try{const old=JSON.parse(localStorage.getItem('ht_v14b_gio')||'null');if(old?.gio&&old.gio!==token)await xoaBoNhoKhiDoiV16();localStorage.setItem('ht_the_nhan_dien_v14',d.makh);localStorage.setItem('ht_v14b_gio',JSON.stringify({makh:d.makh,gio:token,cs:d.cs||''}));}catch{}
  if(args.moi)history.replaceState(history.state,'',location.pathname+location.search);
  // Shared settings only; never put profile, orders, points, phone or album in cache.
 }else if(d.status!=='legacy'&&d.status!=='cancel')clearSpace15c(token);
 return d;
}
export const explain15c=s=>({need_invite:'Không gian chưa được nhận. Nhờ shop gửi lại lời mời hoặc quét QR tại quầy.',need_transfer:'Không gian đã đăng ký trên một thiết bị. Nhờ shop xác nhận chuyển máy.',cancel:'Đã giữ nguyên không gian cũ. Quay lại link của bạn.',disabled:'Shop đang tạm dừng nhận thẻ.',invalid:'Không gian không còn hiệu lực. Liên hệ shop.'})[s]||'Chưa mở được không gian. Vui lòng thử lại.';
