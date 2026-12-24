// No personal data cached. Verified room/device required on every request.
export function khoiTaoThongBao(gio){
 const root=document.getElementById('ht141b-tb');if(!root||!gio)return;
 const el=(t,v='')=>{const x=document.createElement(t);x.textContent=v;return x;},fmt=v=>v==null?'—':Number(v).toLocaleString('vi-VN'),money=v=>fmt(v)+' đ';
 let timer=null,busy=false,closed=false,latest=null,pending=null,inFlight=false,modal=null,answered=null;
 function closeModal(){if(modal){modal.close();modal.remove();modal=null;}}
 const btn=(t,f)=>{const b=el('button',t);b.type='button';b.onclick=f;return b;};
 const row=(label,val)=>{const d=el('div');d.className='ht141b-row';d.append(el('span',label),el('strong',val));return d;};
 function hasCard(){try{return /^0[0-9]{9}$/.test(localStorage.getItem('ht_the_nhan_dien_v14')||'');}catch{return false;}}
 function proof(){try{return localStorage.getItem('ht211_guest_'+gio);}catch{return null;}}
 async function api(op,args={}){
  const r=await fetch('/api/online/session',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'the_khach_v13',args:{op,gio,secret:proof(),...args}}),signal:typeof AbortSignal.timeout==='function'?AbortSignal.timeout(12000):undefined});
  if(!r.ok)throw Error(String(r.status));return (await r.json()).data;
 }
 function draw(d){
  const p=d.yeu_cau,h=d.hoa_don;root.replaceChildren();root.hidden=!h;
  if(!p||p.id===answered)closeModal();
  if(p&&p.id!==answered&&(!modal||modal.dataset.req!==p.id)){closeModal();const s=el('section');s.className='ht141b-request';s.append(el('h3','Xác nhận sử dụng điểm thưởng'),row('Cơ sở',p.cs.toUpperCase()),row('Tiền hàng dự kiến',money(p.tien_hang)),row('Điểm hiện có',fmt(p.diem_hien_co)),row('Điểm sử dụng',fmt(p.diem_dung)),row('Bạn được giảm',money(p.tien_giam)),row('Thanh toán dự kiến',money(p.tien_hang-p.tien_giam)));
   const msg=el('p','Xác nhận này không tự trừ điểm; hóa đơn được xử lý tại quầy.');
   const respond=async yes=>{if(busy)return;busy=true;yesB.disabled=noB.disabled=true;try{await api('tt_phan_hoi_v141b',{id:p.id,dong_y:yes});answered=p.id;s.replaceChildren(el('p',yes?'Đã gửi đồng ý cho shop.':'Đã báo shop không đồng ý.'),btn('Đóng',closeModal));pending=null;}catch{msg.textContent='Yêu cầu hết hạn hoặc chưa gửi được. Thử lại hoặc báo nhân viên.';yesB.disabled=noB.disabled=false;}finally{busy=false;}};
   const yesB=btn('✓ Đồng ý sử dụng điểm',()=>respond(true)),noB=btn('Không đồng ý',()=>respond(false));yesB.className='ht141b-yes';s.append(msg,yesB,noB);modal=el('dialog');modal.className='ht141b-confirm';modal.dataset.req=p.id;modal.setAttribute('aria-label','Xác nhận sử dụng điểm thưởng');modal.append(s);modal.addEventListener('cancel',e=>e.preventDefault());document.body.append(modal);modal.showModal();
  }
  if(h){const s=el('section');s.className='ht141b-invoice';s.append(el('h3','Hóa đơn gần nhất'),row('Mã hóa đơn',h.sohd),row('Cơ sở',String(h.diadiem||'').toUpperCase()),row('Đã thanh toán',money(h.thanhtoan)),row('Điểm đã dùng',fmt(h.diem_tru)),row('Điểm được cộng',fmt(h.diem_cong)),row('Điểm sau hóa đơn',fmt(h.diem_sau_hoa_don)),row('Điểm hiện có',fmt(d.diem_hientai)));
   const a=el('a','Mở lịch sử / chi tiết hóa đơn');a.href='/hoantuyet_the_khach.html?gio='+encodeURIComponent(gio)+'&thongtin=1';s.append(a);root.append(s);}
 }
 function clear(){root.replaceChildren();root.hidden=true;latest=null;pending=null;closeModal();}
 async function tick(){
  clearTimeout(timer);if(closed||inFlight)return;inFlight=true;
  let interval=15000;
  try{
  if(!document.hidden&&!busy&&proof()&&hasCard()){try{const d=await api('tt_v141b');if(closed||document.hidden)return;const key=JSON.stringify(d);if(key!==latest){draw(d);latest=key;}pending=d.yeu_cau;interval=pending?5000:15000;}catch(e){clear();interval=60000;if(['401','403'].includes(e.message)&&hasCard()){root.hidden=false;const a=el('a','Xác nhận thiết bị để xem điểm và nhận thông báo tại quầy');a.href='/hoantuyet_the_khach.html?gio='+encodeURIComponent(gio)+'&thongtin=1';root.append(a);}}}
  else if(!proof()||!hasCard()){clear();interval=60000;}
  }finally{inFlight=false;if(!closed&&!document.hidden)timer=setTimeout(tick,interval);}
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden){clearTimeout(timer);clear();}else void tick();});
 window.addEventListener('pagehide',()=>{closed=true;clearTimeout(timer);clear();});
 window.addEventListener('pageshow',e=>{if(e.persisted){closed=false;void tick();}});
 void tick();
}
