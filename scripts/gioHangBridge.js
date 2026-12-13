// Online V3.1: mo tab moi, khong thay trang Tim nhanh.
export const TRANSFER_KEY='ht_online_v2_transfer';
export const DRAFT_KEY='ht_online_v2_draft';
export const SOURCE_KEY='ht_online_v31_source';
function source(){return {manv:String(sessionStorage.getItem('manv')||localStorage.getItem('manv')||'').trim(),cs:String(sessionStorage.getItem('diadiem')||localStorage.getItem('diadiem')||''),at:Date.now()};}
export function openOnlineTab(products=null){
 const mode=new URLSearchParams(location.search).get('mode')==='tuvan';
 const list=products===null?null:[...new Set(products.map(x=>String(x.masp||x).trim().toUpperCase()).filter(x=>x&&x.length<=100))];
 if(list&&(!list.length||list.length>50))throw new Error('Chọn từ 1 đến 50 mã sản phẩm.');
 const draft=mode?sessionStorage.getItem(DRAFT_KEY):null;
 const info=source();if(draft){const d=JSON.parse(draft);info.manv=d.manv||'';info.cs=d.sessionCs||'';}
 const target=window.open('about:blank','_blank');
 if(!target)throw new Error('Trình duyệt đang chặn mở tab mới. Hãy cho phép popup rồi thử lại.');
 try{
  const storage=target.sessionStorage;
  storage.clear();storage.setItem(SOURCE_KEY,JSON.stringify(info));
  if(draft)storage.setItem(DRAFT_KEY,draft);
  if(list)storage.setItem(TRANSFER_KEY,JSON.stringify({codes:list,at:info.at,fromConsult:!!draft,manv:info.manv}));
  target.opener=null;
  target.location.replace('/hoantuyet_online_v2.html'+(list?'?transfer=1':draft?'?return=1':''));
  if(draft)sessionStorage.removeItem(DRAFT_KEY);
 }catch(e){target.close();throw new Error('Không chuyển được giỏ sang tab mới: '+e.message);}
}
export function putTransfer(products){return openOnlineTab(products);}
