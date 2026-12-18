// Staff-only trial. No DB writes, no automation, no API key in browser.
export const HOST_HUB_CRM='banle-js-git-ai-search-hub-v101-le-hoans-projects.vercel.app';
// V1.2.1: keep exact Preview branch and origin, diagnose each rejected gate.
// The Vercel system branch URL can corroborate the branch when Git ref is absent.
// Never accept another branch, a Production environment, or a forwarded host as a substitute.
const flag=v=>typeof v==='string'&&v.trim()==='1';
export function kiemTraCauHinhHubCRM(env=process.env){
 const e=env.VERCEL_ENV, target=env.VERCEL_TARGET_ENV;
 if(e!==undefined&&e!==''&&e!=='preview')return 'CRM_KHONG_PHAI_PREVIEW';
 if(target!==undefined&&target!==''&&target!=='preview')return 'CRM_KHONG_PHAI_PREVIEW';
 if(e!=='preview'&&target!=='preview')return 'CRM_THIEU_SYSTEM_ENV';
 const ref=env.VERCEL_GIT_COMMIT_REF, branchUrl=env.VERCEL_BRANCH_URL;
 if(ref!==undefined&&ref!==''&&ref!=='ai-search-hub-v101')return 'CRM_SAI_NHANH';
 if(ref!=='ai-search-hub-v101'){
  if(branchUrl!==undefined&&branchUrl!==''&&branchUrl!==HOST_HUB_CRM)return 'CRM_SAI_NHANH';
  if(branchUrl!==HOST_HUB_CRM)return 'CRM_THIEU_NHANH';
 }
 if(!flag(env.AI_SEARCH_HUB_BAT))return 'CRM_HUB_BAT_CHUA_1';
 if(!flag(env.AI_SEARCH_HUB_CRM_BAT))return 'CRM_CRM_BAT_CHUA_1';
 return 'OK';
}
export function crmHubBat(env=process.env){
 return kiemTraCauHinhHubCRM(env)==='OK';
}
export function kiemTraOriginHubCRM(req,env=process.env){
 const h=req.headers||{};
 if(h.origin!=='https://'+HOST_HUB_CRM)return 'CRM_ORIGIN_KHONG_HOP_LE';
 if(String(h.host||'').toLowerCase()!==HOST_HUB_CRM)return 'CRM_HOST_KHONG_HOP_LE';
 if(h['sec-fetch-site']&&h['sec-fetch-site']!=='same-origin')return 'CRM_KHONG_CUNG_NGUON';
 return kiemTraCauHinhHubCRM(env);
}
export function originHubCRM(req,env=process.env){
 return kiemTraOriginHubCRM(req,env)==='OK';
}
// Only expose fixed reason labels, never raw environment values or headers.
export function thongBaoOriginHubCRM(req,env=process.env){
 if(req.headers?.origin!=='https://'+HOST_HUB_CRM)return null;
 const code=kiemTraOriginHubCRM(req,env);
 const messages={
  CRM_HOST_KHONG_HOP_LE:'Hãy mở đúng URL cố định của nhánh Preview.',
  CRM_KHONG_CUNG_NGUON:'Hãy mở trực tiếp trang Preview trong tab mới.',
  CRM_KHONG_PHAI_PREVIEW:'Deployment không phải Preview. Không chuyển sang Production.',
  CRM_THIEU_SYSTEM_ENV:'Bật Enable access to System Environment Variables trong Vercel rồi redeploy Preview.',
  CRM_SAI_NHANH:'Deployment không đúng nhánh ai-search-hub-v101.',
  CRM_THIEU_NHANH:'Thiếu thông tin nhánh Git từ Vercel. Bật System Environment Variables và deploy từ commit nhánh ai-search-hub-v101.',
  CRM_HUB_BAT_CHUA_1:'Kiểm tra AI_SEARCH_HUB_BAT = 1 ở Preview nhánh ai-search-hub-v101 rồi redeploy.',
  CRM_CRM_BAT_CHUA_1:'Kiểm tra AI_SEARCH_HUB_CRM_BAT = 1 ở Preview nhánh ai-search-hub-v101 rồi redeploy.'
 };
 return messages[code]?{error:'[V1.2.1 '+code+'] '+messages[code],code}:null;
}
const fail=(message,status)=>{throw Object.assign(new Error(message),{status})};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const branch=x=>typeof x==='string'?x.toLowerCase():'';
const busy=new Map();
export async function goiYHubCRM({req,db,u,args,docPhong,docGio,timHub}){
 if(!originHubCRM(req))fail('AI Search Hub CRM thử nghiệm chưa bật.',403);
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
  const out=await engine(db,{tac_vu:'tim',co_so:cs,cau_tim:q,so_luong:10,vi_tri:offset},{han_ms:45000});
  // Check access again after model work; never send entire chat/customer profile.
  const latest=await docPhong(db,u,{op:'detail',room:args.room,payload:{}});
  if(latest?.id!==d.id||latest?.gio_id!==g.id||latest?.is_open!==true||branch(latest.diadiem)!==cs)fail('Phòng hoặc cơ sở đã thay đổi. Hãy tìm lại.',409);
  return {phien_ban:'1.2',gio_id:g.id,room:d.id,co_so:cs,trang_thai:out.trang_thai,nguon:out.nguon,nhom:out.nhom,size:out.size,che_do:out.che_do,tong_v2:out.tong_v2,vi_tri_tiep:out.vi_tri_tiep,thoi_gian_ms:out.thoi_gian_ms,san_pham:out.san_pham||[]};
 }finally{busy.delete(u.uid);}
}
