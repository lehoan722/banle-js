const match=location.pathname.match(/\/(bannv|banlemt)(cs[12])\.html$/i);
if(match)mount(match[1],match[2]);
function mount(kind,cs){
 const $=id=>document.getElementById(id),el=(tag,text='')=>{const x=document.createElement(tag);x.textContent=text;return x;};
 const kh=$('makh');if(!kh)return;
 const staff=kind==='bannv',fmt=n=>Number(n).toLocaleString('vi-VN')+' đ';
 const btn=el('button',staff?'Thẻ KH / không gian':'Xác nhận điểm');btn.type='button';btn.className='ht-pos141b';
 (staff?$('khBox'):$('tien_doi_diem')?.closest('label')||$('khBox')).after(btn);
 const note=el('span');note.className='ht-pos141b-note';note.setAttribute('role','status');btn.after(note);
 const say=t=>note.textContent=t;
 const num=id=>Number(String($(id)?.value||'').replace(/[^\d-]/g,''))||0;
 const snap=()=>({makh:kh.value.trim(),sohd:$('sohd')?.value?.trim()||'',diem:Number($('diem_tru')?.value||0),tien_hang:num('phaithanhtoan')+num('tien_doi_diem')});
 const same=(a,b)=>a.makh===b.makh&&a.sohd===b.sohd&&a.diem===b.diem&&a.tien_hang===b.tien_hang;
 let req=null,timer=null,busy=false,resultSnap=null,polling=false;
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
  const h=el('h2','Không gian mua sắm cá nhân'),p=el('p','Gửi riêng cho đúng khách '+code+'. QR này mở link nhận thẻ, không dùng để trừ điểm.');
  const c=el('canvas'),i=el('input');i.readOnly=true;i.value=url;i.setAttribute('aria-label','Link nhận thẻ');
  const copy=el('button','Sao chép link'),z=el('a','Mở Zalo khách'),close=el('button','Đóng'),status=el('p');
  copy.type=close.type='button';copy.onclick=async()=>{try{await navigator.clipboard.writeText(url);status.textContent='Đã sao chép. Dán vào cuộc trò chuyện đúng khách.';}catch{i.select();status.textContent='Sao chép link đã chọn.';}};
  z.href='https://zalo.me/'+code;z.target='_blank';z.rel='noopener noreferrer';close.onclick=()=>d.close();
  d.append(h,p,c,i,copy,z,close,status);document.body.append(d);d.addEventListener('close',()=>d.remove(),{once:true});
  try{new window.QRious({element:c,value:url,size:420,level:'M',padding:32,background:'white',foreground:'black'});}catch{c.hidden=true;}
  d.showModal();
 }
 async function poll(){
  stop();if(!req)return;
  if(!same(snap(),req.snap)){const old=req;req=null;say('Thông tin hóa đơn đã đổi; yêu cầu cũ không còn áp dụng.');try{await api('huy',{id:old.id,makh:old.snap.makh});}catch{}return;}
  if(Date.parse(req.het_luc)<=Date.now()){req=null;say('Yêu cầu hết hạn. Có thể xác nhận trực tiếp với khách.');return;}
  if(polling){timer=setTimeout(poll,5000);return;}
  if(!document.hidden){
   polling=true;try{const old=req,d=await api('trang_thai',{id:old.id,makh:old.snap.makh});if(req!==old)return;
    if(!same(snap(),old.snap)){void poll();return;}
    if(!d){req=null;say('Không còn yêu cầu.');return;}
    if(d.trang_thai!=='cho'){req=null;resultSnap=old.snap;say(d.trang_thai==='dong_y'?'Khách đồng ý trên thiết bị. Lưu hóa đơn như bình thường.':d.trang_thai==='tu_choi'?'KHÁCH KHÔNG ĐỒNG Ý. Hỏi lại khách trước khi lưu.':'Yêu cầu đã kết thúc.');return;}
   }catch{if(req)say('Chưa nhận phản hồi; có thể xác nhận trực tiếp.');}finally{polling=false;}
  }
  if(req)timer=setTimeout(poll,5000);
 }
 btn.onclick=async()=>{
  if(busy)return;const s=snap();if(!/^0[0-9]{9}$/.test(s.makh)){say('Chọn hoặc tạo mã khách trước.');kh.focus();return;}
  if(!staff&&(!Number.isSafeInteger(s.diem)||s.diem<=0||num('tien_doi_diem')!==s.diem*1000)){say('Chọn số điểm hợp lệ để tính tiền giảm trước.');return;}
  if(!confirm(staff?'Tạo / mở không gian cho '+s.makh+'?':'Gửi đề nghị dùng '+s.diem+' điểm ('+fmt(s.diem*1000)+') cho '+s.makh+'?'))return;
  busy=true;resultSnap=null;btn.disabled=true;try{
   if(staff){const d=await api('mo',{makh:s.makh});if(d.status!=='ok')throw Error('Không gian đã thu hồi; nhờ quản lý mở lại.');if(kh.value.trim()!==s.makh)throw Error('Khách đã đổi, kiểm tra lại.');const u=new URL('https://hoantuyet.vn/hoantuyet_gio_tuvan.html');u.searchParams.set('t',d.token);u.hash='the='+d.moi;qrLink(u.href,s.makh);say('Đã mở không gian.');}
   else{if(req){say('Đang có yêu cầu, chờ phản hồi hoặc đổi thông tin.');return;}const d=await api('gui',s);req={...d,snap:s};say('Đã gửi yêu cầu · chờ khách xác nhận. Không ảnh hưởng nút Lưu.');void poll();}
  }catch(e){say(e.message);}finally{busy=false;btn.disabled=false;}
 };
 if(staff)window.addEventListener('ht:khachhangmoi:saved',e=>{if(/^0[0-9]{9}$/.test(e.detail?.makh||'')){say('Khách mới đã lưu. Bấm Thẻ KH / không gian để gửi thẻ.');}});
 if(!staff){
  api('cau_hinh').then(c=>{btn.title=c.bat?'Ngưỡng thông báo '+fmt(c.nguong):'Thông báo đang tắt';}).catch(()=>{});
  for(const id of ['makh','diem_tru','phaithanhtoan','tien_doi_diem'])for(const event of ['input','change'])$(id)?.addEventListener(event,()=>{if(req&&!same(snap(),req.snap))void poll();else if(!req)say('');});
  const monitor=setInterval(()=>{if(req&&!same(snap(),req.snap))void poll();if(resultSnap&&!same(snap(),resultSnap)){resultSnap=null;say('Thông tin hóa đơn đã đổi; xác nhận cũ không còn áp dụng.');}},1000);
  window.addEventListener('pagehide',()=>{stop();clearInterval(monitor);});
 }
}
