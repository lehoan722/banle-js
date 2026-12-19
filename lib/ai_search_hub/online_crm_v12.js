// V1.3: staff search on official Production only. No DB writes or auto-send here.
import {hubCRMChoPhep} from './cau_hinh_v13.js';
import {rutGonHoi,suaMoTa} from './hoi_thoai_v14.js';
import {docTuDienHub} from './online_tu_dong_v13.js';
import {chayHubGioiHan} from './gioi_han_v13.js';
export const originHubCRM=hubCRMChoPhep;
const fail=(message,status)=>{throw Object.assign(new Error(message),{status})};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const branch=x=>typeof x==='string'?x.toLowerCase():'';
const busy=new Map();
// V1.2.2: remove conventional request wording only at the START of a staff search.
// Use folded tokens to match Vietnamese with or without accents; preserve the actual
// remainder (category, details, size, color and price) without guessing anything.
const tuChuan=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/đ/g,'d').replace(/^[,.!?;:]+|[,.!?;:]+$/g,'');
const daiTu='(?:anh|em|chi|toi|minh|bac|chu|co|ban)';
const luongMau='(?:them |vai |may |mot so |mot vai |nhung |cac ){0,3}(?:mau |san pham )';
const cachHoi=[
 new RegExp('^(?:da )?(?:xin )?(?:gui|tim|chon) (?:cho )?(?:'+daiTu+' )?(?:xem )?'+luongMau),
 new RegExp('^(?:da )?(?:xin )?cho '+daiTu+' (?:xem|tham khao) '+luongMau),
 new RegExp('^(?:da )?'+daiTu+' (?:muon|can) (?:xem|tim|tham khao) '+luongMau),
 new RegExp('^(?:da )?(?:xin )?(?:gui|tim|chon) (?:cho )?'+daiTu+' (?:them )'),
];
export function rutGonCauHoiHubCRM(raw){
 const q=String(raw??'').trim().replace(/\s+/g,' ');
 const tokens=q.split(' '), normalized=tokens.map(tuChuan).join(' ');
 // Keep ambiguous statements, negations, and existing structured queries intact.
 for(const rule of cachHoi){
  const m=normalized.match(rule);
  if(!m)continue;
  const n=m[0].trim().split(' ').length;
  const rest=tokens.slice(n);
  // Strip only conventional polite endings of an already recognized request.
  while(rest.length>1&&/^(?:a|nhe|nha)$/.test(tuChuan(rest.at(-1))))rest.pop();
  const result=rest.join(' ').trim();
  if(result.length>=2&&/[\p{L}\p{N}]/u.test(result))return result;
 }
 return q;
}
export async function goiYHubCRM({req,db,u,args,docPhong,docGio,timHub}){
 if(!originHubCRM(req))fail('AI Search Hub CRM chưa bật.',403);
 if(!u?.uid||!uuid.test(u.uid))fail('Không có phiên Online hợp lệ.',403);
 if(!args||typeof args.room!=='string'||!uuid.test(args.room))fail('Phòng tư vấn không hợp lệ.',400);
 const p=args.payload||{};
 if(typeof p.gio_id!=='string'||!uuid.test(p.gio_id))fail('Giỏ không hợp lệ.',400);
 const q=typeof p.mo_ta==='string'?p.mo_ta.trim().replace(/\s+/g,' '):'';
 if(q.length<2||q.length>240||/[\u0000-\u001f\u007f]/.test(q))fail('Nhập mô tả sản phẩm từ 2 đến 240 ký tự.',400);
 if(/\b\d{9,}\b|[\w.+-]+@[\w.-]+\.[a-z]{2,}/i.test(q))fail('Chỉ nhập mô tả sản phẩm, không nhập SĐT hoặc email.',400);
 const offset=p.vi_tri??0;if(!Number.isInteger(offset)||offset<0||offset>20000)fail('Vị trí tải không hợp lệ.',400);
 if(busy.has(u.uid))fail('Một lượt AI đang chạy, vui lòng chờ.',429);
 if(busy.size>=3)fail('Máy chủ AI đang bận, hãy thử lại.',429);
 busy.set(u.uid,true);
 try{
  const d=await docPhong(db,u,{op:'detail',room:args.room,payload:{}});
  if(!d||d.id!==args.room||d.gio_id!==p.gio_id||d.is_open!==true)fail('Phòng không còn mở hoặc không đúng giỏ.',403);
  const g=await docGio(db,u,d.gio_id);
  const cs=branch(g?.diadiem);
  if(!g||g.id!==d.gio_id||g.editable!==true||!['cs1','cs2'].includes(cs)||branch(d.diadiem)!==cs)fail('Giỏ không có quyền sửa hoặc cơ sở không khớp.',403);
  const engine=timHub||(await import('./tim_hang.js')).timHangHub;
  const body={tac_vu:'tim',co_so:cs,cau_tim:rutGonCauHoiHubCRM(q),so_luong:10,vi_tri:offset};
  const out=timHub?await engine(db,body,{han_ms:42000}):await chayHubGioiHan(db,Date.now()+42000,async(scoped,han,signal)=>{
   const end=Date.now()+han;
   const [rules,{data:cfg,error}]=await Promise.all([docTuDienHub(scoped,Math.min(end,Date.now()+1500)),scoped.rpc('ai_hub_cau_hinh_v10',{p_diadiem:cs})]);
   if(error||!Array.isArray(cfg?.nhom)||!Array.isArray(cfg?.mau))fail('Chưa tải được cấu hình V2.',503);
   body.cau_tim=suaMoTa(rutGonHoi(q),cfg.nhom,cfg.mau,rules);
   return engine(scoped,body,{han_ms:Math.max(1,end-Date.now()),cauHinh:cfg});
  });
  // Check access again after model work; never send entire chat/customer profile.
  const latest=await docPhong(db,u,{op:'detail',room:args.room,payload:{}});
  if(latest?.id!==d.id||latest?.gio_id!==g.id||latest?.is_open!==true||branch(latest.diadiem)!==cs)fail('Phòng hoặc cơ sở đã thay đổi. Hãy tìm lại.',409);
  return {phien_ban:'1.4',gio_id:g.id,room:d.id,co_so:cs,trang_thai:out.trang_thai,nguon:out.nguon,nhom:out.nhom,size:out.size,che_do:out.che_do,tong_v2:out.tong_v2,vi_tri_tiep:out.vi_tri_tiep,thoi_gian_ms:out.thoi_gian_ms,san_pham:out.san_pham||[]};
 }finally{busy.delete(u.uid);}
}
