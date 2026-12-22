const el=(tag,t='')=>{const n=document.createElement(tag);n.textContent=t;return n;};
const input=(label,placeholder,type='text')=>{const w=el('label',label),i=el('input');i.type=type;i.placeholder=placeholder;i.autocomplete='off';i.style.cssText='width:100%;min-height:44px;padding:8px;border:1px solid #9aabb8;border-radius:8px;font-size:16px';w.style.cssText='display:grid;gap:5px';w.append(i);return [w,i];};
const button=(t,f)=>{const b=el('button',t);b.type='button';b.onclick=f;b.style.cssText='min-height:44px;padding:10px;border-radius:8px;cursor:pointer';return b;};
function loadQr(){if(window.QRious)return Promise.resolve();return new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='/scripts/qrious.min.js';s.onload=resolve;s.onerror=()=>reject(Error('Không tải được bộ tạo QR'));document.head.append(s);});}
export function moQuanLyTheKhach({api,admin}){
 const old=document.getElementById('ht-the-khach-admin');if(old){old.showModal();return;}
 const d=el('dialog');d.id='ht-the-khach-admin';d.style.cssText='width:min(94vw,560px);max-height:90dvh;overflow:auto;padding:16px;border:1px solid #aabac9;border-radius:16px;background:#fff;color:#152c40;';
 const panel=el('div');panel.style.cssText='display:grid;gap:12px;';d.append(panel);document.body.append(d);
 const close=button('Đóng',()=>d.close());d.addEventListener('close',()=>d.remove());
 const heading=el('h2','Thẻ khách · HOÀNTUYẾT 2004');heading.style.margin='0';
 const status=el('p');status.setAttribute('role','status');status.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;min-height:24px;color:#164e69;';
 const call=(op,args)=>api('the_khach_nhan_vien_v13',{op,...args});
 let busy=false;async function task(b,f){if(busy)return;busy=true;b.disabled=true;status.textContent='Đang kiểm tra…';try{await f();}catch(e){status.textContent=e.message||'Chưa kết nối được.';}finally{busy=false;b.disabled=false;}}
 const [sw,scan]=input('Quét QR thẻ của khách','Số điện thoại 10 số hoặc HTM1:…');scan.maxLength=37;
 const qrScan=button('Kiểm tra mã QR',()=>task(qrScan,async()=>{const k=await call('quet',{ticket:scan.value});scan.value='';status.textContent='Đã nhận diện: '+k.tenkh+'\nMã khách: '+k.makh+'\nChỉ nhận diện. Không phải lệnh trừ điểm.';scan.focus();}));
 scan.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();qrScan.click();}});
 panel.append(heading,el('p','Quét QR số điện thoại mới hoặc QR xác thực cũ. Chỉ nhận diện khách; chưa tự điền POS.'),sw,qrScan);
 if(admin){
  const [pw,phone]=input('Số điện thoại đăng ký','10 chữ số','tel');phone.maxLength=10;phone.inputMode='numeric';
  const [cw,code]=input('Mã kích hoạt trên máy khách','12 ký tự');code.maxLength=16;
  const confirmLabel=el('label'),check=el('input');check.type='checkbox';confirmLabel.append(check,document.createTextNode(' Tôi đã kiểm chứng khách kiểm soát số điện thoại đã đăng ký (gọi tới số đó, thấy chính thiết bị của khách nhận cuộc gọi). Không duyệt chỉ vì khách đọc số.'));
  const approve=button('Xác nhận thẻ / thay thiết bị',()=>{if(!check.checked){status.textContent='Cần kiểm chứng chủ số điện thoại trước.';return;}if(!confirm('Xác nhận thẻ? Thiết bị cũ của mã khách này sẽ bị thu hồi.'))return;void task(approve,async()=>{await call('duyet',{makh:phone.value,code:code.value,confirm_phone:true});status.textContent='Đã xác nhận. Khách bấm “Kiểm tra đã xác nhận” trên điện thoại.';code.value='';check.checked=false;});});
  const revoke=button('Thu hồi quyền xem thông tin riêng tư',()=>{if(!confirm('Thu hồi quyền xem thông tin riêng tư và yêu cầu đang chờ của số '+phone.value+'?'))return;void task(revoke,async()=>{const r=await call('thu_hoi',{makh:phone.value,confirm:true});status.textContent='Đã thu hồi '+r.so_thu_hoi+' yêu cầu/thẻ.';});});
  panel.append(el('hr'),el('h3','Xác thực thông tin riêng tư (tùy chọn)'),pw,cw,confirmLabel,approve,revoke);
 }
 const staticQr=button('Tạo QR mở trang thẻ tại quầy',()=>task(staticQr,async()=>{
  await loadQr();const v='https://hoantuyet.vn/hoantuyet_the_khach.html',canvas=el('canvas');new QRious({element:canvas,value:v,size:400,padding:24,level:'M'});canvas.style.cssText='max-width:100%;height:auto;margin:auto';const a=el('a','Tải QR PNG để in');a.download='HOANTUYET_2004_QR_MO_THE.png';a.href=canvas.toDataURL('image/png');const wrap=el('div');wrap.style.cssText='display:grid;text-align:center;gap:8px';wrap.append(el('strong','HOÀNTUYẾT · SINCE 2004'),canvas,a,el('small',v));qrSlot.replaceChildren(wrap);status.textContent='QR này mở trang thẻ; không chứa thông tin khách.';}));
 const qrSlot=el('div');panel.append(el('hr'),staticQr,qrSlot,status,close);d.showModal();scan.focus();
}
