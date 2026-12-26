import {moKhongGian} from './online_khong_gian_v14b.js';
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const phone=/^0[0-9]{9}$/,uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const table='online_tb_diem_v141b',settings='online_tb_diem_cau_hinh_v141b';
const fields='id,cs,tien_hang,diem_hien_co,diem_dung,tien_giam,het_luc,trang_thai';
async function read(q){const {data,error}=await q;if(error)throw fail('Chưa kết nối được trung tâm khách hàng. Kiểm tra SQL hoặc thử lại.',503);return data;}
export async function cauHinh(db){const c=await read(db.from(settings).select('bat,nguong,bat_thu_cong').eq('id',1).single());return c;}
export async function cauHinhAdmin(db,u,a){
 if(!u.admin)throw fail('Chỉ Admin được cài đặt.',403);
 if(a.op==='doc')return cauHinh(db);
 if(a.op!=='luu'||typeof a.bat!=='boolean'||!Number.isSafeInteger(a.nguong)||a.nguong<1000||a.nguong>10000000)throw fail('Ngưỡng từ 1.000 đến 10.000.000 đồng.');
 return read(db.from(settings).update({bat:a.bat,nguong:a.nguong,...(typeof a.bat_thu_cong==='boolean'?{bat_thu_cong:a.bat_thu_cong}:{})}).eq('id',1).select('bat,nguong,bat_thu_cong').single());
}
export async function posTrungTam(db,u,a){
 if(!['cs1','cs2'].includes(a.cs)||(!u.admin&&u.cs!==a.cs))throw fail('Sai cơ sở.',403);
 const staff=a.op==='mo';const path=(staff?'bannv':'banlemt')+a.cs+'.html';
 if(!u.admin){let ok=false;for(const p of [path,'/'+path])if(await read(db.rpc('has_access_path',{p_manv:String(u.manv).toUpperCase(),p_path:p}))===true){ok=true;break;}if(!ok)throw fail('Không có quyền trang bán hàng này.',403);}
 if(a.op==='cau_hinh')return cauHinh(db);
 if(!phone.test(a.makh||''))throw fail('Chọn khách có số điện thoại 10 chữ số.');
 if(staff||a.op==='mo_banle')return moKhongGian(db,u,{makh:a.makh,cs:a.cs,kenh:'zalo',chuyen_thiet_bi:a.chuyen_thiet_bi===true});
 if(a.op==='trang_thai'||a.op==='huy'){
  if(!uuid.test(a.id||''))throw fail('Yêu cầu không hợp lệ.');
  const q=db.from(table);
  if(a.op==='huy')return read(q.update({trang_thai:'huy'}).eq('id',a.id).eq('uid_nv',u.uid).eq('makh',a.makh).eq('cs',a.cs).eq('trang_thai','cho').select(fields).maybeSingle());
  return read(q.select(fields).eq('id',a.id).eq('uid_nv',u.uid).eq('makh',a.makh).eq('cs',a.cs).maybeSingle());
 }
 if(!['gui','gui_v142b'].includes(a.op))throw fail('Thao tác không hợp lệ.');
 if(!Number.isSafeInteger(a.diem)||a.diem<=0||!Number.isSafeInteger(a.tien_hang)||a.tien_hang<=0||a.tien_hang>1000000000||a.diem*1000>a.tien_hang)throw fail('Kiểm tra tiền hàng và số điểm sử dụng.');
 const v2=a.op==='gui_v142b';
 if(v2&&(!uuid.test(a.phien||'')||typeof a.thu_cong!=='boolean'||typeof a.sohd!=='string'||!a.sohd||a.sohd.length>100))throw fail('Thông tin phiên bán hàng không hợp lệ.');
 const d=await read(db.rpc(v2?'online_tb_diem_tao_v142b':'online_tb_diem_tao_v141b',{p_uid:u.uid,p_makh:a.makh,p_cs:a.cs,p_diem:a.diem,p_tien:a.tien_hang,...(v2?{p_thu_cong:a.thu_cong,p_phien:a.phien,p_sohd:a.sohd}:{})}));
 if(d?.status!=='ok')throw fail(({disabled:'Chưa bật thông báo hoặc chưa đạt ngưỡng.',manual_off:'Shop đang tạm dừng gửi thủ công.',auto_off:'Đã tắt gửi tự động.',below:'Chưa đạt ngưỡng tự động '+Number(d.nguong||0).toLocaleString('vi-VN')+' đ. Vẫn có thể bấm gửi thủ công.',config:'Chưa có cấu hình thông báo.',customer:'Khách không hợp lệ hoặc không đủ điểm.',busy:'Khách đang có yêu cầu xác nhận khác. Chờ hết hạn hoặc xử lý yêu cầu cũ.',space:'Khách chưa có không gian hoặc thẻ hoạt động. Hãy tạo/mở không gian cho khách.',rate:'Vui lòng đợi trước khi gửi lại.'})[d?.status]||'Chưa tạo được yêu cầu.',409);
 return d.request;
}
export async function thongBaoKhach(db,d,k,a){
 // Called only after V13 cookie, active device, customer check, and room proof.
 if(a.op==='tt_v141b'||a.op==='tt_v142b'){
  const now=new Date().toISOString();
  const [p,h]=await Promise.all([read(db.from(table).select(fields).eq('makh',d.makh).eq('trang_thai','cho').gt('het_luc',now).order('tao_luc',{ascending:false}).limit(1)),
   (a.op==='tt_v141b'||a.hoa_don===true)?read(db.from('hoadon_banle').select('sohd,diadiem,created_at,thanhtoan,diem_tru,diem_cong,tien_doi_diem,diem_sau_hoa_don').eq('makh',d.makh).in('loaihd',['bancs1','bancs2']).gt('thanhtoan',0).gte('created_at',new Date(Date.now()-7*86400000).toISOString()).order('created_at',{ascending:false}).order('sohd',{ascending:false}).limit(1)):Promise.resolve(null)]);
  return {yeu_cau:p?.[0]||null,...(h!==null?{hoa_don:h?.[0]||null}:{}),diem_hientai:k.diem_hientai};
 }
 if(['tt_phan_hoi_v141b','tt_phan_hoi_v142b'].includes(a.op)&&uuid.test(a.id||'')&&typeof a.dong_y==='boolean'){
  const r=await read(db.from(table).update({trang_thai:a.dong_y?'dong_y':'tu_choi',phan_hoi_luc:new Date().toISOString()}).eq('id',a.id).eq('makh',d.makh).eq('trang_thai','cho').gt('het_luc',new Date().toISOString()).select('id,trang_thai').maybeSingle());
  if(!r)throw fail('Yêu cầu đã hết hạn hoặc đã xử lý.',409);return r;
 }
 throw fail('Thao tác không hợp lệ.');
}

