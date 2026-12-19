// Import the installed V2 SMART AI V1.3 modules, not the experimental folder.
import {phanTichMoTa} from '../../ai_tim_kiem/phan_tich_nhom_v13.js';
import {taoBoMayTimKiem} from '../../ai_tim_kiem/bo_may_tim_van_ban.js';
import {taoVectorMayChu,THONG_TIN_MODEL} from './siglip_may_chu.js';
const code=s=>String(s??'').trim().toUpperCase();
const sizes=new Set(Array.from({length:11},(_,i)=>String(i+38)));
export class LoiHub extends Error{constructor(ma,status=400){super(ma);this.ma=ma;this.status=status;}}
const fail=(ma,status)=>{throw new LoiHub(ma,status)};
export function docYeuCau(body){
 if(!body||typeof body!=='object'||Array.isArray(body))fail('YEU_CAU_KHONG_HOP_LE');
 const tac_vu=body.tac_vu??'tim';
 if(!['tim','kiem_tra','kiem_tra_vector'].includes(tac_vu))fail('TAC_VU_KHONG_HOP_LE');
 if(tac_vu==='kiem_tra_vector')return {tac_vu};
 const cs=body.co_so;if(!['cs1','cs2'].includes(cs))fail('CO_SO_KHONG_HOP_LE');
 if(tac_vu==='kiem_tra')return {tac_vu,cs};
 const q=typeof body.cau_tim==='string'?body.cau_tim.trim():'';
 if(!q||q.length>240||/[\u0000-\u001f\u007f]/.test(q))fail('MO_TA_KHONG_HOP_LE');
 const size=body.size==null?'':String(body.size);if(size&&!sizes.has(size))fail('SIZE_KHONG_HOP_LE');
 const limit=body.so_luong??10,offset=body.vi_tri??0;
 if(!Number.isInteger(limit)||limit<1||limit>40||!Number.isInteger(offset)||offset<0||offset>20000)fail('PHAN_TRANG_KHONG_HOP_LE');
 const mode=body.che_do??null;if(mode!==null&&!['similar','discount','cheaper','premium'].includes(mode))fail('CHE_DO_KHONG_HOP_LE');
 const ref=body.gia_moc??null;if(ref!==null&&(!Number.isSafeInteger(ref)||ref<=0||ref>100000000))fail('GIA_MOC_KHONG_HOP_LE');
 return {tac_vu,cs,q,size,limit,offset,mode,ref};
}
async function rpc(db,name,args){const {data,error}=await db.rpc(name,args);if(error)throw new LoiHub('LOI_RPC_'+name,503);return data;}
const finite=n=>typeof n==='number'&&Number.isFinite(n);
const safeCode=s=>typeof s==='string'&&s.length>0&&s.length<=100&&!/[\u0000-\u001f\u007f/\\?#]/.test(s);
const clock=()=>performance.now();
export async function timHangHub(db,body,{taoVector=taoVectorMayChu,han_ms=50000,cauHinh=null,batBuocSize=false,goiYThiGiac16=false}={}){
 const t=clock(),moc=t+han_ms,thoigian={};const check=()=>{if(clock()>=moc)fail('HET_THOI_GIAN_HUB',504)};
 const r=docYeuCau(body);
 if(r.tac_vu==='kiem_tra_vector'){
  const phrase='a photo of ripped jeans';const v=await taoVector(phrase);check();
  if(v.length!==768||!v.every(Number.isFinite))fail('VECTOR_KHONG_HOP_LE',503);
  const norm=Math.hypot(...v);if(!norm)fail('VECTOR_KHONG_HOP_LE',503);
  return {phien_ban:'1.0',model:THONG_TIN_MODEL,cau_thu:phrase,vector:v.map(x=>x/norm),thoi_gian_ms:Math.round(clock()-t)};
 }
 const config=cauHinh??await rpc(db,'ai_hub_cau_hinh_v10',{p_diadiem:r.cs});check();
 if(!config||!/^\d+$/.test(String(config.phien_ban))||!Array.isArray(config.nhom)||!Array.isArray(config.mau))fail('CAU_HINH_KHONG_HOP_LE',503);
 thoigian.cau_hinh=Math.round(clock()-t);
 if(r.tac_vu==='kiem_tra')return {phien_ban:'1.0',model:THONG_TIN_MODEL,phien_ban_v2:config.phien_ban,so_nhom:config.nhom.length,so_mau:config.mau.length,thoi_gian_ms:thoigian};
 let dk;try{dk=phanTichMoTa(r.q,config.nhom,config.mau)}catch{fail('DIEU_KIEN_MO_TA_CHUA_RO',422)}
 if(!dk||!dk.nhomAi?.length)return {phien_ban:'1.0',trang_thai:'CHUA_XAC_DINH_NHOM',san_pham:[],thoi_gian_ms:thoigian};
 if(r.size&&dk.size&&r.size!==dk.size)fail('SIZE_MAU_THUAN',422);
 const size=dk.size||r.size,mode=r.mode||dk.gia?.mode||'similar',ref=r.ref??dk.gia?.ref??0;
 if(batBuocSize&&!size)return {phien_ban:'1.3',trang_thai:'THIEU_SIZE',san_pham:[],nhom:dk.nhomAi,co_so:r.cs};
 if(dk.gia&&((r.mode&&r.mode!==dk.gia.mode)||(r.ref!==null&&r.ref!==dk.gia.ref)))fail('GIA_MAU_THUAN',422);
 if(['cheaper','premium'].includes(mode)&&!ref)fail('THIEU_GIA_MOC',422);
 if(mode==='discount'&&!size)fail('THIEU_SIZE_GIAM_GIA',422);
 const allowed=new Set(config.nhom.map(x=>code(x.manhom)));if(dk.nhomAi.some(x=>!allowed.has(code(x))))fail('NHOM_NGOAI_PHAM_VI',503);
 let vectors=null,prompts=[];const tv=clock();
 if(!dk.coCauTruc){
  // Shared V1.3 prompt generation. Each request reads current dictionary; no global ANN.
  const engine=taoBoMayTimKiem({db,taoVector});
  const x=await engine.taoVectorTrongNhom(dk.moTaThiGiac,{conHieuLuc:()=>clock()<moc});check();vectors=x.vectors;prompts=x.prompts;
  if(goiYThiGiac16){
   const {moTaAnh}=await import('./tu_vung_v16.js');
   const english=moTaAnh(dk.moTaThiGiac);
   if(english&&!prompts.includes(english)){
    const v=await taoVector(english);check();
    const len=Math.hypot(...v);
    if(v.length!==768||!len||!Number.isFinite(len))fail('VECTOR_KHONG_HOP_LE',503);
    vectors=['['+Array.from(v,z=>(z/len).toPrecision(9)).join(',')+']',...vectors.slice(0,5)];
    prompts=[english,...prompts.slice(0,5)];
   }
  }
 }
 thoigian.vector=Math.round(clock()-tv);const tf=clock();
 const common={p_vectors:vectors,p_diadiem:r.cs,p_nhomhang:'',p_size:size||'',p_form:dk.form||null,p_mausac:dk.mau||null,p_offset:r.offset,p_limit:r.limit,p_config_version:config.phien_ban,p_nhom_ai:dk.nhomAi};
 const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const rows=await rpc(db,mode==='discount'?'ai_hub_giam_gia_v10':'ai_hub_loc_nhom_v10',mode==='discount'?{...common,p_den_ngay:day}:{...common,p_mode:mode,p_reference_price:ref,p_source_masp:null});check();
 if(!Array.isArray(rows)||rows.length>r.limit||rows.some(x=>!dk.nhomAi.includes(code(x.nhomhang))||!safeCode(x.masp)))fail('KET_QUA_NGOAI_PHAM_VI',503);
 const count=Number(rows[0]?.total_count??0);if(!Number.isSafeInteger(count)||count<rows.length)fail('SO_LUONG_KHONG_HOP_LE',503);
 thoigian.loc_xep_hang=Math.round(clock()-tf);
 // Fresh Online pricing and stock, but no extra product search. Preserve V2 rank.
 const tp=clock(),ids=[...new Set(rows.map(x=>code(x.masp)))];
 const fresh=ids.length?await rpc(db,'online_v2_stock_priced',{p_masps:ids,p_diadiem:r.cs}):[];check();
 if(!Array.isArray(fresh))fail('CHUA_XAC_MINH_GIA_TON',503);
 const map=new Map(fresh.map(x=>[code(x.masp),x]));const seen=new Set();const items=[];
 for(const row of rows){const ma=code(row.masp),p=map.get(ma);if(seen.has(ma))continue;seen.add(ma);
  if(!p||p.active!==true||p.giale==null||p.gia_sau_km==null)continue;
  const g=Number(p.giale),net=Number(p.gia_sau_km);if(!finite(g)||!finite(net)||g<=0||net<0||net>g)continue;
  // Price filter V2 = tag price; Online final-price budgets will be added explicitly in V1.1.
  if(mode==='cheaper'&&g>ref||mode==='premium'&&g<ref)continue;
  const ton=p.ton_sizes||{},key=r.cs==='cs1'?'ton_cs1':'ton_cs2';
  const con=Object.entries(ton).filter(([s,v])=>(sizes.has(s)||s==='0')&&Number(v?.[key])>0).map(([s])=>s);
  if(!con.length)continue;
  const exact=!!size&&con.includes(size),zero=con.includes('0');
  // V2 discount can return adjacent size; do not claim the requested size is available.
  const near=mode==='discount'&&size&&con.some(s=>s!=='0'&&Math.abs(Number(s)-Number(size))===1);
  if(size&&!exact&&!zero&&!near)continue;
  const score=row.diem_thi_giac==null?null:Number(row.diem_thi_giac);
  if(score!==null&&!finite(score))fail('DIEM_KHONG_HOP_LE',503);
  items.push({masp:ma,ten:String(p.tensp||row.tensp||'').slice(0,160),nhom:code(row.nhomhang),mau:String(row.mausac||'').slice(0,60),form:String(row.form||'').slice(0,60),gia_mac:g,gia_sau_km:net,anh:'/anhsanpham/'+encodeURIComponent(ma)+'.JPG',size_con:con,co_size_yeu_cau:size?exact:null,size0_du_phong:!!size&&!exact&&zero,diem_thi_giac:score,can_xac_minh_dac_diem:!dk.coCauTruc,goi_y_xa_pct:mode==='discount'?Number(row.goi_y_xa_pct||0):undefined});
 }
 thoigian.gia_ton=Math.round(clock()-tp);thoigian.tong=Math.round(clock()-t);
 return {phien_ban:'1.0',trang_thai:items.length?'OK':'KHONG_CO_MAU_TRONG_TRANG',nguon:dk.coCauTruc?'v2_nhom':'v2_nhom_siglip',phien_ban_v2:config.phien_ban,co_so:r.cs,nhom:dk.nhomAi,size:size||null,mau:dk.mau||null,form:dk.form||null,che_do:mode,gia_moc_theo_gia_mac:ref||null,tong_v2:count,vi_tri_tiep:rows.length&&r.offset+rows.length<count?r.offset+rows.length:null,so_ma_da_xac_minh:items.length,san_pham:items,prompts,thoi_gian_ms:thoigian};
}
