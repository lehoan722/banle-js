// Trang quản lý trong phiên Online. Không dùng prompt, không chèn HTML từ dữ liệu.
const e=(tag,t='',cls='')=>{const x=document.createElement(tag);x.textContent=t;x.className=cls;return x};
const box=(...kids)=>{const b=e('div');b.append(...kids);return b};
const btn=(s,fn,cls='')=>{const b=e('button',s,cls);b.type='button';b.onclick=fn;return b};
const field=(s,x)=>{const l=e('label',s);l.append(x);return l};
const input=(v,f,rows=0)=>{const x=e(rows?'textarea':'input');if(rows)x.rows=rows;x.value=v??'';x.oninput=()=>f(x.value);return x};
const sel=(opts,v,f)=>{const x=e('select');for(const [k,t] of opts)x.add(new Option(t,k));x.value=v;x.onchange=()=>f(x.value);return x};
const date=x=>new Date(x).toLocaleString('vi-VN');
const kinds=[['nhom','Tìm nhóm hàng V2'],['phoi','Phối đồ theo dịp'],['ton','Kiểm tra tồn hai cơ sở'],['mau','Tìm các màu cùng mã'],['tra_loi','Trả lời theo hướng dẫn'],['nhan_vien','Mời nhân viên tiếp quản']];
const cat=x=>kinds.find(v=>v[0]===x)?.[1]||'';
const scrub=x=>String(x||'').replace(/(?:\+?\d[ .-]*){8,}|\S+@\S+|https?:\/\/\S+|\d+\s*(?:kg|cm|cân)\b|\d\s*m\s*\d+/gi,'…').slice(0,320);
const tabs=['Dạy AI','Đã học','Từ điển','Quy tắc','Phối đồ','Kiểm thử','Nhật ký','Phiên bản'];
const css=`
:host{display:block;color:#192f43;font:15px/1.45 system-ui,sans-serif;--navy:#173d62;--blue:#1166a0}
*{box-sizing:border-box;min-width:0}h2,h3,p{margin:0}h2{font-size:19px}h3{font-size:17px}
main{height:min(90dvh,820px);display:grid;grid-template-rows:auto auto 1fr auto;background:#f3f7fb}
header,footer,.line,nav{display:flex;align-items:center;flex-wrap:wrap;gap:8px}
header{background:var(--navy);color:white;padding:12px 18px;justify-content:space-between}
header button{color:white;background:transparent;border-color:#b4cbe1}
nav{background:white;padding:8px 14px;gap:3px;border-bottom:1px solid #d8e2ee}
button,input,textarea,select{font:inherit;border:1px solid #c5d4e0;border-radius:8px;background:white;color:#173d62;padding:9px 11px}
button{cursor:pointer;font-size:14px;font-weight:600;min-height:39px}button:hover{border-color:#157abd}
nav button{border-color:transparent;color:#425b71}button.active{background:#e4f1ff;color:#0a588c}
button.primary{background:var(--blue);color:white;border-color:var(--blue)}
button.green{background:#086553;color:white;border-color:#086553}
button:disabled{opacity:.5;cursor:default}input,textarea,select{width:100%;font-size:16px;font-weight:400}
textarea{resize:vertical}label{display:grid;gap:5px;font-size:14px;font-weight:600}
section{overflow:auto;overscroll-behavior:contain;padding:16px;display:flex;flex-direction:column;gap:12px}
section>*{flex:none}article{background:white;padding:14px;border-radius:12px;display:grid;gap:10px;border:1px solid #dae3ed;overflow-wrap:anywhere}
p{white-space:pre-wrap;overflow-wrap:anywhere}small{color:#526b81;font-size:13px}
footer{padding:10px 16px;background:white;border-top:1px solid #d6e1eb}
footer span{flex:1;font-size:13px;color:#285978}footer span.err{color:#aa2a1a}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr));gap:10px}
.line>b{flex:1}.line>select{flex:1;min-width:144px}.line>button{flex-shrink:0}
@media(max-width:620px){main{height:96dvh}nav{display:grid;grid-template-columns:repeat(4,1fr);padding:5px}nav button{font-size:12px;padding:3px 1px}
section{padding:10px}article{padding:11px}footer{gap:5px;padding:8px}footer span{flex-basis:100%}footer button{flex:1}header{padding:8px 11px}h2{font-size:17px}}
`;
const line=(...kids)=>{const r=box(...kids);r.className='line';return r};
const card=(...kids)=>{const r=e('article');r.append(...kids);return r};
const statusText=v=>v?'Đang bật':'Đã tắt';
const info=(x)=>[x.loai,x.dip,x.nhom,x.ma,x.kho,x.anh,x.vector?'Vector '+x.vector:'',x.bai?'Bài '+x.bai:'',x.phien?'Bản '+x.phien:'',x.nguon,x.gemini?'Gemini có kết quả':'Không ghi nhận kết quả Gemini',x.so_the+' thẻ đề xuất',x.loi,x.ms?x.ms+' ms':''].filter(Boolean).join(' · ');
export async function dayAI({api,question='',message=''}){
 if(document.getElementById('ht-form19'))return;
 const dlg=e('dialog');dlg.id='ht-form19';dlg.setAttribute('aria-label','Huấn luyện AI Hoàn Tuyết');
 dlg.style.cssText='border:0;padding:0;margin:auto;width:min(940px,98vw);max-width:98vw;max-height:97dvh;border-radius:14px;box-shadow:0 15px 90px #06233c55;overflow:hidden';
 const host=e('div');dlg.append(host);const root=host.attachShadow({mode:'open'});
 const main=e('main'),head=e('header'),nav=e('nav'),body=e('section'),foot=e('footer'),status=e('span');
 status.setAttribute('role','status');root.append(e('style',css),main);main.append(head,nav,body,foot);
 document.body.append(dlg);dlg.showModal();
 let state,c,dirty=false,busy=false,tab=0,edit=-1,sample=scrub(question),answer=scrub(message),draft,check=sample,cs='cs1',sizes={};
 const notice=(s,bad=false)=>{status.textContent=s;status.className=bad?'err':''};
 const api19=(op,args={})=>api('huan_luyen_v19',{op,...args});
 const run=async f=>{if(busy)return;busy=true;body.inert=nav.inert=foot.inert=true;notice('Đang xử lý…');try{await f()}catch(err){notice(err.message,true)}finally{busy=false;body.inert=nav.inert=foot.inert=false}};
 const change=()=>{dirty=true;notice('Có thay đổi chưa lưu')};
 function close(){if(!busy&&(!dirty||confirm('Bỏ thay đổi chưa lưu?')))dlg.close()}
 head.append(e('h2','Huấn luyện & Cài đặt AI'),btn('Đóng',close));
 dlg.oncancel=ev=>{ev.preventDefault();close()};
 const logout=()=>dlg.close();
 window.addEventListener('ht-online-v2-het-phien',logout);
 dlg.onclose=()=>{window.removeEventListener('ht-online-v2-het-phien',logout);dlg.remove()};
 const update=()=>notice('Bản '+state.phien+' · '+(state.live===state.phien?(state.live?'Đang áp dụng':'Mặc định'):'Nháp · Đang dùng bản '+state.live));
 function init(){edit=-1;draft={tu:sample,nghia:'',loai:'nhom',dich:'',bat:true}}
 function add(){
  if(!draft.tu.trim())throw Error('Nhập cụm từ hoặc câu hỏi.');
  if(edit<0){c.bai.push({...draft});edit=c.bai.length-1}else c.bai[edit]={...draft};
  check=draft.tu.split('|')[0];change();
 }
 function save(duyet){run(async()=>{
  if(tab===0&&draft.tu.trim())add();
  if(duyet&&!confirm('Áp dụng toàn bộ bản đang mở cho hai cơ sở, kể cả các thay đổi trong bản nháp?')){notice('Chưa áp dụng');return}
  const x=await api19('luu',{phien:state.phien,c,duyet});state.phien=x.phien;if(duyet)state.live=x.phien;
  dirty=false;update();if(tab===0||tab===7)draw(1);
 })}
 function draw(i){
  tab=i;body.replaceChildren();body.scrollTop=0;
  [...nav.children].forEach((b,j)=>{b.className=j===i?'active':'';b.setAttribute('aria-pressed',j===i)});
  [teach,learned,dict,rules,outfits,test,()=>history('nhat_ky'),()=>history('lich_su')][i]();
 }
 function teach(){
  if(answer)body.append(card(e('small','Câu trả lời đang sửa · chỉ hiển thị để đối chiếu'),e('p',answer)));
  const dest=e('div');
  function choose(){
   const set=v=>{draft.dich=v;change()};
   const opts=draft.loai==='nhom'?state.nhom.map(x=>[x.code,x.code+' · '+x.name]):c.bo.filter(x=>x.bat).map(x=>[x.ten,x.ten]);
   dest.replaceChildren();
   if(['nhom','phoi'].includes(draft.loai))dest.append(field('Kết quả mong muốn',sel([['','Chọn…'],...opts],draft.dich,set)));
   else if(draft.loai==='tra_loi')dest.append(field('Nội dung trả lời dùng chung',input(draft.dich,set,4)));
   else dest.append(e('small','AI thực hiện thao tác đã chọn theo dữ liệu của lượt tư vấn.'));
  }
  choose();
  body.append(card(e('h3',edit<0?'Tạo bài học':'Sửa bài '+(edit+1)),e('small','Bỏ tên, số điện thoại, địa chỉ và số đo cá nhân trước khi lưu hoặc nhờ Gemini.'),
   field('Cụm từ nhận biết · ngăn các cách nói bằng |',input(draft.tu,x=>{draft.tu=x;change()},2)),
   btn('Gợi ý cách hiểu bằng Gemini',()=>run(async()=>{const x=await api19('goi_y',{q:draft.tu});draft.nghia=x.nghia;draft.tu=x.tu;change();draw(0)})),
   field('Ý nghĩa để quản lý xem lại',input(draft.nghia,v=>{draft.nghia=v;change()},2)),
   field('Khi khách hỏi, AI cần làm gì?',sel(kinds,draft.loai,v=>{draft.loai=v;draft.dich='';change();choose()})),dest,
   line(btn('Thêm vào danh sách',()=>{try{add();sample=answer='';init();draw(1)}catch(x){notice(x.message,true)}},'primary'),btn('Thử bài này',()=>{try{add();draw(5)}catch(x){notice(x.message,true)}})),
   e('small','Cụm dài hơn được ưu tiên. Chỉ bản đã duyệt mới dùng cho khách. Giá và tồn luôn phải tra từ hệ thống.')));
 }
 function learned(){
  const list=e('div');list.style.cssText='display:grid;gap:8px';
  const search=input('',render);search.placeholder='Tìm theo câu, ý nghĩa, mã nhóm…';
  body.append(line(e('b',c.bai.length+' bài trong bản đang mở'),btn('+ Bài mới',()=>{sample=answer='';init();draw(0)})),search,list,btn('Xem kho hỏi đáp cũ',()=>history('cu')));
  function render(v=''){
   list.replaceChildren();c.bai.forEach((x,i)=>{
    if(![x.tu,x.nghia,x.dich,cat(x.loai)].join(' ').toLowerCase().includes(v.toLowerCase()))return;
    list.append(card(e('b',(i+1)+'. '+x.tu),e('p',x.nghia),e('small',cat(x.loai)+' · '+x.dich),line(e('b',statusText(x.bat)),btn('Sửa',()=>{answer='';edit=i;draft={...x};draw(0)}),btn(x.bat?'Tắt':'Bật',()=>{x.bat=!x.bat;if(i===edit)draft.bat=x.bat;change();render(v)}))));
   });
   if(!list.children.length)list.append(e('small','Chưa có bài phù hợp.'));
  }render();
 }
 function dict(){body.append(card(e('h3','Từ điển giao tiếp'),e('p','Duyệt từ do AI phát hiện, sửa nghĩa hoặc thu hồi. Từ điển hiện có lưu riêng, áp dụng ngay khi duyệt.'),
  btn('Mở từ chờ duyệt và đã học',async()=>{try{const {moHocTu}=await import('./online_hoc_tu_v16.js?v=16');await moHocTu(api)}catch(x){notice(x.message,true)}},'primary'),
  btn('Gắn cách gọi mới với nhóm V2',()=>{sample=answer='';init();draw(0)})))}
 function rules(){
  const a=card(e('h3','Lời nhắn sau khi tra tồn hai cơ sở'),e('small','Hệ thống tự điền mã, giá, size và cơ sở. Chỉ sửa lời tư vấn tiếp theo.'));
  for(const [k,t] of [['it','Chỉ còn 1 sản phẩm'],['con','Còn từ 2 sản phẩm'],['het','Cả hai cơ sở đều hết'],['thieu','Không đủ số lượng khách muốn mua']])a.append(field(t,input(c[k],v=>{c[k]=v;change()},2)));
  a.append(field('Số mẫu mỗi lượt · bộ phối đủ 3 món được giữ nguyên',sel(Array.from({length:10},(_,i)=>[i+1,i+1]),c.gioi_han,v=>{c.gioi_han=+v;change()})));
  body.append(a,btn('Quản lý chính sách cửa hàng',async()=>{try{const {moChinhSachCuaHang}=await import('./online_cai_dat_chinh_sach.js?v=34b2');await moChinhSachCuaHang({api})}catch(x){notice(x.message,true)}}));
 }
 function outfits(){
  body.append(line(e('b','Phối theo nhóm V2'),btn('+ Thêm dịp',()=>{c.bo.unshift({ten:'',tu:'',ao:'',quan:'',giay:'',cam:'',bat:true});change();draw(4)})));
  for(const x of c.bo){
   const details=e('details'),summary=e('summary',x.ten||'Dịp mới');details.open=!x.ten;details.append(summary);
   const grid=e('div','','grid');
   for(const [k,t] of [['ao','Áo'],['quan','Quần'],['giay','Giày'],['cam','Loại trừ']]){
    const y=input(x[k],v=>{x[k]=v;change()});
    const pick=sel([['','+ Chọn nhóm'],...state.nhom.map(z=>[z.code,z.code+' · '+z.name])],'',v=>{if(v){x[k]=y.value=[...new Set((x[k]+' '+v).trim().split(/\s+/))].join(' ');pick.value='';change()}});
    grid.append(box(field(t,y),pick));
   }
   details.append(field('Tên dịp',input(x.ten,v=>{x.ten=summary.textContent=v;change()})),field('Cách gọi, cách nhau bởi |',input(x.tu,v=>{x.tu=v;change()})),e('small','Xóa mã để bỏ nhóm. Các mã loại trừ được ưu tiên.'),grid,btn(statusText(x.bat),ev=>{x.bat=!x.bat;ev.currentTarget.textContent=statusText(x.bat);change()}));
   body.append(card(details));
  }
 }
 function test(){
  const results=e('div'),grid=e('div','','grid');
  for(const [k,t] of [['size_ao','Size áo'],['size_quan','Size quần'],['size_giay','Size giày']])grid.append(field(t,input(sizes[k],v=>sizes[k]=v)));
  body.append(card(e('h3','Thử bản đang mở'),e('small','Một câu độc lập, có thể tra kho thật và gọi Gemini khi phối đồ. Không ghi hồ sơ, không gửi khách.'),
   field('Câu hỏi thử',input(check,v=>check=v,2)),field('Cơ sở của giỏ',sel([['cs1','CS1'],['cs2','CS2']],cs,v=>cs=v)),grid,btn('Chạy thử',()=>run(async()=>{
    results.replaceChildren();const x=await api19('thu',{q:check,c,cs,sizes});
    results.append(card(e('b','Dự kiến trả lời'),e('p',x.tra_loi),e('p',x.ma.join(' · ')),e('small',info(x.log))));notice('Đã thử, chưa gửi khách.');
   }),'primary')),results);
 }
 function history(op,n=0){run(async()=>{
  const list=await api19(op,{trang:n});body.replaceChildren();body.scrollTop=0;
  body.append(e('h3',op==='cu'?'Hỏi đáp cũ đã duyệt':op==='lich_su'?'Lịch sử cấu hình':'Các lượt AI gần đây'));
  if(!list.length)body.append(e('p','Chưa có dữ liệu.'));
  for(const x of list){
   if(op==='cu')body.append(card(e('b',x.question_redacted),e('p',x.final_answer),btn('Tạo bài từ nội dung này',()=>{sample=scrub(x.question_redacted);answer=scrub(x.final_answer);init();draw(0)})));
   else if(op==='nhat_ky')body.append(card(e('b',date(x.luc)+' · '+(x.thong_tin.ok?'Đã gửi':'Chưa gửi')),e('p',info(x.thong_tin))));
   else body.append(card(line(e('b','Bản '+x.phien+' · '+(x.ap_dung?'Đã duyệt':'Nháp')),btn('Mở lại',()=>run(async()=>{
    if(dirty&&!confirm('Thay các chỉnh sửa chưa lưu bằng bản đã chọn?')){notice('Đã hủy');return}
    c=(await api19('phien',{phien:x.phien})).noi_dung;sample=answer='';init();change();draw(1);notice('Đang xem bản '+x.phien+'. Duyệt để khôi phục.');
   }))),e('small',date(x.luc))));
  }
  const pager=line();if(n)pager.append(btn('Trước',()=>history(op,n-1)));if(list.length===25)pager.append(btn('Tiếp',()=>history(op,n+1)));body.append(pager);if(!dirty)update();else notice('Có thay đổi chưa lưu');
 })}
 await run(async()=>{
  state=await api19('doc');if(!dlg.open)return;c=state.c;init();
  tabs.forEach((s,i)=>nav.append(btn(s,()=>draw(i))));
  foot.append(status,btn('Lưu nháp',()=>save(false)),btn('Duyệt áp dụng',()=>save(true),'green'));draw(0);update();
 });
 if(!state)body.append(card(e('p',status.textContent||'Chưa đọc được cấu hình V1.9.')));
}
