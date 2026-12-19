// Production staff assist. All UI is textContent; no secrets or automatic sending.
const HOSTS=new Set(['hoantuyet.vn','www.hoantuyet.vn','app.hoantuyet.vn']);
export const hubCRMChinhThuc=()=>location.protocol==='https:'&&HOSTS.has(location.hostname);
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
const btn=(label,fn)=>{const b=el('button',label,'secondary');b.type='button';b.onclick=fn;return b;};
const fmt=n=>Number(n).toLocaleString('vi-VN')+' đ';
export function taoGoiYHubCRM({api,getContext,themBanNhap,openStockQuick}){
 const panel=el('details',null,'ht313-tuy-chon ht-hub-crm-v12');panel.hidden=true;
 panel.append(el('summary','AI Search Hub – tìm mẫu cho khách'));
 const body=el('div',null,'ht-hub-crm-body');
 const note=el('p','Nhân viên duyệt và gửi mẫu. Có thể nhập cách nói tự nhiên của khách, ví dụ: gửi anh mẫu bò rách size 32. Không nhập thông tin cá nhân.','ht211-status');
 const query=el('textarea');query.rows=2;query.maxLength=240;query.placeholder='Ví dụ: áo len cộc kẻ ngang';query.setAttribute('aria-label','Mô tả sản phẩm');
 const copy=btn('Lấy tin nhắn mới nhất',()=>{const c=getContext();if(!c)return;const m=[...(c.messages||[])].reverse().find(x=>x.sender==='customer'&&typeof x.body==='string'&&x.body.trim());if(!m){status.textContent='Chưa có tin nhắn khách.';return;}query.value=m.body.trim().replace(/\s+/g,' ').slice(0,240);clearResults();status.textContent='Kiểm tra mô tả, bỏ tên, SĐT và thông tin riêng tư trước khi tìm.';query.focus();});
 const find=btn('Tìm mẫu AI',()=>void search(false));
 const more=btn('Tải thêm 10 mẫu',()=>void search(true));more.hidden=true;
 const stop=btn('Dừng chờ',()=>{invalidate();status.textContent='Đã dừng chờ kết quả. Có thể tìm lại.';});stop.hidden=true;
 const add=btn('Đưa mẫu đã chọn vào bản nháp giỏ',()=>void addDraft());add.disabled=true;
 const toolbar=el('div',null,'ht-hub-crm-tools');toolbar.append(copy,find,more,stop);
 const status=el('p','','ht211-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 const list=el('div',null,'ht-hub-crm-list');body.append(note,query,toolbar,status,list,add);panel.append(body);
 let activeKey='',activeQuery='',next=null,seq=0,controller=null,busy=false,adding=false,options=new Map(),seen=new Set();
 const key=c=>c?c.room+'|'+c.gio_id+'|'+c.co_so+'|'+c.version:'';
 function update(){find.disabled=busy||adding;copy.disabled=busy||adding;query.disabled=busy||adding;more.disabled=busy||adding;more.hidden=next===null;stop.hidden=!busy;add.disabled=busy||adding||![...options.values()].some(x=>x.check.checked&&x.select.value);for(const x of options.values()){x.check.disabled=busy||adding;x.select.disabled=busy||adding;}}
 function invalidate(){seq++;controller?.abort();controller=null;busy=false;update();}
 function clearResults(){invalidate();activeQuery='';next=null;options.clear();seen.clear();list.replaceChildren();update();}
 function sync(){const c=getContext(),k=key(c);if(k!==activeKey){activeKey=k;panel.open=false;query.value='';clearResults();status.textContent='';}panel.hidden=!c;}
 function reset(){activeKey='';panel.open=false;panel.hidden=true;query.value='';clearResults();status.textContent='';}
 query.addEventListener('input',()=>{clearResults();status.textContent='';});
 panel.addEventListener('toggle',()=>{if(!panel.open&&busy){invalidate();status.textContent='Đã dừng chờ. Bấm Tìm mẫu AI để thử lại.';}});
 function card(p,requested){
  if(!p||typeof p.masp!=='string'||seen.has(p.masp))return;
  seen.add(p.masp);
  const sizes=(Array.isArray(p.size_con)?p.size_con:[]).map(String).filter(s=>/^(?:0|3[89]|4[0-8])$/.test(s)&&(!requested||s===String(requested)));
  const box=el('div',null,'ht-hub-crm-card');const image=el('img');image.src='https://rddjrmbyftlcvrgzlyby.supabase.co/storage/v1/object/public/anhsanpham/'+encodeURIComponent(p.masp)+'.JPG';image.alt=p.masp;image.loading='lazy';image.onerror=()=>{image.hidden=true;};
  const code=openStockQuick?btn(p.masp,()=>openStockQuick(p.masp)):el('strong',p.masp);
  const price=el('strong',fmt(p.gia_sau_km));const info=el('small',[p.ten,p.mau,p.form].filter(Boolean).join(' · '));
  const sizesText=el('small','Size còn: '+(p.size_con||[]).join(', '));
  const select=el('select');select.setAttribute('aria-label','Size '+p.masp);const empty=el('option','Chọn size');empty.value='';select.append(empty);for(const s of sizes){const o=el('option',s==='0'?'Size 0 (đối chiếu thực tế)':s);o.value=s;select.append(o);}
  if(requested&&sizes.includes(String(requested)))select.value=String(requested);
  const check=el('input');check.type='checkbox';check.setAttribute('aria-label','Chọn '+p.masp);check.disabled=!sizes.length;
  const label=el('label',' Chọn mẫu');label.prepend(check);check.onchange=()=>{if(!select.value&&check.checked){check.checked=false;select.focus();status.textContent='Chọn size trước.';}update();};
  select.onchange=()=>{if(!select.value)check.checked=false;update();};
  box.append(image,code,info,price,sizesText,select,label);
  if(!sizes.length){box.append(el('small','Không có đúng size yêu cầu — chỉ tham khảo.'));select.disabled=true;label.hidden=true;}
  else options.set(p.masp,{p,check,select});
  list.append(box);
 }
 async function search(append){
  sync();const c=getContext();if(!c||busy||adding)return;
  const q=query.value.trim().replace(/\s+/g,' ');if(q.length<2){status.textContent='Nhập mô tả sản phẩm.';return;}
  if(append&&(next===null||q!==activeQuery))return;
  const offset=append?next:0;if(!append)clearResults();
  const token=++seq,k=key(c);controller=new AbortController();const ctrl=controller;busy=true;status.textContent='Đang tìm và kiểm tra giá/tồn tại '+c.co_so.toUpperCase()+'…';update();
  const timer=setTimeout(()=>ctrl.abort(),55000);
  try{
   const d=await api('tuong_tac_nhan_vien_v211',{op:'hub_crm_v12',room:c.room,payload:{gio_id:c.gio_id,mo_ta:q,vi_tri:offset}},ctrl.signal);
   if(token!==seq||key(getContext())!==k)return;
   if(d?.room!==c.room||d?.gio_id!==c.gio_id||d?.co_so!==c.co_so)throw Error('Kết quả không khớp phòng/giỏ.');
   activeQuery=q;next=Number.isInteger(d.vi_tri_tiep)&&d.vi_tri_tiep>offset?d.vi_tri_tiep:null;
   for(const p of d.san_pham||[])card(p,d.size);
   status.textContent=d.trang_thai==='CHUA_XAC_DINH_NHOM'?'Chưa xác định nhóm. Hãy nêu rõ nhóm hàng hoặc tên thường gọi.':(d.san_pham||[]).length?'Đã tìm '+(d.san_pham||[]).length+' mẫu · '+(d.tong_v2??0)+' ứng viên · '+c.co_so.toUpperCase()+' · kiểm tra ảnh và size trước khi chọn.':'Không có mẫu đã xác minh trong trang này.'+(next!==null?' Có thể tải thêm.':'');
  }catch(e){if(token===seq&&key(getContext())===k)status.textContent=e.name==='AbortError'?'Đã hết thời gian chờ. Hãy thử lại.':'Không tìm được: '+e.message;}
  finally{clearTimeout(timer);if(token===seq){controller=null;busy=false;update();}}
 }
 async function addDraft(){
  const c=getContext();if(!c||busy||adding)return;
  const selected=[...options.values()].filter(x=>x.check.checked&&x.select.value).map(x=>({masp:x.p.masp,size:x.select.value}));
  if(!selected.length)return;
  if(selected.some(x=>x.size==='0')&&!confirm('Size 0 cần đối chiếu hàng thực tế. Vẫn đưa vào bản nháp?'))return;
  const k=key(c);adding=true;update();
  try{await themBanNhap(c,selected,()=>key(getContext())===k);if(key(getContext())===k)status.textContent='Đã đưa vào bản nháp. Hãy kiểm tra và bấm Lưu giỏ, rồi quay lại Gửi mẫu.';}
  catch(e){if(key(getContext())===k)status.textContent=e.message;}
  finally{adding=false;update();}
 }
 return {panel,sync,reset};
}
