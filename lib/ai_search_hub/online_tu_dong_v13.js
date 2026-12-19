import {giaV17} from './tim_v17.js';
import {trongKhoangGiaV2} from '../../scripts/khoang_gia_v2.js';
// Product-only automatic pilot. Existing CRM RPC owns jobs and sends messages.
// No direct inserts, updates, new checkout actions, or customer secrets in model inputs.
import {chuan,phanTichMoTa,nhanDienPhamVi} from '../../ai_tim_kiem/phan_tich_nhom_v13.js';
import {chayHubGioiHan} from './gioi_han_v13.js';
import {hubTuDongChoPhep} from './cau_hinh_v13.js';
import {MAC_DINH,docTuDien} from '../online_ai_phan_loai.js';
import {docCauHinhSize,goiYSize,duSoDo} from '../online_cau_hinh_size.js';
import {boNhoV15,lichSuKhachV15,maDaGuiV15,MAX_THE_V15,soDoRieng,noiVeNguoiKhac} from './bo_nho_v15.js';
import {clean,personal,notSearch,moreRe,moreOnly,likelyGroup,rutGonHoi,sizeOnly,tachSoDo,suaMoTa,coAlias} from './hoi_thoai_v14.js';
const code=x=>String(x??'').trim().toUpperCase();
const normal=q=>chuan(q);
const answer=(text,source,extra={})=>({answer:text,cards:[],quick:true,handoff:false,source,...extra});
const hoiSize=(job)=>{const h=(job?.bo_nho_v15||boNhoV15(job||{})).ho_so;return answer(duSoDo(h)?'Dạ, em đã ghi nhận chiều cao và cân nặng của anh. Em chưa đối chiếu được size theo bảng shop trong lượt này; anh cho em xin size thường mặc để kiểm tra mẫu nhé.':h.chieu_cao!=null?'Dạ, em đã ghi nhận chiều cao. Anh cho em thêm cân nặng hoặc size thường mặc nhé.':h.can_nang!=null?'Dạ, em đã ghi nhận cân nặng. Anh cho em thêm chiều cao hoặc size thường mặc nhé.':'Dạ, anh cho em xin size thường mặc hoặc chiều cao và cân nặng (đối với quần áo) để em tìm mẫu phù hợp ạ.','hub_v14_hoi_size');};
const hoiRo=()=>answer('Dạ, anh muốn xem nhóm hàng nào, đặc điểm và size nào ạ? Em sẽ kiểm tra mẫu phù hợp cho anh.','hub_v14_hoi_ro');
const loi=()=>answer('Dạ, em chưa kiểm tra được mẫu trong lượt này. Anh có thể yêu cầu em tìm lại hoặc nhờ nhân viên hỗ trợ ạ.','hub_v14_loi');
const noCards=()=>answer('Dạ, trong lượt kiểm tra này em chưa tìm được mẫu đáp ứng yêu cầu. Anh có muốn xem mẫu khác hoặc nhờ nhân viên kiểm tra thêm không ạ?','hub_v14_chua_co_mau');
export async function docTuDienHub(db,deadline){
 const ms=Math.min(1500,deadline-Date.now());if(ms<100)return MAC_DINH;
 const ac=new AbortController();let timer;
 try{return await Promise.race([docTuDien(db,ac.signal).then(x=>x.noi_dung),new Promise((_,reject)=>{timer=setTimeout(()=>{ac.abort();reject(Error('HET_GIO'));},ms);})]);}
 catch{return MAC_DINH;}finally{clearTimeout(timer);}
}
const recall=q=>/\b(?:vua noi roi|da noi roi|noi roi ma|vua gui roi|em quen roi|nho lai|da cung cap)\b/.test(normal(q));
const sizeLabelIn=q=>normal(q).match(/\b(?:size|sz|sai|xai|co)\s+([2-8]xl|xl|s|m|l|\d{1,2})\b/)?.[1]||'';
export function laYeuCauHub(q,rules=MAC_DINH){
 const a=clean(q),n=normal(a);if(!a||notSearch.test(n))return false;
 // V1.4.1: detect product intent after removing explicit measurements, as in moTa().
 const measure=tachSoDo(a),rest=measure.rest,short=rutGonHoi(rest);
 // Ordinary greetings and numeric price questions stay on the old policy/Gemini route.
 return !!sizeOnly(a)||recall(a)||moreOnly(a)||measure.only||likelyGroup.test(normal(short))||coAlias(short,rules)||
  (short!==rest&&/\b(gui|tim|xem|muon|can)\b/.test(normal(rest))&&/\b(mau|san pham)\b/.test(normal(rest)));
}
function moTaHopLe(q,g,c){
 if(!q||q.length>240||personal(q)||/[\u0000-\u001f\u007f]/.test(q)||notSearch.test(normal(q)))return null;
 const n=normal(q).replace(/\bkhong qua\b/g,'toi da');
 if(/\b(khong|hoac|ngoai tru|va|re hon|dat hon|cao cap hon)\b/.test(n)||/\b(?:size|sz|sai|co)\s+\d{2}\s*[-–—/]\s*\d{2}\b/i.test(q))return null;
 try{
  const d=phanTichMoTa(q,g,c);if(!d)return null;
  const tokens=d.rest.split(' ').filter(Boolean);
  for(let i=0;i<tokens.length;i++)if(nhanDienPhamVi(tokens.slice(i).join(' '),g))return null;
  if(/\b(?:size|sz|sai|xai)\b/.test(n)&&!d.size)return null;
  if(/\b(duoi|toi da|khong qua|tren|tu|ngan sach|gia)\s+\d/.test(n)&&!d.gia)return null;
  return d;
 }catch{return null;}
}
const sameGroups=(a,b)=>a.length===b.length&&a.every(x=>b.includes(x));
function moTa(raw,g,c,rules){
 const measure=tachSoDo(raw);if(measure.ambiguous)return null;
 const stripped=rutGonHoi(measure.rest);
 // Avoid passing an unresolved other-person measurement or contact data to the model.
 if(/\b(?:cao|nang)\s+\d|\b(?:kg|cm|can)\b/.test(normal(stripped))&&Object.keys(measure.h).length)return null;
 const q=suaMoTa(stripped,g,c,rules),dk=moTaHopLe(q,g,c);
 return dk?{q,dk,h:measure.h}:null;
}
function timNguCanh(job,g,c,rules){
 let size='',h={},changedMeasure=false;
 for(const m of lichSuKhachV15(job).slice(-60).reverse()){
  const raw=clean(m.noi_dung);if(!raw||personal(raw)||m.masp)break;
  const s=sizeOnly(raw);if(s){if(!size&&!changedMeasure)size=s;continue;}
  const v=tachSoDo(raw);if(v.ambiguous)break;
  if(v.only){const h2=soDoRieng(raw);h={...h2,...h};if(!size&&Object.keys(h2).length)changedMeasure=true;continue;}
  if(moreOnly(raw)||recall(raw)||/^(?:da|vang|ok|cam on|duoc a|uh|uhm|a)$/.test(normal(raw)))continue;
  const p=moTa(raw,g,c,rules);if(!p)break;
  return {...p,h:{...p.h,...h},size:size||(!changedMeasure?(sizeLabelIn(p.q)||p.dk.size):''),changedMeasure};
 }
 return null;
}
const apparel=dk=>/^(?:ao|quan|bo |len|so mi|sip)/.test(dk.prompt);
function ghepSize(q,dk,size,g,c){
 if(!size)return {q,dk};
 if(dk.size)q=q.replace(/(?:^|\s)(?:size|sz|sai|xai|cỡ|co)\s+(?:[2-8]xl|xl|s|m|l|\d{1,2})(?=\s|$)/i,' ').trim();
 if(/^[2-9]$|^1[0-2]$/.test(size)&&apparel(dk))size=String(Number(size)+36);
 if(!apparel(dk)&&/^[a-z2-8]+xl$|^[sml]$/.test(size))return null;
 q=clean(q+' size '+size);
 const d=moTaHopLe(q,g,c);return d?{q,dk:d}:null;
}
export function lapYeuCauHub(job,config,{rules=MAC_DINH,sizeConfig=null}={}){
 const raw=clean(job.cau_hoi);if(job.masp||(!job.h16&&!laYeuCauHub(raw,rules)))return {kind:'old'};
 if(raw.length>240||personal(raw))return {kind:'ask'};
 const g=config.nhom,c=config.mau,more=!!job.h16?.more||moreRe.test(normal(raw)),v=tachSoDo(raw);
 if(v.ambiguous||noiVeNguoiKhac(raw.replace(/chống nắng|chong nang(?!\s+\d)/giu,'')))return {kind:'ask'};
 const s=sizeOnly(raw),onlyMore=moreOnly(raw)||recall(raw),prior=job.h16?null:timNguCanh(job,g,c,rules);
 const memory=job.bo_nho_v15||boNhoV15(job);
 const currentMeasure=Object.keys(memory.current).length>0;
 let q,dk,h={},sizeLabel='';
 if(s||onlyMore||v.only){
  if(!prior)return {kind:'ask'};
  const oldSize=s||(!currentMeasure?prior.size:'');
  let baseQ=prior.q,baseD=prior.dk;
  if(!oldSize&&baseD.size){baseQ=clean(baseQ.replace(/(?:^|\s)(?:size|sz|sai|xai|cỡ|co)\s+(?:[2-8]xl|xl|s|m|l|\d{1,2})(?=\s|$)/i,' '));baseD=moTaHopLe(baseQ,g,c);if(!baseD)return {kind:'ask'};}
  const p=ghepSize(baseQ,baseD,oldSize,g,c);if(!p)return {kind:'ask'};
  ({q,dk}=p);h={...prior.h,...v.h};sizeLabel=oldSize||'';
 }else{
  const p=job.h16?{q:raw,dk:moTaHopLe(raw,g,c),h:{}}:moTa(raw,g,c,rules);if(!p?.dk)return {kind:'ask'};
  ({q,dk,h}=p);sizeLabel=sizeLabelIn(q);
  if(!dk.size&&!currentMeasure&&prior?.size&&sameGroups(dk.nhomAi,prior.dk.nhomAi)){
   const next=ghepSize(q,dk,prior.size,g,c);if(!next)return {kind:'ask'};({q,dk}=next);sizeLabel=prior.size;
  }
  if(prior&&sameGroups(dk.nhomAi,prior.dk.nhomAi))h={...prior.h,...h};
 }
 // Existing customer profile + explicit measurements from this room; inferred sizes never saved.
 const measurements=memory.ho_so;
 if(job.h16&&!apparel(dk)&&! /^(giay|dep|sandal|sneaker)( |$)/.test(dk.prompt))return {kind:'phu_kien'};
 const field=/^quan /.test(dk.prompt)?'size_quan':apparel(dk)?'size_ao':'size_giay';
 if(!dk.size&&!currentMeasure&&!prior?.changedMeasure&&measurements[field]){
  const p=ghepSize(q,dk,String(measurements[field]).toLowerCase(),g,c);if(p){({q,dk}=p);sizeLabel=String(measurements[field]);}
 }
 let suggested=[];
 if(!dk.size&&apparel(dk)&&duSoDo(measurements)){
  if(!sizeConfig)return {kind:'need_chart'};
  suggested=goiYSize(sizeConfig,measurements);
  if(!suggested.length)return {kind:'size'};
  const p=ghepSize(q,dk,suggested[0],g,c);if(!p)return {kind:'ask'};({q,dk}=p);
 }
 if(!dk.size)return {kind:'size',shoe:!apparel(dk)};
 return {kind:'search',q,dk,more:more||onlyMore,suggested,sizeLabel:sizeLabel||dk.size,profileSize:(s||sizeLabelIn(raw))&&measurements.doi_tuong!=='nguoi_khac'?{[field]:(s||sizeLabelIn(raw)).toUpperCase()}:null};
}
function mapUnique(rows){const out=new Map();for(const x of rows||[]){const k=code(x.masp);out.set(k,out.has(k)?null:x);}return out;}
async function doc(q,signal){if(signal?.aborted)throw Error('HET_GIO');const {data,error}=await (typeof q?.abortSignal==='function'?q.abortSignal(signal):q);if(error)throw Error('LOI_DOC_HUB');return data;}
const anGia=(net,plan)=>!plan.dk.gia||(plan.dk.gia.mode==='cheaper'?(normal(plan.q).includes('duoi ')?net<plan.dk.gia.ref:net<=plan.dk.gia.ref):net>plan.dk.gia.ref);
export function chonTheHub(out,plan,job,fresh,meta){
 if(out.co_so!==job.diadiem||out.size!==plan.dk.size)return [];
 const pMap=mapUnique(fresh),mMap=mapUnique(meta),cs=job.diadiem==='cs1'?'ton_cs1':'ton_cs2';
 const excluded=maDaGuiV15(job);const inCart=new Set((job.gio||[]).map(x=>code(x.masp)));
 const groups=new Set(plan.dk.nhomAi.map(code)),used=new Set(),items=[];
 for(const p of out.san_pham||[]){
  const k=code(p.masp),m=mMap.get(k),f=pMap.get(k),s=plan.dk.size;
  if(job.h16&&!plan.dk.coCauTruc&&!(Number(p.diem_thi_giac)>0))continue;
  if(!k||excluded.has(k)||used.has(k)||!m||m.active!==true||!f||f.active!==true||!groups.has(code(m.nhomhang))||code(m.nhomhang)!==code(p.nhom))continue;
  if(plan.dk.mau&&code(m.mausac)!==code(plan.dk.mau)||plan.dk.form&&code(m.form)!==code(plan.dk.form))continue;
  if(!Array.isArray(p.size_con)||!p.size_con.includes(s)||p.co_size_yeu_cau!==true)continue;
  const qty=Number(f.ton_sizes?.[s]?.[cs]),gia=Number(f.giale),net=Number(f.gia_sau_km);
  if(!Number.isFinite(qty)||qty<=0||f.giale==null||f.gia_sau_km==null||!Number.isFinite(gia)||!Number.isFinite(net)||gia<=0||net<0||net>gia||!anGia(net,plan))continue;
  used.add(k);items.push({masp:k,tensp:String(f.tensp||m.tensp||'').slice(0,160),size:s,size_hien_thi:plan.sizeLabel||s,gia_bao:gia,gia_sau_km:net,tinh_trang:'can_xac_nhan',ngoai_gio:!inCart.has(k),mau:String(m.mausac||'').slice(0,40),form:String(m.form||'').slice(0,40)});
  if(items.length===MAX_THE_V15)break;
 }
 return items;
}
// This is called only AFTER the existing job-claim RPC, and only for an authorized room.
export async function timVaTraLoiHub(db,job,deadline,{engine=null,env=process.env,rules=MAC_DINH}={}){
 if(!job?.job||!job.phong_id||!hubTuDongChoPhep(job.phong_id,env)||job.masp||(!job.h16&&!laYeuCauHub(job.cau_hoi,rules)))return null;
 if(!['cs1','cs2'].includes(job.diadiem))return loi();
 try{return await chayHubGioiHan(db,deadline,async(scoped,han,signal)=>{
  const config=job.h16?.cfg||await doc(scoped.rpc('ai_hub_cau_hinh_v10',{p_diadiem:job.diadiem}),signal);
  if(!config||!Array.isArray(config.nhom)||!Array.isArray(config.mau)||!/^\d+$/.test(String(config.phien_ban)))return loi();
  let plan=lapYeuCauHub(job,config,{rules});
  if(plan.kind==='need_chart'){
   try{const cfg=await docCauHinhSize(scoped,AbortSignal.any([signal,AbortSignal.timeout(1500)]));plan=lapYeuCauHub(job,config,{rules,sizeConfig:cfg.noi_dung});}catch{return hoiSize(job);}
  }
  if(plan.kind==='phu_kien')return answer('Anh muốn xem '+job.h16.label+' đúng không ạ? Anh có thể nhờ nhân viên đối chiếu mẫu và kích cỡ nhé.','hub_v16_phu_kien');
  if(plan.kind==='size'&&job.h16?.preview){
   const dk=moTaHopLe(job.cau_hoi,config.nhom,config.mau);
   if(dk&&!dk.size)plan={kind:'search',q:job.cau_hoi,dk,anySize:true,suggested:[]};
  }
  if(plan.kind==='old')return null;if(plan.kind==='ask')return hoiRo();if(plan.kind==='size'||plan.kind==='need_chart')return plan.shoe?answer('Dạ, anh thường đi giày/dép size bao nhiêu để em tìm mẫu phù hợp ạ?','hub_v14_hoi_size'):hoiSize(job);
  const search=engine||(await import('./tim_hang.js')).timHangHub;
  const cards=[],seen=maDaGuiV15(job);let offset=0,lastSource='',morePages=true,hadResult=false;
  // Cache only the text vectors within this job, not stock, products, or private context.
  const vectors=new Map();const baseVector=engine?null:(await import('./siglip_may_chu.js')).taoVectorMayChu;
  const cachedVector=baseVector?phrase=>{if(!vectors.has(phrase))vectors.set(phrase,baseVector(phrase));return vectors.get(phrase);}:undefined;
  for(let page=0;page<5&&morePages&&cards.length<MAX_THE_V15;page++){
   if(signal.aborted||Date.now()+1800>=deadline)break;
   let out;
   try{out=await search(scoped,{co_so:job.diadiem,cau_tim:plan.q,so_luong:40,vi_tri:offset},{han_ms:Math.max(1,deadline-Date.now()-1100),cauHinh:config,goiYThiGiac16:!!job.h16,batBuocSize:!plan.anySize,...(cachedVector?{taoVector:cachedVector}:{})});}
   catch(e){if(cards.length)break;throw e;}
   if(out.trang_thai==='CHUA_XAC_DINH_NHOM')return hoiRo();
   if(out.trang_thai==='THIEU_SIZE')return hoiSize(job);
   if(!['OK','KHONG_CO_MAU_TRONG_TRANG'].includes(out.trang_thai))return loi();
   hadResult=true;lastSource=out.nguon;
   morePages=Number.isInteger(out.vi_tri_tiep)&&out.vi_tri_tiep>offset&&out.vi_tri_tiep<=20000;
   const codes=[...new Set((out.san_pham||[]).map(x=>code(x.masp)))].filter(x=>x&&!seen.has(x)).slice(0,40);
   if(codes.length){
    const [fresh,meta]=await Promise.all([
     doc(scoped.rpc('online_v2_stock_priced',{p_masps:codes,p_diadiem:job.diadiem}),signal),
     doc(scoped.from('dmhanghoa').select('masp,tensp,nhomhang,mausac,form,active').in('masp',codes),signal)
    ]);
    if(!Array.isArray(fresh)||!Array.isArray(meta))return loi();
    let picked=[];
    if(plan.anySize){
     for(const x of out.san_pham||[]){
      const s=x.size_con?.find(v=>/^(3[89]|4[0-8])$/.test(v));if(!s)continue;
      picked=chonTheHub({...out,size:s,san_pham:[{...x,co_size_yeu_cau:true}]},{...plan,dk:{...plan.dk,size:s}},job,fresh,meta);
      if(picked.length)break;
     }
    }else picked=chonTheHub(out,plan,{...job,ma_da_gui:[...seen]},fresh,meta).slice(0,MAX_THE_V15-cards.length);
    const khoang=giaV17(job.goc_v17||job.cau_hoi);
    for(const c of picked){if(khoang&&!trongKhoangGiaV2(Number(c.gia_sau_km),khoang))continue;seen.add(c.masp);cards.push(c);}
   }
   if(cards.length&&job.h16?.preview)break;
   if(morePages)offset=out.vi_tri_tiep;
  }
  if(!cards.length){
   if(!hadResult)return loi();
   if(plan.more)return answer(morePages?'Dạ, em chưa tìm được mẫu mới trong lượt kiểm tra này. Anh có muốn đổi màu, form hoặc khoảng giá để em tìm thêm không ạ?':'Dạ, em chưa thấy mẫu mới nào phù hợp trong danh sách vừa kiểm tra. Anh muốn em mở rộng tiêu chí tìm mẫu không ạ?','hub_v14_chua_co_mau',{profileSize:plan.profileSize});
   return {...noCards(),profileSize:plan.profileSize};
  }
  const display=String(plan.sizeLabel).toUpperCase();
  if(job.h16){
   const h=job.h16,src='hub_v15_'+(lastSource==='v2_nhom_siglip'?'siglip':'v2');
   if(h.preview)return answer('Anh đang tìm '+h.label+' kiểu như ảnh này đúng không ạ? '+(plan.anySize?'Em lấy một mẫu để anh xem kiểu trước, chưa chọn theo size của anh.':'Nếu đúng, anh nhắn “đúng rồi” để em tìm thêm nhé.'),src,{cards:cards.slice(0,1),profileSize:plan.profileSize});
   const sizeText=plan.suggested.length?'size '+display+' theo bảng size gợi ý':'size '+display;
   const intro=h.more?'Em đã bỏ qua những mẫu gửi trước. ':h.loiDan==='doi_kieu'?'Em đổi kiểu cho anh xem nhé. ':h.loiDan==='doi_chieu'?'Mình cùng xem ảnh để chọn cho sát ý anh nhé. ':'Dạ, em tìm theo yêu cầu của anh. ';
   return answer(intro+'Anh xem giúp em kiểu '+h.label+', '+sizeText+' có hợp ý không ạ? Shop sẽ kiểm tra lại độ vừa và hàng thực tế trước khi chốt.',src,{cards,profileSize:plan.profileSize});
  }
  const intro=plan.suggested.length?'Dạ, theo bảng size của shop, anh có thể tham khảo size '+plan.suggested.join('–')+'. Em gửi trước mẫu size '+display+'; cần xác nhận lại form và size thực tế. ':plan.more?'Dạ, em gửi thêm các mẫu khác theo yêu cầu và size '+display+' để anh tham khảo. ':'Dạ, em gửi anh một số mẫu ảnh phù hợp theo nhóm và size '+display+' để tham khảo. ';
  return answer(intro+'Shop sẽ đối chiếu lại đặc điểm ảnh, giá và tình trạng hàng thực tế trước khi chốt ạ.','hub_v15_'+(lastSource==='v2_nhom_siglip'?'siglip':'v2'),{cards,profileSize:plan.profileSize});

 });}catch(e){console.warn('[Hub V1.4]',e?.ma==='HUB_DANG_BAN'?'DANG_BAN':'CHUA_KIEM_TRA_DUOC');return loi();}
}
// The existing database completion RPC MUST also recheck permission atomically.
// Read the existing customer session again before sending new Hub output.
export function phienConQuyenHub(d,job){
 const last=d?.messages?.at(-1);
 return d?.ai_bat===true&&d?.ai_toan_shop===true&&d?.ai_gio_duoc_phep===true&&d?.ai_khach_dong_y===true&&d?.is_open!==false&&last?.sender==='customer'&&job?.tin_id!=null&&String(last.id)===String(job.tin_id);
}
