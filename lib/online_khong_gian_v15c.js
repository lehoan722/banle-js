import {guestCookieBam} from './online_mua_sam_mo_v17.js';
import crypto from 'node:crypto';
const COOKIE='__Host-ht_the_khach_v13',hex=/^[a-f0-9]{64}$/,uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
export function cookieBam(req){const v=String(req.headers.cookie||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith(COOKIE+'='));return v.length===1&&hex.test(v[0].slice(COOKIE.length+1))?hash(v[0].slice(COOKIE.length+1)):null;}
async function rpc(db,name,args={}){const {data,error}=await db.rpc(name,args);if(error){console.error('SmartShop15C',name,error.code);throw fail('Chưa kết nối được không gian mua sắm.',503);}return data;}
export async function dangBat(db){return await rpc(db,'online_khong_gian_bat_v15c')===true;}
export async function quyen(req,db,token){if(!uuid.test(token||''))throw fail('Link không hợp lệ.');return rpc(db,'online_khong_gian_quyen_v17',{p_link:token,p_member:cookieBam(req),p_guest:guestCookieBam(req)});}
export async function quyenTuongTac(req,db,args){
 const q=await quyen(req,db,args.token);if(q?.status==='legacy')return null;
 if(!['ok','guest'].includes(q?.status))throw fail('Không gian không còn quyền trên thiết bị này. Mở lại link hoặc liên hệ shop.',403);
 if(!hex.test(q.phong_bam||''))throw fail('Vui lòng mở lại trang chủ để nhận không gian.',403);
 if(args.op==='ma_ghep_v17')throw fail('Đổi thiết bị qua shop.',403);
 return q.phong_bam;
}
function safe(q){return {status:q?.status||'invalid',...(q?.status==='ok'?{makh:q.makh,joined:q.joined===true,cs:q.cs}: {})};}
async function album(db,token){const d=await rpc(db,'online_v2_xem_gio',{p_token:token});return d||{tieu_de:'Không gian mua sắm',items:[]};}
export async function khoiTao(req,res,db,a){
 if(!uuid.test(a.link||'')||!['access','claim','status'].includes(a.op))throw fail('Link không hợp lệ.');
 let q=await quyen(req,db,a.link);
 if(q?.status==='legacy')return {status:'legacy'};
 if(q?.status==='guest')return {status:'guest',cs:q.cs,...(a.op!=='status'?{album:await album(db,a.link)}:{})};
 if(q?.status==='guest_denied')return {status:'guest_denied'};
 const proof=hex.test(a.secret||'')?hash(a.secret):null;
 if(q?.status!=='ok'&&a.op==='claim'&&hex.test(a.moi||'')){
   const raw=crypto.randomBytes(32).toString('hex');
   q=await rpc(db,'online_khong_gian_nhan_v15c',{p_link:a.link,p_moi:hash(a.moi),p_cu:cookieBam(req),p_moi_tb:hash(raw),p_phong:proof,p_doi:a.doi===true});
   if(q?.status==='ok')res.setHeader('Set-Cookie',COOKIE+'='+raw+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+365*86400);
 }
 if(a.op!=='status'&&q?.status==='ok'&&!hex.test(q.phong_bam||''))q=await rpc(db,'online_khong_gian_phong_v15c',{p_link:a.link,p_bam:cookieBam(req),p_phong:proof});
 // no digest, room, invitation metadata in response
 return {...safe(q),...(q?.status==='ok'&&a.op!=='status'?{album:await album(db,a.link)}:{})};
}
export async function preview(db,u,token){
 if(!uuid.test(token||''))throw fail('Link không hợp lệ.');
 const {data:g,error}=await db.from('online_gio_anh').select('id,owner_uid,share_token,trang_thai,share_expires_at').eq('share_token',token).maybeSingle();
 if(error)throw fail('Chưa tải được album.',503);
 if(!g||(!u.admin&&g.owner_uid!==u.uid))throw fail('Không có quyền xem album.',403);
 return album(db,token);
}
export async function chanDangKyCu(db,makh){
 if(!/^0[0-9]{9}$/.test(makh||'')||!await dangBat(db))return;
 const {data,error}=await db.from('online_khong_gian_v14b').select('gio_id').eq('makh',makh).maybeSingle();
 if(error)throw fail('Chưa kiểm tra được thẻ.',503);
 if(data)throw fail('Khách đã có không gian. Nhờ shop gửi lời mời nhận thẻ hoặc chuyển thiết bị.',403);
}
