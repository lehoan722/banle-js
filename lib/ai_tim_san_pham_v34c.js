// C3.1 server-only: use live V34A sources, approved bank, exact verified attributes.
// No inference or vector creation here. Never treat similarity or a click as a confirmed attribute.
import {phanTichVanBanV3} from './ai_phan_tich_van_ban_v34c.js';
import {chuanHoa} from './ai_ngan_hang.js';
import {giaiNhom} from './online_ai_phan_loai.js';
import {cleanText} from './online_ai_helpers.js';
const norm=chuanHoa, code=x=>String(x??'').trim().toUpperCase(), uniq=a=>[...new Set(a.filter(Boolean))];
const has=(s,t)=>!!t&&(` ${norm(s)} `).includes(` ${norm(t)} `);
const safe=x=>typeof x==='string'&&x.length<=100&&/^[\p{L}\d_.+ /()-]+$/u.test(x);
const visualKinds=new Set(['chi_tiet','hoa_tiet','chat_lieu','phong_cach','thuoc_tinh']);
const generic={phong:['PT','PB'],giay_tt:['GT'],giay:['GD','GM','GS','GT'],quan:['QB','QV','QT','QNI','NGO'],khoac:['K','KP','DA']};
const typeByRule={jean_rach:'QUAN_BO_RACH'};
const nhomLoaiCon={tt_luoi:['GT'],tt_da:['GT']};
const exactVisual={QUAN_BO_RACH:[/^rach$|^bo rach$|^quan bo rach$|^jean rach$|^quan jean rach$/],SLIDE_SINGLE:[/^mot quai$|^1 quai$|^dep mot quai$|^dep 1 quai$/],SLIDE_DOUBLE:[/^hai quai$|^2 quai$|^dep hai quai$|^dep 2 quai$/],FLIPFLOP:[/^xo ngon$|^dep xo ngon$/]};
const typeVisualAliases={QUAN_BO_RACH:/\b(rach|ripped|distressed)\b/,SLIDE_SINGLE:/\b(mot|1) quai\b/,SLIDE_DOUBLE:/\b(hai|2) quai\b/,FLIPFLOP:/\bxo ngon\b/};
export function phanTichTimHang(cau,need,nguon){
 const p=phanTichVanBanV3(cau,nguon), active=(nguon?.nhom_hang||[]).filter(x=>safe(x.ma_nhom)), live=active.map(x=>({code:code(x.ma_nhom),name:x.ten_nhom}));
 const catalog=live.map(x=>({manhom:x.code,tennhom:x.name}));
 const q=norm(cau), rule=need.rule;
 let groups=rule?giaiNhom(rule,live,catalog):need.group?[code(need.group)]:[];
 const groupSet=new Set(live.map(x=>x.code));
 // V3 taxonomy is a candidate scope only, not proof of visual properties.
 const typ=p.chu_de;
 const visualKey=typeByRule[rule?.id]||(typ&&Object.hasOwn(exactVisual,typ.loai_key)&&typeVisualAliases[typ.loai_key]?.test(q)?typ.loai_key:'');
 const visual=p.tu.filter(x=>visualKinds.has(x.loai)).filter(x=>!['nam','nu','thoi trang'].includes(norm(x.cum_tu_khong_dau))).map(x=>norm(x.cum_tu_khong_dau));
 const hasVisual=!!(visualKey||rule?.visual?.length||visual.length||/\b(rach|in hinh|in chu|hoa tiet|vai luoi|tui hop|ong suong|ong rong|hai quai|2 quai|mot quai|1 quai|xo ngon)\b/.test(q));
 if(!groups.length&&hasVisual&&(generic[rule?.id]||nhomLoaiCon[rule?.id]))groups=generic[rule.id]||nhomLoaiCon[rule.id];
 if(!groups.length&&hasVisual&&typ?.nhom_boost?.length)groups=typ.nhom_boost.map(code);
 groups=uniq(groups).filter(g=>groupSet.has(g));
 // Additional/negative conditions are not proven by an approved type anchor. Only a narrowly supported expression is eligible.
 let exactType=false;
 if(visualKey&&exactVisual[visualKey]){
   const rest=q.replace(/\b(?:size|sz|sai|xai|co)\s+(?:[2-8]?xl|s|m|l|\d{1,2})\b/g,' ').replace(/\b(?:anh|em|toi|minh|cho|gui|tim|xem|mau|can|muon|shop|co|nhe|a|nam|thuong|mac|di)\b/g,' ').replace(/\s+/g,' ').trim();
   exactType=exactVisual[visualKey].some(re=>re.test(rest))&&!/\b(khong|ngoai|tru|khac|hoac|va|goi|dau goi|tui)\b/.test(q);
 }
 return {groups,hasVisual,visualKey,exactType,visual,tu:p.tu,mo_ta_tim_anh:p.mo_ta_tim_anh};
}
// Exact approved bank matches only: metadata for auditing, never an authorization to send cards.
export function chonTriThucDaDuyet(rows,cau,groups){
 const q=norm(cau);if(!q)return null;
 const list=(rows||[]).filter(r=>r.trang_thai==='da_duyet'&&!r.can_xac_nhan_chinh_sach&&!r.can_gemini&&['tim_san_pham','tim_dac_diem','kiem_tra_nhom'].includes(r.nghiep_vu)&&Array.isArray(r.nhom_hang)&&r.nhom_hang.length&&r.nhom_hang.every(g=>groups.includes(code(g)))&&[r.cau_hoi,...(r.bien_the||[])].some(v=>norm(v)===q));
 return list.length===1&&/^(?:HT\d{4}|TU_[0-9A-F]{16})$/.test(list[0].ma_cau)?list[0].ma_cau:null;
}
async function doc(query,deadline){const left=deadline-Date.now();if(left<100)throw Error('HET_GIO');const ac=new AbortController();const timer=setTimeout(()=>ac.abort(),left);try{const {data,error}=await query.abortSignal(ac.signal);if(error)throw Error('LOI_DOC');return data;}finally{clearTimeout(timer);}}
async function docBank(db,cau,groups,deadline){ // at most 500 approved records, single indexed table request; no unapproved data used.
 try{const rows=await doc(db.from('ai_ngan_hang_cau_hoi').select('ma_cau,cau_hoi,bien_the,nghiep_vu,nhom_hang,trang_thai,can_xac_nhan_chinh_sach,can_gemini').eq('trang_thai','da_duyet').order('ma_cau').limit(500),deadline);return chonTriThucDaDuyet(rows,cau,groups);}catch{return null;}
}
const colorAliases={den:['den','de','black'],trang:['trang','tr','white'],xanh:['xanh','xa','blue'],nau:['nau','na','brown'],xam:['xam','ghi','gray','grey'],kem:['kem','km','beige'],do:['do','red'],vang:['vang','va','yellow']};
const formAliases={om:['om','bo','slim','skinny','form bo','form om'],vua:['vua','regular','normal','form vua'],rong:['rong','loose','oversize','form rong'],ong_suong:['ong suong','straight'],ong_rong:['ong rong','wide leg']};
export function kiemChungThe(p,m,need,groups){
 if(!p||p.active!==true||!m||m.active!==true||!groups.includes(code(m.nhomhang)))return null;
 if(need.color&&!(colorAliases[norm(need.color)]||[norm(need.color)]).includes(norm(m.mausac)))return null;
 if(need.form&&!(formAliases[norm(need.form).replace(/ /g,'_')]||[norm(need.form)]).includes(norm(m.form)))return null;
 const gia=Number(p.giale),net=Number(p.gia_sau_km);if(p.giale==null||p.gia_sau_km==null||!Number.isFinite(gia)||!Number.isFinite(net)||gia<=0||net<0||net>gia||(need.maxPrice!=null&&(need.gia_chat?net>=need.maxPrice:net>need.maxPrice)))return null;
 const sizes=(need.sizes||[]).filter(s=>/^(38|39|40|41|42|43|44|45|46|47|48)$/.test(s));const soTon=v=>Number.isFinite(Number(v))?Math.max(0,Number(v)):0;const qty=s=>soTon(p.ton_sizes?.[s]?.ton_cs1)+soTon(p.ton_sizes?.[s]?.ton_cs2);
 const size=sizes.find(s=>qty(s)>0);if(!size)return null;
 return {masp:code(m.masp),tensp:cleanText(p.tensp||m.tensp,160),size,size_hien_thi:need.size_suy_luan?size:need.size_hien_thi||size,gia_bao:gia,gia_sau_km:net,tinh_trang:qty(size)>=2?'con_hang':'can_xac_nhan',mau:cleanText(m.mausac,40),form:cleanText(m.form,40)};
}
// Only verified, single-valued structured conditions; ambiguous expressions fail closed.
export function dieuKienRo(cau,need,plan){
 const q=norm(cau),n={...need};
 if(/\b(?:size|sz)\s+\d{2}\s*(?:den|hoac|va)\s*\d{2}\b/.test(q)||/\b(?:size|sz)\s+\d{2}\s*[-–—/]\s*\d{2}\b/i.test(String(cau)))return null;
 const forms=[['ong_suong',/\b(ong suong|straight leg)\b/],['ong_rong',/\b(ong rong|wide leg)\b/],['om',/\b(form bo|form om|dang bo|om sat|slim fit)\b/],['vua',/\b(form vua|vua nguoi|regular fit)\b/],['rong',/\b(form rong|dang rong|oversize)\b/]].filter(([,r])=>r.test(q));
 if(forms.length>1)return null;if(forms.length)n.form=forms[0][0];else if(/\bform\b/.test(q)&&!n.form)return null;
 const colors=uniq((plan.tu||[]).filter(x=>x.loai==='mau_sac').map(x=>norm(x.cum_tu_khong_dau)));
 if(colors.length>1)return null;if(colors.length===1){const v=colors[0];if(Object.hasOwn(colorAliases,v))n.color=v;else if(v==='ghi'||v==='xam')n.color='xam';else return null;}
 if(/\bmau\s+(?:den|trang|xanh|nau|ghi|kem|do|vang)\b/.test(q)){const v=q.match(/\bmau\s+(den|trang|xanh|nau|ghi|kem|do|vang)\b/)[1];n.color=v==='ghi'?'xam':v;}
 const raw=String(cau).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase();
 if(/\b(?:tren|tu)\s+\d+\s*(?:k|nghin|ngan|trieu|tr|dong|d)\b/.test(raw))return null;
 const budgets=[...raw.matchAll(/\b(duoi|toi da|khong qua|ngan sach)\s+(\d+(?:[.,]\d+)*)\s*(trieu|tr|nghin|ngan|k|dong|d)?(?![a-z0-9])/g)];
 if(budgets.length>1)return null;if(budgets.length===1){const m=budgets[0];let v=m[2];if(/^(?:\d{1,3})(?:[.,]\d{3})+$/.test(v)&&(!m[3]||['d','dong'].includes(m[3])))v=v.replace(/[.,]/g,'');else v=v.replace(',','.');const num=Number(v)*(['trieu','tr'].includes(m[3])?1e6:['k','nghin','ngan'].includes(m[3])?1000:!m[3]&&Number(v)<1000?1000:1);if(!Number.isSafeInteger(num)||num<=0||num>20000000)return null;n.maxPrice=num;n.gia_chat=m[1]==='duoi';}
 else if(/\b(duoi|toi da|khong qua|ngan sach)\s+\d/.test(q))return null;
 return n;
}
// C3.1.1: RPC online_ai_nhan_viec da kiem tra ai_bat, dong y, phien va han muc.
// Mac dinh bat cho moi viec AI hop le; bien PHONG cu khong con duoc su dung.
// ONLINE_AI_TIM_HANG_V34C=0 (hoac gia tri khong hop le) tat nhanh C3.1.
export function batTimHangV34C(job,env=process.env){
 const bat=String(env.ONLINE_AI_TIM_HANG_V34C??'1').trim();
 return bat==='1'&&!!job?.job&&!!job?.phong_id;
}
// Handles simple exact-group requests and narrowly scoped visual requests.
export async function timDacDiemV34C(db,job,need,deadline){
 if(!need.search||need.askProduct||need.mode!=='similar'||/\b(nhan vien|nguoi that|khieu nai|thanh toan|dat hang|giu hang|doi tra|bao hanh|phoi|ket hop)\b/.test(need.n))return null;
 const likely=need.rule?.visual?.length||/\b(rach|in hinh|in chu|hoa tiet|luoi|tui hop|ong suong|ong rong|quai|xo ngon|ke soc|ke o|theu|hai mat|co mu)\b/.test(need.n);
 const simple=!!(need.rule&&!need.rule.question&&need.rule.groups?.length&&need.sizes?.length===1&&/\b(gui|tim|xem|cho|mau)\b/.test(need.n)&&!/\b(gia bao nhieu|bao nhieu tien|khong phai|chu khong|sao lai|khong|hoac|va|con hang|het hang|mac vua|co vua)\b/.test(need.n));
 if(!likely&&!simple)return null;
 // Bounded read; no extra lookup for ordinary unrelated questions.
 let nguon;try{nguon=await doc(db.rpc('ai_doc_nguon_tri_thuc_v34a',{}),Math.min(deadline,Date.now()+1800));if(!Array.isArray(nguon?.tu_dien)||!nguon.tu_dien.length)throw Error('THIEU_NGUON');}catch{return likely?ketQua(need,'Dạ, em chưa truy xuất được dữ liệu đặc điểm sản phẩm. Anh có thể hỏi lại hoặc nhờ nhân viên kiểm tra giúp ạ.','v34c_loi_nguon'):null;}
 const plan=phanTichTimHang(job.cau_hoi,need,nguon);
 if(/(?:^|\s)áo\s+dạ(?=\s|$|[,.!?])/iu.test(String(job.cau_hoi).normalize('NFC')))return ketQua(need,'Dạ, anh muốn tìm áo dạ vải dệt hay áo da ạ? Em cần phân biệt đúng loại trước khi gửi mẫu.','v34c_hoi_ro_nhom');
 const dk=dieuKienRo(job.cau_hoi,need,plan);if(!dk)return ketQua(need,'Dạ, anh cho em xin một màu, kiểu dáng hoặc mức giá cụ thể để em kiểm tra chính xác nhé.','v34c_hoi_ro_dieu_kien');need=dk;
 if(!likely&&!plan.hasVisual){if(!simple||plan.groups.length!==1)return null;return timNhomChinhXac(db,job,need,plan.groups,deadline);}
 // Price, explicit reference, multiple criteria and complex questions are not treated as proven by an anchor.
 const unknown=ketQua(need,'Dạ, em hiểu anh muốn tìm sản phẩm theo đặc điểm này. Hiện em chưa xác minh được mẫu nào đúng đặc điểm và yêu cầu của anh. Em có thể nhờ nhân viên kiểm tra ảnh thực tế giúp ạ.','v34c_chua_xac_minh');
 if(!plan.groups.length)return unknown;
 const bank=await docBank(db,job.cau_hoi,plan.groups,Math.min(deadline,Date.now()+700));
 const suffix=bank?'_'+bank:'';
 if(!need.size)return ketQua(need,['giay','dep'].includes(need.category)?'Dạ, anh thường đi size bao nhiêu để em kiểm tra mẫu đúng yêu cầu ạ?':'Dạ, anh cho em xin size muốn tìm hoặc chiều cao và cân nặng để em kiểm tra mẫu phù hợp ạ.','v34c_thieu_size'+suffix);
 if(!plan.exactType||!plan.visualKey||/\b(khong|ngoai tru|hoac|va|phoi|ket hop|gia bao nhieu|bao nhieu tien)\b/.test(need.n))return {...unknown,source:unknown.source+suffix};
 try{
  const rows=await doc(db.from('timkiem_visual_anchor_v31').select('masp,loai_key,source,active').eq('loai_key',plan.visualKey).eq('source','xac_nhan_v34a').eq('active',true).order('weight',{ascending:false}).limit(40),deadline);
  const codes=uniq((rows||[]).filter(x=>x.loai_key===plan.visualKey&&x.source==='xac_nhan_v34a'&&x.active===true).map(x=>code(x.masp))).filter(safe);
  if(!codes.length)return {...unknown,source:'v34c_chua_co_mau_duyet'+suffix};
  const [approved,meta,stock]=await Promise.all([
   doc(db.from('ai_mau_thi_giac_cho_duyet').select('ma_san_pham,ma_loai,trang_thai').eq('ma_loai',plan.visualKey).eq('trang_thai','da_duyet').in('ma_san_pham',codes),deadline),
   doc(db.from('dmhanghoa').select('masp,tensp,nhomhang,mausac,form,active').in('masp',codes),deadline),
   doc(db.rpc('online_v2_stock_priced',{p_masps:codes,p_diadiem:job.diadiem==='cs2'?'cs2':'cs1'}),deadline)
  ]);
  const ok=new Set((approved||[]).filter(x=>x.trang_thai==='da_duyet'&&x.ma_loai===plan.visualKey).map(x=>code(x.ma_san_pham))),m=theoMaKhongTrung(meta),s=theoMaKhongTrung(stock),sent=new Set(need.more?need.sentCodes||[]:[]),cart=new Set((job.gio||[]).map(x=>code(x.masp)));
  const cards=codes.filter(c=>ok.has(c)&&!sent.has(c)).map(c=>kiemChungThe(s.get(c),m.get(c),need,plan.groups)).filter(Boolean).slice(0,3).map(x=>({...x,ngoai_gio:!cart.has(x.masp)}));
  if(!cards.length)return {...unknown,source:'v34c_mau_duyet_chua_phu_hop'+suffix};
  // Even approved labels can become stale if the image changes: disclose need to re-check before sale.
  return {...ketQua(need,'Dạ, em gửi các mẫu đã được shop xác nhận thuộc kiểu sản phẩm anh hỏi, có dữ liệu size và giá vừa kiểm tra. Shop sẽ đối chiếu lại đặc điểm ảnh và tồn thực tế trước khi chốt ạ.','v34c_mau_duyet'+suffix),cards,stockOk:true};
 }catch{return {...unknown,source:'v34c_loi_kiem_chung'+suffix};}
}
function theoMaKhongTrung(rows){const m=new Map();for(const x of rows||[]){const k=code(x.masp);m.set(k,m.has(k)?null:x);}return m;}
function ketQua(need,answer,source){return {need,cards:[],productContext:[],stockOk:false,source,c3_answer:answer};}

