(function(){'use strict';
const $=id=>document.getElementById(id), E=(tag,t)=>{const x=document.createElement(tag);if(t!==undefined)x.textContent=t;return x;};
const B=(t,fn)=>{const b=E('button',t);b.type='button';b.onclick=async()=>{if(b.disabled)return;b.disabled=true;try{await fn();}catch(e){$('v35msg').textContent=e.message;}finally{b.disabled=false;}};return b;};
const input=(type,placeholder='')=>{const i=E('input');i.type=type;i.placeholder=placeholder;return i;};
const td=(tr,x)=>{const c=E('td');c.append(x instanceof Node?x:document.createTextNode(String(x??'')));tr.append(c);};
function table(host,head){host.replaceChildren();const t=E('table'),thead=E('thead'),tr=E('tr');for(const h of head)tr.append(E('th',h));thead.append(tr);t.append(thead);const b=E('tbody');t.append(b);host.append(t);return b;}
async function rpc(l,d={}){const {data,error}=await window.supabase.rpc('rpc_can_doi_hang_loat_v35',{p_lenh:l,p_du_lieu:d});if(error)throw Error(error.message);return data;}
let getRecords=()=>[], getVisible=()=>true, openDetail=()=>{}, busy=false, queue=[], selected=new Set(), controls=new Map();
function summarize(r,c){return (r.p?.rows||[]).filter(x=>x.coso===c&&Number(x.ton_ct)!==0).map(x=>`${x.size}:${x.ton_ct}`).join('  ')||'—';}
function renderScan(){const b=table($('v35scan'),['STT','Mã SP','Nhóm','Tồn CS1','Tồn CS2','Tổng','Âm','Phương án ưu tiên','Bằng chứng','Thao tác']);const f=$('v35filter').value.trim().toUpperCase();let i=0;for(const r of getRecords().filter(r=>getVisible(r)&&r.masp.includes(f)).sort((a,b)=>{const group=r=>r.p?window.CanDoiTonKhoV3.nhom(r.p,r.raw):'C';return group(a).localeCompare(group(b))||a.masp.localeCompare(b.masp);})){const tr=E('tr'),p=r.p,g=p?window.CanDoiTonKhoV3.nhom(p,r.raw):'C',best=p?.toiUu?.phuong_an?.[0],gs=(best?.indices||[]).map(n=>p.goiY[n]);const m=B(r.masp,()=>window.StockQuick.showFor(document.body,r.masp));m.className='v35link';const action=E('div');if(['A','B'].includes(g)&&p&&!p.blocked&&!p.boQuaSize0&&(p.goiY||[]).some(x=>command({phuong_an:x,masp:r.masp}))) {const direct=B('Cân đối ngay',()=>openDirect(r.masp));direct.className='v35direct';action.append(direct);}action.append(B('Chi tiết',()=>openDetail(r.masp)));[String(++i),m,g,summarize(r,'cs1'),summarize(r,'cs2'),p?.tong??'—',p?.toiUu?.ban_dau??'—',gs.map(x=>x.noi_dung).join(' · ')||r.error||'—',gs.map(x=>'M'+(x.bang_chung?.muc??'—')).join(' / '),action].forEach(v=>td(tr,v));b.append(tr);}}
function command(r){const g=r.phuong_an, x=(g.preview||[]).map(z=>({...z,delta:Number(z.sau)-Number(z.truoc)})),up=x.filter(z=>z.delta===1),down=x.filter(z=>z.delta===-1);if(x.length!==2||up.length!==1||down.length!==1)return null;const a=up[0],b=down[0];if(g.ma==='L04'&&a.coso!==b.coso&&a.size===b.size)return {loai:'thieu_chuyen',masp:r.masp,coso:b.coso,size_cu:b.size,sl:1};if(['L02','L03','L08'].includes(g.ma)&&a.coso===b.coso&&a.size!==b.size){const docs=(g.chungtu||[]).filter(z=>z.coso===a.coso&&z.loaihd==='ban'+a.coso&&z.size===a.size&&Number(z.sl)===1&&z.id!=null);if(docs.length)return {loai:'ban',masp:r.masp,coso:a.coso,size_cu:a.size,size_moi:b.size,sl:1,docs};}return null;}
// V3.5.1: single-product direct action, reuses verified V34 RPC and UI.
// V3.5.2: chỉ xử lý yêu cầu kiểm kho cũ của size trong nghiệp vụ đang chọn.
async function xuLyYeuCau(req,oldRaw,notice){
 const sizes=[...new Set([req.size_cu,req.size_moi].filter(x=>x!=null).map(String))];
 const call=async(token=null)=>{const {data,error}=await window.supabase.rpc('rpc_xu_ly_yeu_cau_can_doi_v352',{p_masp:req.masp,p_sizes:sizes,p_xac_nhan:token});if(error)throw Error(error.message);if(data?.ok!==true)throw Error('Không xác nhận được yêu cầu kiểm kho');return data;};
 const canon=x=>Array.isArray(x)?x.map(canon):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canon(x[k])])):x;
 const snapshot=x=>{const {dau_vet,thoi_diem,yeu_cau_chuyen,...rest}=x;return JSON.stringify(canon(Object.fromEntries(Object.entries(rest).map(([k,v])=>[k,Array.isArray(v)?v.map(canon).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b))):v]))));};
 const found=await call(), rows=found.yeu_cau;if(!Array.isArray(rows))throw Error('Kết quả yêu cầu không hợp lệ');if(!rows.length)return oldRaw;
 const lines=rows.map(r=>`ID ${r.id??'khẩn'} | size ${r.size} | ${r.tu} → ${r.den} | SL ${r.sl} | ${r.trang_thai} | ${r.nguon??'—'} | ${r.ngay_tao??'—'} | ${r.co_the_huy?'Có thể hủy':'KHÔNG hủy'}`).join('\n');
 if(rows.some(r=>r.co_the_huy!==true))throw Error('Có yêu cầu đang hoạt động hoặc chưa đủ điều kiện hủy. Không thay đổi yêu cầu nào. '+lines);
 if(!confirm(`Mã ${req.masp}: ${rows.length} yêu cầu kiểm kho tự động cũ liên quan.\n${lines}\n\nChỉ xác nhận nếu đã kiểm tra và các yêu cầu này không còn cần thiết. Hủy yêu cầu, KHÔNG chuyển hàng hoặc sửa hóa đơn. Tiếp tục?`))return null;
 const before=await window.CanDoiTonKhoPopupV3.tai(req.masp);
 if(snapshot(oldRaw)!==snapshot(before.raw)||before.p.blocked||before.p.boQuaSize0||before.p.tong<0)throw Error('Dữ liệu nghiệp vụ đã thay đổi; đóng và mở lại Cân đối ngay. Chưa hủy yêu cầu.');
 const result=await call(rows);if(result.so_huy!==rows.length)throw Error('Chưa xác nhận đủ số yêu cầu đã hủy; tải lại dữ liệu');
 notice.textContent=`Đã hủy ${result.so_huy} yêu cầu kiểm kho cũ. Đang phân tích lại…`;
 const fresh=await window.CanDoiTonKhoPopupV3.tai(req.masp);
 document.dispatchEvent(new CustomEvent('cdv34-updated',{detail:{...fresh,focus:'Đã hủy yêu cầu kiểm kho cũ'}}));
 // Không dùng phương án cũ nếu có bất kỳ thay đổi nguồn nào ngoài danh sách yêu cầu.
 if(snapshot(oldRaw)!==snapshot(fresh.raw)||fresh.p.blocked||fresh.p.boQuaSize0||fresh.p.tong<0){notice.textContent+= ' Dữ liệu nghiệp vụ đã thay đổi.';throw Error('Đã hủy yêu cầu, nhưng cần đóng và mở lại Cân đối ngay để chọn phương án mới. Chưa ghi chứng từ.');}
 notice.textContent=`Đã hủy ${result.so_huy} yêu cầu cũ và phân tích lại. Kiểm tra máy chủ theo dữ liệu mới; chưa ghi chứng từ.`;
 return fresh.raw;
}
let directOpen=false;
async function openDirect(code){
 if(directOpen||busy)return;directOpen=true;
 const dlg=E('dialog'),head=E('h3','Cân đối ngay · '+code),notice=E('p','Đang đọc dữ liệu mới nhất…'),host=E('div');host.className='cdv3-panel';
 const action=E('section');action.dataset.v34Action='';host.append(action);
 const close=B('Đóng',()=>{if(dlg.dataset.pending==='1')return;dlg.close();});
 dlg.className='v351dialog';dlg.append(head,notice,host,close);document.body.append(dlg);
 dlg.addEventListener('cancel',e=>e.preventDefault());dlg.addEventListener('close',()=>{directOpen=false;dlg.remove();});
 dlg.showModal();
 try{
  await import('/scripts/can_doi_ton_kho_thuc_hien_v352.js?v=352');
  const {raw,p}=await window.CanDoiTonKhoPopupV3.tai(code);if(!dlg.isConnected)return;
  const group=window.CanDoiTonKhoV3.nhom(p,raw);
  if(!['A','B'].includes(group)||p.blocked||p.boQuaSize0){notice.textContent='Mã hiện không đủ điều kiện cân đối nhanh. Mở Chi tiết để kiểm tra.';return;}
  const api=window.CanDoiTonKhoThucHienV352;
  const rank=p.toiUu?.phuong_an?.[0]?.indices||[];
  const choices=(p.goiY||[]).map((g,i)=>({g,i,k:api.lenhTuGoiY(g,code)})).filter(x=>x.k&&['ban','thieu_chuyen'].includes(x.k.loai)&&x.k.sl===1).sort((a,b)=>Number(!rank.includes(a.i))-Number(!rank.includes(b.i))||a.i-b.i);
  if(!choices.length){notice.textContent='Không có nghiệp vụ đơn lẻ phù hợp. Mở Chi tiết.';return;}
  const filtered={...p,goiY:choices.map(x=>x.g),toiUu:{...p.toiUu,phuong_an:[{indices:choices.map((x,i)=>rank.includes(x.i)?i:-1).filter(i=>i>=0)}]}};
  notice.textContent='Chỉ sửa một nghiệp vụ đã xác minh thực tế. Không cần lập hồ sơ. Căn cứ M3 chỉ là nghi vấn, không phải bằng chứng.';
  api.mount(host,raw,filtered,async saved=>{
   notice.textContent='ĐÃ LƯU: '+saved.sohd.join(' / ')+' · Âm '+saved.am_truoc+' → '+saved.am_sau;
   try{const fresh=await window.CanDoiTonKhoPopupV3.tai(code);document.dispatchEvent(new CustomEvent('cdv34-updated',{detail:{...fresh,focus:'Đã lưu V3.5.2'}}));
    const active=document.querySelector('#sq-stock-host .sq-stock-popup');if(active?.dataset.masp===code&&window.StockQuick?.showFor)await window.StockQuick.showFor(document.body,code);
   }catch(e){notice.textContent+=' · Đã lưu, tải lại lỗi: '+e.message;}
   action.replaceChildren(E('p','Đã xác nhận giao dịch. Đóng cửa sổ để tiếp tục mã khác.'));dlg.dataset.pending='0';close.disabled=false;
  }, (req,oldRaw)=>xuLyYeuCau(req,oldRaw,notice));
  const sel=action.querySelector('select');if(sel&&choices.length===1){sel.value='0';sel.dispatchEvent(new Event('change'));}
  // Preserve existing retry payload while an RPC is in flight; do not close mid-write.
  const observer=new MutationObserver(()=>{const controls=[...action.querySelectorAll('button')];const waiting=controls.some(b=>b.disabled&&b.textContent==='Kiểm tra phương án trên máy chủ');dlg.dataset.pending=waiting?'1':'0';close.disabled=waiting;});
  observer.observe(action,{subtree:true,attributes:true,attributeFilter:['disabled'],childList:true});dlg.addEventListener('close',()=>observer.disconnect(),{once:true});
 }catch(e){notice.textContent='Không mở được cân đối: '+e.message;}
}
function renderQueue(){selected.clear();controls.clear();const body=table($('v35queue'),['Chọn','Mã / hồ sơ','Phương án đã duyệt','Chứng từ / giá chuyển','Căn cứ và xác nhận','Kiểm tra máy chủ / kết quả']);for(const r of queue){const tr=E('tr'),id=r.ma_yeu_cau,base=command(r),cb=input('checkbox'),status=E('div'),fields=E('div'),reason=E('textarea'),confirmBox=input('checkbox'),lab=E('label');reason.placeholder='Căn cứ thực tế (10–380 ký tự)';reason.maxLength=380;reason.rows=2;lab.append(confirmBox,document.createTextNode(' Đúng chứng từ/hàng đã chuyển, giá/KM và đồng ý đánh dấu kiểm tồn cũ lỗi thời nếu máy chủ liệt kê.'));const notes=E('div');notes.append(E('div',r.can_cu||''),reason,lab);let doc,gia,km;let checked=null;const invalidate=()=>{checked=null;cb.checked=false;cb.disabled=true;selected.delete(id);status.textContent='Cần kiểm tra lại';};cb.disabled=true;cb.onchange=()=>cb.checked?selected.add(id):selected.delete(id);const payload=()=>{const {docs,...c}=base;if(docs){if(!doc.value)throw Error('Chọn chính xác dòng bán');c.ct_id=doc.value;}else{if(!/^\d{1,12}(\.\d{1,2})?$/.test(gia.value)||!/^\d{1,12}(\.\d{1,2})?$/.test(km.value)||Number(km.value)>Number(gia.value))throw Error('Nhập giá và KM đúng');c.gia=gia.value;c.km=km.value;}return {ma_yeu_cau:id,nghiep_vu:c};};
if(r.ket_qua_v35||r.trang_thai==='DA_THUC_HIEN'){status.textContent='Đã thực hiện: '+(r.ket_qua_v35?.sohd||[]).join(' / ');notes.replaceChildren(E('span',r.can_cu||''));}else if(!base){status.textContent='Ngoài phạm vi pilot V3.5';notes.replaceChildren(E('span',r.can_cu||''));}else{if(base.docs){doc=E('select');const blank=E('option','Chọn dòng hóa đơn');blank.value='';doc.append(blank);for(const z of base.docs){const o=E('option',`${z.sohd} · ${z.ngay} · ID ${z.id}`);o.value=String(z.id);doc.append(o);}doc.onchange=invalidate;fields.append(doc);}else{gia=input('number','Giá chuyển');km=input('number','KM / SP');gia.min=km.min='0';gia.step=km.step='0.01';gia.oninput=km.oninput=invalidate;fields.append(gia,km);}
const check=B('Kiểm tra',async()=>{if(busy)return;invalidate();const v=payload();const q=await rpc('kiem_tra',v);if(q.lap_lai_v35){status.textContent='Đã lưu trước đó: '+q.sohd.join(' / ');return;}if(q.ok!==true)throw Error('Không có kết quả hợp lệ');checked=v;status.textContent=`Âm ${q.am_truoc} → ${q.am_sau}; ${q.sohd?.join(' / ')||'Cấp số mới'}; kiểm tồn cũ: ${q.kiem_ton_can_danh_dau_loi_thoi?.length||0}; ${q.duoc_bat&&q.mo_ghi_v35?'Có thể chọn':'Ghi đang tắt'}`;cb.disabled=!(q.duoc_bat&&q.mo_ghi_v35);});fields.append(check);controls.set(id,{r,cb,status,reason,confirmBox,get:()=>{if(!checked||JSON.stringify(checked)!==JSON.stringify(payload())||!confirmBox.checked||reason.value.trim().length<10)throw Error(r.masp+': chưa xác nhận đủ');return {...checked,xac_nhan:true,ly_do:reason.value.trim()};}});}
[cb,r.masp+' / '+id,r.phuong_an.noi_dung,fields,notes,status].forEach(v=>td(tr,v));body.append(tr);}}
async function load(){if(busy)return;const q=await rpc('danh_sach');queue=q.ho_so||[];renderQueue();$('v35msg').textContent=`${queue.length} hồ sơ đã duyệt/đã thực hiện · Ghi V3.5 ${q.mo_ghi?'BẬT':'TẮT'}`;}
async function execute(){if(busy)return;const ids=[...selected];if(!ids.length||ids.length>3)throw Error('Chọn 1–3 hồ sơ đã kiểm tra mỗi lượt');const jobs=ids.map(id=>[id,controls.get(id).get()]);if(!confirm('Ghi dữ liệu thật '+jobs.length+' hồ sơ đã xác minh? Mỗi mã một giao dịch. Dừng ngay khi lỗi.'))return;busy=true;$('v35load').disabled=true;$('v35run').disabled=true;let n=0;try{for(const [id,req] of jobs){const c=controls.get(id);try{const q=await rpc('thuc_hien',req);if(q.da_luu!==true)throw Error('Chưa xác nhận đã lưu');c.status.textContent=(q.lap_lai_v35?'Đã lưu trước đó: ':'Đã lưu: ')+(q.sohd||[]).join(' / ');c.cb.checked=false;c.cb.disabled=true;selected.delete(id);n++;try{const fresh=await window.CanDoiTonKhoPopupV3.tai(c.r.masp);document.dispatchEvent(new CustomEvent('cdv34-updated',{detail:{...fresh,focus:'Đã lưu V3.5'}}));}catch(e){c.status.textContent+=' · Tải lại lỗi: '+e.message;}}catch(e){c.status.textContent='Dừng: '+e.message+' · Tải hồ sơ lại để xác định đã lưu hay chưa.';break;}}$('v35msg').textContent=`Xác nhận ${n}/${jobs.length} hồ sơ; các hồ sơ chưa chạy giữ nguyên. Tải lại hồ sơ trước lượt tiếp.`;}finally{busy=false;selected.clear();for(const c of controls.values()){c.cb.checked=false;c.cb.disabled=true;}$('v35load').disabled=false;$('v35run').disabled=false;}}
window.CanDoiBang35={init(fn,visible,detail){getRecords=fn;getVisible=visible;openDetail=detail;$('v35filter').oninput=renderScan;$('v35load').onclick=()=>load().catch(e=>$('v35msg').textContent=e.message);$('v35run').onclick=()=>execute().catch(e=>$('v35msg').textContent=e.message);$('v35select').onclick=()=>{if(busy)return;selected.clear();for(const [id,c] of controls){c.cb.checked=false;if(c.cb.disabled||selected.size>=3)continue;try{c.get();c.cb.checked=true;selected.add(id);}catch(e){}}$('v35msg').textContent='Đã chọn '+selected.size+' hồ sơ đủ xác nhận (tối đa 3).';};$('v35clear').onclick=()=>{if(busy)return;selected.clear();for(const c of controls.values())c.cb.checked=false;};},refresh:renderScan,command};
})();
