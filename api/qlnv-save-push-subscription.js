import crypto from 'node:crypto';
import {taoDbApi,xacThucApi,tuChoiApi,endpointPushHopLe} from '../lib/xac_thuc_api_nghiep_vu.js';
import {xacThucMatKhauNhanVien,traLoiLoiXacThuc} from '../lib/xac_thuc_mat_khau_nhan_vien.js';
const code=v=>String(v??'').trim().toUpperCase();
const branch=v=>String(v??'').trim().toLowerCase();
const fail=(res,status,error,extra={})=>res.status(status).json({ok:false,error,...extra});
function validSubscription(s){
 if(!s||typeof s.endpoint!=='string'||s.endpoint.length>2000||typeof s.keys?.p256dh!=='string'||typeof s.keys?.auth!=='string'||!s.keys.p256dh||!s.keys.auth||s.keys.p256dh.length>256||s.keys.auth.length>128)return false;
 return endpointPushHopLe(s.endpoint);
}
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 if(req.method!=='POST')return fail(res,405,'Method not allowed');
 const p=req.body||{},action=p.action||'save';
 // No active send caller in current source; use authenticated notification V1 instead.
 if(action==='send')return fail(res,410,'API gui push cu da ngung');
 if(action!=='save')return fail(res,400,'Invalid action');
 try{
  const db=taoDbApi(),a=await xacThucApi(req,db);
  if(!a.ok)return tuChoiApi(res,a);
  const role=p.role,cs=branch(p.diadiem);
  const manv=role==='admin'&&a.admin?(code(a.admin.manv)||'ADMIN'):code(p.manv);
  if(!/^[A-Z0-9_-]{1,40}$/.test(manv)||!['cs1','cs2'].includes(cs)||!['admin','staff'].includes(role)||!validSubscription(p.subscription))return fail(res,400,'Thong tin dang ky khong hop le');
  if(role==='admin'){
   if(!a.admin)return fail(res,403,'Can phien Admin ca nhan');
  }else if(a.warehouse){
   if(a.warehouse!==cs)return fail(res,403,'Sai co so');
   let verified=false;
   if(typeof p.device_token==='string'&&/^[a-f0-9]{64}$/.test(p.device_token)){
    const hash=crypto.createHash('sha256').update(p.device_token).digest('hex');
    const d=await db.from('ht_notify_v1_devices').select('manv,diadiem').eq('token_hash',hash).eq('active',true).maybeSingle();
    if(d.error)return fail(res,503,'Khong kiem tra duoc thiet bi');
    if(d.data&&code(d.data.manv)===manv&&branch(d.data.diadiem)===cs){
     const nv=await db.from('dmnhanvien').select('manv').eq('manv',manv).eq('trangthai',true).maybeSingle();
     if(nv.error)return fail(res,503,'Khong kiem tra duoc nhan vien');
     verified=!!nv.data;
    }
   }
   if(!verified){
    if(typeof p.password!=='string'||!p.password)return fail(res,403,'Can xac nhan nhan vien',{code:'PUSH_CAN_XAC_NHAN'});
    const r=await xacThucMatKhauNhanVien(db,req,manv,p.password,cs);
    if(!r.ok)return traLoiLoiXacThuc(res,r);
    if(code(r.employee?.manv)!==manv)return fail(res,403,'Sai nhan vien');
   }
  }else if(!a.nv||code(a.nv.manv)!==manv){return fail(res,403,'Sai tai khoan nhan vien');}
  const s=p.subscription;
  const subscription={endpoint:s.endpoint,expirationTime:s.expirationTime??null,keys:{p256dh:s.keys.p256dh,auth:s.keys.auth}};
  const {data,error}=await db.schema('qlnv').from('push_subscriptions').upsert({manv,diadiem:cs,role,endpoint:s.endpoint,subscription,user_agent:String(req.headers['user-agent']||'').slice(0,500)},{onConflict:'endpoint'}).select('id, manv, diadiem, role').single();
  if(error)return fail(res,500,'Khong luu duoc dang ky');
  return res.status(200).json({ok:true,action:'save',data});
 }catch{return fail(res,503,'Khong the xac thuc hoac luu dang ky');}
}
