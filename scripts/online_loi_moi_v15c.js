export const linkKhach15c=d=>{const u=new URL('https://hoantuyet.vn/hoantuyet_gio_tuvan.html');u.searchParams.set('t',d.token);if(d.moi)u.hash='the='+d.moi;return u.href;};
export const loiMoi15c=url=>'🎁 HOÀNTUYẾT — SINCE 2004\nShop gửi tặng anh/chị không gian mua sắm cá nhân. Xem thẻ khách hàng, điểm thưởng, sản phẩm mới, hàng giảm giá và nhắn shop tại đây:\n'+url+'\nCảm ơn anh/chị đã đồng hành cùng HOÀNTUYẾT!';
export async function copy15c(value,input){try{await navigator.clipboard.writeText(value);return true;}catch{if(input){input.value=value;input.focus();input.select();}return false;}}
export function zalo15c(code,url,input,status){
 const text=loiMoi15c(url);
 // Keep navigation within direct click; copy is initiated immediately, before opening new tab.
 const pending=copy15c(text,input);
 window.open('https://zalo.me/'+encodeURIComponent(code),'_blank','noopener,noreferrer');
 pending.then(ok=>{status.textContent=ok?'Đã sao chép lời mời. Dán và gửi trong Zalo của đúng khách.':'Hãy sao chép lời mời đã chọn, rồi dán gửi trong Zalo.';});
}
export function popup15c(d,code,{transfer=null}={}){
 const el=(tag,t='')=>{const x=document.createElement(tag);x.textContent=t;return x;},button=(t,f)=>{const b=el('button',t);b.type='button';b.onclick=f;return b;};
 const dialog=el('dialog');dialog.className='ht-pos141b-dialog';
 const url=linkKhach15c(d),h=el('h2','Không gian mua sắm'),p=el('p',d.moi?'Lời mời nhận không gian có hiệu lực 72 giờ. Chỉ gửi đúng khách.':'Khách đã có thiết bị. Gửi lại link chính; đổi máy phải được shop xác nhận.');
 const c=el('canvas'),i=el('textarea');i.readOnly=true;i.rows=5;i.value=loiMoi15c(url);i.style.width='100%';i.setAttribute('aria-label','Lời mời khách hàng');
 const status=el('p');status.setAttribute('role','status');
 const qr=button('▦ Tạo mã QR',()=>{c.hidden=false;try{new window.QRious({element:c,value:url,size:420,level:'M',padding:32,background:'white',foreground:'black'});}catch{c.hidden=true;status.textContent='Không tạo được QR; hãy gửi link.';}});
 const copy=button('Sao chép lời mời',async()=>{status.textContent=await copy15c(loiMoi15c(url),i)?'Đã sao chép lời mời.':'Hãy sao chép nội dung đã chọn.';});
 const zalo=button('💬 Gửi Zalo',()=>zalo15c(code,url,i,status));
 const close=button('Đóng',()=>dialog.close());c.hidden=true;
 dialog.append(h,el('strong',code),p,qr,zalo,c,i,copy);
 if(transfer&&d.bound&&d.can_transfer){dialog.append(button('Xác nhận chuyển thiết bị',async()=>{if(!confirm('Đã kiểm tra đúng khách hàng? Khi khách nhận lời mời mới, quyền trên máy cũ sẽ bị thu hồi.'))return;try{const next=await transfer();dialog.close();popup15c(next,code);}catch(e){status.textContent=e.message;}}));}
 dialog.append(close,status);document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.showModal();
}
