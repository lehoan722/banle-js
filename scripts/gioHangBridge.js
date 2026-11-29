// One-tab handoff, no POS selection mutation, no cart writes from search.
export const TRANSFER_KEY='ht_online_v2_transfer';
export const DRAFT_KEY='ht_online_v2_draft';
export function putTransfer(products){
 const list=[...new Set(products.map(x=>String(x.masp||x).trim().toUpperCase()).filter(x=>x&&x.length<=100))];
 if(!list.length||list.length>50)throw new Error('Chọn từ 1 đến 50 mã sản phẩm.');
 sessionStorage.setItem(TRANSFER_KEY,JSON.stringify({codes:list,at:Date.now(),fromConsult:new URLSearchParams(location.search).get('mode')==='tuvan',manv:String(localStorage.getItem('manv')||sessionStorage.getItem('manv')||'')}));
 location.assign('/hoantuyet_online_v2.html?transfer=1');
}
