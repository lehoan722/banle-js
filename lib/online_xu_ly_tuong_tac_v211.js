// Online V2.11: guest/employee actions; all database access stays on server.
import crypto from 'node:crypto';
import webpush from 'web-push';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
function bounded(a){if(!a||typeof a!=='object'||Array.isArray(a)||JSON.stringify(a).length>16000)throw fail('Yêu cầu không hợp lệ');return a;}
async function rpc(db,name,args){const {data,error}=await db.rpc(name,args);if(error){const status=error.code==='42501'?403:error.code==='54000'?429:error.code==='P0001'||error.code==='22P02'?400:503; if(status===503){console.error('Online V2.11 RPC',name,error.code);throw fail('Chưa tải được phòng tư vấn. Vui lòng thử lại.',503);}throw fail(error.code==='22P02'?'Dữ liệu không hợp lệ':error.message,status);}return data;}
// Only known push-service hosts; do not let an arbitrary subscription become an SSRF URL.
function validPush(sub){try{const u=new URL(sub.endpoint);const h=u.hostname.toLowerCase();return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.hash&&!!sub.keys?.p256dh&&!!sub.keys?.auth&&(h==='fcm.googleapis.com'||h==='android.googleapis.com'||h==='web.push.apple.com'||h.endsWith('.push.apple.com')||h==='updates.push.services.mozilla.com'||h.endsWith('.push.services.mozilla.com')||h.endsWith('.notify.windows.com'));}catch{return false;}}
async function dispatch(db,id){
 if(!id||!process.env.VAPID_PUBLIC_KEY||!process.env.VAPID_PRIVATE_KEY)return;
 try{
  const {data:event,error}=await db.from('ht_notify_v1_events').update({push_attempts:1}).eq('id',id).eq('event_type','ONLINE_MESSAGE').eq('push_attempts',0).is('dispatched_at',null).select('*').maybeSingle();
  if(error||!event)return;
  webpush.setVapidDetails('mailto:admin@hoantuyet.vn',process.env.VAPID_PUBLIC_KEY,process.env.VAPID_PRIVATE_KEY);
  const {data:devices,error:de}=await db.from('ht_notify_v1_devices').select('id,subscription').eq('active',true).eq('manv',event.target_manv).eq('diadiem',event.diadiem).order('updated_at',{ascending:false}).limit(10);
  if(de)throw de;
  const results=await Promise.all((devices||[]).filter(d=>validPush(d.subscription)).map(async d=>{
   try{await webpush.sendNotification(d.subscription,JSON.stringify({title:event.title,body:event.body,url:event.url,event_key:event.event_key}),{TTL:3600,timeout:2500});return true;}
   catch(e){if(e.statusCode===404||e.statusCode===410)await db.from('ht_notify_v1_devices').update({active:false}).eq('id',d.id);return false;}
  }));
  if(results.some(Boolean))await db.from('ht_notify_v1_events').update({dispatched_at:new Date().toISOString()}).eq('id',id);
 }catch(e){console.error('Online V2.11 push failed',e?.code||e?.statusCode||'dispatch');}
}
export async function xuLyTuongTacKhach(db,args){
 const a=bounded(args);if(typeof a.token!=='string'||typeof a.secret!=='string'||!uuid.test(a.token)||!/^([a-f0-9]{64})$/.test(a.secret)||!['start','read','send','favorite','consent','events','typing','ho_so','ton_kho'].includes(a.op))throw fail('Phiên tư vấn không hợp lệ');
 const data=await rpc(db,'online_tuong_tac_khach',{p_ma_link:a.token,p_ma_bam_phien:sha(a.secret),p_thao_tac:a.op,p_du_lieu:bounded(a.payload||{})});
 if(a.op==='send'){await dispatch(db,data.push_event_id);return {message_id:data.message_id};}
 return data;
}
export async function xuLyTuongTacNhanVien(db,u,args){
 const a=bounded(args);if(!['list','detail','send','read','connect','typing'].includes(a.op)||!['list','connect'].includes(a.op)&&(typeof a.room!=='string'||!uuid.test(a.room)))throw fail('Phòng tư vấn không hợp lệ');
 return rpc(db,'online_tuong_tac_nhan_vien',{p_nhan_vien_uid:u.uid,p_thao_tac:a.op,p_phong_id:['list','connect'].includes(a.op)?null:a.room,p_du_lieu:bounded(a.payload||{})});
}
