const el=(t,s='',c='')=>{const e=document.createElement(t);e.textContent=s;if(c)e.className=c;return e;};
const button=(s,f,cls='crm15-btn')=>{const b=el('button',s,cls);b.type='button';b.onclick=f;return b;};
const names={khach:'Vãng lai',cho:'Chờ xác nhận',da_xac_nhan:'Đã liên kết',tu_choi:'Từ chối',thu_hoi:'Thu hồi',archived:'Đã lưu trữ'};
export async function renderGuests({api,content,openRoom,initialFilter='khach',header=null,configOnly=false,onArchived=()=>{}}){
 let page=0,filter=initialFilter,busy=false,classified=new Map(),selected=new Set();
 const panel=el('section','','crm15-card crm19-guests');
 content.replaceChildren(el('h2',configOnly?'Cửa hàng công khai':'Khách mua sắm online'),...(header?[header]:[]),panel);
 const controls=el('div','','crm15-actions'),note=el('p','','crm15-muted'),list=el('div'),sel=el('select'),config=el('div','','crm15-actions');
 note.setAttribute('role','status');
 panel.append(controls,note,list);
 const removeSelected=button('Lưu trữ đã chọn (0)',()=>archive([...selected]),'crm15-btn danger');
 const refresh=button('Tải lại',()=>load());
 // Only show old registration statuses under the pending group; archive remains separate.
 const filters=initialFilter==='cho'?['cho','da_xac_nhan','tu_choi','thu_hoi']:initialFilter==='khach'?['khach']:initialFilter==='archived'?['archived']:['all',...Object.keys(names)];
 for(const v of filters){const o=el('option',names[v]||'Tất cả');o.value=v;sel.append(o);}
 sel.value=filter;sel.setAttribute('aria-label','Trạng thái đăng ký');sel.onchange=()=>{if(busy)return;filter=sel.value;page=0;void load();};
 if(configOnly){panel.prepend(config);controls.append(refresh);}else{if(filters.length>1)controls.append(sel);controls.append(refresh);if(initialFilter==='khach')controls.append(removeSelected);}
 function updateSelection(){removeSelected.textContent='Lưu trữ đã chọn ('+selected.size+')';removeSelected.disabled=busy||!selected.size;}
 function lock(value){
  busy=value;sel.disabled=value;refresh.disabled=value;
  for(const e of panel.querySelectorAll('button,input,select')){if(value){e.dataset.wasDisabled=e.disabled?'1':'0';e.disabled=true;}else if(e.dataset.wasDisabled!==undefined){e.disabled=e.dataset.wasDisabled==='1';delete e.dataset.wasDisabled;}}
  sel.disabled=value;refresh.disabled=value;updateSelection();
 }
 async function archive(ids){
  if(busy||!ids.length||ids.length>30||ids.some(id=>!classified.get(id)?.can_archive))return;
  if(!confirm('Lưu trữ '+ids.length+' không gian vãng lai? Link mất hiệu lực, lịch sử vẫn giữ.'))return;
  const warn=ids.some(id=>classified.get(id)?.has_chat||classified.get(id)?.active);
  if(warn&&!confirm('Có khách đang hoạt động hoặc có hội thoại. Vẫn lưu trữ?'))return;
  lock(true);let msg='';
  try{const result=await api('smartshop_quan_ly_v17',{op:'xoa_nhap',ids,confirm:true,confirmChat:warn});onArchived(ids);msg='Đã lưu trữ '+result.count+' không gian.';}
  catch(e){msg=e.message;selected.clear();lock(false);await load('list',{},msg);return;}
  lock(false);if(panel.isConnected)await load('list',{},msg);
 }
 async function load(action='list',args={},message=''){
  if(busy||!panel.isConnected)return;selected.clear();classified.clear();lock(true);note.textContent='Đang tải…';list.replaceChildren();config.replaceChildren();
  try{
   const d=await api('smartshop_quan_ly_v17',{op:action,filter:configOnly?'cho':filter,page,...args});
   if(!panel.isConnected)return;
   note.textContent=message;
   if(configOnly){
    const enable=el('input');enable.type='checkbox';enable.checked=d.enabled;
    const label=el('label');label.append(enable,document.createTextNode(' Mở cửa hàng công khai'));
    const cs=el('select');for(const v of ['cs1','cs2']){const o=el('option',v.toUpperCase());o.value=v;cs.append(o);}cs.value=d.cs;cs.setAttribute('aria-label','Cơ sở cửa hàng công khai');
    config.append(label,cs,button('Lưu cấu hình',()=>load('config',{enabled:enable.checked,cs:cs.value})),button('Sao chép link cửa hàng',async()=>{try{await navigator.clipboard.writeText('https://hoantuyet.vn/muasam');note.textContent='Đã sao chép.';}catch{prompt('Link cửa hàng','https://hoantuyet.vn/muasam');}}));
    return;
   }
   classified=new Map((d.classification||[]).map(x=>[x.id,x]));
   for(const r of d.rows||[]){
    const card=el('article','','crm19-guest');card.append(el('h3',r.ten_de_nghi||'Khách online #'+r.gio_id.slice(0,8).toUpperCase()),el('p',r.archived?'Đã lưu trữ · Link không còn hiệu lực':names[r.trang_thai]||r.trang_thai),el('p',r.makh_xac_nhan||r.makh_de_nghi||'Chưa đăng ký số điện thoại'));
    if(r.room)card.append(button(r.archived?'Xem lịch sử hội thoại':'Mở hội thoại',()=>openRoom(r.room),'crm15-btn secondary'));
    if(r.archived){list.append(card);continue;}
    const info=classified.get(r.gio_id);
    if(info?.can_archive){
     const check=el('input');check.type='checkbox';check.setAttribute('aria-label','Chọn không gian '+r.gio_id.slice(0,8));
     check.onchange=()=>{if(check.checked){if(selected.size>=30){check.checked=false;alert('Tối đa 30 không gian mỗi lần.');return;}selected.add(r.gio_id);}else selected.delete(r.gio_id);updateSelection();};
     const actions=el('div','','crm15-actions');actions.append(check,button('Lưu trữ',()=>archive([r.gio_id]),'crm15-btn danger'));card.append(actions);
    }else if(r.trang_thai==='khach')card.append(el('small','Không đủ điều kiện lưu trữ hoặc chưa xác minh được quyền.','crm15-muted'));
    if(r.trang_thai==='cho'){
     const key=el('input');key.placeholder='Mã 10 ký tự trên điện thoại khách';key.maxLength=10;key.autocomplete='off';
     const checked=el('input');checked.type='checkbox';const l=el('label');l.append(checked,document.createTextNode(' Đã kiểm tra đúng chủ số điện thoại'));
     card.append(key,l,button('Xác nhận',()=>{if(!checked.checked)return alert('Cần kiểm tra khách sở hữu số điện thoại trước.');return load('approve',{id:r.dang_ky_id,code:key.value.trim().toUpperCase(),confirm:true});}),button('Từ chối',()=>{if(confirm('Từ chối yêu cầu liên kết này?'))return load('reject',{id:r.dang_ky_id});}));
    }else if(r.trang_thai==='da_xac_nhan')card.append(button('Thu hồi liên kết',()=>{if(confirm('Thu hồi quyền xem thẻ trên phiên này? Tin nhắn vẫn được giữ riêng.'))return load('revoke',{id:r.dang_ky_id});}));
    list.append(card);
   }
   if(!d.rows?.length)list.append(el('p','Chưa có phiên phù hợp.'));
   const pag=el('div','','crm15-actions'),prev=button('Trang trước',()=>{if(!busy&&page>0){page--;void load();}}),next=button('Trang sau',()=>{if(!busy&&d.more){page++;void load();}});
   prev.disabled=page===0;next.disabled=!d.more;pag.append(prev,el('span','Trang '+(page+1)),next);list.append(pag);
  }catch(e){note.textContent=e.message;}finally{lock(false);}
 }
 await load();
}
