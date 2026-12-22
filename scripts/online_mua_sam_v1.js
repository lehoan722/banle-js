import {theGon} from './online_giao_dien_v17.js?v=18';
const el=(tag,t='',cls='')=>{const x=document.createElement(tag);x.textContent=t;if(cls)x.className=cls;return x;};
const btn=(t,f,cls='')=>{const x=el('button',t,cls);x.type='button';x.onclick=f;return x;};
const money=x=>Number(x||0).toLocaleString('vi-VN')+' đ';
const icon=g=>g.kind==='giay'?'👟':g.kind==='quan'?'👖':/ret|dong|rét|đông|ấm/i.test(g.name)?'🧥':'👕';
const labelSize=(k,s)=>k==='giay'?s:k==='quan'?s+' / '+(Number(s)-10):s+' / '+['S','M','L','XL','2XL','3XL','4XL','5XL','6XL','7XL','8XL'][Number(s)-38];
const valid=s=>/^(3[89]|4[0-8])$/.test(String(s));
export function khoiTaoMuaSam({row,root,request,ask}){
 let menu=null,g=null,item=null,sale=false,query=null,loading=false,used=0,draft=null;
 const panel=el('dialog','','ht-ss-v1');panel.setAttribute('aria-label','Tự mua sắm Hoàn Tuyết');
 const head=el('div','','ht-ss-head'),title=el('strong','Tự mua sắm'),close=btn('Đóng ×',()=>panel.close());
 head.append(title,close);
 const quota=el('div','','ht-ss-quota'),note=el('div','','ht-ss-note');note.setAttribute('role','status');
 const main=el('div','','ht-ss-main');
 panel.append(head,quota,note,main);document.body.append(panel);
 const open=btn('🛍 Tự mua sắm',()=>void start(false)),saleBtn=btn('🏷 Hàng giảm giá',()=>void start(true)),cart=btn('🛒 Đã chọn mua',()=>void showDraft());
 const zalo=el('a','☎ Gọi Zalo CS2','ht-ss-zalo');zalo.href='https://zalo.me/0392029106';zalo.target='_blank';zalo.rel='noopener noreferrer';
 row.append(open,saleBtn,cart,zalo);
 const go=(name)=>{title.textContent=name;note.textContent='';main.replaceChildren();};
 function setUsed(n){if(!Number.isInteger(n))return;used=n;quota.textContent=n>=100?'Đã hết 100 ảnh. AI vẫn tư vấn, nhắn shop để cấp thêm ảnh.':n>=70?'Đã xem '+n+'/100 mẫu — còn '+(100-n)+' mẫu.':'Đã dùng '+n+'/100 ảnh';quota.classList.toggle('warn',n>=70);}
 async function run(fn){if(loading)return;loading=true;note.textContent='Đang tải…';panel.setAttribute('aria-busy','true');try{await fn();}catch(e){note.textContent=e.message||'Chưa kết nối được shop.';}finally{loading=false;panel.setAttribute('aria-busy','false');if(note.textContent==='Đang tải…')note.textContent='';}}
 function show(){if(!panel.open)panel.showModal();}
 async function start(isSale){show();sale=isSale;go(sale?'Hàng giảm giá':'Tự mua sắm');await run(async()=>{menu=await request('ss_menu');draft=await request('ss_draft');cart.textContent='🛒 Đã chọn mua ('+draft.items.length+')';setUsed(menu.da_gui);groups();});}
 function groups(){go(sale?'Hàng giảm giá':'Tự mua sắm');const grid=el('div','','ht-ss-group-grid');for(const v of menu.groups)grid.append(btn(icon(v)+' '+v.name,()=>{g=v;items();},'ht-ss-cat'));main.append(grid);}
 function items(){go(g.name);main.append(btn('← Nhóm hàng',groups,'secondary'));const grid=el('div','','ht-ss-group-grid');for(const i of g.items)grid.append(btn(i.name,()=>{item=i;filters();},'ht-ss-cat'));main.append(grid);}
 function field(label,control){const w=el('label',label);w.append(control);return w;}
 function select(options){const s=el('select');for(const [v,t] of options){const o=el('option',t);o.value=v;s.append(o);}return s;}
 function input(placeholder){const x=el('input');x.type='number';x.inputMode='numeric';x.placeholder=placeholder;return x;}
 function filters(){go(item.name);main.append(btn('← Chọn kiểu khác',items,'secondary'));
  const h=menu.profile||{},fixed=menu.size_khoa?.[g.kind]||'',stored=h['size_'+g.kind]||'';
  const f=el('div','','ht-ss-fields');
  const size=select([['','Theo số đo / chọn size'],...Array.from({length:11},(_,i)=>[String(38+i),labelSize(g.kind,String(38+i))])]);
  // The API always checks the real profile; convert common display labels only for prefill.
  const ss=String(stored).toUpperCase(),letters=['S','M','L','XL','2XL','3XL','4XL','5XL','6XL','7XL','8XL'];
  const fromProfile=valid(ss)?ss:g.kind==='quan'&&Number(ss)>=28&&Number(ss)<=37?String(Number(ss)+10):letters.includes(ss)?String(38+letters.indexOf(ss)):'';
  size.value=fixed||fromProfile;size.disabled=!!(fixed||fromProfile);
  f.append(field('Size thường dùng',size));
  const tall=input('170'),weight=input('70');tall.value=h.chieu_cao||'';weight.value=h.can_nang||'';
  if(g.kind!=='giay'&&!size.disabled){f.append(field('Chiều cao (cm)',tall),field('Cân nặng (kg)',weight));}
  if(size.disabled)f.append(el('small','Size theo hồ sơ. Muốn mua hộ hoặc tìm size khác, hãy nhắn shop.'));
  const mau=select([['','Tất cả màu'],...menu.colors.map(c=>[c.code,c.name])]),form=select([['','Tất cả kiểu dáng'],['BO','Ôm'],['VUA','Vừa'],['RONG','Rộng']]);
  const min=input('Từ giá (đ)'),max=input('Đến giá (đ)');
  f.append(field('Màu sắc',mau),field('Kiểu dáng',form),field('Từ giá (đ)',min),field('Đến giá (đ)',max));
  const self=el('input');self.type='checkbox';self.checked=h.doi_tuong!=='nguoi_khac';f.append(field('Tôi mua cho bản thân và đồng ý lưu size/số đo vào hồ sơ tư vấn',self));
  main.append(f,btn('Xem mẫu',()=>{if(!self.checked){note.textContent='Nếu mua hộ, nhắn shop tư vấn size khác nhé.';return;}
   query={gid:g.id,code:item.code,size:size.value,chieu_cao:tall.value,can_nang:weight.value,mau:mau.value,form:form.value,min:min.value,max:max.value,sale,self:true};void search(false);}));
 }
 let grid,more;
 async function search(next){if(!query)return;await run(async()=>{
  const d=await request('ss_search',{...query,next});setUsed(d.da_gui);
  if(!next){go(item.name);main.append(btn('← Đổi bộ lọc',()=>{void run(async()=>{menu=await request('ss_menu');setUsed(menu.da_gui);filters();});},'secondary'));grid=el('div','','ht-ss-cards');more=btn('Xem tiếp 10 mẫu',()=>void search(true));main.append(grid,more,btn('Xem các mẫu đã chọn mua',()=>void showDraft()));}
  const cards=d.cards||[];for(const c of cards)grid.append(renderCard(c,d.history===true));
  more.disabled=used>=100||(!cards.length&&!d.thieu);
  note.textContent=used>=100?'Đã hết hạn mức ảnh. Vẫn có thể nhắn shop và chọn mua.':!cards.length?d.thieu?'Chưa kiểm tra hết. Thử xem tiếp.':'Không còn mẫu mới theo điều kiện này. Đổi bộ lọc hoặc nhắn shop.':d.thieu?'Đang kiểm tra thêm; bấm xem tiếp nếu cần.':'';
 });}
 function renderCard(c,history=false){const a=theGon(c,()=>{panel.close();ask(c);});a.className='ht-ss-card';a.insertBefore(el('small','Size '+(c.size_hien_thi||c.size)+(history?' · Đã gửi, kiểm tra lại khi chọn':' · Còn hàng')),a.lastChild);
  const fav=btn(draft?.yeu_thich?.includes(c.masp)?'♥ Đã thích':'♡ Yêu thích',async()=>{fav.disabled=true;try{const d=await request('ss_favorite',{masp:c.masp,size:c.size});draft=d;fav.textContent=d.yeu_thich.includes(c.masp)?'♥ Đã thích':'♡ Yêu thích';}catch(e){note.textContent=e.message;}finally{fav.disabled=false;}},'secondary');
  a.append(fav,addButton(c));return a;
 }
 function addButton(c){
  const b=btn('＋ Chọn mua',async()=>{b.disabled=true;try{const d=await request('ss_select',{masp:c.masp,size:String(c.size)});draft=d;const chosen=d.items.some(x=>x.masp===c.masp&&String(x.size)===String(c.size));b.textContent=chosen?'✓ Đã chọn — bỏ chọn':'＋ Chọn mua';cart.textContent='🛒 Đã chọn mua ('+d.items.length+')';if(!panel.open)alert(chosen?'Đã thêm vào đơn chọn mua. Về giỏ → Đã chọn mua để xem.':'Đã bỏ chọn mẫu.');}catch(e){if(panel.open)note.textContent=e.message;else alert(e.message);}finally{b.disabled=false;}});
  b.hidden=!valid(c.size);if(draft?.items?.some(x=>x.masp===c.masp&&String(x.size)===String(c.size)))b.textContent='✓ Đã chọn — bỏ chọn';return b;
 }
 function drawDraft(d){draft=d;go('Sản phẩm đã chọn mua');setUsed(d.da_gui);const arr=d.items||[];cart.textContent='🛒 Đã chọn mua ('+arr.length+')';if(!arr.length)main.append(el('p','Chưa chọn sản phẩm.'));
  let sum=0;for(const p of arr){sum+=Number(p.gia);const line=el('div','','ht-ss-line');line.append(el('strong',p.masp+' · size '+p.size),el('span',money(p.gia)));
   if(d.trang_thai==='nhap')line.append(btn('Bỏ chọn',()=>void run(async()=>drawDraft(await request('ss_select',{masp:p.masp,size:p.size}))), 'secondary'));main.append(line);}
  main.append(el('strong','Tạm tính: '+money(sum)),el('p','Dự kiến sử dụng điểm có sẵn tối đa 5% ('+money(Math.floor(sum*0.05))+'); tích thêm 2% sau thanh toán khi chức năng hóa đơn được bật. Chưa trừ/cộng điểm, chưa giữ hàng.'));
  if(d.trang_thai==='cho_shop')main.append(el('strong','Đã gửi shop · Chờ xác nhận '+String(d.ma_don).slice(0,8)));
  else if(arr.length)main.append(btn('Gửi đơn cho shop xác nhận',()=>{if(!confirm('Gửi các mẫu đã chọn cho shop? Chưa thanh toán và chưa trừ điểm.'))return;void run(async()=>drawDraft(await request('ss_submit')));}));
  main.append(btn('Tiếp tục mua sắm',()=>void start(false),'secondary'));
 }
 async function showDraft(){show();go('Sản phẩm đã chọn mua');await run(async()=>drawDraft(await request('ss_draft')));}
 return {addButton};
}
