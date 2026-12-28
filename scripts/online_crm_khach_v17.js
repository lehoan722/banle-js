const el=(t,s='',c='')=>{const e=document.createElement(t);e.textContent=s;if(c)e.className=c;return e;};
const button=(s,f)=>{const b=el('button',s,'crm15-btn');b.type='button';b.onclick=f;return b;};
const names={khach:'Vãng lai',cho:'Chờ xác nhận',da_xac_nhan:'Đã liên kết',tu_choi:'Từ chối',thu_hoi:'Thu hồi'};
export async function renderGuests({api,content,openRoom,initialFilter='cho',onArchived=()=>{}}){
 let page=0,filter=initialFilter,busy=false;
 const panel=el('section','','crm15-section');content.replaceChildren(el('h2','Khách mua sắm online'),panel);
 const controls=el('div','','crm15-actions'),note=el('p'),list=el('div'),sel=el('select');
 for(const [v,t] of [['all','Tất cả'],...Object.entries(names),['archived','Đã lưu trữ']]){const o=el('option',t);o.value=v;sel.append(o);}sel.value=filter;sel.onchange=()=>{filter=sel.value;page=0;void load();};
 const config=el('div','','crm15-actions');panel.append(config,controls,note,list);controls.append(sel,button('Tải lại',()=>load()));
 async function load(action='list',args={}){
  if(busy)return;busy=true;note.textContent='Đang tải…';
  try{
   const d=await api('smartshop_quan_ly_v17',{op:action,filter,page,...args});if(!panel.isConnected)return;
   note.textContent='';config.replaceChildren();
   const enable=el('input');enable.type='checkbox';enable.checked=d.enabled;
   const label=el('label');label.append(enable,document.createTextNode(' Mở cửa hàng công khai'));
   const cs=el('select');for(const v of ['cs1','cs2']){const o=el('option',v.toUpperCase());o.value=v;cs.append(o);}cs.value=d.cs;
   config.append(label,cs,button('Lưu cấu hình',()=>load('config',{enabled:enable.checked,cs:cs.value})),button('Sao chép link cửa hàng',async()=>{try{await navigator.clipboard.writeText('https://hoantuyet.vn/muasam');note.textContent='Đã sao chép.';}catch{prompt('Link cửa hàng','https://hoantuyet.vn/muasam');}}));
   list.replaceChildren();
   const classified=new Map((d.classification||[]).map(x=>[x.id,x]));
   for(const r of d.rows){
    const card=el('article','','crm15-card');card.append(el('h3',r.ten_de_nghi||'Khách online #'+r.gio_id.slice(0,8).toUpperCase()),el('p',names[r.trang_thai]||r.trang_thai),el('p',r.makh_xac_nhan||r.makh_de_nghi||'Chưa đăng ký số điện thoại'));
    if(r.room)card.append(button('Mở hội thoại riêng',()=>openRoom(r.room)));
    const info=classified.get(r.gio_id);
    if(r.archived){card.append(el('p','Đã lưu trữ · Link không còn hiệu lực'));list.append(card);continue;}
    if(info?.can_archive){const remove=button('Xóa không gian',async()=>{if(busy||!confirm('Lưu trữ không gian vãng lai này? Link mất hiệu lực, lịch sử vẫn giữ.'))return;const warn=info.has_chat||info.active;if(warn&&!confirm('Khách đang hoạt động hoặc có hội thoại. Vẫn lưu trữ?'))return;busy=true;try{const result=await api('smartshop_quan_ly_v17',{op:'xoa_nhap',ids:[r.gio_id],confirm:true,confirmChat:!!warn});onArchived([r.gio_id]);note.textContent='Đã lưu trữ '+result.count+' không gian.';}catch(e){note.textContent=e.message;return;}finally{busy=false;}await load();});remove.classList.add('danger');card.append(remove);}
    if(r.trang_thai==='cho'){
     const key=el('input');key.placeholder='Mã 10 ký tự trên điện thoại khách';key.maxLength=10;key.autocomplete='off';
     const checked=el('input');checked.type='checkbox';const l=el('label');l.append(checked,document.createTextNode(' Đã kiểm tra đúng chủ số điện thoại'));
     card.append(key,l,button('Xác nhận',()=>{if(!checked.checked)return alert('Cần kiểm tra khách sở hữu số điện thoại trước.');return load('approve',{id:r.dang_ky_id,code:key.value.trim().toUpperCase(),confirm:true});}),button('Từ chối',()=>{if(confirm('Từ chối yêu cầu liên kết này?'))return load('reject',{id:r.dang_ky_id});}));
    }else if(r.trang_thai==='da_xac_nhan')card.append(button('Thu hồi liên kết',()=>{if(confirm('Thu hồi quyền xem thẻ trên phiên này? Tin nhắn vẫn được giữ riêng.'))return load('revoke',{id:r.dang_ky_id});}));
    list.append(card);
   }
   if(!d.rows.length)list.append(el('p','Chưa có phiên phù hợp.'));
   const pag=el('div','','crm15-actions'),prev=button('Trang trước',()=>{page--;void load();}),next=button('Trang sau',()=>{page++;void load();});prev.disabled=page===0;next.disabled=!d.more;pag.append(prev,el('span','Trang '+(page+1)),next);list.append(pag);
  }catch(e){note.textContent=e.message;}finally{busy=false;}
 }
 await load();
}
