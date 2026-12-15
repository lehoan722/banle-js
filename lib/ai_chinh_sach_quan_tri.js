import {randomBytes} from 'node:crypto';
import {PHAM_VI_CHINH_SACH,CHU_DE_RE,docChinhSachCuaHang,chuanHoaChuDe} from './ai_chinh_sach.js';
const fail=(s,status=400)=>Object.assign(new Error(s),{status});
// Time entered in Vietnam, independent of the browser's timezone.
export function gioVietNamISO(v){
 if(v===null||v==='')return null;
 if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v))throw fail('Thời gian không hợp lệ (giờ Việt Nam).');
 const d=new Date(v+':00+07:00');
 if(!Number.isFinite(d.valueOf())||new Date(d.valueOf()+7*3600000).toISOString().slice(0,16)!==v||v.slice(0,4)<'2000'||v.slice(0,4)>'2100')throw fail('Ngày giờ không hợp lệ.');
 return d.toISOString();
}
export async function xuLyChinhSach(client,u,action,a={}){
 if(u?.admin!==true||!u.uid)throw fail('Chỉ quản lý được sử dụng Cài đặt chính sách.',403);
 if(!a||typeof a!=='object'||Array.isArray(a))throw fail('Dữ liệu không hợp lệ.');
 const rpc=async(name,args)=>{const {data,error}=await client.rpc(name,args);if(!error)return data;const m=String(error.message||'');if(error.code==='42501'||m.includes('KHONG_CO_QUYEN'))throw fail('Không có quyền quản lý.',403);if(m.includes('PHIEN_BAN_DA_DOI'))throw fail('Nội dung đã được thay đổi. Hãy tải lại.',409);if(m.includes('CHINH_SACH_TRUNG_HIEU_LUC'))throw fail('Có chính sách cùng chủ đề, phạm vi và thời gian hiệu lực. Sửa bản cũ hoặc ngừng bản cũ trước.',409);if(m.includes('DA_HET_HAN'))throw fail('Thời hạn kết thúc đã qua.');if(m.includes('KHUYEN_MAI_CAN_THOI_HAN'))throw fail('Khuyến mại cần ngày bắt đầu và kết thúc.');if(error.code==='23514'||error.code==='23502'||error.code==='22007'||error.code==='22008')throw fail('Dữ liệu không đáp ứng điều kiện lưu. Kiểm tra tiêu đề, chủ đề, nội dung và thời hạn. (Mã '+error.code+')');console.error('[AI CHINH SACH]',name,error.code||'DB_ERROR');throw fail('Không xử lý được chính sách. Kiểm tra SQL V3.4B.1. (Mã '+String(error.code||'DB_ERROR').replace(/[^A-Z0-9_]/gi,'').slice(0,30)+')',500);};
 if(action==='ai_chinh_sach_quan_ly_v34b1'){
  const tu=a.tu??0;if(!Number.isSafeInteger(tu)||tu<0||tu>100000)throw fail('Trang không hợp lệ.');return rpc('ai_quan_ly_chinh_sach_v34b1',{p_nguoi:u.uid,p_tu:tu});
 }
 if(action==='ai_chinh_sach_thu_v34b1'){
  const pham_vi=a.pham_vi??'tat_ca';if(!PHAM_VI_CHINH_SACH.has(pham_vi))throw fail('Phạm vi không hợp lệ.');
  try{return await docChinhSachCuaHang(client,{pham_vi});}catch{throw fail('Chưa đọc được chính sách hiện hành.',503);}
 }
 if(action!=='ai_chinh_sach_luu_v34b1')throw fail('Thao tác không hợp lệ.');
 const hanh=a.hanh_dong,v=a.phien_ban;
 if(!['luu_nhap','cong_bo','ngung'].includes(hanh)||!Number.isSafeInteger(v)||v<0)throw fail('Thao tác/phiên bản không hợp lệ.');
 const ma=v===0&&hanh!=='ngung'?'TU_'+randomBytes(8).toString('hex').toUpperCase():a.ma;
 if(typeof ma!=='string'||!(/^(CS_[A-Z0-9_]{2,50}|TU_[0-9A-F]{16})$/).test(ma))throw fail('Mã không hợp lệ.');
 if(hanh!=='luu_nhap'&&a.xac_nhan!==true)throw fail('Cần xác nhận công bố hoặc ngừng sử dụng.');
 let d={};if(hanh!=='ngung'){
  const n=a.noi_dung;if(!n||typeof n!=='object'||Array.isArray(n))throw fail('Thiếu nội dung.');
  const txt=(k,min,max)=>{const s=typeof n[k]==='string'?n[k].trim():'';if(s.length<min||s.length>max)throw fail('Kiểm tra trường '+k);return s;};
  d={loai:txt('loai',1,20),chu_de:chuanHoaChuDe(n.chu_de|| (n.loai==='khuyen_mai'?'khuyen_mai':n.tieu_de)),tieu_de:txt('tieu_de',3,200),noi_dung:txt('noi_dung',3,3000),dieu_kien:txt('dieu_kien',0,3000),pham_vi:txt('pham_vi',1,10),tu_luc:gioVietNamISO(n.tu_luc??null),den_luc:gioVietNamISO(n.den_luc??null)};
  if(!CHU_DE_RE.test(d.chu_de))throw fail('Chủ đề cần ít nhất 2 ký tự và bắt đầu bằng chữ. Ví dụ: doi_hang.');
  if(!['chinh_sach','khuyen_mai'].includes(d.loai)||!PHAM_VI_CHINH_SACH.has(d.pham_vi))throw fail('Loại hoặc phạm vi không hợp lệ.');
  if(d.tu_luc&&d.den_luc&&d.tu_luc>=d.den_luc)throw fail('Ngày kết thúc phải sau ngày bắt đầu.');
  if(hanh==='cong_bo'&&d.loai==='khuyen_mai'&&(!d.tu_luc||!d.den_luc))throw fail('Khuyến mại cần đủ thời gian bắt đầu và kết thúc.');
 }
 return rpc('ai_luu_chinh_sach_v34b1',{p_nguoi:u.uid,p_ma:ma,p_phien_ban:v,p_hanh_dong:hanh,p_noi_dung:d});
}