async function timNhomChinhXac(db,job,need,groups,deadline){
 const cs=job.diadiem==='cs2'?'cs2':'cs1',other=cs==='cs1'?'cs2':'cs1';
 try{
  const [a,b,bank]=await Promise.all([...[cs,other].map(p_diadiem=>doc(db.rpc('online_ai_tim_mau_v2',{p_diadiem,p_nhomhang:groups[0],p_size:need.sizes[0],p_form:null,p_mausac:null,p_mode:'similar',p_reference_price:0,p_source_masp:null,p_offset:0,p_limit:40,p_config_version:null}),deadline)),docBank(db,job.cau_hoi,groups,Math.min(deadline,Date.now()+700))]);
  const all=[...(a||[]),...(b||[])].filter(x=>groups.includes(code(x.nhomhang)));const codes=uniq(all.map(x=>code(x.masp))).filter(safe).slice(0,40);
  const suffix=bank?'_'+bank:'';
  if(!codes.length)return ketQua(need,'Dạ, em chưa tìm được mẫu đúng nhóm và size trong lượt kiểm tra này. Anh có muốn em kiểm tra thêm không ạ?','v34c_nhom_chua_co_mau'+suffix);
  const [meta,stock]=await Promise.all([doc(db.from('dmhanghoa').select('masp,tensp,nhomhang,mausac,form,active').in('masp',codes),deadline),doc(db.rpc('online_v2_stock_priced',{p_masps:codes,p_diadiem:cs}),deadline)]);
  // Duplicated contradictory catalog rows fail closed.
  const m=new Map();for(const x of meta||[]){const k=code(x.masp);if(m.has(k))m.set(k,null);else m.set(k,x);}
  const st=new Map();for(const x of stock||[]){const k=code(x.masp);if(st.has(k))st.set(k,null);else st.set(k,x);}
  const sent=new Set(need.more?need.sentCodes||[]:[]),cart=new Set((job.gio||[]).map(x=>code(x.masp)));
  const cards=codes.filter(c=>!sent.has(c)).map(c=>kiemChungThe(st.get(c),m.get(c),need,groups)).filter(Boolean).slice(0,3).map(x=>({...x,ngoai_gio:!cart.has(x.masp)}));
  if(!cards.length)return ketQua(need,'Dạ, em chưa tìm được mẫu đáp ứng đầy đủ nhóm, size, màu, form và giá trong tập đã kiểm tra. Anh có muốn em kiểm tra thêm không ạ?','v34c_nhom_chua_phu_hop'+suffix);
  return {...ketQua(need,'Dạ, em gửi các mẫu đúng nhóm và size đã kiểm tra để anh tham khảo. Shop sẽ xác nhận lại độ vừa, giá và tình trạng hàng trước khi chốt ạ.','v34c_nhom_dung'+suffix),cards,stockOk:true};
 }catch{return ketQua(need,'Dạ, em chưa xác minh được dữ liệu sản phẩm lúc này. Anh có thể thử lại hoặc nhờ nhân viên kiểm tra thêm ạ.','v34c_loi_kiem_chung');}
}
