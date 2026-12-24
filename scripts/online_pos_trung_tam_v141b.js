const match=location.pathname.match(/\/(bannv|banlemt)(cs[12])\.html$/i);
if(match)mount(match[1],match[2]);
function mount(kind,cs){
 const $=id=>document.getElementById(id),el=(tag,text='')=>{const x=document.createElement(tag);x.textContent=text;return x;};
 const kh=$('makh');if(!kh)return;
 const staff=kind==='bannv',fmt=n=>Number(n).toLocaleString('vi-VN')+' đ';
 const btn=el('button',staff?'Thẻ KH / không gian':'Xác nhận điểm');btn.type='button';btn.className='ht-pos141b';
 (staff?$('khBox'):$('tien_doi_diem')?.closest('label')||$('khBox')).after(btn);
 const note=el('span');note.className='ht-pos141b-note';note.setAttribute('role','status');note.hidden=true;document.body.append(note);
 let toastTimer;const labels={idle:'Xác nhận điểm',waiting:'Chờ xác nhận',yes:'✓ Đã đồng ý',no:'✕ Không đồng ý',expired:'Chưa phản hồi',changed:'Xác nhận lại',error:'Gửi lại xác nhận'};
 const say=(t,state='idle')=>{note.textContent=t;note.hidden=!t;clearTimeout(toastTimer);if(t)toastTimer=setTimeout(()=>note.hidden=true,5500);if(!staff){btn.dataset.state=state;btn.textContent=labels[state]||labels.idle;btn.title=t||'Gửi yêu cầu xác nhận điểm';}else btn.title=t||'Tạo/mở không gian khách';};
 const num=id=>Number(String($(id)?.value||'').replace(/[^\d-]/g,''))||0;
 const snap=()=>({makh:kh.value.trim(),sohd:$('sohd')?.value?.trim()||'',diem:Number($('diem_tru')?.value||0),tien_hang:num('phaithanhtoan')+num('tien_doi_diem')});
 const same=(a,b)=>a.makh===b.makh&&a.sohd===b.sohd&&a.diem===b.diem&&a.tien_hang===b.tien_hang;
 let req=null,timer=null,busy=false,resultSnap=null,polling=false,config=null,observed=null,stableAt=0,attempted=null;
 const phien=crypto.randomUUID();
 const ready=s=>/^0[0-9]{9}$/.test(s.makh)&&s.sohd&&Number.isSafeInteger(s.diem)&&s.diem>0&&num('tien_doi_diem')===s.diem*1000&&s.tien_hang>=s.diem*1000;
 const isNew=()=>['moi','mới','new'].includes(String($('hd_state')?.value||'').toLowerCase().trim());
 async function api(op,args={}){
  const h={'Content-Type':'application/json'};
  // Existing Warehouse SSO cookie is primary. Supabase admin bearer only when available.
  try{const {data}=await window.supabase?.auth?.getSession()||{};if(data?.session?.access_token)h.Authorization='Bearer '+data.session.access_token;}catch{}
  const r=await fetch('/api/online/session',{method:'POST',headers:h,credentials:'same-origin',cache:'no-store',body:JSON.stringify({action:'pos_trung_tam_v141b',args:{op,cs,...args}}),signal:typeof AbortSignal.timeout==='function'?AbortSignal.timeout(15000):undefined});
  const j=await r.json();if(!r.ok)throw Error(j.error||'Chưa kết nối được shop.');return j.data;
 }
 function stop(){clearTimeout(timer);timer=null;}
 function qrLink(url,code){
  const d=el('dialog');d.className='ht-pos141b-dialog';
  const h=el('h2','Không gian mua sắm cá nhân'),p=el('p','Gửi riêng cho đúng khách '+code+'. QR này là lời mời nhận thẻ riêng; link chính dùng chung hai cơ sở.');
  const c=el('canvas'),i=el('input');i.readOnly=true;i.value=url;i.setAttribute('aria-label','Link nhận thẻ');
  const copy=el('button','Sao chép link'),z=el('a','Mở Zalo khách'),close=el('button','Đóng'),status=el('p');
  copy.type=close.type='button';copy.onclick=async()=>{try{await navigator.clipboard.writeText(url);status.textContent='Đã sao chép. Dán vào cuộc trò chuyện đúng khách.';}catch{i.select();status.textContent='Sao chép link đã chọn.';}};
  z.href='https://zalo.me/'+code;z.target='_blank';z.rel='noopener noreferrer';close.onclick=()=>d.close();
  const main=el('input');main.readOnly=true;const u=new URL(url);u.hash='';main.value=u.href;main.setAttribute('aria-label','Link chính');main.onclick=()=>main.select();d.append(h,p,c,el('label','Link chính (không đổi)'),main,el('label','Lời mời nhận thẻ'),i,copy,z,close,status);document.body.append(d);d.addEventListener('close',()=>d.remove(),{once:true});
  try{new window.QRious({element:c,value:url,size:420,level:'M',padding:32,background:'white',foreground:'black'});}catch{c.hidden=true;}
  d.showModal();
 }
 async function poll(){
  stop();if(!req)return;
  if(!same(snap(),req.snap)){const old=req;req=null;say('Thông tin hóa đơn đã đổi; yêu cầu cũ không còn áp dụng.','changed');try{await api('huy',{id:old.id,makh:old.snap.makh});}catch{}return;}
  if(Date.parse(req.het_luc)<=Date.now()){resultSnap=req.snap;req=null;say('Yêu cầu hết hạn. Có thể xác nhận trực tiếp với khách.','expired');return;}
  if(polling){timer=setTimeout(poll,5000);return;}
  if(!document.hidden){
   polling=true;try{const old=req,d=await api('trang_thai',{id:old.id,makh:old.snap.makh});if(req!==old)return;
    if(!same(snap(),old.snap)){void poll();return;}
    if(!d){req=null;say('Không còn yêu cầu.','expired');return;}
    if(d.trang_thai!=='cho'){req=null;resultSnap=old.snap;say(d.trang_thai==='dong_y'?'Khách đồng ý trên thiết bị. Lưu hóa đơn như bình thường.':d.trang_thai==='tu_choi'?'KHÁCH KHÔNG ĐỒNG Ý. Hỏi lại khách trước khi lưu.':'Yêu cầu đã kết thúc.',d.trang_thai==='dong_y'?'yes':d.trang_thai==='tu_choi'?'no':'expired');return;}
   }catch{if(req)say('Chưa nhận phản hồi; có thể xác nhận trực tiếp.','waiting');}finally{polling=false;}
  }
  if(req)timer=setTimeout(poll,5000);
 }
 async function send(s,manual){
  if(busy)return;
  if(req){if(manual)say('Đang có yêu cầu. Chờ khách phản hồi hoặc thay đổi thông tin.','waiting');return;}
  if(!ready(s)){if(manual)say('Chọn khách, hóa đơn và số điểm hợp lệ trước.','error');return;}
  if(manual&&!confirm('Gửi đề nghị dùng '+s.diem+' điểm ('+fmt(s.diem*1000)+') cho '+s.makh+'?'))return;
  busy=true;btn.disabled=true;attempted=s;resultSnap=null;
  try{
   const d=await api('gui_v142b',{...s,thu_cong:manual,phien});
   if(!same(s,snap())){try{await api('huy',{id:d.id,makh:s.makh});}catch{}say('Hóa đơn đã thay đổi. Gửi lại nếu cần.','changed');return;}
   req={...d,snap:s};say('Đã gửi · chờ khách xác nhận. Không khóa nút Lưu.','waiting');void poll();
  }catch(e){say(e.message||'Chưa gửi được thông báo.','error');}finally{busy=false;btn.disabled=false;}
 }
 btn.onclick=async()=>{
  if(busy)return;const s=snap();if(!/^0[0-9]{9}$/.test(s.makh)){say('Chọn hoặc tạo mã khách trước.','error');kh.focus();return;}
  if(!staff){await send(s,true);return;}
  if(!confirm('Tạo / mở không gian cho '+s.makh+'?'))return;
  busy=true;btn.disabled=true;try{const d=await api('mo',{makh:s.makh});if(d.status!=='ok')throw Error('Không gian đã thu hồi; nhờ quản lý mở lại.');if(kh.value.trim()!==s.makh)throw Error('Khách đã đổi, kiểm tra lại.');const u=new URL('https://hoantuyet.vn/hoantuyet_gio_tuvan.html');u.searchParams.set('t',d.token);u.hash='the='+d.moi;qrLink(u.href,s.makh);say('Đã mở không gian chính.');}
  catch(e){say(e.message);}finally{busy=false;btn.disabled=false;}
 };
 if(staff)window.addEventListener('ht:khachhangmoi:saved',e=>{if(/^0[0-9]{9}$/.test(e.detail?.makh||'')){say('Khách mới đã lưu. Bấm Thẻ KH / không gian để gửi thẻ.');}});
 if(!staff){
  const readConfig=()=>api('cau_hinh').then(c=>{config=c;if(!req&&!resultSnap)btn.title=c.bat?'Tự động từ '+fmt(c.nguong)+'; gửi thủ công từ 1 điểm':'Tự động tắt; gửi thủ công từ 1 điểm';}).catch(()=>{config=null;});
  void readConfig();const refreshConfig=setInterval(readConfig,60000);
  const monitor=setInterval(()=>{
   const s=snap();
   if(req&&!same(s,req.snap)){void poll();return;}
   if(resultSnap&&!same(s,resultSnap)){resultSnap=null;say('Thông tin hóa đơn đã đổi; xác nhận cũ không còn áp dụng.','changed');}
   if(!observed||!same(s,observed)){observed=s;stableAt=Date.now();if(attempted&&!same(s,attempted))attempted=null;return;}
   // Tu dong chi khi hoa don moi, dang mo, du nguong, da on dinh 3 giay.
   // Khong tu gui lai neu cung ban chup da thu; nhan vien co the bam thu cong.
   if(!document.hidden&&!window.dangLuu&&!busy&&!req&&!resultSnap&&config?.bat&&isNew()&&ready(s)&&s.diem*1000>=Number(config.nguong)&&(!attempted||!same(s,attempted))&&Date.now()-stableAt>=3000)void send(s,false);
  },1000);
  window.addEventListener('pagehide',()=>{stop();clearInterval(monitor);clearInterval(refreshConfig);});
 }
}
