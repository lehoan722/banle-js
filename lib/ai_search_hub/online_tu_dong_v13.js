// Product-only automatic pilot. Existing CRM RPC owns jobs and sends messages.
// No direct inserts, updates, new checkout actions, or customer secrets in model inputs.
import {chuan,phanTichMoTa,nhanDienPhamVi} from '../../ai_tim_kiem/phan_tich_nhom_v13.js';
import {rutGonCauHoiHubCRM} from './online_crm_v12.js';
import {chayHubGioiHan} from './gioi_han_v13.js';
import {hubTuDongChoPhep} from './cau_hinh_v13.js';
const code=x=>String(x??'').trim().toUpperCase();
const personal=q=>/\b\d{9,}\b|[\w.+-]+@[\w.-]+\.[a-z]{2,}/i.test(q);
const clean=q=>String(q??'').trim().replace(/\s+/g,' ');
const normal=q=>chuan(q);
const notSearch=/\b(nhan vien|nguoi that|khieu nai|chuyen khoan|thanh toan|dat hang|giu hang|chot don|doi tra|doi hang|bao hanh|gia bao nhieu|bao nhieu tien|con hang|het hang|la gi|nghia la gi|phoi|ket hop|doi mau|doi size|ma san pham|ma sp|masp)\b/;
const moreRe=/\b(them mau|gui them|mau khac|khac nua|them vai mau|them may mau|them mot so mau)\b/;
const sizeOnly=q=>normal(q).match(/^(?:(?:anh|em|minh|toi) )?(?:(?:mac|di) )?(?:(?:size|sz|sai|co) )?(\d{2}|[2-8]xl|xl|s|m|l)(?: nhe| a)?$/)?.[1]||'';
const moreOnly=q=>/^(?:(?:da|anh|em|cho|gui|them|xem|mau|khac|nua|minh|toi|vai|may|mot|so|nhe|a) ?){2,14}$/.test(normal(q))&&moreRe.test(normal(q));
const likelyGroup=/^(?:ao|quan|giay|dep|polo|sneaker|len|so mi|short|jean|jeans|that lung|vi nam|mu|non|bo coc|bo dai|sip)(?: |$)/;
const answer=(text,source,extra={})=>({answer:text,cards:[],quick:true,handoff:false,source,...extra});
const hoiSize=()=>answer('Dạ, anh cho em xin size thường mặc hoặc size muốn tìm để em kiểm tra đúng mẫu còn hàng ạ.','hub_v13_hoi_size');
const hoiRo=()=>answer('Dạ, anh cho em xin một nhóm hàng, đặc điểm và một size muốn tìm nhé. Em sẽ kiểm tra mẫu phù hợp cho anh ạ.','hub_v13_hoi_ro');
const loi=()=>answer('Dạ, em chưa kiểm tra được mẫu chính xác trong lượt này. Em nhờ nhân viên Hoàn Tuyết hỗ trợ thêm cho anh nhé.','hub_v13_loi',{handoff:true});
const noCards=()=>answer('Dạ, trong lượt kiểm tra này em chưa tìm được mẫu đáp ứng yêu cầu. Anh có muốn xem mẫu khác hoặc nhờ nhân viên kiểm tra thêm không ạ?','hub_v13_chua_co_mau');
export function laYeuCauHub(q){
 const a=clean(q),n=normal(a);if(!a||notSearch.test(n))return false;
 return !!sizeOnly(a)||moreOnly(a)||likelyGroup.test(normal(rutGonCauHoiHubCRM(a)))||rutGonCauHoiHubCRM(a)!==a;
}
function moTaHopLe(q,g,c){
 if(!q||q.length>240||personal(q)||/[\u0000-\u001f\u007f]/.test(q)||notSearch.test(normal(q)))return null;
 const n=normal(q).replace(/\bkhong qua\b/g,'toi da');
 if(/\b(khong|hoac|ngoai tru|va|re hon|dat hon|cao cap hon)\b/.test(n)||/\b(?:size|sz|sai|co)\s+\d{2}\s*[-–—/]\s*\d{2}\b/i.test(q))return null;
 try{
  const d=phanTichMoTa(q,g,c);if(!d)return null;
  // Never interpret a second recognized group as a visual attribute of the first.
  const tokens=d.rest.split(' ').filter(Boolean);
  for(let i=0;i<tokens.length;i++)if(nhanDienPhamVi(tokens.slice(i).join(' '),g))return null;
  // A malformed price/size expression must not become merely a visual hint.
  if(/\b(?:size|sz|sai)\b/.test(n)&&!d.size)return null;
  if(/\b(duoi|toi da|khong qua|tren|tu|ngan sach|gia)\s+\d/.test(n)&&!d.gia)return null;
  return d;
 }catch{return null;}
}
function lichSuKhach(job){
 return (Array.isArray(job.hoi_thoai)?job.hoi_thoai:[]).filter(x=>x?.nguoi_gui==='customer'&&String(x.id)!==String(job.tin_id)&&(!x.phong_id||x.phong_id===job.phong_id)).slice(-12).reverse();
}
const sameGroups=(a,b)=>a.length===b.length&&a.every(x=>b.includes(x));
function timNguCanh(job,g,c){
 let size='';
 for(const m of lichSuKhach(job)){
  const raw=clean(m.noi_dung);if(!raw||personal(raw))break;
  const s=sizeOnly(raw);if(s){if(!size)size=s;continue;}
  if(moreOnly(raw)||/^(?:da|vang|ok|cam on|duoc a)$/.test(normal(raw)))continue;
  const q=rutGonCauHoiHubCRM(raw),dk=moTaHopLe(q,g,c);
  if(!dk)break; // do not jump across another subject or uncertain request
  return {q,dk,size:size||dk.size};
 }
 return null;
}
function ghepSize(q,dk,size,g,c){
 if(!size)return {q,dk};
 if(dk.size){ // replace only a known, explicit size clause on a continuation
  q=q.replace(/(?:^|\s)(?:size|sz|sai|cỡ|co)\s+(?:[2-8]xl|xl|s|m|l|\d{2})(?=\s|$)/i,' ').trim();
 }
 q=clean(q+' size '+size);
 const d=moTaHopLe(q,g,c);return d?{q,dk:d}:null;
}
export function lapYeuCauHub(job,config){
 const raw=clean(job.cau_hoi);if(!laYeuCauHub(raw))return {kind:'old'};
 if(raw.length>240||personal(raw))return {kind:'ask'};
 const g=config.nhom,c=config.mau,more=moreRe.test(normal(raw));
 const s=sizeOnly(raw),onlyMore=moreOnly(raw),prior=timNguCanh(job,g,c);
 let q,dk;
 if(s||onlyMore){
  if(!prior)return {kind:'ask'};
  const p=ghepSize(prior.q,prior.dk,s||prior.size,g,c);if(!p)return {kind:'ask'};
  ({q,dk}=p);
 }else{
  q=rutGonCauHoiHubCRM(raw);dk=moTaHopLe(q,g,c);if(!dk)return {kind:'ask'};
  if(!dk.size&&more&&prior?.size&&sameGroups(dk.nhomAi,prior.dk.nhomAi)){
   const p=ghepSize(q,dk,prior.size,g,c);if(!p)return {kind:'ask'};({q,dk}=p);
  }
 }
 if(!dk.size)return {kind:'size'};
 return {kind:'search',q,dk,more:more||onlyMore};
}
function mapUnique(rows){const out=new Map();for(const x of rows||[]){const k=code(x.masp);out.set(k,out.has(k)?null:x);}return out;}
async function doc(q,signal){if(signal?.aborted)throw Error('HET_GIO');const {data,error}=await (typeof q?.abortSignal==='function'?q.abortSignal(signal):q);if(error)throw Error('LOI_DOC_HUB');return data;}
const anGia=(net,plan)=>!plan.dk.gia||(plan.dk.gia.mode==='cheaper'?(normal(plan.q).includes('duoi ')?net<plan.dk.gia.ref:net<=plan.dk.gia.ref):net>plan.dk.gia.ref);
function maDaGui(job){
 return new Set([...(job.hoi_thoai||[]).filter(m=>m.nguoi_gui==='staff').map(m=>code(m.masp||m.the_san_pham?.masp)),...(job.gio||[]).map(x=>code(x.masp))].filter(Boolean));
}
export function chonTheHub(out,plan,job,fresh,meta){
 if(out.co_so!==job.diadiem||out.size!==plan.dk.size)return [];
 const pMap=mapUnique(fresh),mMap=mapUnique(meta),cs=job.diadiem==='cs1'?'ton_cs1':'ton_cs2';
 const excluded=plan.more?maDaGui(job):new Set();const inCart=new Set((job.gio||[]).map(x=>code(x.masp)));
 const groups=new Set(plan.dk.nhomAi.map(code)),used=new Set(),items=[];
 for(const p of out.san_pham||[]){
  const k=code(p.masp),m=mMap.get(k),f=pMap.get(k),s=plan.dk.size;
  if(!k||excluded.has(k)||used.has(k)||!m||m.active!==true||!f||f.active!==true||!groups.has(code(m.nhomhang))||code(m.nhomhang)!==code(p.nhom))continue;
  if(plan.dk.mau&&code(m.mausac)!==code(plan.dk.mau)||plan.dk.form&&code(m.form)!==code(plan.dk.form))continue;
  if(!Array.isArray(p.size_con)||!p.size_con.includes(s)||p.co_size_yeu_cau!==true)continue;
  const qty=Number(f.ton_sizes?.[s]?.[cs]),gia=Number(f.giale),net=Number(f.gia_sau_km);
  if(!Number.isFinite(qty)||qty<=0||f.giale==null||f.gia_sau_km==null||!Number.isFinite(gia)||!Number.isFinite(net)||gia<=0||net<0||net>gia||!anGia(net,plan))continue;
  used.add(k);items.push({masp:k,tensp:String(f.tensp||m.tensp||'').slice(0,160),size:s,size_hien_thi:s,gia_bao:gia,gia_sau_km:net,tinh_trang:'can_xac_nhan',ngoai_gio:!inCart.has(k),mau:String(m.mausac||'').slice(0,40),form:String(m.form||'').slice(0,40)});
  if(items.length===3)break;
 }
 return items;
}
// This is called only AFTER the existing job-claim RPC, and only for an authorized pilot room.
export async function timVaTraLoiHub(db,job,deadline,{engine=null,env=process.env}={}){
 if(!job?.job||!job.phong_id||!hubTuDongChoPhep(job.phong_id,env)||!laYeuCauHub(job.cau_hoi))return null;
 if(!['cs1','cs2'].includes(job.diadiem))return loi();
 try{return await chayHubGioiHan(db,deadline,async(scoped,han,signal)=>{
  const config=await doc(scoped.rpc('ai_hub_cau_hinh_v10',{p_diadiem:job.diadiem}),signal);
  if(!config||!Array.isArray(config.nhom)||!Array.isArray(config.mau)||!/^\d+$/.test(String(config.phien_ban)))return loi();
  const plan=lapYeuCauHub(job,config);
  if(plan.kind==='old')return null;if(plan.kind==='ask')return hoiRo();if(plan.kind==='size')return hoiSize();
  const search=engine||(await import('./tim_hang.js')).timHangHub;
  const out=await search(scoped,{co_so:job.diadiem,cau_tim:plan.q,so_luong:30,vi_tri:0},{han_ms:Math.max(1,deadline-Date.now()-1500),cauHinh:config,batBuocSize:true});
  if(signal.aborted||Date.now()+250>=deadline)return loi();
  if(out.trang_thai==='CHUA_XAC_DINH_NHOM')return hoiRo();
  if(out.trang_thai==='THIEU_SIZE')return hoiSize();
  if(out.trang_thai!=='OK'||!out.san_pham?.length)return noCards();
  const codes=[...new Set(out.san_pham.map(x=>code(x.masp)))].filter(Boolean).slice(0,30);
  const [fresh,meta]=await Promise.all([
   doc(scoped.rpc('online_v2_stock_priced',{p_masps:codes,p_diadiem:job.diadiem}),signal),
   doc(db.from('dmhanghoa').select('masp,tensp,nhomhang,mausac,form,active').in('masp',codes),signal)
  ]);
  if(!Array.isArray(fresh)||!Array.isArray(meta))return loi();
  const cards=chonTheHub(out,plan,job,fresh,meta);if(!cards.length)return noCards();
  return answer('Dạ, em gửi anh một số mẫu ảnh phù hợp theo nhóm và size '+plan.dk.size+' để tham khảo. Shop sẽ đối chiếu lại đặc điểm ảnh, giá và tình trạng hàng thực tế trước khi chốt ạ.','hub_v13_'+(out.nguon==='v2_nhom_siglip'?'siglip':'v2'),{cards});
 });}catch(e){console.warn('[Hub V1.3]',e?.ma==='HUB_DANG_BAN'?'DANG_BAN':'CHUA_KIEM_TRA_DUOC');return loi();}
}
// The existing database completion RPC MUST also recheck permission atomically.
// Read the existing customer session again before sending new Hub output.
export function phienConQuyenHub(d,job){
 const last=d?.messages?.at(-1);
 return d?.ai_bat===true&&d?.ai_toan_shop===true&&d?.ai_gio_duoc_phep===true&&d?.ai_khach_dong_y===true&&d?.is_open!==false&&last?.sender==='customer'&&job?.tin_id!=null&&String(last.id)===String(job.tin_id);
}
