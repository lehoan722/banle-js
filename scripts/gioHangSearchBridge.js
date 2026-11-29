import {putTransfer} from './gioHangBridge.js';
const selected=new Set(), $=id=>document.getElementById(id);
const list=$('productList');
if(list){
 const mode=new URLSearchParams(location.search).get('mode')==='tuvan';
 const bar=document.createElement('div');bar.style.cssText='display:flex;gap:6px;flex-wrap:wrap;padding:6px 0;align-items:center';
 const send=document.createElement('button');send.type='button';send.style.cssText='background:#17639c;color:white;border:0;border-radius:7px;padding:9px';
 const clear=document.createElement('button');clear.type='button';clear.textContent='Bỏ chọn giỏ';
 const back=document.createElement('button');back.type='button';back.textContent='Mở Online V2';
 const all=document.createElement('button');all.type='button';all.textContent='Chọn tất cả';
 all.style.cssText='background:#e6eff8;color:#153f6c;border:1px solid #b5c3d1;border-radius:7px;padding:9px';
 bar.append(send,all,clear,back);list.before(bar);
 function draw(){send.textContent=`Đưa vào giỏ (${selected.size})`;send.disabled=!selected.size;for(const b of list.querySelectorAll('[data-ht-cart]')){b.checked=selected.has(b.dataset.htCart);}}
 function enhance(card){if(card.querySelector('[data-ht-cart]'))return;const l=document.createElement('label');l.style.cssText='display:flex;gap:5px;align-items:center;background:#e8f0fa;padding:5px;font-size:12px';const b=document.createElement('input');b.type='checkbox';b.dataset.htCart=card.dataset.card.toUpperCase();b.style.cssText='width:18px;height:18px;flex:none';l.append(b,document.createTextNode('Giỏ tư vấn'));card.append(l);b.checked=selected.has(b.dataset.htCart);}
 for(const c of list.querySelectorAll('[data-card]'))enhance(c);
 new MutationObserver(records=>{for(const r of records)for(const n of r.addedNodes)if(n.nodeType===1){if(n.matches('[data-card]'))enhance(n);else for(const c of n.querySelectorAll('[data-card]'))enhance(c);}}).observe(list,{childList:true});
 list.addEventListener('change',e=>{const b=e.target.closest('[data-ht-cart]');if(!b)return;if(b.checked){if(selected.size>=50){b.checked=false;alert('Tối đa 50 mã.');return;}selected.add(b.dataset.htCart);}else selected.delete(b.dataset.htCart);draw();});
 all.onclick=()=>{
 const codes=[...new Set([...list.querySelectorAll('[data-card]')].filter(c=>c.getClientRects().length&&getComputedStyle(c).visibility!=='hidden').map(c=>String(c.dataset.card||'').trim().toUpperCase()).filter(Boolean))];
 if(!codes.length){alert('Chưa có sản phẩm hiển thị.');return;}
 let from=1,to=Math.min(40,codes.length);
 if(codes.length>40){const value=prompt(`Có ${codes.length} mã đang hiển thị. Nhập khoảng chọn (từ–đến), tối đa 40 mã:`, '1-40');if(value===null)return;const m=value.trim().match(/^(\d+)\s*[-–]\s*(\d+)$/);if(!m){alert('Nhập dạng 1-40.');return;}from=Number(m[1]);to=Number(m[2]);if(from<1||to<from||to>codes.length||to-from+1>40){alert('Khoảng không hợp lệ hoặc quá 40 mã.');return;}}
 if(selected.size&&!confirm('Thay danh sách đã chọn bằng khoảng sản phẩm này?'))return;
 selected.clear();for(const code of codes.slice(from-1,to))selected.add(code);draw();
 };
 send.onclick=()=>{try{putTransfer([...selected]);}catch(e){alert(e.message);}};clear.onclick=()=>{selected.clear();draw();};back.onclick=()=>{if(!selected.size||confirm('Bỏ các mã chưa chuyển?'))location.assign('/hoantuyet_online_v2.html'+(mode?'?return=1':''));};
 window.addEventListener('ht-cart-image-transfer',e=>{try{putTransfer([...selected,...e.detail]);}catch(err){alert(err.message);}});
 if(mode){const style=document.createElement('style');style.textContent='#selectedSection,.pick-sizes,.pick-size-hint{display:none!important}';document.head.append(style);}
 draw();
}
