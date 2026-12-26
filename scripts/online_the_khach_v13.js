const main=document.getElementById('main'),back=document.getElementById('back');
const el=(t,v='',c='')=>{const x=document.createElement(t);x.textContent=v;if(c)x.className=c;return x;};
const button=(v,f,c='')=>{const x=el('button',v,c);x.type='button';x.onclick=f;return x;};
const section=(...x)=>{const s=el('section','','surface');s.append(...x);return s;};
const money=n=>Number.isFinite(Number(n))&&n!=null?Number(n).toLocaleString('vi-VN')+' đ':'—';
const number=n=>Number.isFinite(Number(n))&&n!=null?Number(n).toLocaleString('vi-VN'):'—';
const when=d=>{const t=new Date(d);return Number.isNaN(t.getTime())?'':t.toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'});};
const re=/^[0-9a-f-]{36}$/i;
const inputGio=new URLSearchParams(location.search).get('gio');const currentGio=re.test(inputGio||'')?inputGio:null;
const gioUrl=g=>'/hoantuyet_gio_tuvan.html?t='+encodeURIComponent(g);
const proof=()=>{let secret=null;try{if(currentGio)secret=localStorage.getItem('ht211_guest_'+currentGio);}catch{}return {gio:currentGio,secret};};
const warn=el('p','','error');let state=null,qrTimer=null,seq=0,requestInProgress=false;
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')clearQr();});
async function api(op,a={}){if(op==='trang_thai'){try{const v=localStorage.getItem('ht_the_nhan_dien_v14');if(/^[0-9]{10}$/.test(v||''))a={...a,nhan_dien:v};}catch{}}const r=await fetch('/api/online/session',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',cache:'no-store',body:JSON.stringify({action:'the_khach_v13',args:{op,...a}})});const j=await r.json();if(!r.ok)throw Error(j.error||'Chưa kết nối được shop.');return j.data;}
function clearQr(){if(qrTimer)clearInterval(qrTimer);qrTimer=null;document.querySelectorAll('.qr-wrap').forEach(x=>x.replaceChildren());const label=document.querySelector('#qr-status');if(label)label.textContent='Bấm tạo mã khi cần quét.';}
function render(...children){clearQr();warn.textContent='';main.replaceChildren(...children,warn);}
async function task(b,f){if(requestInProgress)return;requestInProgress=true;b.disabled=true;warn.textContent='';try{await f();}catch(e){warn.textContent=e.message||'Chưa kết nối được shop.';}finally{requestInProgress=false;b.disabled=false;}}
function goBack(g){back.hidden=!g;if(g)back.href=gioUrl(g);else back.removeAttribute('href');}
function enrollment(){
 if(document.body.dataset.ht15c==='1'){render(section(el('p','Mở lại không gian mua sắm hoặc nhờ shop hỗ trợ chuyển máy.','muted')));return;}
 const f=el('form','','surface'),label=el('label','Số điện thoại đã đăng ký tại shop'),phone=el('input');
 phone.type='tel';phone.inputMode='numeric';phone.autocomplete='tel-national';phone.maxLength=10;phone.required=true;phone.pattern='[0-9]{10}';phone.placeholder='10 chữ số';phone.id='makh';label.htmlFor=phone.id;try{const saved=localStorage.getItem('ht_the_nhan_dien_v14');if(/^0[0-9]{9}$/.test(saved||''))phone.value=saved;}catch{}
 const submit=el('button','Tạo mã kích hoạt','primary');submit.type='submit';
 f.append(el('h2','Kích hoạt thẻ khách hàng'),el('p','Dùng số điện thoại đã đăng ký tích điểm. Quản lý shop sẽ xác nhận chủ số trên thiết bị của bạn.','muted'),label,phone,submit);
 f.onsubmit=e=>{e.preventDefault();void task(submit,async()=>{const d=await api('dang_ky',{makh:phone.value.trim(),...proof()});pending(d);});};
 render(f,section(el('p','Nếu chưa có mã khách hàng, hãy đăng ký tại shop. Chưa xác thực thì không hiển thị điểm hoặc hóa đơn.','muted')));
}
function pending(d){
 const s=section(el('h2','Chờ shop xác nhận'),el('p','Đưa mã dưới đây cho quản lý tại quầy và xác nhận quyền sử dụng số điện thoại đã đăng ký. Mã có hiệu lực 10 phút.','muted'));
 if(d?.code)s.append(el('div',d.code,'code'));else s.append(el('p','Mã kích hoạt không lưu sau khi tải lại trang. Bạn có thể tạo mã mới.','muted'));
 if(d?.het_luc)s.append(el('p','Hết hạn: '+when(d.het_luc),'muted'));
 const refresh=button('Kiểm tra đã xác nhận',()=>task(refresh,async()=>{const r=await api('trang_thai');if(r.trang_thai==='hoat_dong'){await showState(r);}else if(r.trang_thai==='cho_duyet'){warn.textContent='Shop chưa xác nhận. Bạn kiểm tra lại sau nhé.';}else enrollment();}),'primary');
 s.append(refresh,button('Tạo mã khác',enrollment,'secondary'));render(s);
}
async function showState(d){
 state=d;
 if(d.trang_thai==='hoat_dong')window.dispatchEvent(new Event('ht:the-khach-ready'));
 if(d.trang_thai==='khac_the'){const b=button('Đăng xuất thông tin riêng tư cũ',()=>task(b,async()=>{await api('logout');enrollment();}),'primary');render(section(el('h2','Thông tin riêng tư thuộc thẻ khác'),el('p','Thẻ QR hiện tại không phải tài khoản đã xác thực trước đây. Đăng xuất thông tin riêng tư cũ nếu muốn xác thực tài khoản mới.','muted'),b));return;}
 if(d.trang_thai!=='hoat_dong'){goBack(currentGio);if(d.trang_thai==='cho_duyet')pending(d);else enrollment();return;}
 goBack(d.gio||currentGio);
 const k=d.khach||{},badge=el('span','✓ Đã xác thực','verified'),ident=el('div','','identity');ident.append(el('span',k.makh||''),badge);
 const card=section(el('p','Thẻ khách hàng thân thiết','eyebrow'),el('h1',k.tenkh||'Khách hàng'),ident,el('div','','rule'),el('p','Điểm hiện có','muted'),el('div',number(k.diem_hientai)+' điểm','points'),el('p',k.diem_hientai!=null&&Number.isFinite(Number(k.diem_hientai))?'Giá trị quy đổi: '+money(Number(k.diem_hientai)*1000):'Chưa xác định giá trị quy đổi','muted'),el('p',k.hang_khach?'Hạng khách: '+k.hang_khach:'Dùng tại hai cơ sở Hoàn Tuyết','muted'));card.classList.add('member');
 const row=el('div','','nav'),qr=button('▦ Mã QR tại quầy',()=>showQr(),'primary'),hist=button('Lịch sử hóa đơn',()=>showInvoices(0),'secondary');
 row.append(qr,hist);
 if(d.gio){row.append(button('Mở giỏ mua sắm',()=>{location.href=gioUrl(d.gio);},'secondary'));}
 const box=section(el('h2','Mua sắm cá nhân'),d.gio?el('p','Mở lại giỏ mua sắm đang liên kết trên thiết bị này.','muted'):el('p','Chưa liên kết giỏ còn hiệu lực. Mở thẻ từ giỏ có đúng mã khách hàng hoặc nhờ shop cấp giỏ.','muted'));
 box.append(row);
 if(currentGio&&currentGio!==d.gio){const a=button('Liên kết giỏ đang mở',()=>task(a,async()=>{await api('gan_gio',proof());await showState(await api('trang_thai'));}),'secondary');box.append(a);}
 const logout=button('Đăng xuất / thu hồi thẻ trên thiết bị',()=>{if(confirm('Thu hồi thẻ trên thiết bị này? Để dùng lại, cần shop xác nhận.'))void task(logout,async()=>{await api('logout');state=null;enrollment();});},'danger');
 render(card,box,section(el('p','Mã QR chỉ nhận diện khách hàng, không thay thế bước xác nhận sử dụng điểm.','muted'),...(document.body.dataset.ht15c==='1'?[]:[logout])));
}
async function refreshHome(){await showState(await api('trang_thai'));}
function showQr(){
 const s=section(el('h2','Mã QR nhận diện tại quầy'),el('p','Đưa màn hình cho nhân viên quét. Không gửi mã cho người khác.','muted'));s.classList.add('qrcard');
 const wrap=el('div','','qr-wrap'),label=el('p','Bấm tạo mã khi cần quét.','muted');label.id='qr-status';
 const create=button('Tạo mã QR (60 giây)',()=>task(create,async()=>{
  clearQr();if(typeof window.QRious!=='function')throw Error('Chưa tải được bộ tạo mã QR. Hãy tải lại trang.');
  const r=await api('qr');if(!wrap.isConnected)return;
  const canvas=document.createElement('canvas');new QRious({element:canvas,value:r.ticket,size:320,level:'M',padding:20});wrap.replaceChildren(canvas);
  const tick=()=>{const left=Math.ceil((Date.parse(r.het_luc)-Date.now())/1000);if(left<=0){clearQr();label.textContent='Mã đã hết hạn. Tạo mã mới.';}else label.textContent='Còn hiệu lực '+left+' giây · dùng một lần';};
  tick();qrTimer=setInterval(tick,250);
 }),'primary');
 s.append(wrap,label,create,el('p','QR không chứa số điện thoại và không có quyền trừ điểm.','muted'),button('‹ Về thẻ của tôi',()=>{void showState(state);},'secondary'));render(s);
}
async function showInvoices(page){
 const n=++seq,s=section(el('h2','Lịch sử mua hàng'),el('p','Đang tải hóa đơn…','muted'));render(s);
 try{const d=await api('lich_su',{page});if(n!==seq||!s.isConnected)return;s.replaceChildren(el('h2','Lịch sử mua hàng'));
 if(!d.hoa_don.length)s.append(el('p','Không có hóa đơn trong trang này.','muted'));
 for(const h of d.hoa_don){const b=button('',()=>void showInvoice(h.sohd,page),'invoice');b.append(el('span',String(h.sohd)),el('small',when(h.created_at)+' · '+String(h.diadiem||'')),el('strong',money(h.thanhtoan)));s.append(b);}
 const nav=el('div','','nav');if(page>0)nav.append(button('‹ Trang trước',()=>showInvoices(page-1),'secondary'));if(d.hoa_don.length===20&&page<99)nav.append(button('Trang sau ›',()=>showInvoices(page+1),'secondary'));s.append(nav,button('‹ Về thẻ của tôi',()=>showState(state),'secondary'));
 }catch(e){warn.textContent=e.message;s.append(button('‹ Về thẻ của tôi',()=>showState(state),'secondary'));}
}
async function showInvoice(sohd,page){
 const n=++seq,s=section(el('h2','Chi tiết hóa đơn'),el('p','Đang kiểm tra hóa đơn…','muted'));render(s);
 try{const d=await api('hoa_don',{sohd});if(n!==seq||!s.isConnected)return;const h=d.hoa_don;s.replaceChildren(el('h2','Hóa đơn '+h.sohd),el('p',when(h.created_at)+' · '+String(h.diadiem||''),'muted'));
 for(const i of d.chi_tiet){const row=el('div','','item'),img=el('img'),desc=el('span');img.loading='lazy';img.alt='';img.src='https://rddjrmbyftlcvrgzlyby.supabase.co/storage/v1/object/public/anhsanpham/'+encodeURIComponent(String(i.masp||''))+'.JPG';img.onerror=()=>img.remove();desc.append(el('b',String(i.masp)),el('span','Size '+String(i.size??'—')+' · SL '+String(i.soluong??'—'),'muted'),el('b',money(i.thanhtien)));row.append(img,desc);s.append(row);}
 if(d.chi_tiet.length===200)s.append(el('p','Hiển thị tối đa 200 dòng sản phẩm.','muted'));
 s.append(el('p','Thanh toán: '+money(h.thanhtoan),'total'),el('p','Điểm đã dùng: '+number(h.diem_tru)+' · Điểm được cộng: '+number(h.diem_cong),'muted'),button('‹ Lịch sử hóa đơn',()=>showInvoices(page),'secondary'));
 }catch(e){warn.textContent=e.message;s.append(button('‹ Lịch sử hóa đơn',()=>showInvoices(page),'secondary'));}
}
goBack(currentGio);refreshHome().catch(e=>{const b=button('Thử lại',()=>task(b,refreshHome),'primary');render(section(el('h2','Chưa kết nối được thẻ'),el('p',e.message,'muted'),b));});

window.addEventListener('ht:the-khach-history',()=>{if(state?.trang_thai==='hoat_dong')void showInvoices(0);});
