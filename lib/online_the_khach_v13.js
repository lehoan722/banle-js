import crypto from 'node:crypto';
const COOKIE='__Host-ht_the_khach_v13';
const DEV='online_the_khach_thiet_bi_v13';
const SHA=s=>crypto.createHash('sha256').update(s).digest('hex');
const random=n=>crypto.randomBytes(n).toString('hex');
const hex64=/^[a-f0-9]{64}$/;
const uid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const phone=/^[0-9]{10}$/;
const fail=(s,n=400)=>Object.assign(new Error(s),{status:n});
const customerFields='makh,tenkh,diem_hientai,hang_khach,active,la_ncc';
const hdFields='sohd,diadiem,created_at,thanhtoan,diem_tru,diem_cong';
async function read(q){const {data,error}=await q;if(error)throw fail('Chưa đọc được dữ liệu thẻ. Nhờ shop kiểm tra.',503);return data;}
const rpc=(db,f,a)=>read(db.rpc(f,a));
function cookie(req){const t=String(req.headers.cookie||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith(COOKIE+'='));if(t.length!==1)return null;const v=t[0].slice(COOKIE.length+1);return hex64.test(v)?SHA(v):null;}
function setCookie(res,v,age){res.setHeader('Set-Cookie',COOKIE+'='+v+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+age);}
async function config(db){const conf=await read(db.from('online_the_khach_cau_hinh_v13').select('bat').eq('id',1).maybeSingle());if(!conf?.bat)throw fail('Shop đang tạm dừng thẻ điện tử.',503);}
async function device(db,b){if(!b)return null;return read(db.from(DEV).select('ma_bam,makh,trang_thai,het_luc,gio_id,gio_bam').eq('ma_bam',b).gt('het_luc',new Date().toISOString()).maybeSingle());}
async function customer(db,d){if(!d||d.trang_thai!=='hoat_dong')throw fail('Cần xác thực chủ thẻ.',401);const k=await read(db.from('dmkhachhang').select(customerFields).eq('makh',d.makh).maybeSingle());if(!k||k.active===false||k.la_ncc===true)throw fail('Thẻ không còn hiệu lực. Liên hệ shop.',403);return k;}
function proof(a){return {p_gio:uid.test(a?.gio||'')?a.gio:null,p_gio_bam:hex64.test(a?.secret||'')?SHA(a.secret):null};}
async function link(db,d){if(!d.gio_id||!d.gio_bam)return null;const g=await read(db.from('online_gio_anh').select('id,share_token').eq('id',d.gio_id).eq('makh',d.makh).eq('trang_thai','chia_se').gt('share_expires_at',new Date().toISOString()).maybeSingle());if(!g||!uid.test(g.share_token||''))return null;const ok=await rpc(db,'online_the_khach_gio_v13',{p_makh:d.makh,p_gio:g.share_token,p_bam:d.gio_bam});return ok===g.id?g.share_token:null;}
async function canonicalLink(db,d){
 const s=await read(db.from('online_khong_gian_v14b').select('gio_id').eq('makh',d.makh).maybeSingle());
 if(!s)return null;
 const g=await read(db.from('online_gio_anh').select('id,share_token').eq('id',s.gio_id).eq('makh',d.makh).eq('trang_thai','chia_se').gt('share_expires_at',new Date().toISOString()).maybeSingle());
 if(!g||!uid.test(g.share_token||''))return null;
 const archived=await read(db.from('online_gio_luu_tru_v32b').select('gio_id').eq('gio_id',s.gio_id).maybeSingle());
 return archived?null:g.share_token;
}
function masked(m){return m.slice(0,3)+' *** *'+m.slice(-3);}
function sameOrigin(req){try{return new URL(req.headers.origin).host===String(req.headers.host).toLowerCase()&&req.headers.origin.startsWith('https://');}catch{return false;}}
export async function theKhach(req,res,db,a){
 if(!sameOrigin(req))throw fail('Nguồn yêu cầu không hợp lệ.',403);
 await config(db);
 const b=cookie(req),d=await device(db,b),op=a?.op;
 if(op==='logout'){
  if(b)await read(db.from(DEV).update({trang_thai:'thu_hoi',thu_hoi_luc:new Date().toISOString(),ma_kich_hoat_bam:null,gio_id:null,gio_bam:null}).eq('ma_bam',b));
  setCookie(res,'',0);return {ok:true};
 }
 if(op==='dang_ky'){
  if(d?.trang_thai==='hoat_dong')throw fail('Thiết bị đã có thẻ. Đăng xuất trước nếu muốn đổi khách.');
  const makh=String(a.makh||'').trim();if(!phone.test(makh))throw fail('Nhập số điện thoại 10 chữ số.');
  const {chanDangKyCu}=await import('./online_khong_gian_v15c.js');await chanDangKyCu(db,makh);
  // Rate limit by address using a keyed digest; do not store the clear IP.
  const ip=String(req.headers['x-vercel-forwarded-for']||req.socket?.remoteAddress||'unknown').split(',')[0].trim().slice(0,100);
  const key=process.env.ONLINE_CRM_SESSION_SECRET;if(!key||key.length<32)throw fail('Shop chưa cấu hình xác thực.',503);
  const ipHash=crypto.createHmac('sha256',key).update('the_khach_v13:'+ip).digest('hex'),t=random(32),code=random(6).toUpperCase(),p=proof(a);
  const ok=await rpc(db,'online_the_khach_dang_ky_v13',{p_bam:SHA(t),p_code:SHA(code),p_makh:makh,p_ip:ipHash,p_gio:p.p_gio,p_gio_bam:p.p_gio_bam});
  if(!ok)throw fail('Chưa thể tạo yêu cầu. Thử lại sau 10 phút hoặc liên hệ shop.',429);
  if(d?.trang_thai==='cho_duyet')await read(db.from(DEV).update({trang_thai:'thu_hoi',thu_hoi_luc:new Date().toISOString(),ma_kich_hoat_bam:null,gio_id:null,gio_bam:null}).eq('ma_bam',b).eq('trang_thai','cho_duyet'));
  setCookie(res,t,90*86400);return {code,het_luc:new Date(Date.now()+600000).toISOString()};
 }
 if(op==='trang_thai'&&(!d||d.trang_thai!=='hoat_dong'))return {trang_thai:d?.trang_thai==='cho_duyet'?'cho_duyet':'chua_xac_thuc',het_luc:d?.trang_thai==='cho_duyet'?d.het_luc:null};
 const k=await customer(db,d);
 if(op==='tt_v142b'||op==='tt_phan_hoi_v142b'){
  // Cookie V13 hoat dong la bang chung xac thuc chu the. QR tinh khong phai bang chung.
  // Neu dang o Home, link phai thuoc dung KH. Khong phu thuoc room chat da khoi tao.
  if(a.nhan_dien!=null&&(!phone.test(a.nhan_dien)||a.nhan_dien!==d.makh))throw fail('Thẻ trên thiết bị không khớp tài khoản đã xác thực.',403);
  if(a.gio!=null){
   if(!uid.test(a.gio))throw fail('Link không hợp lệ.',403);
   const g=await read(db.from('online_gio_anh').select('id').eq('share_token',a.gio).eq('makh',d.makh).eq('trang_thai','chia_se').gt('share_expires_at',new Date().toISOString()).maybeSingle());
   if(!g)throw fail('Không gian không khớp thẻ đã xác thực.',403);
  }else if(!phone.test(a.nhan_dien||'')&&a.rieng_tu!==true)throw fail('Cần mở thẻ đã xác thực.',403);
  const {thongBaoKhach}=await import('./online_trung_tam_v141b.js');
  const r=await thongBaoKhach(db,d,k,a);
  if(op==='tt_v142b'&&a.hoa_don===true){
   r.gio_chinh=await canonicalLink(db,d);
  }
  return r;
 }
 if(op==='tt_v141b'||op==='tt_phan_hoi_v141b'){
  const p=proof(a);
  if(!p.p_gio||!p.p_gio_bam||!await rpc(db,'online_the_khach_gio_v13',{p_makh:d.makh,p_gio:p.p_gio,p_bam:p.p_gio_bam}))throw fail('Không gian chưa khớp với thiết bị đã xác thực.',403);
  const {thongBaoKhach}=await import('./online_trung_tam_v141b.js');
  return thongBaoKhach(db,d,k,a);
 }
 if(op==='trang_thai'&&phone.test(a.nhan_dien||'')&&a.nhan_dien!==d.makh)return {trang_thai:'khac_the'};
 if(op==='trang_thai')return {trang_thai:'hoat_dong',khach:{tenkh:k.tenkh,makh:masked(k.makh),diem_hientai:k.diem_hientai,hang_khach:k.hang_khach},het_luc:d.het_luc,gio:await canonicalLink(db,d)||await link(db,d)};
 if(op==='gan_gio'){
  const p=proof(a);if(!p.p_gio||!p.p_gio_bam)throw fail('Mở thẻ từ giỏ đang sử dụng trên thiết bị này.');
  const gid=await rpc(db,'online_the_khach_gio_v13',{p_makh:d.makh,p_gio:p.p_gio,p_bam:p.p_gio_bam});if(!gid)throw fail('Giỏ chưa gắn đúng mã khách, đã hết hạn, hoặc chưa được xác nhận trên thiết bị.',403);
  const updated=await read(db.from(DEV).update({gio_id:gid,gio_bam:p.p_gio_bam}).eq('ma_bam',b).eq('trang_thai','hoat_dong').gt('het_luc',new Date().toISOString()).select('ma_bam'));
  if(!updated?.length)throw fail('Thẻ đã hết hiệu lực.',403);return {ok:true};
 }
 if(op==='qr'){
  const qr=random(16).toUpperCase(),ex=await rpc(db,'online_the_khach_qr_tao_v13',{p_bam:b,p_qr:SHA(qr)});if(!ex)throw fail('Chưa tạo được QR. Thử lại sau vài giây.',429);
  return {ticket:'HTM1:'+qr,het_luc:ex};
 }
 if(op==='lich_su'){
  const page=Math.max(0,Math.min(99,Number.isInteger(a.page)?a.page:0));
  const hd=await read(db.from('hoadon_banle').select(hdFields).eq('makh',d.makh).in('loaihd',['bancs1','bancs2']).gt('thanhtoan',0).order('created_at',{ascending:false}).order('sohd',{ascending:false}).range(page*20,page*20+19));
  return {hoa_don:hd||[],page};
 }
 if(op==='hoa_don'){
  const sohd=String(a.sohd||'').trim();if(!sohd||sohd.length>100)throw fail('Mã hóa đơn không hợp lệ.');
  const h=await read(db.from('hoadon_banle').select(hdFields).eq('makh',d.makh).eq('sohd',sohd).in('loaihd',['bancs1','bancs2']).gt('thanhtoan',0).maybeSingle());if(!h)throw fail('Không có quyền xem hóa đơn này.',403);
  const ct=await read(db.from('ct_hoadon_banle').select('masp,size,soluong,thanhtien').eq('sohd',sohd).order('id',{ascending:true}).limit(200));return {hoa_don:h,chi_tiet:ct||[]};
 }
 throw fail('Thao tác không hợp lệ.');
}
export async function theKhachNhanVien(db,u,a){
 await config(db);
 const op=a?.op,makh=String(a.makh||'').trim();
 if(op==='quet'){
  const ticket=String(a.ticket||'').trim().toUpperCase();if(/^0[0-9]{9}$/.test(ticket)){const k=await read(db.from('dmkhachhang').select('makh,tenkh,active,la_ncc').eq('makh',ticket).maybeSingle());if(!k||k.active===false||k.la_ncc===true)throw fail('Không tìm thấy khách đang hoạt động.',404);return {makh:k.makh,tenkh:k.tenkh,nhan_dien:true};}if(!/^HTM1:[A-F0-9]{32}$/.test(ticket))throw fail('Mã QR thẻ không hợp lệ.');
  const k=await rpc(db,'online_the_khach_qr_quet_v13',{p_qr:SHA(ticket.slice(5)),p_uid:u.uid});if(!k)throw fail('QR hết hạn, đã dùng hoặc thẻ đã thu hồi.',403);return k;
 }
 if(!u.admin)throw fail('Chỉ Admin được xác nhận hoặc thu hồi thẻ.',403);
 if(op==='duyet'){
  const code=String(a.code||'').replace(/\s|-/g,'').toUpperCase();if(!phone.test(makh)||! /^[A-F0-9]{12}$/.test(code)||a.confirm_phone!==true)throw fail('Cần số điện thoại, mã kích hoạt và xác nhận đã kiểm chứng chủ số.');
  const {chanDangKyCu}=await import('./online_khong_gian_v15c.js');await chanDangKyCu(db,makh);
  const ok=await rpc(db,'online_the_khach_duyet_v13',{p_code:SHA(code),p_makh:makh,p_uid:u.uid});if(!ok)throw fail('Không duyệt được. Kiểm tra mã, điện thoại đăng ký, hạn mã và quyền Admin.',403);return {ok:true};
 }
 if(op==='thu_hoi'){
  if(!phone.test(makh)||a.confirm!==true)throw fail('Cần xác nhận mã khách cần thu hồi.');
  const result=await rpc(db,'online_the_khach_thu_hoi_v13',{p_makh:makh,p_uid:u.uid});if(result==null)throw fail('Không có quyền thu hồi.',403);return {so_thu_hoi:result};
 }
 throw fail('Thao tác không hợp lệ.');
}
