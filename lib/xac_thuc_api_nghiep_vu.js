// SECURITY FINAL API V1 - server only.
import { createClient } from '@supabase/supabase-js';
export function taoDbApi(){
 const url=process.env.SUPABASE_URL||process.env.NEXT_PUBLIC_SUPABASE_URL;
 const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key)throw new Error('API_CONFIG');
 return createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
}
const norm=v=>String(v??'').trim().toLowerCase();
export async function xacThucApi(req,db){
 const match=String(req.headers?.authorization||'').match(/^Bearer\s+(\S+)$/i);
 if(!match)return {ok:false,status:401};
 const {data,error}=await db.auth.getUser(match[1]);
 const u=data?.user;
 if(error||!u?.id||u.is_anonymous===true)return {ok:false,status:401};
 const w1=norm(process.env.WAREHOUSE_CS1_EMAIL),w2=norm(process.env.WAREHOUSE_CS2_EMAIL);
 if(!w1||!w2||w1===w2)return {ok:false,status:503};
 const email=norm(u.email);
 if(email===w1||email===w2)return {ok:true,user:u,warehouse:email===w1?'cs1':'cs2',admin:null,nv:null};
 const a=await db.from('admin_users').select('user_id,manv,active,is_admin').eq('user_id',u.id).eq('active',true).eq('is_admin',true).maybeSingle();
 if(a.error)return {ok:false,status:503};
 if(a.data)return {ok:true,user:u,warehouse:null,admin:a.data,nv:null};
 const n=await db.from('dmnhanvien').select('user_id,manv,trangthai').eq('user_id',u.id).eq('trangthai',true).maybeSingle();
 if(n.error)return {ok:false,status:503};
 if(n.data)return {ok:true,user:u,warehouse:null,admin:null,nv:n.data};
 return {ok:false,status:403};
}
export function tuChoiApi(res,a){
 return res.status(a.status||403).json({ok:false,error:a.status===401?'Can dang nhap':a.status===503?'Can kiem tra cau hinh xac thuc':'Khong co quyen'});
}

// Restrict Web Push destinations to established browser push service domains.
export function endpointPushHopLe(endpoint){
 if(typeof endpoint!=='string'||endpoint.length>2000)return false;
 try{
  const u=new URL(endpoint),h=u.hostname.toLowerCase();
  if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash||u.pathname==='/')return false;
  return h==='fcm.googleapis.com'||h==='android.googleapis.com'||h==='updates.push.services.mozilla.com'||h.endsWith('.push.services.mozilla.com')||h==='web.push.apple.com'||h.endsWith('.push.apple.com')||h==='notify.windows.com'||h.endsWith('.notify.windows.com')||h==='wns.windows.com'||h.endsWith('.wns.windows.com');
 }catch{return false;}
}
