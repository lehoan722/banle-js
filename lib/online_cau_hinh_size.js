// Shared server-side Online size rules. No data from the browser is authoritative.
const TABLE='online_cau_hinh_v32';
export function kiemTraCauHinh(c){
 if(!c||typeof c!=='object'||Array.isArray(c))throw new Error('Cấu hình không hợp lệ');
 const out={};
 for(const key of ['chieu_cao','can_nang']){
  const rows=c[key];if(!Array.isArray(rows)||rows.length<1||rows.length>40)throw new Error('Mỗi bảng cần 1–40 dòng');
  let prev=null;
  out[key]=rows.map((r,i)=>{
   if(!r||typeof r!=='object')throw new Error('Dòng cấu hình không hợp lệ');
   const {den,bao_gom_den,tu_size,den_size}=r;
   if(typeof bao_gom_den!=='boolean'||!Number.isInteger(tu_size)||!Number.isInteger(den_size)||tu_size<38||den_size>48||tu_size>den_size)throw new Error('Size phải từ 38 đến 48, theo thứ tự tăng');
   if(i===rows.length-1){if(den!==null||bao_gom_den)throw new Error('Dòng cuối phải không có giới hạn trên');}
   else if(typeof den!=='number'||!Number.isFinite(den)||den<=(key==='chieu_cao'?50:10)||den>=(key==='chieu_cao'?250:300)||(prev!==null&&den<=prev))throw new Error('Mốc phải tăng dần và nằm trong phạm vi số đo hợp lệ');
   prev=den;return {den,bao_gom_den,tu_size,den_size};
  });
 }
 return out;
}
export function duSoDo(h){return typeof h?.chieu_cao==='number'&&typeof h?.can_nang==='number'&&Number.isFinite(h.chieu_cao)&&Number.isFinite(h.can_nang)&&h.chieu_cao>=50&&h.chieu_cao<=250&&h.can_nang>=10&&h.can_nang<=300;}
export function goiYSize(c,h){if(!duSoDo(h))return [];const pick=(key,v)=>c[key].find(r=>r.den===null||v<r.den||(r.bao_gom_den&&v===r.den));const a=pick('chieu_cao',h.chieu_cao),b=pick('can_nang',h.can_nang);const r=a.tu_size>b.tu_size?a:b.tu_size>a.tu_size?b:a.den_size>=b.den_size?a:b;return Array.from({length:r.den_size-r.tu_size+1},(_,i)=>String(r.tu_size+i));}
export async function docCauHinhSize(db,signal){let q=db.from(TABLE).select('noi_dung,phien_ban').eq('khoa','tu_van_size');if(signal)q=q.abortSignal(signal);const {data,error}=await q.single();if(error||!data)throw Object.assign(new Error('Chưa tải được cấu hình size'),{status:503});return {noi_dung:kiemTraCauHinh(data.noi_dung),phien_ban:data.phien_ban};}
export async function luuCauHinhSize(db,u,args){if(!u.admin)throw Object.assign(new Error('Chỉ quản lý được sửa cài đặt'),{status:403});let noi_dung;try{noi_dung=kiemTraCauHinh(args?.noi_dung);}catch(e){e.status=400;throw e;}if(!Number.isSafeInteger(args?.phien_ban)||args.phien_ban<1)throw new Error('Phiên bản cấu hình không hợp lệ');const {data,error}=await db.from(TABLE).update({noi_dung,phien_ban:args.phien_ban+1,cap_nhat_luc:new Date().toISOString()}).eq('khoa','tu_van_size').eq('phien_ban',args.phien_ban).select('noi_dung,phien_ban').maybeSingle();if(error)throw Object.assign(new Error('Không lưu được cấu hình'),{status:503});if(!data)throw Object.assign(new Error('Cấu hình đã được người khác cập nhật. Hãy tải lại.'),{status:409});return data;}
