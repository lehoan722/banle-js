import {caiDatSmart} from './online_mua_sam_cai_dat_v12.js';
import {muaSamKhach,muaSamNhanVien,ganMuaSam,ganHanMucKhach,kiemTraTheKhach} from './online_mua_sam_v1.js';
import {hopLeAnh18,jpegChat18} from './ai_search_hub/anh_v18.js';
async function xemAnh(db,p,auth){
 if(!/^[1-9][0-9]{0,17}$/.test(String(p?.id)))throw fail('Sai mã tin.');
 const d=await rpc(db,'online_doc_anh_v17',{p_tin:String(p.id),...auth});
 if(!d?.jpeg)throw fail('Ảnh đã hết hạn hoặc không còn quyền xem.',403);
 return {jpeg:d.jpeg};
}
async function guiAnh(db,a,phien,prod,recheck){
 const {client_id,anh}=a.payload||{};
 if(!prod||process.env.HUB_ANH_CHAT_V17!=='1')throw fail('Shop chưa bật nhận ảnh. Bạn nhắn mô tả giúp shop nhé.',403);
 if(!uuid.test(client_id)||!hopLeAnh18(anh))throw fail('Chọn lại một ảnh hợp lệ.');
 const q=await rpc(db,'online_quyen_anh_v17',{p_ma_link:a.token,p_ma_bam_phien:phien,p_tinh:true});
 if(q?.cho)throw fail('Đã đến giới hạn kiểm tra ảnh. Bạn thử lại sau nhé.',429);
 if(!q?.phong)throw fail('Phiên đã đổi. Bạn mở lại giỏ nhé.',403);
 let jpeg;
 try{jpeg=await jpegChat18(anh.jpeg);}catch{throw fail('Ảnh không hợp lệ. Chọn lại một ảnh thời trang nhé.');}
 const current=recheck?await recheck():await rpc(db,'online_phien_v17',{p_link:a.token,p_bam:sha(a.secret),p_ma:null});
 if(current!==phien)throw fail('Phiên tư vấn vừa đổi.',403);
 const d=await rpc(db,'online_gui_anh_v17',{p_link:a.token,p_bam:phien,p_id:client_id,p_jpeg:jpeg,p_vec:[],p_nhom:'',p_phong:q.phong});
 await dispatch(db,d.push_event_id);
 return {message_id:d.message_id};
}
import {ganNguonTraLoiV15} from './ai_search_hub/bo_nho_v15.js';
import {docCauHinhSize,goiYSize,duSoDo} from './online_cau_hinh_size.js';
// Online V2.11: guest/employee actions; all database access stays on server.
import {capNhatTuTin,noiBo,viet} from './ai_search_hub/ho_so_v17.js';
import crypto from 'node:crypto';
import webpush from 'web-push';
import {aiDaCauHinh,xuLyGeminiKhach,categoryFromGroup} from './online_ai_tu_van_khach.js';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
function maTinCu(p){const x=p?.truoc;if(typeof x!=='string'||! /^[1-9][0-9]{0,17}$/.test(x))throw fail('Mã tin nhắn không hợp lệ');return x;}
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
export async function xuLyTuongTacKhach(db,args,{hubProduction=false,verifiedBam=null,recheck=null}={}){
 if(args?.op==='anh_v16')throw fail('Tìm ảnh trực tiếp đã dừng.',403);
 const a=args?.op==='gui_anh_v17'&&JSON.stringify(args).length<920000?args:bounded(args);if(typeof a.token!=='string'||typeof a.secret!=='string'||!uuid.test(a.token)||!/^([a-f0-9]{64})$/.test(a.secret)||!['start','read','send','favorite','consent','events','typing','ho_so','ton_kho','ton_kho_goi_y_v32','ai_chon','ai_xu_ly','chi_tiet_mau','lich_su','gui_anh_v17','xem_anh_v17','ma_ghep_v17','ss_menu','ss_size_rules','ss_search','ss_draft','ss_select','ss_favorite','ss_submit','ss_status','ss_all','ss_reopen','ss_favorites','ss_purchased'].includes(a.op))throw fail('Phiên tư vấn không hợp lệ');
 const xin=a.op==='ma_ghep_v17',ma=xin?crypto.randomBytes(6).toString('hex').toUpperCase():null;
 const phien=verifiedBam||await rpc(db,'online_phien_v17',{p_link:a.token,p_bam:sha(a.secret),p_ma:ma?sha(ma):null});
 if(xin)return {ma};
 if(!/^[a-f0-9]{64}$/.test(phien))throw fail('Không nhận diện được phiên.',403);
 if(a.op.startsWith('ss_'))return muaSamKhach(db,a,phien,recheck);
 if(a.op==='favorite'){const d=await muaSamKhach(db,{...a,op:'ss_favorite'},phien);return {favorite:d.yeu_thich.includes(String(a.payload?.masp||'').trim().toUpperCase())};}
 if(a.op==='gui_anh_v17')return guiAnh(db,a,phien,hubProduction,recheck);
 if(a.op==='xem_anh_v17')return xemAnh(db,a.payload,{p_link:a.token,p_bam:phien});
 if(a.op==='send'&&String(a.payload?.body).trim().startsWith('[Ảnh mẫu]'))throw fail('Dùng nút ảnh để gửi.');
 if(a.op==='send'){
  const p=bounded(a.payload||{}),q=viet(p.body),yes=/^(?:dung|dung roi|dung vay|chinh xac|dong y|vang|ok|uh|u)(?: em| anh| chi)?$/.test(q),no=/^(?:khong|khong dung|khong phai|khong sua|giu nguyen)(?: em| anh| chi)?$/.test(q);
  a.payload={...p,thay_doi_v17:!p.masp&&!/\b(?:tu van giup toi ma|kiem tra ma|ma san pham)\b/.test(q)?capNhatTuTin(p.body):{},xac_nhan_v18:yes?'dong_y':no?'khong':''};
 }
 if(a.op==='lich_su')return ganHanMucKhach(db,a,phien,await ganNguonTraLoiV15(db,await rpc(db,'online_lich_su_tin_nhan',{p_uid:null,p_phong:null,p_link:a.token,p_bam:phien,p_truoc:maTinCu(a.payload)})));
 if(a.op==='chi_tiet_mau'){const id=a.payload?.tin_nhan_id;if(typeof id!=='string'||! /^[1-9][0-9]{0,17}$/.test(id))throw fail('Mã tin nhắn không hợp lệ');const card=await rpc(db,'online_chi_tiet_mau_tin_nhan',{p_ma_link:a.token,p_ma_bam_phien:phien,p_tin_nhan_id:id});return kiemTraTheKhach(db,a,phien,card);}
 if(a.op==='ton_kho_goi_y_v32'){
  const masps=a.payload?.masps;if(!Array.isArray(masps)||!masps.length||masps.length>50||masps.some(x=>typeof x!=='string'||!x.trim()||x.length>100))throw fail('Danh sách mã không hợp lệ');
  const call=(op,p)=>rpc(db,'online_tuong_tac_khach',{p_ma_link:a.token,p_ma_bam_phien:phien,p_thao_tac:op,p_du_lieu:p});
  const session=await call('read',{}),h=session?.ho_so_tu_van;
  if(!h||h.doi_tuong==='nguoi_khac')return {};
  const [cfg,stock]=await Promise.all([docCauHinhSize(db),call('ton_kho',{masps})]);
  const codes=Object.keys(stock||{}).filter(k=>masps.includes(k));if(!codes.length)return {};
  const {data:meta,error}=await db.from('dmhanghoa').select('masp,tensp,nhomhang,chungloai').in('masp',codes);if(error)throw fail('Chưa tải được nhóm hàng',503);
  const out={};const sizes=duSoDo(h)?goiYSize(cfg.noi_dung,h):[];const validStates=new Set(['con_hang','can_xac_nhan','het_hang','ngung_ban','hoi_shop']);
  for(const m of meta||[]){const d=stock[m.masp];if(!d||!d.active)continue;const cat=categoryFromGroup(m);let selected=['polo','aophong','somi','aokhoac','len','jean','quantay'].includes(cat)?sizes:[];
   const group=String(m.nhomhang||'').trim().toUpperCase();
   const kind=['GT','GD','GM','GS','DE'].includes(group)||['giay','dep'].includes(cat)?'giay':['QB','QT','QV','QNI','NG','SO'].includes(group)||['jean','quantay'].includes(cat)?'quan':'ao';
   const exact=noiBo(h['size_'+kind],kind);
   if(exact)selected=[exact];else if(kind==='giay')selected=[];
   if(['giay','dep'].includes(cat)&&/^(3[89]|4[0-8])$/.test(String(h.size_giay||'')))selected=[String(h.size_giay)];
   if(!selected.length)continue;out[m.masp]={active:true,sizes:Object.fromEntries(selected.map(s=>[s,validStates.has(d.sizes?.[s])?d.sizes[s]:'hoi_shop']))};}
  return out;
 }
 if(a.op==='ai_xu_ly')return xuLyGeminiKhach(db,a.token,phien,{hubProduction});
 if(a.op==='ai_chon'){if(typeof a.payload?.dong_y!=='boolean')throw fail('Lựa chọn AI không hợp lệ');if(a.payload.dong_y&&!aiDaCauHinh())throw fail('AI chưa được cấu hình',503);return rpc(db,'online_ai_khach_chon',{p_ma_link:a.token,p_ma_bam_phien:phien,p_dong_y:a.payload.dong_y});}
 if(a.op==='ho_so'){const h=a.payload?.ho_so;if(!h||typeof h!=='object'||Array.isArray(h))throw fail('Hồ sơ không hợp lệ');}
 const data=await rpc(db,'online_tuong_tac_khach',{p_ma_link:a.token,p_ma_bam_phien:phien,p_thao_tac:a.op,p_du_lieu:bounded(a.payload||{})});
 if(a.op==='send'){await dispatch(db,data.push_event_id);return {message_id:data.message_id};}
 if(data&&typeof data==='object'&&!Array.isArray(data)&&Object.hasOwn(data,'ai_bat'))data.ai_san_sang=aiDaCauHinh();
 
 if(data&&['start','read'].includes(a.op))data.anh_chat_v17=!!(hubProduction&&process.env.HUB_ANH_CHAT_V17==='1');
 const result=await ganNguonTraLoiV15(db,data);return ['start','read'].includes(a.op)?ganHanMucKhach(db,a,phien,result):result;
}
export async function xuLyTuongTacNhanVien(db,u,args){
 if(['ss_admin_get','ss_admin_save','ss_admin_restore','ss_admin_image'].includes(args?.op)){
  if(!u?.admin)throw fail('Chỉ Admin Online được cài đặt SmartShop',403);
  if(!args||typeof args!=='object'||Array.isArray(args)||JSON.stringify(args).length>(args.op==='ss_admin_image'?310000:140000))throw fail('Cấu hình quá lớn');
  return caiDatSmart(db,u,args,rpc);
 }
 const a=bounded(args);
 if(['ss_grant','ss_customer_info','ss_invoice_info','ss_purchase_confirm'].includes(a.op)&&uuid.test(a.room))return muaSamNhanVien(db,u,a,rpc);
 if(a.op==='xem_anh_v17'&&uuid.test(a.room)&&uuid.test(u.uid))return xemAnh(db,a.payload,{p_phong:a.room,p_uid:u.uid});
 if(a.op==='thiet_bi_v17'){
  const {lenh,ma,id}=a.payload||{};
  if(!uuid.test(a.room)||!['duyet','tat','tat_goc','xem'].includes(lenh)||lenh==='duyet'&&!/^[A-F0-9]{12}$/.test(ma)||lenh==='tat'&&!uuid.test(id))throw fail('Kiểm tra lại mã hoặc phòng.');
  return rpc(db,'online_duyet_v17',{p_uid:u.uid,p_phong:a.room,p_lenh:lenh,p_ma:lenh==='duyet'?sha(ma):null,p_id:lenh==='tat'?id:null});
 }
 if(a.op==='ai_quyen_gio'){
  if(typeof a.payload?.gio_id!=='string'||!uuid.test(a.payload.gio_id)||!(a.payload.bat===undefined||typeof a.payload.bat==='boolean'))throw fail('Giỏ hoặc trạng thái AI không hợp lệ');
  if(a.payload.bat!==undefined&&!u.admin)throw fail('Chỉ Admin Online được cấp quyền AI cho giỏ',403);
  return rpc(db,'online_quyen_ai_gio',{p_uid:u.uid,p_gio:a.payload.gio_id,p_bat:a.payload.bat??null});
 }
 if(['ai_cau_hinh','ai_toan_shop','ai_bat_phong','ai_tu_dong_phong_moi'].includes(a.op)){const global=a.op!=='ai_bat_phong';if(!global&&(typeof a.room!=='string'||!uuid.test(a.room)))throw fail('Phòng tư vấn không hợp lệ');if(a.op!=='ai_cau_hinh'&&typeof a.payload?.bat!=='boolean')throw fail('Trạng thái AI không hợp lệ');if(a.payload?.bat===true&&!aiDaCauHinh())throw fail('Vercel chưa bật ONLINE_GEMINI_BAT=1 hoặc thiếu GEMINI_API_KEY',503);const d=await rpc(db,'online_ai_dieu_khien',{p_nhan_vien_uid:u.uid,p_phong_id:global?null:a.room,p_thao_tac:a.op==='ai_cau_hinh'?'cau_hinh':a.op==='ai_toan_shop'?'bat_toan_shop':a.op==='ai_tu_dong_phong_moi'?'tu_dong_phong_moi':'bat_phong',p_bat:a.op==='ai_cau_hinh'?null:a.payload.bat});return {...d,ai_san_sang:aiDaCauHinh()};}
 if(!['list','detail','send','read','connect','typing','lich_su'].includes(a.op)||!['list','connect'].includes(a.op)&&(typeof a.room!=='string'||!uuid.test(a.room)))throw fail('Phòng tư vấn không hợp lệ');
 if(a.op==='typing'){if(typeof a.payload?.value!=='boolean')throw fail('Sai trạng thái nhập.');return rpc(db,'online_nhan_vien_nhap_v18',{p_uid:u.uid,p_phong:a.room,p_value:a.payload.value});}
 if(a.op==='lich_su')return ganNguonTraLoiV15(db,await rpc(db,'online_tuong_tac_nhan_vien_v32b',{p_nhan_vien_uid:u.uid,p_thao_tac:'lich_su',p_phong_id:a.room,p_du_lieu:{truoc:maTinCu(a.payload)}}));
 const data=await rpc(db,'online_tuong_tac_nhan_vien_v32b',{p_nhan_vien_uid:u.uid,p_thao_tac:a.op,p_phong_id:['list','connect'].includes(a.op)?null:a.room,p_du_lieu:bounded(a.payload||{})});
 if(a.op==='detail'&&data&&typeof data==='object')data.ai_san_sang=aiDaCauHinh();
 return ganNguonTraLoiV15(db,await ganMuaSam(db,data,a.op));
}
