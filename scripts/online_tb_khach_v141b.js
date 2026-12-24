// V1.4B.2: thong bao tren Home, QR, va the rieng tu. Khong dung proof chat
// de xac thuc tai chinh; server kiem tra cookie V13 va dung ma KH/link.
export function khoiTaoThongBao(gio,{mode='home'}={}){
 const root=document.getElementById('ht141b-tb');if(!root||root.dataset.ht142Mounted)return;root.dataset.ht142Mounted='1';
 const el=(t,v='')=>{const x=document.createElement(t);x.textContent=v;return x;},fmt=v=>v==null?'—':Number(v).toLocaleString('vi-VN'),money=v=>fmt(v)+' đ';
 let timer=null,busy=false,closed=false,latest=null,pending=null,inFlight=false,modal=null,answered=null,invoice=null,canonical=null,lastInvoice=0,seq=0;
 const btn=(t,f)=>{const b=el('button',t);b.type='button';b.onclick=f;return b;};
 const row=(label,val)=>{const d=el('div');d.className='ht141b-row';d.append(el('span',label),el('strong',val));return d;};
 const phone=()=>{try{const v=localStorage.getItem('ht_the_nhan_dien_v14');return /^0[0-9]{9}$/.test(v||'')?v:null;}catch{return null;}};
 const floating=btn('🔔 Xác nhận điểm',()=>openRequest(pending));floating.className='ht142-floating';floating.hidden=true;document.body.append(floating);
 const card=()=>'/hoantuyet_the_khach.html?'+(gio?'gio='+encodeURIComponent(gio)+'&':'')+'thongtin=1';
 function closeModal(){if(modal){modal.close();modal.remove();modal=null;}}
 async function api(op,args={}){
  const r=await fetch('/api/online/session',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'the_khach_v13',args:{op,gio:mode==='home'?gio:null,nhan_dien:phone(),rieng_tu:mode==='private',...args}}),signal:typeof AbortSignal.timeout==='function'?AbortSignal.timeout(12000):undefined});
  if(!r.ok)throw Error(String(r.status));return (await r.json()).data;
 }
 function openRequest(p){
  if(!p||p.id===answered||Date.parse(p.het_luc)<=Date.now())return;closeModal();
  const s=el('section');s.className='ht141b-request';
  s.append(el('h3','Xác nhận sử dụng điểm thưởng'),row('Cơ sở mua hàng',p.cs.toUpperCase()),row('Tiền hàng',money(p.tien_hang)),row('Điểm hiện có',fmt(p.diem_hien_co)),row('Điểm sử dụng',fmt(p.diem_dung)),row('Bạn được giảm',money(p.tien_giam)),row('Thanh toán dự kiến',money(p.tien_hang-p.tien_giam)));
  const msg=el('p','Xác nhận này không tự trừ điểm. Hóa đơn được xử lý tại quầy.');
  const respond=async yes=>{if(busy)return;busy=true;yesB.disabled=noB.disabled=true;
   try{await api('tt_phan_hoi_v142b',{id:p.id,dong_y:yes});answered=p.id;pending=null;s.replaceChildren(el('h3',yes?'Đã đồng ý sử dụng điểm':'Đã báo shop không đồng ý'),btn('Đóng',closeModal));draw();}
   catch{msg.textContent='Yêu cầu hết hạn hoặc chưa gửi được. Thử lại hoặc báo nhân viên.';yesB.disabled=noB.disabled=false;}finally{busy=false;}
  };
  const yesB=btn('✓ Đồng ý sử dụng điểm',()=>respond(true)),noB=btn('Không đồng ý',()=>respond(false));yesB.className='ht141b-yes';s.append(msg,yesB,noB,btn('Đóng, xem sau',closeModal));modal=el('dialog');modal.className='ht141b-confirm';modal.dataset.req=p.id;modal.setAttribute('aria-label','Xác nhận sử dụng điểm thưởng');modal.append(s);document.body.append(modal);modal.showModal();
 }
 function syncFloating(){
  if(!pending||pending.id===answered||Date.parse(pending.het_luc)<=Date.now()){floating.hidden=true;return;}
  const dialog=[...document.querySelectorAll('dialog[open]')].filter(x=>x!==modal).at(-1);
  const dest=dialog||document.body;if(floating.parentElement!==dest)dest.append(floating);
  const b=root.getBoundingClientRect();
  floating.hidden=!dialog&&!root.hidden&&b.bottom>0&&b.top<window.innerHeight&&!document.body.classList.contains('ht313-khach-mo-chat');
  floating.textContent='🔔 Xác nhận điểm · '+money(pending.tien_giam);
 }
 function draw(status=''){
  // Move directly below membership card on Home, stay outside main rendering on QR.
  if(mode==='home'){const member=document.querySelector('.ht-ss-member');if(member&&root.previousElementSibling!==member)member.after(root);}
  root.replaceChildren();root.hidden=true;
  if(pending&&pending.id!==answered&&Date.parse(pending.het_luc)>Date.now()){
   const p=pending,b=btn('🔔 Xác nhận điểm · '+money(p.tien_giam)+'  ›',()=>openRequest(p));b.className='ht142-alert';
   root.append(b);root.hidden=false;
  }
  if(invoice){
   const a=mode==='private'?btn('Hóa đơn gần nhất · '+money(invoice.thanhtoan)+' ›',()=>window.dispatchEvent(new Event('ht:the-khach-history'))):el('a','Hóa đơn gần nhất · '+money(invoice.thanhtoan)+' ›');
   if(mode!=='private')a.href=card();a.className='ht142-invoice-link';root.append(a);root.hidden=false;
  }
  if(canonical&&gio&&canonical!==gio&&mode==='home'){const a=el('a','Mở không gian mua sắm chính  ›');a.href='/hoantuyet_gio_tuvan.html?t='+encodeURIComponent(canonical);root.append(a);root.hidden=false;}
  if(status){
   const a=el('a',status);a.href=card();a.className='ht142-verify-link';root.append(a);root.hidden=false;
  }
  syncFloating();
 }
 function clear(){latest=null;pending=null;invoice=null;canonical=null;lastInvoice=0;closeModal();draw();}
 async function tick(){
  clearTimeout(timer);if(closed||inFlight||document.hidden)return;inFlight=true;
  const n=++seq;let interval=8000;
  try{
   if(mode==='qr'&&!phone()){clear();interval=20000;return;}
   if(busy){interval=2000;return;}
   const needInvoice=Date.now()-lastInvoice>45000;
   const d=await api('tt_v142b',{hoa_don:needInvoice});if(closed||document.hidden||n!==seq)return;
   if(needInvoice){invoice=d.hoa_don||null;canonical=d.gio_chinh||null;lastInvoice=Date.now();}
   pending=d.yeu_cau||null;
   if(modal&&(!pending||modal.dataset.req!==pending.id)&&!busy&&modal.dataset.req!==answered)closeModal();
   const key=JSON.stringify([pending,invoice,canonical,answered]);if(key!==latest){draw();latest=key;}else syncFloating();
   interval=pending?4000:8000;
  }catch(e){
    if(closed||document.hidden||n!==seq)return;
    clear();interval=15000;
    if(['401','403'].includes(e.message)){interval=60000;if(mode!=='private')draw('Xác thực chủ thẻ để nhận thông báo điểm ›');}
    else if(mode!=='private')draw('Chưa kết nối thông báo · thử lại ›');
  }finally{inFlight=false;if(!closed&&!document.hidden)timer=setTimeout(tick,interval);}
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden){seq++;clearTimeout(timer);clear();}else void tick();});
 window.addEventListener('pagehide',()=>{closed=true;seq++;clearTimeout(timer);clear();});
 window.addEventListener('pageshow',e=>{if(e.persisted){closed=false;void tick();}});
 window.addEventListener('online',()=>void tick());
 {window.addEventListener('scroll',syncFloating,{passive:true});window.addEventListener('resize',syncFloating);new MutationObserver(()=>syncFloating()).observe(document.body,{subtree:true,attributes:true,attributeFilter:['open','class']});}
 // After recognition or approval on the same page, check immediately.
 window.addEventListener('ht:the-khach-ready',()=>{lastInvoice=0;void tick();});
 void tick();
}
