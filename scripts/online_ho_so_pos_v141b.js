export function moHoSo(api,makh){
 const el=(t,v='')=>{const x=document.createElement(t);x.textContent=v;return x;},btn=(t,f)=>{const b=el('button',t);b.type='button';b.onclick=f;return b;},fmt=v=>v==null?'—':Number(v).toLocaleString('vi-VN'),money=v=>fmt(v)+' đ';
 const d=el('dialog');d.className='customer-dialog';const content=el('div'),close=btn('Đóng',()=>d.close());d.append(content,close);document.body.append(d);d.addEventListener('close',()=>d.remove(),{once:true});d.showModal();
 const row=(k,v)=>{const x=el('p');x.className='ht141b-row';x.append(el('span',k),el('strong',v));return x;};
 let seq=0;
 async function load(page=0,sohd=null){
  const n=++seq;content.replaceChildren(el('p','Đang tải dữ liệu…'));try{const a=await api('ho_so_pos_v141b',{makh,page,sohd});if(n!==seq||!d.isConnected)return;
   if(sohd){const h=a.hoa_don;content.replaceChildren(el('h3','Hóa đơn '+h.sohd),row('Thanh toán',money(h.thanhtoan)),row('Điểm dùng / cộng',fmt(h.diem_tru)+' / '+fmt(h.diem_cong)),row('Điểm sau hóa đơn',fmt(h.diem_sau_hoa_don)));
    for(const p of a.chi_tiet||[])content.append(row(p.masp+' · Size '+(p.size||'—')+' · SL '+fmt(p.soluong),money(p.thanhtien)));content.append(btn('‹ Lịch sử',()=>load(page)));return;}
   const k=a.khach;content.replaceChildren(el('h3',k.tenkh),row('Mã khách',k.makh),row('Điểm hiện có',fmt(k.diem_hientai)),row('Hạng',k.hang_khach||'—'),el('h3','Lịch sử mua hàng'));
   for(const h of a.hoa_don||[]){const b=btn(h.sohd+' · '+String(h.diadiem||'').toUpperCase()+' · '+money(h.thanhtoan),()=>load(page,h.sohd));b.style.width='100%';content.append(b,el('small',new Date(h.created_at).toLocaleString('vi-VN')));}
   if(!a.hoa_don?.length)content.append(el('p','Chưa có hóa đơn đã thanh toán.'));
   if(page)content.append(btn('‹ Trang trước',()=>load(page-1)));
   if(a.hoa_don?.length===20&&page<99)content.append(btn('Trang sau ›',()=>load(page+1)));
  }catch(e){if(n===seq&&d.isConnected)content.replaceChildren(el('p',e.message));}
 }void load();
}
