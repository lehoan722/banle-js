import {api15c} from './online_khong_gian_khach_v15c.js?v=16';
import {nutNhom,nutLon,apDungGiaoDien} from './online_smartshop_giao_dien_v12.js?v=16';
const call=(op,args={})=>api15c('smartshop_mo_v17',{op,...args});
const el=(t,s='',c='')=>{const x=document.createElement(t);x.textContent=s;if(c)x.className=c;return x;};
const btn=(s,f,c='')=>{const b=el('button',s,c);b.type='button';b.onclick=f;return b;};
const url='/muasam',privatePath='/hoantuyet_gio_tuvan.html',uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
export function selectEntry(r,link,invite,proof,acceptInvite=false){
 if(!r.enabled&&['guest','member'].includes(r.status)&&uuid.test(r.link||''))return {action:'old',link:r.link,strip:true,enabled:false};
 if(!r.enabled)return {action:link&&!r.stale?'old':'public',link:r.stale?null:link,enabled:false};
 if(r.album===true&&uuid.test(link||'')&&!invite&&!(r.status==='public'&&proof&&!r.stale))return {action:'receive',link:r.link||null,mau:link,enabled:true};
 if(r.status==='member')return {action:'old',link:r.link,strip:link!==r.link||invite,enabled:true};
 if(r.status==='guest'){
  if(invite&&link!==r.link&&acceptInvite)return {action:'old',link,invite:true,enabled:true};
  return {action:'old',link:r.link,strip:true,enabled:true};
 }
 if(uuid.test(link||'')&&(invite||proof&&!r.stale))return {action:'old',link,invite,enabled:true};
 return {action:'public',enabled:true};
}
export async function resolveEntry(link,preview){
 if(preview)return {action:'old',link};
 const invite=/^[a-f0-9]{64}$/.test(new URLSearchParams(location.hash.slice(1)).get('the')||'');
 const pending=new URLSearchParams(location.search).get('mau');
 const candidate=!invite&&uuid.test(pending||'')?pending:link;
 let proof=false;try{proof=/^[a-f0-9]{64}$/.test(localStorage.getItem('ht211_guest_'+link)||'');}catch{}
 let r;
 try{r=await call('resolve',!invite&&uuid.test(candidate||'')?{link:candidate}:{});}
 catch(e){
  // Retry current cookie without the unrelated source; never trust localStorage as authority.
  if(invite||!uuid.test(candidate||''))throw e;
  const own=await call('resolve');
  if(!['guest','member'].includes(own.status)||!uuid.test(own.link||''))throw e;
  r={...own,degraded:true};
 }
 if(r.stale){proof=false;try{sessionStorage.removeItem('ht_ss17_intent');}catch{}}
 if(r.enabled&&r.album===true&&!invite&&!(r.status==='public'&&proof&&!pending&&!r.stale)){
  const entry=selectEntry(r,candidate,false,false);
  const dest=entry.link|| (await call('start')).link;
  if(!uuid.test(dest||''))throw Error('Chưa mở được không gian nhận mẫu. Vui lòng thử lại.');
  history.replaceState(null,'',privatePath+'?t='+encodeURIComponent(dest)+'&mau='+encodeURIComponent(candidate));
  return {action:'old',link:dest,enabled:true};
 }
 const accept=r.enabled&&r.status==='guest'&&invite&&link!==r.link&&confirm('Shop gửi lời mời nhận thẻ riêng cho bạn? Chọn OK để nhận thẻ, hoặc Hủy để giữ không gian hiện tại.');
 const result=selectEntry(r,link,invite,proof,accept);
 if(result.action==='old'&&result.link&&(link!==result.link||result.strip))history.replaceState(null,'',privatePath+'?t='+encodeURIComponent(result.link));
 return {...result,...(r.degraded?{degraded:true}:{}),...(r.stale?{stale:true}:{})};
}
export async function chiaSeCuaHang(){
 const link='https://hoantuyet.vn/muasam';
 if(navigator.share){try{await navigator.share({title:'HOÀNTUYẾT — SINCE 2004',text:'Mời bạn mua sắm tại HOÀNTUYẾT',url:link});return;}catch(e){if(e.name==='AbortError')return;}}
 try{await navigator.clipboard.writeText(link);alert('Đã sao chép link cửa hàng.');}catch{prompt('Sao chép link cửa hàng:',link);}
}
export function renderPublic(enabled=true){
 history.replaceState(null,'',url);
 const title=document.getElementById('title'),status=document.getElementById('status'),preview=document.getElementById('ht14-home-preview'),grid=document.getElementById('ht14-home-preview-grid');
 title.textContent='Không gian mua sắm của bạn';status.hidden=true;preview.hidden=false;grid.replaceChildren();
 const root=el('section','','ht17-public');title.after(root);
 if(!enabled){root.append(el('p','Cửa hàng đang tạm dừng mở phiên mới. Vui lòng quay lại sau.'),btn('Thử lại',()=>location.reload()));preview.hidden=true;return;}
 let busy=false;
 async function start(intent){
  if(busy)return;busy=true;note.textContent='Đang mở không gian riêng…';
  try{const d=await call('start');if(!uuid.test(d.link||''))throw Error('Chưa mở được không gian.');try{sessionStorage.setItem('ht_ss17_intent',JSON.stringify({link:d.link,...intent}));}catch{}location.replace(privatePath+'?t='+encodeURIComponent(d.link));}
  catch(e){note.textContent=e.message;busy=false;}
 }
 const choices=el('div','','ht17-public-grid');
 for(const [glyph,label,intent] of [['🛍','Tự mua sắm','start'],['🏷','Giảm giá','sale'],['💬','Nhắn shop','chat'],['♡','Yêu thích','fav'],['🛒','Đã chọn mua','cart'],['♙','Thẻ khách hàng','register']]){
  const b=btn('',()=>start({op:intent}));nutLon(b,glyph,label);choices.append(b);
 }
 const note=el('p','','ht17-note');note.setAttribute('role','status');
 root.append(choices,btn('Chia sẻ cửa hàng',chiaSeCuaHang,'ht17-share'),note);
 function render(d){apDungGiaoDien(d.giaodien?.config||{});grid.replaceChildren();grid.setAttribute('aria-busy','false');for(const [i,g] of d.groups.entries())grid.append(nutNhom(g,null,d.giaodien?.config||{},()=>start({op:'group',group:String(g.id)}),i<2));}
 try{const c=JSON.parse(localStorage.getItem('ht_ss17_public_menu')||'null');if(c&&Date.now()-c.at<86400000)render(c);}catch{}
 call('menu').then(d=>{render(d);try{localStorage.setItem('ht_ss17_public_menu',JSON.stringify({...d,at:Date.now()}));}catch{}}).catch(e=>{note.textContent=e.message;grid.setAttribute('aria-busy','false');grid.append(btn('Tải lại nhóm hàng',()=>location.reload()));});
}
let activeDialog;
export async function moTheV17(link){
 if(activeDialog?.open)return;
 const dialog=el('dialog','','ht17-member-dialog'),body=el('div');activeDialog=dialog;
 dialog.append(el('h2','Thẻ khách hàng'),btn('Đóng',()=>dialog.close(),'ht17-share'),body);document.body.append(dialog);dialog.addEventListener('close',()=>{dialog.remove();activeDialog=null;},{once:true});dialog.showModal();
 async function draw(){
  body.replaceChildren(el('p','Đang kiểm tra…'));
  try{
   const d=await call('status',{link});if(!dialog.open)return;body.replaceChildren();
   if(d.status==='confirmed'){
    const k=d.customer;body.append(el('h3',k.tenkh),el('p','Mã khách: '+k.makh),el('strong',Number(k.diem_hientai||0).toLocaleString('vi-VN')+' điểm'),el('p','Dùng số điện thoại để tích điểm. Trừ điểm qua thẻ chính đã xác thực tại shop.'));
    const canvas=el('canvas');canvas.setAttribute('aria-label','QR mã khách');body.append(canvas);
    try{if(!window.QRious)await new Promise((ok,no)=>{const s=el('script');s.src='/scripts/qrious.min.js';s.onload=ok;s.onerror=no;document.head.append(s);});new window.QRious({element:canvas,value:k.makh,size:256,padding:20,level:'M'});}catch{canvas.remove();}
    if(!d.joined){const group=window.HT_ZALO?.getActiveGroup?.(),u=group?.url||window.HT_ZALO?.getGroupUrl?.();if(/^https:\/\/zalo\.me\/g\//.test(u||'')){const a=el('a','Tham gia cộng đồng khuyến mại');a.href=u;a.target='_blank';a.rel='noopener noreferrer';body.append(a);}}
   }else if(d.status==='pending'&&Date.parse(d.expires)>Date.now()){
    body.append(el('p','Chờ shop xác nhận số điện thoại '+d.phone+'. Bạn vẫn mua sắm bình thường.'),el('p','Mã xác nhận tại shop:'),el('strong',d.code,'ht17-code'),el('p','Chỉ đưa mã này cho nhân viên khi xác nhận đúng số điện thoại.'),btn('Kiểm tra lại',draw));
   }else{
    body.append(el('p','Đăng ký để shop chăm sóc và gắn thẻ thành viên. Bạn vẫn có thể mua sắm mà không đăng ký.'));
    const name=el('input'),phone=el('input'),label=el('label'),check=el('input'),note=el('p');
    name.placeholder='Tên khách hàng';name.maxLength=120;name.autocomplete='name';name.setAttribute('aria-label','Tên khách hàng');phone.placeholder='Số điện thoại';phone.inputMode='tel';phone.maxLength=10;phone.autocomplete='tel';phone.setAttribute('aria-label','Số điện thoại');check.type='checkbox';label.append(check,document.createTextNode(' Tôi xác nhận đây là số điện thoại của mình.'));
    const submit=btn('Đăng ký',async()=>{submit.disabled=true;try{await call('register',{link,name:name.value,phone:phone.value,confirm:check.checked});await draw();}catch(e){note.textContent=e.message;}finally{submit.disabled=false;}});
    body.append(name,phone,label,submit,note);
   }
  }catch(e){body.replaceChildren(el('p',e.message),btn('Thử lại',draw));}
 }
 await draw();
}

// Checkout for a guest: contact claim does NOT grant membership, balance or invoice access.
export async function lienHeDatHang19a(link){
 const d=await call('status',{link});
 if(d.status==='confirmed')return true;
 if(activeDialog?.open)return false;
 return new Promise(resolve=>{
  let accepted=false;
  const dialog=el('dialog','','ht17-member-dialog');activeDialog=dialog;
  dialog.addEventListener('close',()=>{dialog.remove();activeDialog=null;resolve(accepted);},{once:true});
  const name=el('input'),phone=el('input'),check=el('input'),label=el('label'),note=el('p');
  name.placeholder='Tên khách hàng';name.maxLength=120;name.autocomplete='name';name.value=d.name||'';name.setAttribute('aria-label','Tên khách hàng');
  phone.placeholder='Số điện thoại';phone.type='tel';phone.maxLength=10;phone.autocomplete='tel';phone.value=d.phone||'';phone.setAttribute('aria-label','Số điện thoại');
  check.type='checkbox';label.append(check,document.createTextNode(' Tôi xác nhận thông tin liên hệ này để shop xử lý đơn.'));
  const ok=btn('Tiếp tục đặt hàng',async()=>{
   const n=name.value.trim(),p=phone.value.trim();
   if(!n||n.length>120||!/^0\d{9}$/.test(p)||!check.checked){note.textContent='Nhập tên, số điện thoại 10 số và tích xác nhận.';return;}
   ok.disabled=true;try{
    if(d.status!=='pending'||d.name!==n||d.phone!==p){
     const r=await call('register',{link,name:n,phone:p,confirm:true});
     if(r.status!=='confirmed'&&(r.status!=='pending'||r.phone!==p||r.name!==n))throw Error('Chưa lưu được liên hệ. Vui lòng thử lại.');
    }
    accepted=true;dialog.close();
   }catch(e){note.textContent=e.message;ok.disabled=false;}
  });
  dialog.append(el('h2','Thông tin nhận đơn'),el('p','Shop dùng tên và số điện thoại để liên lạc về đơn này. Không cấp quyền thẻ thành viên hoặc trừ điểm tự động.'),name,phone,label,ok,btn('Hủy',()=>dialog.close(),'ht17-share'),note);
  document.body.append(dialog);dialog.showModal();
 });
}