export async function hoSoAdmin(db,u,a){
 if(!u.admin)throw fail('Chỉ Admin được xem lịch sử POS tại đây.',403);
 if(!phone.test(a.makh||''))throw fail('Mã khách không hợp lệ.');
 const k=await read(db.from('dmkhachhang').select('makh,tenkh,diem_hientai,hang_khach,active,la_ncc').eq('makh',a.makh).maybeSingle());
 if(!k||k.active===false||k.la_ncc===true)throw fail('Khách không hợp lệ.',404);
 const cols='sohd,diadiem,created_at,thanhtoan,diem_tru,diem_cong,tien_doi_diem,diem_sau_hoa_don';
 if(a.sohd){if(typeof a.sohd!=='string'||a.sohd.length>100)throw fail('Mã hóa đơn không hợp lệ.');
 const h=await read(db.from('hoadon_banle').select(cols).eq('makh',a.makh).eq('sohd',a.sohd).in('loaihd',['bancs1','bancs2']).gt('thanhtoan',0).maybeSingle());
 if(!h)throw fail('Không tìm thấy hóa đơn của khách.',404);
 return {hoa_don:h,chi_tiet:await read(db.from('ct_hoadon_banle').select('masp,size,soluong,thanhtien').eq('sohd',h.sohd).order('id').limit(200))};}
 const page=Number.isInteger(a.page)?Math.max(0,Math.min(99,a.page)):0;
 return {khach:{makh:k.makh,tenkh:k.tenkh,diem_hientai:k.diem_hientai,hang_khach:k.hang_khach},hoa_don:await read(db.from('hoadon_banle').select(cols).eq('makh',a.makh).in('loaihd',['bancs1','bancs2']).gt('thanhtoan',0).order('created_at',{ascending:false}).order('sohd',{ascending:false}).range(page*20,page*20+19)),page};
}
