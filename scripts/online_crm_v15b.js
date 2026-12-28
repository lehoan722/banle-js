import {renderGuests} from './online_crm_khach_v17.js?v=19a4';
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
 let view='home',seq=0,live=true,snapshot=null,customerPage=0,customerKeyword='',orderPage=0,orderMode='sent',orderCustomer=null,orderRoom=null,filter='needs',profileCode=null,lastRefresh=null;
 const archivedHere=new Set();
 let guestFilter='khach';
 function careRows(){return groupCustomers((snapshot||[]).filter(x=>!archivedHere.has(x.gio_id)));}
 const customerTabs=(key)=>buttons(
  btn('Thành viên',()=>show('customers'),'crm15-btn '+(key==='member'?'gold':'secondary')),
  ...(user.admin?[['khach','Vãng lai'],['cho','Chờ xác nhận'],['archived','Lưu trữ']].map(([v,t])=>btn(t,()=>{guestFilter=v;show('guests');},'crm15-btn '+(key===v?'gold':'secondary'))):[]));
 const tabs=[['home','⌂','Trang chủ'],['customers','♙','Khách hàng'],['messages','▤','Tin nhắn'],['orders','▧','Đơn hàng'],['care','♡','Chăm sóc']];
 for(const [key,glyph,label] of tabs){const b=btn('',()=>{if(key==='messages')openMessages();else if(key==='orders'){orderCustomer=null;orderRoom=null;orderPage=0;orderMode='sent';show(key);}else show(key);},'crm15-tab');b.dataset.view=key;b.append(icon(glyph),el('span',label));if(key==='messages'){const count=el('small','','crm19-unread');count.hidden=true;b.append(count);}nav.append(b);}
 function active(key){for(const b of nav.children){if(b.dataset.view===(['profile','guests'].includes(key)?'customers':key==='publicConfig'?'':key))b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');}}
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
  if(directory)actions.append(btn(r.gio_id?'Mở / gửi link':'Tạo không gian',()=>openSpace(r.makh),'crm15-btn secondary'));
  w.append(actions);return w;
 }
 function home(){
  const groups=careRows();const kw=el('input');kw.type='search';kw.placeholder='Tìm tên khách / số điện thoại';kw.maxLength=100;kw.setAttribute('aria-label','Tìm khách hàng');
  const f=el('form',null,'crm15-search');const search=el('button','Tìm khách','crm15-btn');search.type='submit';f.append(kw,search);f.onsubmit=e=>{e.preventDefault();customerKeyword=kw.value.trim();customerPage=0;show('customers');};
  const header=top('Tổng quan công việc','Theo dõi khách và đơn hàng trong phạm vi được cấp quyền.');
  const welcome=el('div',null,'crm15-welcome');welcome.append(header,f,btn('＋ Tạo / mở không gian khách hàng',()=>openSpace(),'crm15-btn gold'));
  
  const stats=el('div',null,'crm15-metrics');
  for(const [label,val,fn] of [['Chưa đọc',snapshot?groups.filter(x=>x.unread).length:'—',()=>openMessages('unread')],['Đang mua sắm',snapshot?groups.filter(x=>x.online).length:'—',()=>{filter='online';show('care');}],['Cần hỗ trợ',snapshot?groups.filter(x=>x.needs).length:'—',()=>{filter='needs';show('care');}],['Đơn khách gửi','Xem đơn',()=>{orderCustomer=null;orderRoom=null;orderPage=0;orderMode='sent';show('orders');}],...(user.admin?[['Chờ xác nhận SĐT','Xem yêu cầu',()=>{guestFilter='cho';show('guests');}]]:[])]){const b=btn('',fn,'crm15-metric');b.append(el('small',label),el('strong',val));stats.append(b);}
  const recent=section('Công việc ưu tiên');recent.append(el('p',snapshot?'Gộp theo mã khách từ tối đa 100 không gian được cấp quyền. Cập nhật '+stamp(lastRefresh):'Đang đợi dữ liệu hội thoại…','crm15-muted'));
  if(snapshot&&!groups.some(x=>x.unread||x.needs||x.online))recent.append(empty('Chưa có công việc ưu tiên trong danh sách.'));
  for(const r of groups.filter(x=>x.unread||x.needs||x.online).slice(0,8))recent.append(customerCard(r));
  recent.append(buttons(btn('Xem khách hàng',()=>show('customers')),btn('Tin nhắn',()=>openMessages(),'crm15-btn secondary')));
  content.replaceChildren(welcome,stats,recent);
 }
 function pager(container,p,more,fn){const controls=buttons();const prev=btn('‹ Trang trước',()=>fn(p-1),'crm15-btn secondary');prev.disabled=p===0;const next=btn('Trang sau ›',()=>fn(p+1),'crm15-btn secondary');next.disabled=!more||p>=10000;controls.append(prev,el('span','Trang '+(p+1)),next);container.append(controls);}
 async function customers(){
  const n=++seq,head=top('Khách hàng',user.admin?'Danh mục khách hàng chung của HOÀNTUYẾT.':'Không gian chính do bạn quản lý. Dùng Tin nhắn để tìm phiên tư vấn cũ.');
  const s=el('form',null,'crm15-search'),input=el('input');input.type='search';input.value=customerKeyword;input.placeholder=user.admin?'Tên khách / số điện thoại':'SĐT / tên trong phiên gần đây';input.maxLength=100;input.setAttribute('aria-label','Tìm khách');
  const submit=el('button','Tìm','crm15-btn');submit.type='submit';s.append(input,submit);s.onsubmit=e=>{e.preventDefault();customerKeyword=input.value.trim();customerPage=0;void customers();};
  const list=section('Danh sách');list.append(busyBox());
  content.replaceChildren(head,customerTabs('member'),s,buttons(btn('＋ Tạo / mở khách hàng',()=>openSpace(code(input.value.trim())?input.value.trim():undefined),'crm15-btn gold'),btn('Thẻ khách / QR',()=>document.getElementById('onlineMemberCard').click(),'crm15-btn secondary')),list);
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
  const d=el('details');d.append(el('summary',(o.items?.length||0)+' dòng sản phẩm · Xem chi tiết'),lineItems(o.items));if(o.sohd)d.append(row('Hóa đơn POS',o.sohd));const total=(o.items||[]).reduce((t,x)=>x.gia==null||!Number.isFinite(Number(x.gia))||!Number.isFinite(Number(x.so_luong??1))?NaN:t+Number(x.gia)*Number(x.so_luong??1),0);w.append(el('strong',Number.isFinite(total)?'Tạm tính: '+cash(total):'Tạm tính: chưa đủ dữ liệu'),d);
  if(o.lien_he?.phone)w.append(el('strong','Liên hệ: '+(o.lien_he.ten||'')+' · '+o.lien_he.phone),el('small','Số điện thoại khách tự khai · Chưa xác minh thẻ'));
  const a=buttons(btn(o.status==='nhap'?'Nhắn khách':'Mở hội thoại / xử lý đơn',()=>openRoom(o.phong_id)));if(code(o.makh))a.append(btn('Hồ sơ khách',()=>showProfile(o.makh),'crm15-btn secondary'));w.append(a);return w;
 }
 async function orders(){
  const n=++seq,list=section('Danh sách đơn hàng');list.append(busyBox());
  const head=top(orderRoom?'Đơn của hội thoại':orderCustomer?'Đơn của '+orderCustomer:'Trung tâm đơn hàng','Đơn online không tự trừ tồn, thu tiền hoặc ghi nhận điểm. Xử lý / đối chiếu theo quy trình POS hiện hành.');
  const a=buttons(btn('Chờ xử lý',()=>{orderMode='sent';orderPage=0;void orders();},'crm15-btn '+(orderMode==='sent'?'gold':'secondary')),btn('Đang chọn',()=>{orderMode='draft';orderPage=0;void orders();},'crm15-btn '+(orderMode==='draft'?'gold':'secondary')),btn('Đã đối chiếu',()=>{orderMode='done';orderPage=0;void orders();},'crm15-btn '+(orderMode==='done'?'gold':'secondary')),btn('Tải lại',()=>orders(),'crm15-btn secondary'));
  if(orderCustomer||orderRoom)a.append(btn('Tất cả khách',()=>{orderCustomer=null;orderRoom=null;orderPage=0;void orders();},'crm15-btn secondary'));
  content.replaceChildren(head,a,list);
  try{const d=await call('orders',{page:orderPage,mode:orderMode==='sent'?'pending':orderMode,...(orderCustomer?{makh:orderCustomer}:{}),...(orderRoom?{phong_id:orderRoom}:{})});if(!live||n!==seq)return;
   list.replaceChildren(el('h3',orderMode==='draft'?'Đơn khách đang chọn':orderMode==='done'?'Đơn đã đối chiếu':'Đơn khách đã gửi'));
   const visible=d.rows||[];
   for(const o of visible)list.append(orderCard(o));if(!visible.length)list.append(empty('Trang này chưa có đơn phù hợp.'));
   pager(list,d.page,d.more,p=>{orderPage=p;void orders();});
  }catch(e){if(n===seq&&live){list.replaceChildren(empty(e.message));list.append(btn('Thử lại',()=>orders()));}}
 }
 async function showProfile(makh){
  if(!live||!code(makh))return;view='profile';profileCode=makh;returnCRM();active('customers');clear();const n=++seq;content.replaceChildren(top('Hồ sơ khách hàng'),busyBox());window.scrollTo(0,0);
  try{const d=await call('profile',{makh});if(!live||n!==seq)return;const k=d.khach;
   const head=section(k.tenkh||makh);head.append(row('Mã khách',k.makh),row('Hạng khách',k.hang_khach||'—'),row('Lần mua cuối',stamp(k.lan_mua_cuoi)));
   const metrics=el('div',null,'crm15-profile-metrics');metrics.append(mini('Doanh số',cash(k.tong_chi_tieu)),mini('Điểm thưởng',num(k.diem_hientai)),mini('Lần mua',num(k.so_lan_mua)));head.append(metrics);
   const act=buttons(btn('Mở / gửi link không gian',()=>openSpace(k.makh),'crm15-btn gold'),btn('Đơn online',()=>{orderCustomer=k.makh;orderRoom=null;orderPage=0;orderMode='sent';show('orders');}));
   if(user.admin)act.append(btn('Hóa đơn POS',()=>openPOS(k.makh),'crm15-btn secondary'));
   if(d.device_status)head.append(row('Thiết bị',d.device_status));if(d.community_joined!==null&&d.community_joined!==undefined)head.append(row('Cộng đồng Zalo',d.community_joined?'Đã tham gia':'Chưa tham gia'));
   head.append(act);
   const p=section('Hồ sơ size và nhu cầu');const fields=[['chieu_cao','Chiều cao'],['can_nang','Cân nặng'],['size_ao','Size áo'],['size_quan','Size quần'],['size_giay','Size giày'],['form_mac','Kiểu dáng'],['doi_tuong','Mua cho'],['tuoi','Tuổi'],['nhu_cau','Nhu cầu / khoảng giá']];
   for(const [key,label] of fields){let v=d.profile?.[key];if(v!=null&&typeof v==='object')v='—';p.append(row(label,v||'Chưa khai báo'));}
   p.append(el('small','Dữ liệu khách cung cấp trong các phiên được phép xem. Cập nhật '+stamp(d.profile_at),'crm15-muted'));
   const fav=section('Sản phẩm yêu thích');if(!d.favorites?.length)fav.append(empty('Chưa ghi nhận sản phẩm yêu thích trong các phiên đã tải.'));
   else {const tags=el('div',null,'crm15-tags');for(const x of d.favorites)tags.append(el('span',x));fav.append(tags);}
   fav.append(el('small','Tổng hợp tối đa 50 mã từ các phiên gần đây; không phải danh sách đồng bộ toàn bộ lịch sử.','crm15-muted'));
   const space=section('Không gian, bộ mẫu và lịch sử tư vấn');
   for(const c of d.carts||[]){const w=el('div',null,'crm15-space');w.append(el('strong',(c.id===d.main?'Không gian chính · ':'')+(c.tieu_de||c.id.slice(0,8))),el('small',String(c.diadiem||'').toUpperCase()+' · '+stamp(c.updated_at)),btn('Mở giỏ quản lý',()=>openCart(c.id),'crm15-btn secondary'));space.append(w);}
   for(const r of d.rooms||[]){const w=el('div',null,'crm15-space');w.append(el('span',(r.tieu_de||'Phiên tư vấn')+' · '+stamp(r.hoat_dong_cuoi)),btn('Tin nhắn / sản phẩm quan tâm',()=>openRoom(r.id),'crm15-btn secondary'));space.append(w);}
   if(!d.carts?.length)space.append(empty('Chưa có không gian được cấp quyền.'));
   if(d.more_carts||d.more_rooms)space.append(empty('Chỉ hiển thị các không gian và phiên gần đây. Dùng công cụ giỏ / tìm kiếm để xem thêm.'));
   const fold=(node)=>{const d=el('details',null,'crm15-card crm19-fold');const h=node.querySelector('h3');d.append(el('summary',h.textContent));h.remove();d.append(...node.childNodes);return d;};
   content.replaceChildren(buttons(btn('‹ Khách hàng',()=>show('customers'),'crm15-btn secondary'),btn('Tải lại hồ sơ',()=>showProfile(makh),'crm15-btn secondary')),head,fold(p),fold(fav),fold(space));
   if(user.admin){const care=section('Ghi chú nội bộ');care.append(row('Đồng ý nhận marketing',k.marketing_opt_in===true?'Có':'Chưa xác nhận'),row('Đồng ý nhận Zalo/SMS',k.zalo_sms_opt_in===true?'Có':'Chưa xác nhận'));
    const note=el('textarea');note.rows=5;note.maxLength=2000;note.value=k.ghi_chu_chamsoc||'';note.setAttribute('aria-label','Ghi chú chăm sóc khách hàng');let previous=k.ghi_chu_chamsoc??null;
    const result=el('p','','crm15-muted');const save=btn('Lưu ghi chú',async()=>{if(!live||n!==seq)return;if(!confirm('Lưu ghi chú nội bộ vào hồ sơ khách '+makh+'?'))return;save.disabled=true;try{const d=await call('note',{makh,note:note.value,previous});if(!live||n!==seq)return;previous=d.ghi_chu_chamsoc;note.value=previous||'';result.textContent='Đã lưu trên máy chủ.';}catch(e){if(n===seq)result.textContent=e.message;}finally{save.disabled=false;}});
    care.append(el('p','Dùng ghi chú chăm sóc hiện có. Không ghi mật khẩu, thông tin nhạy cảm hoặc dữ liệu thanh toán.'),note,save,result);content.append(fold(care));
   }
  }catch(e){if(n===seq&&live){content.replaceChildren(top('Hồ sơ khách hàng'),empty(e.message),buttons(btn('‹ Danh sách',()=>show('customers')),btn('Tạo / mở không gian',()=>openSpace(makh),'crm15-btn secondary')));}}
 }
 function care(){
  const groups=careRows(),head=top('Chăm sóc khách hàng','Ưu tiên khách cần hỗ trợ; không gửi quảng cáo tự động.');
  if(!['needs','online','unread','all'].includes(filter))filter='needs';
  const filters=buttons(...[['needs','Cần hỗ trợ'],['online','Đang mua sắm'],['unread','Chưa đọc'],['all','Có tương tác']].map(([v,t])=>btn(t,()=>{filter=v;care();},'crm15-btn '+(v===filter?'gold':'secondary'))));
  const list=section('Khách hàng cần theo dõi');const data=groups.filter(x=>filter==='all'||!!x[filter]);
  for(const r of data)list.append(customerCard(r));if(!data.length)list.append(empty(snapshot?'Không có khách phù hợp.':'Đang đợi dữ liệu hội thoại…'));
  list.append(empty('Phạm vi: tối đa 100 không gian hội thoại được cấp quyền.'));
  content.replaceChildren(head,filters,list);
 }
 function show(key='home'){
  if(!live)return;seq++;view=key;returnCRM();clear();active(key);
  if(key==='home')home();else if(key==='customers')void customers();else if(key==='orders')void orders();else if(key==='care')care();
  else if((key==='guests'||key==='publicConfig')&&user.admin)void renderGuests({api,content,openRoom,initialFilter:guestFilter,header:key==='guests'?customerTabs(guestFilter):null,configOnly:key==='publicConfig',onArchived:ids=>{for(const id of ids)archivedHere.add(id);}});
  window.scrollTo(0,0);
 }
 function refreshRows(rows){if(!live)return;snapshot=Array.isArray(rows)?rows.slice():[];lastRefresh=Date.now();const b=nav.querySelector('.crm19-unread');if(b){const count=careRows().filter(x=>x.unread).length;b.hidden=!count;b.textContent=String(count);}if(app.dataset.crmMode==='crm'&&view==='home'&&!content.contains(document.activeElement))home();else if(app.dataset.crmMode==='crm'&&view==='care'&&!content.contains(document.activeElement))care();}
 function resume(){if(view==='profile'&&profileCode)void showProfile(profileCode);else show(view);}
 window.addEventListener('ht-online-v2-het-phien',()=>{live=false;seq++;snapshot=null;content.replaceChildren();root.hidden=true;},{once:true});
 return {show,showProfile,refreshRows,resume,markChat(){active('messages');},showOrders(makh,room){orderRoom=typeof room==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(room)?room:null;orderCustomer=orderRoom?null:code(makh)?makh:null;orderPage=0;orderMode='sent';show('orders');}};
}
