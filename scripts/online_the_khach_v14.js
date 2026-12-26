const main=document.getElementById('main'),back=document.getElementById('back'),params=new URLSearchParams(location.search);
let savedGio=null;try{const s=JSON.parse(localStorage.getItem('ht_v14b_gio')||'null');if(s?.makh===localStorage.getItem('ht_the_nhan_dien_v14'))savedGio=s.gio;}catch{}
const rawGio=params.get('gio')||savedGio;const gio=/^[0-9a-f-]{36}$/i.test(rawGio||'')?rawGio:null;
const base='/hoantuyet_the_khach.html',cardURL=base+(gio?'?gio='+encodeURIComponent(gio):''),privateURL=cardURL+(gio?'&':'?')+'thongtin=1';
const phone=/^0[0-9]{9}$/,key='ht_the_nhan_dien_v14',el=(tag,t='',cls='')=>{const e=document.createElement(tag);e.textContent=t;if(cls)e.className=cls;return e;};
const btn=(t,f,cls='secondary')=>{const b=el('button',t,cls);b.type='button';b.onclick=f;return b;};
const surface=(...c)=>{const x=el('section','','surface');x.append(...c);return x;};
const msg=el('p','','error');let busy=false,wake=null,active=false;
function read(){try{const v=localStorage.getItem(key);return phone.test(v||'')?v:null;}catch{return null;}}
function show(...x){active=false;void release();msg.textContent='';main.replaceChildren(...x,msg);}
async function release(){if(wake){const w=wake;wake=null;try{await w.release();}catch{}}}
async function keepAwake(){if(!active||document.visibilityState!=='visible'||wake||!navigator.wakeLock)return;try{const w=await navigator.wakeLock.request('screen');if(!active||document.visibilityState!=='visible'){await w.release();return;}wake=w;w.addEventListener('release',()=>{if(wake===w)wake=null;});}catch{}}
document.addEventListener('visibilitychange',()=>{if(document.hidden)void release();else void keepAwake();});
window.addEventListener('pagehide',()=>{void release();});
if(gio){back.hidden=false;back.href='/hoantuyet_gio_tuvan.html?t='+encodeURIComponent(gio);}
async function api(op,a){const r=await fetch('/api/online/session',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',cache:'no-store',body:JSON.stringify({action:'the_khach_nhan_dien_v14',args:{op,...a}}),signal:typeof AbortSignal.timeout==='function'?AbortSignal.timeout(15000):undefined});const j=await r.json();if(!r.ok)throw Error(j.error||'Chưa kết nối được shop.');return j.data;}
async function task(b,f){if(busy)return;busy=true;b.disabled=true;msg.textContent='';try{await f();}catch(e){msg.textContent=e.message||'Chưa kết nối được shop.';}finally{busy=false;b.disabled=false;}}
function input(label,type='text'){const l=el('label',label),i=el('input');i.type=type;l.append(i);return [l,i];}
function enrollment(old=null){
 const [l,i]=input('Số điện thoại của bạn','tel');i.inputMode='numeric';i.autocomplete='tel-national';i.maxLength=10;i.pattern='0[0-9]{9}';i.required=true;i.placeholder='Nhập 10 chữ số';if(old)i.value=old;
 const f=el('form','','surface'),b=el('button','Kiểm tra','primary');b.type='submit';f.append(el('h2','Đăng ký thẻ khách hàng'),l,b);f.onsubmit=e=>{e.preventDefault();const makh=i.value.trim();if(!phone.test(makh)){msg.textContent='Nhập số điện thoại Việt Nam đủ 10 chữ số.';return;}void task(b,async()=>{const d=await api('check',{makh});confirmCard(makh,d.status==='new',old);});};if(old)f.append(btn('Hủy, giữ thẻ cũ',()=>showCard(old)));show(f);
}
function confirmCard(makh,isNew,old){
 const s=el('form','','surface');const [l,n]=input('Tên của bạn');n.required=isNew;n.maxLength=120;n.autocomplete='name';const [la,a]=input('Tuổi (không bắt buộc)','number');a.min='16';a.max='80';a.inputMode='numeric';
 const b=el('button','Xác nhận đúng số điện thoại','primary');b.type='submit';
 s.append(el('h2',isNew?'Tạo thẻ mới':'Xác nhận thẻ'),el('div',makh,'code'),el('p','Vui lòng xác nhận đúng số điện thoại của bạn để nhận điểm thưởng và dùng không gian mua sắm cá nhân. Mỗi thiết bị chỉ lưu một thẻ tại một thời điểm.','muted'));if(isNew)s.append(l,la);s.append(b,btn('‹ Sửa số điện thoại',()=>enrollment(old)));
 s.onsubmit=e=>{e.preventDefault();void task(b,async()=>{const d=await api('confirm',{makh,tenkh:isNew?n.value.trim():'',tuoi:isNew?a.value:'',xac_nhan:true});if(d.status==='new'){confirmCard(makh,true,old);return;}if(d.status!=='ok')throw Error('Chưa tạo được thẻ.');let saved=false;try{localStorage.setItem(key,makh);saved=read()===makh;}catch{}showCard(makh);if(!saved)msg.textContent='Trình duyệt không lưu được thẻ. Hãy tải QR về máy để dùng khi mất mạng.';});};show(s);
}
function fullQR(makh){
 const d=el('dialog','','qr14b-full'),c=el('canvas'),close=btn('Đóng mã QR',()=>d.close(),'secondary');
 d.setAttribute('aria-label','Mã QR toàn màn hình');c.setAttribute('aria-label','Mã QR nhận diện '+makh);
 new window.QRious({element:c,value:makh,size:580,level:'M',padding:70,background:'white',foreground:'black'});
 d.append(close,c,el('strong',makh),el('p','Nếu máy quét chưa đọc được, tăng độ sáng màn hình.'));document.body.append(d);
 d.addEventListener('close',()=>d.remove(),{once:true});d.showModal();void keepAwake();
}
function showCard(makh){
 const canvas=el('canvas'),wrap=el('div','','qr-wrap qr14');canvas.setAttribute('aria-label','Mã QR nhận diện '+makh);
 const card=surface(el('p','THẺ KHÁCH HÀNG THÂN THIẾT','eyebrow'),wrap,el('div',makh,'qr14-phone'),el('p','Đưa mã cho nhân viên quét hoặc đọc số điện thoại khi mua hàng.','muted'));card.classList.add('member','qrcard');
 const options=surface(btn('Mở thông tin khách hàng',()=>{location.href=privateURL;},'primary'),el('p','Điểm và hóa đơn chỉ hiển thị sau khi xác thực chủ thẻ; mã QR này chỉ dùng nhận diện.','muted'));
 try{if(typeof window.QRious!=='function')throw Error();new window.QRious({element:canvas,value:makh,size:360,level:'M',padding:32,background:'white',foreground:'black'});wrap.append(canvas);canvas.onclick=()=>fullQR(makh);card.append(btn('Mở QR toàn màn hình',()=>fullQR(makh),'primary'));const a=el('a','Lưu ảnh QR về điện thoại','qr14-save');a.href=canvas.toDataURL('image/png');a.download='HOANTUYET_2004_THE_KHACH.png';card.append(a);}catch{wrap.append(el('p','Chưa mở được ảnh QR. Bạn có thể đọc số điện thoại cho nhân viên.','muted'));}
 show(card,options);window.dispatchEvent(new Event('ht:the-khach-ready'));active=true;void keepAwake();
}
let allowPrivate=true,allowCard=true,canonical=false;
if(gio&&navigator.onLine){
 try{
  const m=await import('./online_khong_gian_khach_v15c.js?v=15c'),d=await m.api15c('khong_gian_khach_v15c',{op:'status',link:gio});
  if(d.status==='ok'){canonical=true;document.body.dataset.ht15c='1';try{localStorage.setItem(key,d.makh);localStorage.setItem('ht_v14b_gio',JSON.stringify({makh:d.makh,gio,cs:d.cs||''}));savedGio=gio;}catch{}}
  else if(d.status!=='legacy'){m.clearSpace15c(gio);allowCard=false;allowPrivate=false;}
 }catch{allowPrivate=false;allowCard=savedGio===gio&&!!read();}
}else if(gio){allowPrivate=false;}
if(gio)window.addEventListener('storage',e=>{if(e.key==='ht_v14b_gio'&&e.newValue!==e.oldValue)location.reload();});
if(params.get('thongtin')==='1'&&allowPrivate){
 const a=el('a','‹ Về mã QR');a.href=cardURL;document.querySelector('header').append(a);import('./online_the_khach_v13.js?v=15c').catch(()=>show(surface(el('p','Chưa mở được thông tin. Vui lòng kết nối mạng.'),btn('Về mã QR',()=>location.href=cardURL))));
}else if(params.get('thongtin')==='1'){show(surface(el('p','Kết nối mạng và mở lại không gian để xem thông tin.'),btn('Về mã QR',()=>location.href=cardURL,'primary')));}
else{const stored=read();if(allowCard&&stored&&(!gio||savedGio===gio))showCard(stored);else if(gio)show(surface(el('p','Mở lại không gian mua sắm để nhận thẻ. Nhờ shop gửi lời mời nếu cần.','muted'),btn('Về không gian',()=>location.href=back.href,'primary')));else enrollment();}
if(gio&&canonical)document.addEventListener('visibilitychange',()=>{if(!document.hidden&&navigator.onLine)import('./online_khong_gian_khach_v15c.js?v=15c').then(async m=>{const d=await m.api15c('khong_gian_khach_v15c',{op:'status',link:gio});if(d.status!=='ok'&&d.status!=='legacy'){m.clearSpace15c(gio);location.reload();}}).catch(()=>{});});
if('serviceWorker' in navigator&&!params.has('thongtin'))navigator.serviceWorker.register('/the_khach_offline_sw_v14.js',{scope:base}).catch(()=>{});

if(allowPrivate&&allowCard)import('./online_tb_khach_v141b.js?v=15c').then(m=>m.khoiTaoThongBao(gio,{mode:params.get('thongtin')==='1'?'private':'qr'})).catch(()=>{});
