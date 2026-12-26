import crypto from 'node:crypto';
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const phone=/^0[0-9]{9}$/,uid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,hex=/^[0-9a-f]{64}$/;
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
async function rpc(db,name,args){const {data,error}=await db.rpc(name,args);if(error){console.error('smartshop_v14b',error.code);throw fail('Chưa kết nối được không gian mua sắm. Kiểm tra cập nhật SQL hoặc thử lại.',503);}return data;}
export async function moKhongGian(db,u,a){
 const makh=String(a.makh||'').trim(),cs=u.admin===true&&['cs1','cs2'].includes(a.cs)?a.cs:u.cs||a.cs,kenh=a.kenh||'khac';
 if(!phone.test(makh)||!uid.test(u.uid||'')||!['cs1','cs2'].includes(cs)||!['zalo','facebook','khac'].includes(kenh))throw fail('Kiểm tra số điện thoại, nhân viên và cơ sở.');
 const moi=crypto.randomBytes(32).toString('hex');
 const d=await rpc(db,'online_khong_gian_mo_v15c',{p_uid:u.uid,p_makh:makh,p_cs:cs,p_kenh:kenh,p_gio:uid.test(a.gio||'')?a.gio:null,p_moi_bam:hash(moi),p_mo_lai:a.mo_lai===true,p_admin:u.admin===true,p_chuyen:a.chuyen_thiet_bi===true});
 if(d?.status==='revoked')return {status:'revoked'};
 if(d?.status!=='ok')throw fail(({customer:'Khách chưa có trong danh mục hoặc đã ngừng hoạt động.',owner:'Không gian đang do nhân viên khác quản lý. Nhờ nhân viên đó gửi link hoặc quản lý xử lý.',permission:'Chỉ quản lý được xác nhận chuyển thiết bị.',rate:'Đã cấp nhiều lời mời. Chờ một phút.',archive:'Không gian đã lưu trữ. Nhờ quản lý kiểm tra.',mismatch:'Không gian đã đổi khách. Nhờ quản lý kiểm tra.'})[d?.status]||'Chưa mở được không gian.',409);
 return {...d,moi:d.moi===true?moi:null,can_transfer:u.admin===true};
}
export async function khongGianKhach(req,db,a){
 try{if(new URL(req.headers.origin).host!==String(req.headers.host).toLowerCase()||!req.headers.origin.startsWith('https://'))throw Error();}catch{throw fail('Nguồn yêu cầu không hợp lệ.',403);}
 if(!uid.test(a.link||'')||!['claim','empty'].includes(a.op))throw fail('Link không hợp lệ.');
 const {quyen}=await import('./online_khong_gian_v15c.js');const q=await quyen(req,db,a.link);if(q?.status!=='legacy')throw fail('Tải lại trang để nhận không gian mua sắm.',403);
 if(a.op==='claim'&&(!hex.test(a.moi||'')||!hex.test(a.thiet_bi||'')))throw fail('Link nhận thẻ không hợp lệ.');
 if(a.op==='claim'){
  const d=await rpc(db,'online_khong_gian_nhan_moi_v142b',{p_link:a.link,p_moi_bam:hash(a.moi),p_thiet_bi_bam:hash(a.thiet_bi)});
  if(d)return d;
 }
 return await rpc(db,'online_khong_gian_khach_v14b',{p_link:a.link,p_op:a.op,p_moi_bam:a.op==='claim'?hash(a.moi):null,p_thiet_bi_bam:a.op==='claim'?hash(a.thiet_bi):null});
}
