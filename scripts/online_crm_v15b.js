import {renderGuests} from './online_crm_khach_v17.js?v=19a3';
// CRM V1.5B. No customer tokens, localStorage, direct DB access or extra polling.
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=String(text);if(cls)n.className=cls;return n;};
const btn=(text,fn,cls='crm15-btn')=>{const b=el('button',text,cls);b.type='button';b.onclick=fn;return b;};
const num=x=>x==null?'—':Number(x).toLocaleString('vi-VN');
const cash=x=>x==null?'—':num(x)+' đ';
const stamp=x=>!x||!Number.isFinite(Date.parse(x))?'—':new Date(x).toLocaleString('vi-VN');
const norm=x=>String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/đ/g,'d');
const code=x=>/^0[0-9]{9}$/.test(x||'');
const online=r=>r.is_open&&Date.parse(r.khach_hoat_dong_luc)>Date.now()-50000;
const needs=r=>r.is_open&&(['can_nhan_vien','het_han_muc'].includes(r.ai_trang_thai)||r.mua_sam_da_gui>=100);
const row=(k,v)=>{const w=el('div',null,'crm15-kv');w.append(el('span',k),el('strong',v??'—'));return w;};
const section=(heading)=>{const s=el('section',null,'crm15-card');s.append(el('h3',heading));return s;};
const mini=(label,value)=>{const a=el('div',null,'crm15-stat');a.append(el('small',label),el('strong',value));return a;};
const icon=(name)=>{const s=el('span',name,'crm15-icon');s.setAttribute('aria-hidden','true');return s;};
export function groupCustomers(rows){
 const m=new Map();
 for(const r of rows||[]){if(!r?.id)continue;const k=code(r.makh)?r.makh:'gio:'+r.gio_id;const old=m.get(k);if(!old){m.set(k,{...r,unread:!!r.unread,online:!!online(r),needs:!!needs(r),count:1});continue;}
 const use=Number(!!r.is_open)>Number(!!old.is_open)||(!!r.is_open===!!old.is_open&&Date.parse(r.last_activity)>Date.parse(old.last_activity));
 const combined={unread:old.unread||!!r.unread,online:old.online||!!online(r),needs:old.needs||!!needs(r),count:old.count+1,last_activity:Date.parse(r.last_activity)>Date.parse(old.last_activity)?r.last_activity:old.last_activity};
 m.set(k,{...(use?r:old),...combined});}
 return [...m.values()].sort((a,b)=>Number(b.unread||b.needs)-Number(a.unread||a.needs)||(Date.parse(b.last_activity)||0)-(Date.parse(a.last_activity)||0));
}
export function mountCRM({api,user,openLegacy,openSpace,openRoom,openMessages,openCart,openPOS,returnCRM}){
 const root=document.getElementById('crm15Root'),app=document.getElementById('app');
 const content=root.querySelector('.crm15-content'),nav=root.querySelector('nav'),status=root.querySelector('.crm15-status');
 const call=(op,params={})=>api('smart_crm_v15b',{op,...params});
 let view='home',seq=0,live=true,snapshot=null,customerPage=0,customerKeyword='',orderPage=0,orderMode='sent',orderCustomer=null,filter='all',profileCode=null,lastRefresh=null;
 const guestInfo=new Map(),selectedGuests=new Set(),archivedHere=new Set();
 let classAt=0,classSig='',classBusy=false,archiveBusy=false,careNotice='',guestFilter='cho';
 const guestApi=(op,args={})=>api('smartshop_quan_ly_v17',{op,...args});
 function careRows(){return groupCustomers((snapshot||[]).filter(x=>!archivedHere.has(x.gio_id)));}
 async function classifyCare(groups){
  if(!user.admin||classBusy||archiveBusy)return;
  const ids=[...new Set(groups.map(x=>x.gio_id).filter(Boolean))].slice(0,100),sig=ids.slice().sort().join(',');
  if(!ids.length||sig===classSig&&Date.now()-classAt<20000)return;
  classBusy=true;
  try{const d=await guestApi('phan_loai',{ids});if(!live)return;guestInfo.clear();for(const r of d.rows||[])guestInfo.set(r.id,r);classSig=sig;classAt=Date.now();for(const id of selectedGuests)if(!guestInfo.get(id)?.can_archive)selectedGuests.delete(id);}
  catch(e){guestInfo.clear();selectedGuests.clear();careNotice=e.message;classSig=sig;classAt=Date.now();}
  finally{classBusy=false;if(live&&view==='care'&&app.dataset.crmMode==='crm'&&!archiveBusy)care();}
 }
 async function archiveGuests(ids){
  if(!user.admin||archiveBusy||!ids.length||ids.length>30||ids.some(id=>!guestInfo.get(id)?.can_archive))return;
  if(!confirm('Xóa khỏi danh sách '+ids.length+' không gian vãng lai đã chọn? Link sẽ mất hiệu lực, thiết bị được giải phóng; lịch sử vẫn giữ.'))return;
  const warn=ids.some(id=>guestInfo.get(id)?.has_chat||guestInfo.get(id)?.active);
  if(warn&&!confirm('Có khách đang hoạt động hoặc đã có hội thoại. Anh/chị chắc chắn vẫn muốn lưu trữ các không gian này?'))return;
  archiveBusy=true;
  try{const d=await guestApi('xoa_nhap',{ids,confirm:true,confirmChat:warn});if(!live)return;for(const id of ids){archivedHere.add(id);selectedGuests.delete(id);guestInfo.delete(id);}careNotice='Đã lưu trữ '+d.count+' không gian. Thiết bị sẽ được giải phóng khi mở lại.';}
  catch(e){careNotice=e.message;selectedGuests.clear();}
  finally{archiveBusy=false;classAt=0;if(live&&view==='care')care();}
 }

 const tabs=[['home','⌂','Trang chủ'],['customers','♙','Khách hàng'],['messages','▤','Tin nhắn'],['orders','▧','Đơn hàng'],['care','♡','Chăm sóc']];
 for(const [key,glyph,label] of tabs){const b=btn('',()=>key==='messages'?openMessages():show(key),'crm15-tab');b.dataset.view=key;b.append(icon(glyph),el('span',label));nav.append(b);}
 function active(key){for(const b of nav.children){if(b.dataset.view===key)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');}}
 function fail(msg){status.textContent=msg||'Không tải được dữ liệu.';status.classList.add('crm15-error');}
 function clear(){status.textContent='';status.classList.remove('crm15-error');}
 function top(title,sub){const h=el('div',null,'crm15-title');h.append(el('h2',title));if(sub)h.append(el('p',sub));return h;}
 function busyBox(){return el('p','Đang tải dữ liệu…','crm15-muted');}
 function empty(msg){return el('p',msg,'crm15-muted');}
 function buttons(...a){const w=el('div',null,'crm15-actions');w.append(...a);return w;}
 function customerCard(r,{directory=false}={}){
  const w=el('article',null,'crm15-person');const body=el('div',null,'crm15-person-data');
  body.append(el('strong',r.tenkh||r.tieu_de||'Khách chưa gắn mã'),el('small',[r.makh,r.diadiem?.toUpperCase(),r.hang_khach].filter(Boolean).join(' · ')));
  if(directory)body.append(el('small','Điểm: '+num(r.diem_hientai)+' · Đã mua: '+num(r.so_lan_mua)+(r.gio_id?' · Có không gian':'')));
  else {const state=[r.online?'Đang mua sắm':'',r.unread?'Chưa đọc':'',r.needs?'Cần hỗ trợ':''].filter(Boolean).join(' · ')||'Hoạt động '+stamp(r.last_activity);body.append(el('small',state,'crm15-state'));}
  const av=el('span',String(r.tenkh||r.tieu_de||'KH').trim().split(/\s+/).slice(-2).map(x=>x[0]).join('').toUpperCase().slice(0,2),'crm15-avatar');w.append(av,body);
  const actions=buttons();if(code(r.makh))actions.append(btn('Hồ sơ',()=>showProfile(r.makh)));
  if(!directory&&r.id)actions.append(btn('Nhắn tin',()=>openRoom(r.id),'crm15-btn secondary'));
  if(!directory&&view==='care'&&user.admin){
   const info=guestInfo.get(r.gio_id);
   if(info?.kind==='guest')body.append(el('small',info.has_order?'Khách vãng lai · Có đơn, không xóa':info.can_archive?'Khách vãng lai · Có thể lưu trữ':'Khách vãng lai · Đã có thông tin, không xóa'));
   if(info?.kind==='pending')body.append(el('small','Đang chờ xác nhận số điện thoại'));
   if(info?.can_archive){const check=el('input');check.type='checkbox';check.checked=selectedGuests.has(r.gio_id);check.disabled=archiveBusy;check.setAttribute('aria-label','Chọn '+(r.tieu_de||'không gian'));check.onchange=()=>{if(check.checked){if(selectedGuests.size>=30){check.checked=false;return alert('Tối đa 30 không gian mỗi lần.');}selectedGuests.add(r.gio_id);}else selectedGuests.delete(r.gio_id);const b=content.querySelector('[data-archive-selected]');if(b){b.textContent='Lưu trữ đã chọn ('+selectedGuests.size+')';b.disabled=archiveBusy||!selectedGuests.size;}};
    const remove=btn('Xóa không gian',()=>archiveGuests([r.gio_id]),'crm15-btn danger');remove.disabled=archiveBusy;actions.append(check,remove);}
  }
  if(directory)actions.append(btn(r.gio_id?'Mở / gửi link':'Tạo không gian',()=>openSpace(r.makh),'crm15-btn secondary'));
  w.append(actions);return w;
 }
 function home(){
  const groups=careRows();const kw=el('input');kw.type='search';kw.placeholder='Tìm tên khách / số điện thoại';kw.maxLength=100;kw.setAttribute('aria-label','Tìm khách hàng');
  const f=el('form',null,'crm15-search');const search=el('button','Tìm khách','crm15-btn');search.type='submit';f.append(kw,search);f.onsubmit=e=>{e.preventDefault();customerKeyword=kw.value.trim();customerPage=0;show('customers');};
  const header=top('Trung tâm khách hàng','Quản lý mua sắm, tư vấn và đơn hàng trên cùng một hồ sơ.');
  const welcome=el('div',null,'crm15-welcome');welcome.append(header,f,btn('＋ Tạo / mở không gian khách hàng',()=>openSpace(),'crm15-btn gold'));
  if(user.admin)welcome.append(btn('Khách online / Cửa hàng công khai',()=>{guestFilter='cho';show('guests');},'crm15-btn secondary'));
  const stats=el('div',null,'crm15-metrics');
  for(const [label,val,fn] of [['Chưa đọc',snapshot?groups.filter(x=>x.unread).length:'—',()=>openMessages('unread')],['Đang mua sắm',snapshot?groups.filter(x=>x.online).length:'—',()=>openMessages('online')],['Cần hỗ trợ',snapshot?groups.filter(x=>x.needs).length:'—',()=>{filter='needs';show('care');}],['Đơn khách gửi','Xem đơn',()=>{orderCustomer=null;orderPage=0;orderMode='sent';show('orders');}]]){const b=btn('',fn,'crm15-metric');b.append(el('small',label),el('strong',val));stats.append(b);}
  const recent=section('Khách hàng gần đây');recent.append(el('p',snapshot?'Gộp theo mã khách từ tối đa 100 không gian được cấp quyền. Cập nhật '+stamp(lastRefresh):'Đang đợi dữ liệu hội thoại…','crm15-muted'));
  if(snapshot&&!groups.length)recent.append(empty('Chưa có khách tương tác trong danh sách.'));
  for(const r of groups.slice(0,8))recent.append(customerCard(r));
  recent.append(buttons(btn('Xem khách hàng',()=>show('customers')),btn('Tin nhắn',()=>openMessages(),'crm15-btn secondary')));
  content.replaceChildren(welcome,stats,recent);
 }
 function pager(container,p,more,fn){const controls=buttons();const prev=btn('‹ Trang trước',()=>fn(p-1),'crm15-btn secondary');prev.disabled=p===0;const next=btn('Trang sau ›',()=>fn(p+1),'crm15-btn secondary');next.disabled=!more||p>=10000;controls.append(prev,el('span','Trang '+(p+1)),next);container.append(controls);}
 async function customers(){
  const n=++seq,head=top('Khách hàng',user.admin?'Danh mục khách hàng chung của HOÀNTUYẾT.':'Không gian chính do bạn quản lý. Dùng Tin nhắn để tìm phiên tư vấn cũ.');
  const s=el('form',null,'crm15-search'),input=el('input');input.type='search';input.value=customerKeyword;input.placeholder=user.admin?'Tên khách / số điện thoại':'SĐT / tên trong phiên gần đây';input.maxLength=100;input.setAttribute('aria-label','Tìm khách');
  const submit=el('button','Tìm','crm15-btn');submit.type='submit';s.append(input,submit);s.onsubmit=e=>{e.preventDefault();customerKeyword=input.value.trim();customerPage=0;void customers();};
  const list=section('Danh sách');list.append(busyBox());
  content.replaceChildren(head,s,buttons(btn('＋ Tạo / mở khách hàng',()=>openSpace(code(input.value.trim())?input.value.trim():undefined),'crm15-btn gold'),btn('Giỏ và bộ lọc cũ',()=>openLegacy('history'),'crm15-btn secondary')),list);
  if(!user.admin&&customerKeyword&&!/^[0-9]{1,10}$/.test(customerKeyword)){
   list.replaceChildren(el('h3','Tìm tên trong các phiên đã tải'),el('p','Chỉ tìm trong tối đa 100 không gian được cấp quyền; dùng công cụ giỏ để tìm thêm.','crm15-muted'));
   const q=norm(customerKeyword),match=groupCustomers(snapshot||[]).filter(x=>norm([x.tenkh,x.tieu_de].join(' ')).includes(q));
   for(const r of match)list.append(customerCard(r));if(!match.length)list.append(empty('Không có kết quả trong các phiên đã tải.'));return;
  }
  try{const d=await call('customers',{page:customerPage,keyword:customerKeyword});if(!live||n!==seq)return;list.replaceChildren(el('h3','Danh sách khách hàng'));
   for(const r of d.rows||[])list.append(customerCard(r,{directory:true}));
   if(!d.rows?.length)list.append(empty('Không có khách phù hợp trong trang này. Có thể tạo hoặc mở khách theo số điện thoại.'));
   pager(list,d.page,d.more,p=>{customerPage=p;void customers();});
  }catch(e){if(n===seq&&live){list.replaceChildren(empty(e.message));list.append(btn('Thử lại',()=>customers()));}}
 }
 function lineItems(items){const list=el('div',null,'crm15-lines');let total=0,known=true;for(const x of Array.isArray(items)?items:[]){const q=Number(x.so_luong??1),v=Number(x.gia);if(!Number.isFinite(q)||!Number.isFinite(v)||x.gia==null)known=false;else total+=q*v;list.append(row([x.ten||x.masp,'Size '+(x.size||'—'),'SL '+num(q)].join(' · '),Number.isFinite(v)&&Number.isFinite(q)&&x.gia!=null?cash(q*v):'Chưa rõ giá'));}list.append(row('Tạm tính theo đơn khách',known?cash(total):'Chưa đủ dữ liệu'));return list;}
 function orderCard(o){
  const w=el('article',null,'crm15-order');w.append(el('strong',o.tieu_de||o.makh||'Đơn online'),el('small',[o.makh,o.diadiem?.toUpperCase(),stamp(o.luc),'Mã '+String(o.ma_don).slice(0,8)].filter(Boolean).join(' · ')));
  w.append(el('span',o.status==='nhap'?'Đang chọn · chưa gửi':o.status==='da_doi_chieu'?'Đã đối chiếu hóa đơn POS':'Đã gửi · chưa đối chiếu POS','crm15-state'));
  const d=el('details');d.append(el('summary',(o.items?.length||0)+' dòng sản phẩm · Xem chi tiết'),lineItems(o.items));if(o.sohd)d.append(row('Hóa đơn POS',o.sohd));w.append(d);
  if(o.lien_he?.phone)w.append(el('strong','Liên hệ: '+(o.lien_he.ten||'')+' · '+o.lien_he.phone),el('small','Số điện thoại khách tự khai · Chưa xác minh thẻ'));
  const a=buttons(btn('Mở hội thoại / xử lý đơn',()=>openRoom(o.phong_id)));if(code(o.makh))a.append(btn('Hồ sơ khách',()=>showProfile(o.makh),'crm15-btn secondary'));w.append(a);return w;
 }
 async function orders(){
  const n=++seq,list=section('Danh sách đơn hàng');list.append(busyBox());
  const head=top(orderCustomer?'Đơn của '+orderCustomer:'Trung tâm đơn hàng','Đơn online không tự trừ tồn, thu tiền hoặc ghi nhận điểm. Xử lý / đối chiếu theo quy trình POS hiện hành.');
  const a=buttons(btn('Đơn đã gửi',()=>{orderMode='sent';orderPage=0;void orders();},'crm15-btn '+(orderMode==='sent'?'gold':'secondary')),btn('Đang chọn',()=>{orderMode='draft';orderPage=0;void orders();},'crm15-btn '+(orderMode==='draft'?'gold':'secondary')),btn('Tải lại',()=>orders(),'crm15-btn secondary'));
  if(orderCustomer)a.append(btn('Tất cả khách',()=>{orderCustomer=null;orderPage=0;void orders();},'crm15-btn secondary'));
  content.replaceChildren(head,a,list);
  try{const d=await call('orders',{page:orderPage,mode:orderMode,...(orderCustomer?{makh:orderCustomer}:{})});if(!live||n!==seq)return;
   list.replaceChildren(el('h3',orderMode==='sent'?'Đơn khách đã gửi':'Đơn khách đang chọn'));for(const o of d.rows||[])list.append(orderCard(o));if(!d.rows?.length)list.append(empty('Chưa có đơn phù hợp.'));
   pager(list,d.page,d.more,p=>{orderPage=p;void orders();});
  }catch(e){if(n===seq&&live){list.replaceChildren(empty(e.message));list.append(btn('Thử lại',()=>orders()));}}
 }
 async function showProfile(makh){
  if(!live||!code(makh))return;view='profile';profileCode=makh;returnCRM();active('customers');clear();const n=++seq;content.replaceChildren(top('Hồ sơ khách hàng'),busyBox());window.scrollTo(0,0);
  try{const d=await call('profile',{makh});if(!live||n!==seq)return;const k=d.khach;
   const head=section(k.tenkh||makh);head.append(row('Mã khách',k.makh),row('Hạng khách',k.hang_khach||'—'),row('Lần mua cuối',stamp(k.lan_mua_cuoi)));
   const metrics=el('div',null,'crm15-profile-metrics');metrics.append(mini('Doanh số',cash(k.tong_chi_tieu)),mini('Điểm thưởng',num(k.diem_hientai)),mini('Lần mua',num(k.so_lan_mua)));head.append(metrics);
   const act=buttons(btn('Mở / gửi link không gian',()=>openSpace(k.makh),'crm15-btn gold'),btn('Đơn online',()=>{orderCustomer=k.makh;orderPage=0;orderMode='sent';show('orders');}));
   if(user.admin)act.append(btn('Hóa đơn POS',()=>openPOS(k.makh),'crm15-btn secondary'));
   if(d.device_status)head.append(row('Thiết bị',d.device_status));if(d.community_joined!==null&&d.community_joined!==undefined)head.append(row('Cộng đồng Zalo',d.community_joined?'Đã tham gia':'Chưa tham gia'));
   head.append(act);
   const p=section('Hồ sơ mua sắm');const fields=[['chieu_cao','Chiều cao'],['can_nang','Cân nặng'],['size_ao','Size áo'],['size_quan','Size quần'],['size_giay','Size giày'],['form_mac','Kiểu dáng'],['doi_tuong','Mua cho'],['tuoi','Tuổi'],['nhu_cau','Nhu cầu / khoảng giá']];
   for(const [key,label] of fields){let v=d.profile?.[key];if(v!=null&&typeof v==='object')v='—';p.append(row(label,v||'Chưa khai báo'));}
   p.append(el('small','Dữ liệu khách cung cấp trong các phiên được phép xem. Cập nhật '+stamp(d.profile_at),'crm15-muted'));
   const fav=section('Sản phẩm yêu thích');if(!d.favorites?.length)fav.append(empty('Chưa ghi nhận sản phẩm yêu thích trong các phiên đã tải.'));
   else {const tags=el('div',null,'crm15-tags');for(const x of d.favorites)tags.append(el('span',x));fav.append(tags);}
   fav.append(el('small','Tổng hợp tối đa 50 mã từ các phiên gần đây; không phải danh sách đồng bộ toàn bộ lịch sử.','crm15-muted'));
   const space=section('Không gian / tư vấn');
   for(const c of d.carts||[]){const w=el('div',null,'crm15-space');w.append(el('strong',(c.id===d.main?'Không gian chính · ':'')+(c.tieu_de||c.id.slice(0,8))),el('small',String(c.diadiem||'').toUpperCase()+' · '+stamp(c.updated_at)),btn('Mở giỏ quản lý',()=>openCart(c.id),'crm15-btn secondary'));space.append(w);}
   for(const r of d.rooms||[]){const w=el('div',null,'crm15-space');w.append(el('span',(r.tieu_de||'Phiên tư vấn')+' · '+stamp(r.hoat_dong_cuoi)),btn('Tin nhắn / sản phẩm quan tâm',()=>openRoom(r.id),'crm15-btn secondary'));space.append(w);}
   if(!d.carts?.length)space.append(empty('Chưa có không gian được cấp quyền.'));
   if(d.more_carts||d.more_rooms)space.append(empty('Chỉ hiển thị các không gian và phiên gần đây. Dùng công cụ giỏ / tìm kiếm để xem thêm.'));
   content.replaceChildren(buttons(btn('‹ Khách hàng',()=>show('customers'),'crm15-btn secondary'),btn('Tải lại hồ sơ',()=>showProfile(makh),'crm15-btn secondary')),head,p,fav,space);
   if(user.admin){const care=section('Ghi chú nội bộ');care.append(row('Đồng ý nhận marketing',k.marketing_opt_in===true?'Có':'Chưa xác nhận'),row('Đồng ý nhận Zalo/SMS',k.zalo_sms_opt_in===true?'Có':'Chưa xác nhận'));
    const note=el('textarea');note.rows=5;note.maxLength=2000;note.value=k.ghi_chu_chamsoc||'';note.setAttribute('aria-label','Ghi chú chăm sóc khách hàng');let previous=k.ghi_chu_chamsoc??null;
    const result=el('p','','crm15-muted');const save=btn('Lưu ghi chú',async()=>{if(!live||n!==seq)return;if(!confirm('Lưu ghi chú nội bộ vào hồ sơ khách '+makh+'?'))return;save.disabled=true;try{const d=await call('note',{makh,note:note.value,previous});if(!live||n!==seq)return;previous=d.ghi_chu_chamsoc;note.value=previous||'';result.textContent='Đã lưu trên máy chủ.';}catch(e){if(n===seq)result.textContent=e.message;}finally{save.disabled=false;}});
    care.append(el('p','Dùng ghi chú chăm sóc hiện có. Không ghi mật khẩu, thông tin nhạy cảm hoặc dữ liệu thanh toán.'),note,save,result);content.append(care);
   }
  }catch(e){if(n===seq&&live){content.replaceChildren(top('Hồ sơ khách hàng'),empty(e.message),buttons(btn('‹ Danh sách',()=>show('customers')),btn('Tạo / mở không gian',()=>openSpace(makh),'crm15-btn secondary')));}}
 }
 function care(){
  const groups=careRows(),head=top('Chăm sóc khách hàng','Hàng đợi hỗ trợ thủ công từ hội thoại; chưa tự động gửi tin quảng cáo.');
  const select=el('select');select.setAttribute('aria-label','Lọc khách cần chăm sóc');for(const [v,t] of [['all','Tất cả khách có tương tác'],['needs','Cần nhân viên'],['unread','Tin chưa đọc'],['online','Đang mua sắm'],...(user.admin?[['member','Khách đã đăng ký'],['guest','Khách vãng lai'],['pending','Chờ xác nhận SĐT']]:[])]){const o=el('option',t);o.value=v;select.append(o);}select.value=filter;select.onchange=()=>{filter=select.value;selectedGuests.clear();care();};
  const list=section('Khách hàng cần theo dõi');const data=groups.filter(x=>filter==='all'||( ['member','guest','pending'].includes(filter)?guestInfo.get(x.gio_id)?.kind===filter:!!x[filter]));for(const r of data)list.append(customerCard(r));if(!data.length)list.append(empty(classBusy?'Đang phân loại khách…':snapshot?'Không có khách phù hợp.':'Đang đợi dữ liệu hội thoại…'));
  content.replaceChildren(head,select);
  if(user.admin){const del=btn('Lưu trữ đã chọn ('+selectedGuests.size+')',()=>archiveGuests([...selectedGuests]),'crm15-btn danger');del.dataset.archiveSelected='1';del.disabled=archiveBusy||!selectedGuests.size;
   content.append(buttons(del,btn('Tất cả khách vãng lai',()=>{guestFilter='khach';show('guests');},'crm15-btn secondary'),btn('Không gian đã lưu trữ',()=>{guestFilter='archived';show('guests');},'crm15-btn secondary'),btn('Tải lại phân loại',()=>{classAt=0;careNotice='';care();},'crm15-btn secondary')));
   if(careNotice)content.append(el('p',careNotice,'crm15-muted'));
  }
  content.append(list);if(user.admin)void classifyCare(groups);
 }
 function show(key='home'){if(!live)return;seq++;view=key;returnCRM();clear();active(key);if(key==='home')home();else if(key==='customers')void customers();else if(key==='orders')void orders();else if(key==='care')care();else if(key==='guests'&&user.admin)void renderGuests({api,content,openRoom,initialFilter:guestFilter,onArchived:ids=>{for(const id of ids)archivedHere.add(id);classAt=0;}});window.scrollTo(0,0);}
 function refreshRows(rows){if(!live)return;snapshot=Array.isArray(rows)?rows.slice():[];lastRefresh=Date.now();if(app.dataset.crmMode==='crm'&&view==='home'&&!content.contains(document.activeElement))home();else if(app.dataset.crmMode==='crm'&&view==='care'&&!content.contains(document.activeElement))care();}
 function resume(){if(view==='profile'&&profileCode)void showProfile(profileCode);else show(view);}
 window.addEventListener('ht-online-v2-het-phien',()=>{live=false;seq++;snapshot=null;content.replaceChildren();root.hidden=true;},{once:true});
 return {show,showProfile,refreshRows,resume,showOrders(){orderCustomer=null;orderPage=0;orderMode='sent';show('orders');}};
}
