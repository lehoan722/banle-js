(function(){'use strict';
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
const E=(t,v)=>{const e=document.createElement(t);if(v!=null)e.textContent=v;return e;};
const B=(t,f)=>{const b=E('button',t);b.type='button';b.onclick=f;return b;};
const N=v=>Number(v||0);
// RPC V3.4 vẫn yêu cầu lý do 10–500 ký tự; ghi dấu hệ thống nếu người dùng không nhập.
const ghiChuHeThong='CDTK StockQuick';
function lyDoLuu(value){const note=String(value??'').trim();return !note?ghiChuHeThong:note.length<10?`${ghiChuHeThong}: ${note}`:note;}
function kmLuu(value){return String(value??'').trim()||'0';}
let busy=false;
const unresolved=new Map();
function options(p,raw,cs,size,api,engine){
 return (p.goiY||[]).flatMap((g,i)=>{
  const hit=(g.preview||[]).find(r=>r.coso===cs&&String(r.size)===size&&N(r.truoc)<0&&N(r.sau)>N(r.truoc));if(!hit)return [];
  let k=api.lenhTuGoiY(g,p.masp),partial=false;
  // Một dòng bán SL=1 trong phương án nhiều chiếc: chỉ sửa 1 chiếc rồi phân tích lại.
  if(!k&&['L02','L03','L08'].includes(g.ma)&&g.preview.length===2&&g.preview.every(r=>r.coso===cs)){
   const dst=g.preview.find(r=>N(r.sau)<N(r.truoc));if(dst&&N(dst.truoc)>=1&&N(hit.sau)-N(hit.truoc)>1){
    const one={...g,preview:g.preview.map(r=>({...r,sau:N(r.truoc)+(r===hit?1:-1)}))};k=api.lenhTuGoiY(one,p.masp);partial=!!k;
   }
  }
  if(k&&k.loai==='chuyen_nham'){const r=engine.receiptState(raw,g.chungtu);if(!r.known||r.blocked)k=null;}
  // Giữ phạm vi đã thử của RPC: mỗi lần một chiếc.
  if(k&&k.sl!==1)k=null;
  return [{g,i,k,partial}];
 });
}
async function call(req,write){const {data,error}=await window.supabase.rpc('rpc_thuc_hien_can_doi_v34',{p_lenh:req,p_thuc_hien:write});if(error)throw Error(error.message);if(data?.ok!==true)throw Error('Máy chủ chưa xác nhận');return data;}
async function mo(popup,masp,cs,size){
 if(busy||window.CanDoiV40Busy||!['cs1','cs2'].includes(cs)||!size)return;
 masp=String(masp).trim().toUpperCase();size=String(size).trim();
 let host=popup.querySelector('.sq-can-doi-v41');if(!host){host=E('section');host.className='sq-can-doi-v41';host.style.cssText='border:1px solid #a9b9cd;border-radius:5px;padding:8px;margin:6px 0;background:#fff;color:#172438;font:14px Arial;max-width:100%;box-sizing:border-box';const layout=popup.querySelector('.sq-stock-layout');if(layout)layout.after(host);else popup.append(host);}
 const token=Symbol();host._token=token;host.replaceChildren();const head=E('strong',`Cân đối ${cs.toUpperCase()} · size ${size}`),msg=E('div','Đang đọc tồn kho…'),list=E('div');msg.style.margin='6px 0';host.append(head,B('Đóng',()=>{if(!busy)host.remove();}),msg,list);
 const alive=()=>host.isConnected&&host._token===token;
 if(unresolved.has(masp)){msg.textContent='Có yêu cầu chưa rõ kết quả: '+unresolved.get(masp)+'. Kiểm tra lịch sử V3.4 trước khi thao tác lại; không tạo yêu cầu mới trong phiên này.';return;}
 try{
 await import('/scripts/can_doi_ton_kho_v3.js?v=343');await import('/scripts/can_doi_ton_kho_popup_v3.js?v=343');await import('/scripts/can_doi_ton_kho_thuc_hien_v352.js?v=352');
 const P=window.CanDoiTonKhoPopupV3,api=window.CanDoiTonKhoThucHienV352,engine=window.CanDoiTonKhoV3;
 let {raw,p}=await P.tai(masp);if(!alive())return;
 if(p.boQuaSize0||size==='0'){msg.textContent='Bỏ qua mã còn tồn size 0.';return;}
 if(p.lechCache?.length){const {error}=await window.supabase.rpc('rpc_dong_bo_cache_can_doi_v342',{p_masp:masp,p_dau_vet:raw.dau_vet});({raw,p}=await P.tai(masp));if(!alive())return;if(error&&p.lechCache?.length)throw Error(error.message);}
 if(p.blocked||p.tong<0||p.rows.reduce((a,r)=>a+Math.max(0,-N(r.ton_ct)),0)>=N(raw.cai_dat_v34?.nguong_am_lon??10)||!raw.dau_vet){msg.textContent='Dữ liệu chưa nhất quán, tổng âm hoặc âm lớn: chưa cho phép ghi.';return;}
 const row=p.rows.find(r=>r.coso===cs&&String(r.size)===size);if(!row||N(row.ton_ct)>=0){msg.textContent='Ô này không còn âm theo chứng từ. Mở lại popup để xem tồn mới.';return;}
 const opts=options(p,raw,cs,size,api,engine);msg.textContent=`Tồn chứng từ ${row.ton_ct}. Chọn đúng phương án đã kiểm hàng thực tế.`;
 if(!opts.length){msg.textContent+=' Chưa có phương án phù hợp.';return;}
 const form=E('div');let pending=null;opts.forEach((o,i)=>{const b=B(`PA${i+1}. ${o.g.noi_dung}${o.partial?' · xử lý 1 chiếc trước':''}`,()=>choose(o));b.style.cssText='display:block;text-align:left;width:100%;white-space:normal;margin:3px 0;padding:5px';if(!o.k){b.disabled=true;b.textContent+=' · chỉ xem/kiểm tra';b.title=o.g.ly_do||'';}list.append(b);});host.append(form);
 function choose(o){if(busy||pending)return;form.replaceChildren();const {docs,...base}=o.k;const title=E('b',o.g.noi_dung+(o.partial?' (ghi 1 chiếc)':''));form.append(title);let sel,gia,km;
 if(docs){sel=E('select');sel.style.maxWidth='100%';const blank=E('option','Chọn đúng dòng hóa đơn');blank.value='';sel.append(blank);for(const d of docs){const opt=E('option',`${d.sohd} · ${d.ngay} · ID ${d.id}`);opt.value=String(d.id);sel.append(opt);}if(docs.length===1)sel.value=String(docs[0].id);form.append(E('div','Chứng từ bán:'),sel);}
 if(base.loai==='thieu_chuyen'){gia=E('input');km=E('input');for(const x of [gia,km]){x.type='number';x.min='0';x.style.width='100px';}gia.value=raw.gia_chuyen_tham_khao?.gia??'';km.value=raw.gia_chuyen_tham_khao?.khuyenmai_danh_muc??'0';km.placeholder='Bỏ trống = 0';form.append(E('div','Giá chuyển / KM mỗi SP (không bắt buộc)'),gia,km,E('div','Chỉ bổ sung phiếu cho hàng đã chuyển thực tế.'));}
 const reason=E('input');reason.placeholder='Ghi chú (không bắt buộc)';reason.maxLength=500;reason.style.cssText='width:95%;margin:6px 0';form.append(reason);const out=E('div');const run=B('Thực hiện phương án',async()=>{
 if(busy||window.CanDoiV40Busy||!alive())return;let req={...base,dau_vet:raw.dau_vet};if(!pending){if(sel){if(!sel.value){out.textContent='Chọn dòng hóa đơn đúng.';return;}req.ct_id=Number(sel.value);}if(gia){const kmValue=kmLuu(km.value);if(!/^\d{1,12}(\.\d{1,2})?$/.test(gia.value)||!/^\d{1,12}(\.\d{1,2})?$/.test(kmValue)||N(kmValue)>N(gia.value)){out.textContent='Giá/KM không hợp lệ.';return;}req.gia=gia.value;req.km=kmValue;}}
 busy=true;run.disabled=true;let committed=false;try{
 if(!pending){const fresh=await xuLyYeuCau(req,raw,out);if(!fresh||!alive())return;raw=fresh;req.dau_vet=raw.dau_vet;const preview=await call(req,false);if(!alive())return;if(!preview.duoc_bat){out.textContent='Quyền ghi nghiệp vụ đang tắt.';return;}const lines=preview.preview.map(r=>`${r.coso} size ${r.size}: ${r.truoc} → ${r.sau}`).join('\n');if(!confirm(`Ghi thật ${masp}\n${title.textContent}\n${lines}\n${(preview.sohd||[]).join(' / ')}\n${preview.kiem_ton_can_danh_dau_loi_thoi?.length||0} dòng kiểm tồn cũ sẽ đánh dấu lỗi thời.\nXác nhận đúng nghiệp vụ thực tế?`))return;
 pending={...req,ma_yeu_cau:crypto.randomUUID(),ly_do:lyDoLuu(reason.value),xac_nhan:true};unresolved.set(masp,pending.ma_yeu_cau);for(const x of [sel,gia,km,reason])if(x)x.disabled=true;}
 const saved=await call(pending,true);if(saved.da_luu!==true)throw Error('Chưa xác nhận lưu');committed=true;unresolved.delete(masp);out.textContent='Đã lưu '+saved.sohd.join(' / ');run.disabled=true;const fresh=await P.tai(masp);document.dispatchEvent(new CustomEvent('cdv34-updated',{detail:{...fresh,focus:'Đã lưu từ StockQuickPopup'}}));if(alive()){await window.StockQuick.showFor(document.body,masp);const next=document.querySelector('#sq-stock-host .sq-stock-popup');if(next?.dataset.masp===String(masp).trim().toUpperCase()){const done=E('div','Đã lưu '+saved.sohd.join(' / ')+` · Âm ${saved.am_truoc} → ${saved.am_sau}`);done.style.cssText='color:#087329;padding:6px;font-weight:bold';next.querySelector('.sq-stock-layout')?.after(done);}}else alert('Đã lưu '+saved.sohd.join(' / '));
 }catch(e){if(committed){out.textContent='Đã lưu thành công, nhưng tải lại lỗi: '+e.message+'. Mở lại sản phẩm, không ghi lần nữa.';return;}out.textContent=(pending?'Kiểm tra lịch sử nếu chưa rõ kết quả; thử lại cùng mã yêu cầu '+pending.ma_yeu_cau+': ':'Chưa ghi chứng từ: ')+e.message;run.textContent=pending?'Kiểm tra / thử lại cùng yêu cầu':'Thực hiện phương án';}finally{busy=false;run.disabled=committed;}
 });form.append(run,out);}
 }catch(e){if(alive())msg.textContent='Không thể phân tích: '+e.message;}
}
window.CanDoiStockQuickV41={mo,options,lyDoLuu,kmLuu};
})();
