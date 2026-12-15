// V3.4B: only imported for explicitly authorized Online admin actions.
import {randomBytes} from 'node:crypto';
const fail=(s,status=400)=>Object.assign(new Error(s),{status});
export async function xuLyNganHang(client,u,action,a={}){
 if(u?.admin!==true||!u.uid)throw fail('Chỉ quản lý được sử dụng ngân hàng tri thức.',403);
 if(!a||typeof a!=='object'||Array.isArray(a))throw fail('Dữ liệu không hợp lệ.');
 const rpc=async(name,args)=>{
  const {data,error}=await client.rpc(name,args);
  if(error){const m=String(error.message||'');if(error.code==='42501'||m.includes('KHONG_CO_QUYEN'))throw fail('Không có quyền quản trị tri thức.',403);
   if(m.includes('PHIEN_BAN_DA_DOI'))throw fail('Bản ghi đã thay đổi. Tải lại trước khi sửa.',409);
   if(m.includes('NHOM_V2_KHONG_HOP_LE'))throw fail('Mã nhóm không còn hoạt động trong V2. Kiểm tra lại.',400);
   if(m.includes('CAN_XAC_NHAN_TRI_THUC'))throw fail('Cần xác nhận nội dung và căn cứ chính sách trước khi duyệt.',400);
   console.error('[AI V34B]',name,error.code||'DB_ERROR');throw fail('Không xử lý được ngân hàng tri thức. Kiểm tra dữ liệu hoặc SQL V3.4B.',500);}
  return data;
 };
 if(action==='ai_ngan_hang_doc_v34b'){
  const tu=Number(a.tu??0);if(!Number.isSafeInteger(tu)||tu<0||tu>100000)throw fail('Vị trí trang không hợp lệ.');
  return rpc('ai_quan_ly_ngan_hang_v34b',{p_nguoi:u.uid,p_tu:tu,p_so:100});
 }
 if(action!=='ai_ngan_hang_luu_v34b')throw fail('Thao tác không hợp lệ.');
 const hanh=String(a.hanh_dong||''),v=Number(a.phien_ban),ma=v===0&&hanh==='luu'?'TU_'+randomBytes(8).toString('hex').toUpperCase():String(a.ma_cau||'');
 if(!['luu','duyet','ngung'].includes(hanh)||!Number.isSafeInteger(v)||v<0||!(/^(HT[0-9]{4}|TU_[0-9A-F]{16})$/).test(ma))throw fail('Tham số không hợp lệ.');
 if(hanh==='duyet'&&a.xac_nhan!==true)throw fail('Cần xác nhận đã kiểm tra tri thức.');
 let d={};
 if(hanh==='luu'){
  const n=a.noi_dung;if(!n||typeof n!=='object'||Array.isArray(n))throw fail('Thiếu nội dung.');
  const txt=(k,max,min=0)=>{const z=typeof n[k]==='string'?n[k].trim():'';if(z.length<min||z.length>max)throw fail('Kiểm tra trường '+k);return z;};
  const arr=(k,max)=>{if(!Array.isArray(n[k])||n[k].length>max||n[k].some(x=>typeof x!=='string'||!x.trim()||x.length>500))throw fail('Kiểm tra danh sách '+k);return [...new Set(n[k].map(x=>x.trim()))];};
  d={nhom_nghiep_vu:txt('nhom_nghiep_vu',40,2),cau_hoi:txt('cau_hoi',500,3),cau_tra_loi:txt('cau_tra_loi',2000,3),nghiep_vu:txt('nghiep_vu',80,2),ghi_chu:txt('ghi_chu',2000),bien_the:arr('bien_the',20),nhom_hang:arr('nhom_hang',28).map(x=>x.toUpperCase()),du_lieu_can:arr('du_lieu_can',30),kiem_tra:arr('kiem_tra',30),can_xac_nhan_chinh_sach:n.can_xac_nhan_chinh_sach!==false,can_gemini:n.can_gemini!==false};
  if(JSON.stringify(d).length>24000)throw fail('Nội dung quá dài.');
 }
 const canCu=String(a.can_cu||'').trim();if(canCu.length>1000)throw fail('Căn cứ quá dài.');
 return rpc('ai_luu_cau_hoi_v34b',{p_nguoi:u.uid,p_ma_cau:ma,p_phien_ban:v,p_hanh_dong:hanh,p_noi_dung:d,p_can_cu:canCu});
}
