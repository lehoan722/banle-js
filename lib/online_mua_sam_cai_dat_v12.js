// SmartShop V1.2: configuration, only Admin Online may publish. No customer records.
import {randomUUID} from 'node:crypto';
import {nhomV2} from './ai_search_hub/tim_v17.js';
const TABLE='online_mua_sam_cau_hinh_v12';
const fail=(s,status=400)=>Object.assign(new Error(s),{status});
const IMG=/^smartshop-v12\/[a-f0-9-]{36}\.webp$/;
const token=/^(lon|nho):[^\x00-\x1f]{1,130}$/u;
export const defaults={theme:'navy',brand:'HOÀNTUYẾT',subtitle:'SINCE 2004',sale_label:'Giảm giá',sparkle:true,sale_effect:true,thumb:false,page_size_v16:40,recent_limit_v16:200,auto_more_v16:true,background:'',zalo_cs1:'',zalo_cs2:'0392029106',facebook:'',anh:{}};
export function cleanConfig(v){
 if(!v||typeof v!=='object'||Array.isArray(v))throw fail('Cấu hình không hợp lệ');
 const t={...defaults,anh:{}};
 for(const k of ['sale_label']){if(v[k]!==undefined){if(typeof v[k]!=='string'||v[k].length>60||/[\x00-\x1f]/.test(v[k]))throw fail('Nội dung không hợp lệ');t[k]=v[k].trim()||defaults[k];}}
 if(v.theme!==undefined){if(!['navy','dark','light'].includes(v.theme))throw fail('Màu nền không hợp lệ');t.theme=v.theme;}
 for(const k of ['sparkle','sale_effect','thumb','auto_more_v16'])if(v[k]!==undefined){if(typeof v[k]!=='boolean')throw fail('Cài đặt không hợp lệ');t[k]=v[k];}
 for(const [k,allowed] of [['page_size_v16',[10,20,30,40]],['recent_limit_v16',[40,80,120,160,200]]])if(v[k]!==undefined){if(!allowed.includes(v[k]))throw fail('Giới hạn mua sắm không hợp lệ');t[k]=v[k];}
 for(const k of ['zalo_cs1','zalo_cs2'])if(v[k]!==undefined){if(typeof v[k]!=='string'||!/^([0-9]{10,11})?$/.test(v[k]))throw fail('Số Zalo không hợp lệ');t[k]=v[k];}
 if(v.facebook){let url;try{url=new URL(v.facebook);}catch{throw fail('Link Facebook không hợp lệ');}if(url.protocol!=='https:'||!['facebook.com','www.facebook.com','m.facebook.com'].includes(url.hostname)||url.username||url.password||url.port||url.href.length>300)throw fail('Chỉ dùng link Facebook HTTPS');t.facebook=url.href;}
 if(v.background){if(typeof v.background!=='string'||!IMG.test(v.background))throw fail('Ảnh nền không hợp lệ');t.background=v.background;}
 if(v.anh!==undefined){if(!v.anh||typeof v.anh!=='object'||Array.isArray(v.anh)||Object.keys(v.anh).length>500)throw fail('Danh mục ảnh không hợp lệ');for(const [k,x] of Object.entries(v.anh)){if(!token.test(k)||typeof x!=='string'||!IMG.test(x))throw fail('Ảnh nhóm không hợp lệ');t.anh[k]=x;}}
 return t;
}
let cached,cacheUntil=0,pending;
export async function docCauHinhSmart(db,force=false){
 if(!force&&cached&&Date.now()<cacheUntil)return cached;
 if(!force&&pending)return pending;
 const fetchConfig=async()=>{const {data,error}=await db.from(TABLE).select('id,noi_dung,cap_luc').order('id',{ascending:false}).limit(1).maybeSingle();if(error||!data)throw fail('Chưa tải được cấu hình SmartShop',503);const v={version:data.id,config:cleanConfig(data.noi_dung),cap_luc:data.cap_luc};cached=v;cacheUntil=Date.now()+60000;return v;};
 if(force)return fetchConfig();
 pending=fetchConfig().finally(()=>pending=null);return pending;
}
export async function caiDatSmart(db,u,a,rpc){
 if(!u?.admin)throw fail('Chỉ Admin Online được cài đặt SmartShop',403);
 const p=a.payload||{};
 if(a.op==='ss_admin_get'){
  const [v,cfg,h]=await Promise.all([docCauHinhSmart(db,true),rpc(db,'online_tkn_v2_get_config_v331',{}),db.from(TABLE).select('id,cap_luc,nguoi_sua').order('id',{ascending:false}).limit(30)]);
  if(h.error)throw fail('Chưa đọc được lịch sử',503);
  const all=new Map();for(const cs of ['cs1','cs2'])for(const g of nhomV2(cfg.config,cs)){const key=String(g.id),old=all.get(key)||{id:key,name:g.name,items:[]};for(const i of g.items)if(!old.items.some(x=>x.code===i.code))old.items.push({code:i.code,name:i.name});all.set(key,old);}
  return {...v,groups:[...all.values()],history:h.data||[]};
 }
 if(a.op==='ss_admin_image'){
  const b=p.anh;if(typeof b!=='string'||b.length>300000||!/^[A-Za-z0-9+/]+={0,2}$/.test(b))throw fail('Ảnh quá lớn hoặc không hợp lệ');
  let bytes;try{const {default:sharp}=await import('sharp');bytes=await sharp(Buffer.from(b,'base64'),{limitInputPixels:4000000,failOn:'error'}).rotate().resize({width:960,height:640,fit:'inside',withoutEnlargement:true}).webp({quality:79}).toBuffer();}catch{throw fail('Chọn ảnh JPEG, PNG hoặc WebP hợp lệ');}
  if(bytes.length>190000)throw fail('Ảnh quá lớn, chọn ảnh đơn giản hoặc nhỏ hơn');
  const key='smartshop-v12/'+randomUUID()+'.webp';
  const {error}=await db.storage.from('anhsanpham').upload(key,bytes,{contentType:'image/webp',cacheControl:'31536000',upsert:false});
  if(error)throw fail('Không lưu được ảnh vào kho ảnh, vui lòng kiểm tra Storage',503);
  return {key};
 }
 if(!['ss_admin_save','ss_admin_restore'].includes(a.op))throw fail('Lệnh cài đặt không hợp lệ');
 if(!Number.isSafeInteger(Number(p.version))||Number(p.version)<1)throw fail('Tải lại cấu hình');
 let config;
 if(a.op==='ss_admin_restore'){
  if(!Number.isSafeInteger(Number(p.restore))||Number(p.restore)<1)throw fail('Phiên bản không hợp lệ');
  const {data,error}=await db.from(TABLE).select('noi_dung').eq('id',p.restore).maybeSingle();if(error||!data)throw fail('Không tìm thấy phiên bản');config=cleanConfig(data.noi_dung);
 }else config=cleanConfig(p.config);
 const ver=await rpc(db,'online_mua_sam_luu_cau_hinh_v12',{p_uid:u.uid,p_version:Number(p.version),p_noi_dung:config});cached=null;cacheUntil=0;
 return {version:ver,config};
}
