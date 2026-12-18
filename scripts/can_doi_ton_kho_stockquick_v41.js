(function(){'use strict';
// V4.2: chi mo rong sua dong ban le TU STOCKQUICK, admin chon thu cong.
// Khong sua engine V3, adapter dung chung, hay RPC can doi hang loat.
const NGUON_SIZE0='stockquick_size0_v42';
const isManualSize0=req=>req?.loai==='ban'&&req.nguon_thu_cong===NGUON_SIZE0&&req.xac_nhan_size0===true&&req.sl===1;
const yeuCauRpc=(req,sizes)=>isManualSize0(req)&&sizes.includes('0')?'rpc_xu_ly_yeu_cau_can_doi_size0_v42':'rpc_xu_ly_yeu_cau_can_doi_v352';
const thucHienRpc=req=>isManualSize0(req)?'rpc_thuc_hien_can_doi_size0_v42':req.nguon_truc_tiep==='stockquick_v412'?'rpc_can_doi_truc_tiep_v412':'rpc_thuc_hien_can_doi_v34';
async function xuLyYeuCau(req,oldRaw,notice){
 const sizes=[...new Set([req.size_cu,req.size_moi].filter(x=>x!=null).map(String))];
 const call=async(token=null)=>{const {data,error}=await window.supabase.rpc(yeuCauRpc(req,sizes),{p_masp:req.masp,p_sizes:sizes,p_xac_nhan:token});if(error)throw Error(error.message);if(data?.ok!==true)throw Error('Không xác nhận được yêu cầu kiểm kho');return data;};
 const canon=x=>Array.isArray(x)?x.map(canon):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canon(x[k])])):x;
 const snapshot=x=>{const {dau_vet,thoi_diem,yeu_cau_chuyen,...rest}=x;return JSON.stringify(canon(Object.fromEntries(Object.entries(rest).map(([k,v])=>[k,Array.isArray(v)?v.map(canon).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b))):v]))));};
 const found=await call(), rows=found.yeu_cau;if(!Array.isArray(rows))throw Error('Kết quả yêu cầu không hợp lệ');if(!rows.length)return oldRaw;
 const lines=rows.map(r=>`ID ${r.id??'khẩn'} | size ${r.size} | ${r.tu} → ${r.den} | SL ${r.sl} | ${r.trang_thai} | ${r.nguon??'—'} | ${r.ngay_tao??'—'} | ${r.co_the_huy?'Có thể hủy':'KHÔNG hủy'}`).join('\n');
 if(rows.some(r=>r.co_the_huy!==true))throw Error('Có yêu cầu đang hoạt động hoặc chưa đủ điều kiện hủy. Không thay đổi yêu cầu nào. '+lines);
 if(!confirm(`Mã ${req.masp}: ${rows.length} yêu cầu kiểm kho tự động cũ liên quan.\n${lines}\n\nChỉ xác nhận nếu đã kiểm tra và các yêu cầu này không còn cần thiết. Hủy yêu cầu, KHÔNG chuyển hàng hoặc sửa hóa đơn. Tiếp tục?`))return null;
 const before=await window.CanDoiTonKhoPopupV3.tai(req.masp);
 if(snapshot(oldRaw)!==snapshot(before.raw)||before.p.blocked||(!isManualSize0(req)&&before.p.boQuaSize0)||before.p.tong<0)throw Error('Dữ liệu nghiệp vụ đã thay đổi; đóng và mở lại Cân đối ngay. Chưa hủy yêu cầu.');
 const result=await call(rows);if(result.so_huy!==rows.length)throw Error('Chưa xác nhận đủ số yêu cầu đã hủy; tải lại dữ liệu');
 notice.textContent=`Đã hủy ${result.so_huy} yêu cầu kiểm kho cũ. Đang phân tích lại…`;
 const fresh=await window.CanDoiTonKhoPopupV3.tai(req.masp);
 document.dispatchEvent(new CustomEvent('cdv34-updated',{detail:{...fresh,focus:'Đã hủy yêu cầu kiểm kho cũ'}}));
 // Không dùng phương án cũ nếu có bất kỳ thay đổi nguồn nào ngoài danh sách yêu cầu.
 if(snapshot(oldRaw)!==snapshot(fresh.raw)||fresh.p.blocked||(!isManualSize0(req)&&fresh.p.boQuaSize0)||fresh.p.tong<0){notice.textContent+= ' Dữ liệu nghiệp vụ đã thay đổi.';throw Error('Đã hủy yêu cầu, nhưng cần đóng và mở lại Cân đối ngay để chọn phương án mới. Chưa ghi chứng từ.');}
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
// Chỉ riêng StockQuick: hiện căn cứ khiến L04 bị hạ mức C.
function canhBaoThieuChuyen(raw,cs,size){
 const terminal=['da_chuyen','huy','het','khong_thay','loi_thoi'];
 const req=(raw.yeu_cau_chuyen||[]).filter(x=>String(x.size)===size&&!terminal.includes(String(x.trang_thai||'').toLowerCase()));
 const docs=(raw.lich_su||[]).filter(x=>x.coso===cs&&String(x.size)===size&&(x.loaihd===`tralaincc${cs}`||(x.loaihd===`xcn${cs}`&&N(x.ton_luy_ke)<0)));
 const warnings=[];
 if(req.length)warnings.push(`Có ${req.length} yêu cầu chuyển/kiểm kho chưa kết thúc. Hệ thống sẽ hỏi hủy nếu đủ điều kiện.`);
 if(docs.some(x=>x.loaihd===`tralaincc${cs}`))warnings.push('Có lịch sử trả NCC tại cơ sở đang âm. Đối chiếu phiếu gốc trước khi lập phiếu bổ sung.');
 if(docs.some(x=>x.loaihd===`xcn${cs}`))warnings.push('Có xuất chuyển làm tồn lũy kế âm. Loại trừ chuyển thừa/nhầm trước khi lập phiếu bổ sung.');
 const noSale=!(raw.lich_su||[]).some(x=>x.coso===cs&&String(x.size)===size&&x.loaihd===`ban${cs}`&&N(x.bien_dong)<0);
 if(noSale)warnings.push('Không có giao dịch bán ở nơi nhận. Đặc biệt cần loại trừ xuất chuyển thừa; chỉ bổ sung nếu thực sự có lần chuyển chưa lập phiếu.');
 return {warnings,docs,noSale};
}
// Chi goi khi ton size 0 co mat o mot trong hai co so, hoac dang chon o size 0.
// Giu nguyen moi quy tac an toan: 1 chiec, nguon am theo chung tu,
// dich duong tai cung CS, hoa don ban le chinh thuc, chua can doi.
function optionsSize0(p,raw,cs,size){
 if(!['cs1','cs2'].includes(cs)||!(p.boQuaSize0||size==='0')||p.blocked||p.tong<0||!raw.dau_vet||p.rows.reduce((a,r)=>a+Math.max(0,-N(r.ton_ct)),0)>=N(raw.cai_dat_v34?.nguong_am_lon??10))return [];
 const src=p.rows.find(r=>r.coso===cs&&String(r.size)===size);
 if(!src||N(src.ton_ct)>=0)return [];
 const lich=raw.lich_su||[],logged=new Set((raw.log_can_doi||[]).map(l=>l.sohd));
 const docs=new Map();
 for(let i=0;i<lich.length;i++){
  const x=lich[i];
  if(x.coso===cs&&String(x.size)===size&&x.loaihd==='ban'+cs&&new RegExp('^ban'+cs+'_[0-9]+$').test(x.sohd||'')&&N(x.sl)===1&&N(x.bien_dong)===-1&&/^[1-9][0-9]*$/.test(String(x.id??''))&&!logged.has(x.sohd))docs.set(i,x);
 }
 if(!docs.size)return [];
 const targets=p.rows.filter(r=>r.coso===cs&&String(r.size)!==size&&/^[0-9A-Za-z]+$/.test(String(r.size))&&N(r.ton_ct)>=1);
 const dist=t=>/^\d+$/.test(t)&&/^\d+$/.test(size)?Math.abs(Number(t)-Number(size)):999;
 targets.sort((a,b)=>dist(String(a.size))-dist(String(b.size))||String(a.size).localeCompare(String(b.size),'vi',{numeric:true}));
 const opts=[];
 for(const dest of targets){
  const t=String(dest.size),isTarget=x=>x.coso===cs&&String(x.size)===t;
  // Cung dieu kien lich su voi RPC V3.4: size dich phai co hang truoc luc ban,
  // va khong duoc tao/tang am lich su tai cac moc sau. Server van kiem tra lai.
  let lastBad=-1,ton=0;
  for(let i=0;i<lich.length;i++)if(isTarget(lich[i])&&(!Number.isFinite(Number(lich[i].ton_luy_ke))||N(lich[i].ton_luy_ke)<1))lastBad=i;
  const candidates=[];
  for(let i=0;i<lich.length;i++){
   if(docs.has(i)&&i>lastBad&&ton>=1)candidates.push(docs.get(i));
   if(isTarget(lich[i]))ton+=N(lich[i].bien_dong);
  }
  if(!candidates.length)continue;
  candidates.sort((a,b)=>Number(N(a.ton_luy_ke)>=0)-Number(N(b.ton_luy_ke)>=0)||String(b.ngay).localeCompare(String(a.ngay)));
  const g={ma:'L03',muc:'C',noi_dung:`${cs.toUpperCase()}: nghi bán nhầm ${size} → ${t} × 1`,preview:[
   {coso:cs,size,truoc:N(src.ton_ct),sau:N(src.ton_ct)+1},
   {coso:cs,size:t,truoc:N(dest.ton_ct),sau:N(dest.ton_ct)-1}
  ],chungtu:candidates,ly_do:'Chỉ xử lý sau khi đối chiếu hàng thực tế và đúng dòng hóa đơn.'};
  opts.push({g,i:opts.length,k:{loai:'ban',masp:p.masp,coso:cs,size_cu:size,size_moi:t,sl:1,docs:candidates},partial:false,direct:false,manualSize0:true});
 }
 return opts;
}
function options(p,raw,cs,size,api,engine){
 if(p.boQuaSize0||size==='0')return optionsSize0(p,raw,cs,size);
 return (p.goiY||[]).flatMap((g,i)=>{
  const hit=(g.preview||[]).find(r=>r.coso===cs&&String(r.size)===size&&N(r.truoc)<0&&N(r.sau)>N(r.truoc));if(!hit)return [];
  let k=api.lenhTuGoiY(g,p.masp),partial=false;
  let direct=false,warning=null;
  if(g.ma==='L04'){
   warning=canhBaoThieuChuyen(raw,cs,size);
   // Không đổi mức C của thuật toán chung; chỉ tạo lệnh trực tiếp từ mô phỏng hợp lệ.
   if((!k&&g.muc==='C'||warning.noSale)&&g.preview.length===2){
    const src=g.preview.find(r=>r.coso!==cs&&['cs1','cs2'].includes(r.coso)&&String(r.size)===size&&N(r.truoc)>=1&&N(r.sau)<N(r.truoc));
    if(src&&size!=='0'&&N(hit.sau)-N(hit.truoc)===N(src.truoc)-N(src.sau)&&N(hit.sau)<=0&&N(src.sau)>=0){
     k={loai:'thieu_chuyen',masp:p.masp,coso:src.coso,size_cu:size,sl:1};direct=true;partial=N(hit.sau)-N(hit.truoc)>1;
    }
   }
   // Thiếu chuyển nhiều chiếc vẫn xử lý từng chiếc, không vượt phạm vi đã thử.
   if(k&&k.loai==='thieu_chuyen'&&k.sl>1){k={...k,sl:1};partial=true;}
  }
  // Một dòng bán SL=1 trong phương án nhiều chiếc: chỉ sửa 1 chiếc rồi phân tích lại.
  if(!k&&['L02','L03','L08'].includes(g.ma)&&g.preview.length===2&&g.preview.every(r=>r.coso===cs)){
   const dst=g.preview.find(r=>N(r.sau)<N(r.truoc));if(dst&&N(dst.truoc)>=1&&N(hit.sau)-N(hit.truoc)>1){
    const one={...g,preview:g.preview.map(r=>({...r,sau:N(r.truoc)+(r===hit?1:-1)}))};k=api.lenhTuGoiY(one,p.masp);partial=!!k;
   }
  }
  if(k&&k.loai==='chuyen_nham'){const r=engine.receiptState(raw,g.chungtu);if(!r.known||r.blocked)k=null;}
  // Giữ phạm vi đã thử của RPC: mỗi lần một chiếc.
  if(k&&k.sl!==1)k=null;
  return [{g,i,k,partial,direct,warning}];
 });
}
async function call(req,write){const {data,error}=await window.supabase.rpc(thucHienRpc(req),{p_lenh:req,p_thuc_hien:write});if(error)throw Error(error.message);if(data?.ok!==true)throw Error('Máy chủ chưa xác nhận');return data;}
async function mo(popup,masp,cs,size){
 if(busy||window.CanDoiV40Busy||!['cs1','cs2'].includes(cs)||size==null||String(size).trim()==='')return;
 masp=String(masp).trim().toUpperCase();size=String(size).trim();
 let host=popup.querySelector('.sq-can-doi-v41');if(!host){host=E('section');host.className='sq-can-doi-v41';host.style.cssText='border:1px solid #a9b9cd;border-radius:5px;padding:8px;margin:6px 0;background:#fff;color:#172438;font:14px Arial;max-width:100%;box-sizing:border-box';const layout=popup.querySelector('.sq-stock-layout');if(layout)layout.after(host);else popup.append(host);}
 const token=Symbol();host._token=token;host.replaceChildren();const head=E('strong',`Cân đối ${cs.toUpperCase()} · size ${size}`),msg=E('div','Đang đọc tồn kho…'),list=E('div');msg.style.margin='6px 0';host.append(head,B('Đóng',()=>{if(!busy)host.remove();}),msg,list);
 const alive=()=>host.isConnected&&host._token===token;
 if(unresolved.has(masp)){msg.textContent='Có yêu cầu chưa rõ kết quả: '+unresolved.get(masp)+'. Kiểm tra lịch sử V3.4 trước khi thao tác lại; không tạo yêu cầu mới trong phiên này.';return;}
 try{
 await import('/scripts/can_doi_ton_kho_v3.js?v=343');await import('/scripts/can_doi_ton_kho_popup_v3.js?v=343');await import('/scripts/can_doi_ton_kho_thuc_hien_v352.js?v=352');
 const P=window.CanDoiTonKhoPopupV3,api=window.CanDoiTonKhoThucHienV352,engine=window.CanDoiTonKhoV3;
 let {raw,p}=await P.tai(masp);if(!alive())return;
 if(p.lechCache?.length){const {error}=await window.supabase.rpc('rpc_dong_bo_cache_can_doi_v342',{p_masp:masp,p_dau_vet:raw.dau_vet});({raw,p}=await P.tai(masp));if(!alive())return;if(error&&p.lechCache?.length)throw Error(error.message);}
 if(p.blocked||p.tong<0||p.rows.reduce((a,r)=>a+Math.max(0,-N(r.ton_ct)),0)>=N(raw.cai_dat_v34?.nguong_am_lon??10)||!raw.dau_vet){msg.textContent='Dữ liệu chưa nhất quán, tổng âm hoặc âm lớn: chưa cho phép ghi.';return;}
 const row=p.rows.find(r=>r.coso===cs&&String(r.size)===size);if(!row||N(row.ton_ct)>=0){msg.textContent='Ô này không còn âm theo chứng từ. Mở lại popup để xem tồn mới.';return;}
 const manualSize0=p.boQuaSize0||size==='0';
 const opts=options(p,raw,cs,size,api,engine);msg.textContent=`Tồn chứng từ ${row.ton_ct}. Chọn đúng phương án đã kiểm hàng thực tế.`;
 if(manualSize0)msg.textContent+=' Có size 0: chỉ cân đối bán nhầm thủ công, mỗi lần 1 chiếc.';
 if(!opts.length){msg.textContent+=manualSize0?' Chưa có dòng bán SL=1 và size đích đủ điều kiện tồn hiện tại/lịch sử.':' Chưa có phương án phù hợp.';return;}
 const form=E('div');let pending=null;opts.forEach((o,i)=>{const b=B(`PA${i+1}. ${o.g.noi_dung}${o.partial?' · xử lý 1 chiếc trước':''}${o.direct?' · cần đối chiếu':''}`,()=>choose(o));b.style.cssText='display:block;text-align:left;width:100%;white-space:normal;margin:3px 0;padding:5px';if(!o.k){b.disabled=true;b.textContent+=' · chỉ xem/kiểm tra';b.title=o.g.ly_do||'';}list.append(b);if(o.warning?.warnings.length){const w=E('div',o.warning.warnings.join(' '));w.style.cssText='font-size:12px;color:#9b4b00;padding:2px 5px';list.append(w);}});host.append(form);
 function choose(o){if(busy||pending)return;form.replaceChildren();const {docs,...base}=o.k;const title=E('b',o.g.noi_dung+(o.partial?' (ghi 1 chiếc)':''));form.append(title);let sel,gia,km,review;
 if(o.direct){
  const box=E('div');box.style.cssText='background:#fff5db;padding:6px;margin:5px 0;color:#754000;overflow-wrap:anywhere';
  box.append(E('div',o.warning?.warnings.join(' ')||'Phương án mức C: cần đối chiếu chứng từ.'));
  if(o.warning?.docs.length){const ds=E('details');ds.append(E('summary','Chứng từ cần đối chiếu ('+o.warning.docs.length+')'));for(const d of o.warning.docs){ds.append(E('div',`${d.sohd} · ${d.ngay??''} · size ${d.size} · SL ${d.sl} · tồn lúc đó ${d.ton_luy_ke??'—'}`));}box.append(ds);}
  review=E('input');review.type='checkbox';const lb=E('label');lb.append(review,document.createTextNode(' Đã kiểm hàng, đối chiếu phiếu gốc (nếu có), xác nhận hàng đã chuyển thực tế nhưng thiếu phiếu, không phải chuyển thừa/nhầm hoặc trả NCC sai.'));box.append(lb);form.append(box);
 }

 if(docs){sel=E('select');sel.style.maxWidth='100%';const blank=E('option','Chọn đúng dòng hóa đơn');blank.value='';sel.append(blank);for(const d of docs){const opt=E('option',`${d.sohd} · ${d.ngay} · ID ${d.id}`);opt.value=String(d.id);sel.append(opt);}if(docs.length===1&&!o.manualSize0)sel.value=String(docs[0].id);form.append(E('div','Chứng từ bán:'),sel);}
 if(o.manualSize0){
  review=E('input');review.type='checkbox';
  const lb=E('label');lb.style.cssText='display:block;background:#fff5db;color:#754000;padding:6px;margin:5px 0';
  lb.append(review,document.createTextNode(' Đã kiểm hàng thực tế và đối chiếu đúng dòng bán lẻ bị nhầm size. Chỉ sửa 1 chiếc, không thay đổi doanh thu.'));
  form.append(lb);
 }
 if(base.loai==='thieu_chuyen'){gia=E('input');km=E('input');for(const x of [gia,km]){x.type='number';x.min='0';x.style.width='100px';}gia.value=raw.gia_chuyen_tham_khao?.gia??'';km.value=raw.gia_chuyen_tham_khao?.khuyenmai_danh_muc??'0';km.placeholder='Bỏ trống = 0';form.append(E('div','Giá chuyển / KM mỗi SP (không bắt buộc)'),gia,km,E('div','Chỉ bổ sung phiếu cho hàng đã chuyển thực tế.'));}
 const reason=E('input');reason.placeholder='Ghi chú (không bắt buộc)';reason.maxLength=500;reason.style.cssText='width:95%;margin:6px 0';form.append(reason);const out=E('div');const run=B('Thực hiện phương án',async()=>{
 if(busy||window.CanDoiV40Busy||!alive())return;let req={...base,dau_vet:raw.dau_vet};if(!pending){if(o.direct){if(!review.checked){out.textContent='Cần xác nhận đã đối chiếu trước khi thực hiện.';return;}req.nguon_truc_tiep='stockquick_v412';req.xac_nhan_doi_chieu=true;}if(sel){if(!sel.value){out.textContent='Chọn dòng hóa đơn đúng.';return;}req.ct_id=o.manualSize0?sel.value:Number(sel.value);}if(o.manualSize0){if(!review.checked){out.textContent='Xác nhận đã kiểm hàng và đúng dòng hóa đơn trước khi thực hiện.';return;}req.nguon_thu_cong=NGUON_SIZE0;req.xac_nhan_size0=true;}if(gia){const kmValue=kmLuu(km.value);if(!/^\d{1,12}(\.\d{1,2})?$/.test(gia.value)||!/^\d{1,12}(\.\d{1,2})?$/.test(kmValue)||N(kmValue)>N(gia.value)){out.textContent='Giá/KM không hợp lệ.';return;}req.gia=gia.value;req.km=kmValue;}}
 busy=true;run.disabled=true;let committed=false;try{
 if(!pending){const fresh=await xuLyYeuCau(req,raw,out);if(!fresh||!alive())return;raw=fresh;req.dau_vet=raw.dau_vet;const preview=await call(req,false);if(!alive())return;if(!preview.duoc_bat){out.textContent='Quyền ghi nghiệp vụ đang tắt.';return;}const lines=preview.preview.map(r=>`${r.coso} size ${r.size}: ${r.truoc} → ${r.sau}`).join('\n');if(!confirm(`Ghi thật ${masp}\n${title.textContent}\n${lines}\n${(preview.sohd||[]).join(' / ')}\n${preview.kiem_ton_can_danh_dau_loi_thoi?.length||0} dòng kiểm tồn cũ sẽ đánh dấu lỗi thời.\nXác nhận đúng nghiệp vụ thực tế?`))return;
 pending={...req,ma_yeu_cau:crypto.randomUUID(),ly_do:lyDoLuu(reason.value),xac_nhan:true};unresolved.set(masp,pending.ma_yeu_cau);for(const x of [sel,gia,km,reason,review])if(x)x.disabled=true;}
 const saved=await call(pending,true);if(saved.da_luu!==true)throw Error('Chưa xác nhận lưu');committed=true;unresolved.delete(masp);out.textContent='Đã lưu '+saved.sohd.join(' / ');run.disabled=true;const fresh=await P.tai(masp);document.dispatchEvent(new CustomEvent('cdv34-updated',{detail:{...fresh,focus:'Đã lưu từ StockQuickPopup'}}));if(alive()){await window.StockQuick.showFor(document.body,masp);const next=document.querySelector('#sq-stock-host .sq-stock-popup');if(next?.dataset.masp===String(masp).trim().toUpperCase()){const done=E('div','Đã lưu '+saved.sohd.join(' / ')+` · Âm ${saved.am_truoc} → ${saved.am_sau}`);done.style.cssText='color:#087329;padding:6px;font-weight:bold';next.querySelector('.sq-stock-layout')?.after(done);}}else alert('Đã lưu '+saved.sohd.join(' / '));
 }catch(e){if(committed){out.textContent='Đã lưu thành công, nhưng tải lại lỗi: '+e.message+'. Mở lại sản phẩm, không ghi lần nữa.';return;}out.textContent=(pending?'Kiểm tra lịch sử nếu chưa rõ kết quả; thử lại cùng mã yêu cầu '+pending.ma_yeu_cau+': ':'Chưa ghi chứng từ: ')+e.message;run.textContent=pending?'Kiểm tra / thử lại cùng yêu cầu':'Thực hiện phương án';}finally{busy=false;run.disabled=committed;}
 });form.append(run,out);}
 }catch(e){if(alive())msg.textContent='Không thể phân tích: '+e.message;}
}
window.CanDoiStockQuickV41={mo,options,optionsSize0,lyDoLuu,kmLuu,canhBaoThieuChuyen,yeuCauRpc,thucHienRpc};
})();
