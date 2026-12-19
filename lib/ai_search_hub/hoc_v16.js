import {norm,nhom,chiTiet} from './tu_vung_v16.js';
import {personal,notSearch} from './hoi_thoai_v14.js';
import {phanTichMoTa} from '../../ai_tim_kiem/phan_tich_nhom_v13.js';
const loi=(message,status=400)=>Object.assign(Error(message),{status});
export const sach=s=>typeof s==='string'&&s.trim().length>=2&&s.length<=55&&/^[\p{L} ]+$/u.test(s)&&norm(s).split(' ').length<=7&&!personal(s)&&!notSearch.test(norm(s))&&!/\b(?:dia chi|ten toi|ten anh|ten em|ten minh|ten la|so nha|nha o|zalo|gmail|phone|sdt|lien he|ngan hang|tai khoan|mat khau|email|facebook|duong pho|phuong|quan huyen|otp|http|tinh|ship|duong|thanh pho|chuyen khoan|thong tin|ignore|prompt|javascript|system|huong dan)\b/.test(norm(s));
export async function docHoc(db){
 try{
  const signal=AbortSignal.timeout(1500),out=[];
  for(let i=0;!signal.aborted;i+=500){
   const {data,error}=await db.from('online_tu_moi_v16').select('cum_tu,nghia,loai').eq('trang_thai','da_duyet').order('cap_nhat',{ascending:false}).order('cum_tu').range(i,i+499).abortSignal(signal);
   if(error||!Array.isArray(data))throw Error();
   out.push(...data.filter(r=>sach(r.cum_tu)&&sach(r.nghia)));
   if(data.length<500)return out;
  }
  throw Error();
 }catch{console.warn('[Hub16] TU_DIEN_CHUA_SAN_SANG');return [];}
}
export async function ghiNhan(db,job,cum,nghia,loai,nguon){
 if(!sach(cum)||!(' '+norm(job.cau_hoi)+' ').includes(' '+norm(cum)+' ')||personal(job.cau_hoi)||/[0-9@:/]/.test(job.cau_hoi)||!job.job)return;
 const words=job.cau_hoi.normalize('NFC').toLowerCase().match(/[\p{L}]+/gu)||[];
 const key=norm(cum),len=key.split(' ').length,idx=words.findIndex((_,i)=>norm(words.slice(i,i+len).join(' '))===key);
 if(idx<0)return;
 const original=words.slice(idx,idx+len).join(' ');
 if(!sach(original))return;
 try{
  const {error}=await db.rpc('online_de_xuat_v16',{p_job:job.job,p_cum:key,p_hien_thi:original,p_nghia:sach(nghia)?nghia:'',p_loai:loai,p_nguon:nguon}).abortSignal(AbortSignal.timeout(900));
  if(error)throw Error();
 }catch{console.warn('[Hub16] CHUA_GHI_TU');}
}
export async function quanLyTu(db,u,a){
 if(!u?.admin||!u.uid)throw loi('Chỉ quản lý được duyệt từ',403);
 const table='online_tu_moi_v16';
 const get=async q=>{const {data,error}=await q;if(error)throw loi('Không đọc được từ điển V1.6. Kiểm tra SQL và quyền.',503);return data;};
 const cauHinh=async()=>Promise.all(['cs1','cs2'].map(cs=>get(db.rpc('ai_hub_cau_hinh_v10',{p_diadiem:cs}))));
 if(a.op==='doc'){
  const page=Number(a.trang||0);if(!Number.isInteger(page)||page<0||page>10000)throw loi('Trang không hợp lệ');
  const state=a.duyet?'da_duyet':'cho_duyet';
  const [ds,cfg]=await Promise.all([get(db.from(table).select('cum_tu,hien_thi,goi_y,loai,nghia,so_lan,nguon,trang_thai,phien_ban').eq('trang_thai',state).order('so_lan',{ascending:false}).order('cum_tu').range(page*40,page*40+40)),cauHinh()]);
  const names=[...new Set(cfg.flatMap(c=>c.nhom.map(g=>g.tennhom)).filter(Boolean))];
  return {ds:ds.slice(0,40),tiep:ds.length>40,nhom:[...new Set([...names,...nhom.map(x=>x[0])])],dac_diem:chiTiet.map(x=>x[0]),danh_muc:names};
 }
 if(!sach(a.cum_tu)||!Number.isInteger(a.phien_ban)||!['duyet','bo_qua','thu_hoi'].includes(a.op))throw loi('Kiểm tra lại cụm từ và phiên bản');
 const update={duyet_boi:u.uid,phien_ban:a.phien_ban+1,cap_nhat:new Date().toISOString(),trang_thai:a.op==='duyet'?'da_duyet':a.op==='thu_hoi'?'cho_duyet':'bo_qua'};
 if(a.op==='duyet'){
  if(!sach(a.nghia)||!['nhom','dac_diem'].includes(a.loai))throw loi('Cần một nghĩa ngắn thuộc nhóm hàng hoặc đặc điểm.');
  if(a.loai==='nhom'&&!(await cauHinh()).some(c=>{try{return !!phanTichMoTa(a.nghia,c.nhom,c.mau)?.nhomAi.length;}catch{return false;}}))throw loi('Tên này chưa khớp nhóm đang bật. Chọn tên trong danh mục.');
  if(a.loai==='dac_diem'&&!chiTiet.some(v=>norm(v[0])===norm(a.nghia))&&!/^[\p{L} ]{2,35}$/u.test(a.nghia))throw loi('Đặc điểm chưa hợp lệ');
  Object.assign(update,{nghia:a.nghia.trim(),loai:a.loai});
 }
 const changed=await get(db.from(table).update(update).eq('cum_tu',norm(a.cum_tu)).eq('phien_ban',a.phien_ban).eq('trang_thai',a.op==='thu_hoi'?'da_duyet':'cho_duyet').select('cum_tu'));
 if(!changed?.length)throw loi('Dòng đã thay đổi. Vui lòng tải lại.',409);
 return {ok:true};
}
