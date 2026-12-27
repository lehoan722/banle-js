import crypto from 'node:crypto';
const COOKIE='__Host-ht_muasam_v17',MEMBER='__Host-ht_the_khach_v13',hex=/^[a-f0-9]{64}$/,uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
function raw(req,name){const a=String(req.headers.cookie||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith(name+'='));const v=a[0]?.slice(name.length+1);return a.length===1&&hex.test(v||'')?v:null;}
export const guestCookieBam=req=>{const v=raw(req,COOKIE);return v?hash(v):null;};
export const codeFor=(secret,id)=>hash(secret+'|'+id).slice(0,10).toUpperCase();
async function data(q){const r=await q;if(r.error){console.error('SS17',r.error.code);throw fail('Chưa kết nối được cửa hàng. Vui lòng thử lại.',503);}return r.data;}
const rpc=(db,n,p)=>data(db.rpc(n,p));
const cfg=db=>data(db.from('online_mua_sam_cau_hinh_v17').select('bat,owner_uid,cs').eq('id',1).single());
const findGuest=(db,b)=>data(db.from('online_khach_vang_lai_v17').select('gio_id,token,het_luc,cap_luc,trang_thai,dang_ky_id,makh_de_nghi,ten_de_nghi,dang_ky_luc,makh_xac_nhan').eq('bam_cookie',b).maybeSingle());
const permission=(db,link,m,g)=>rpc(db,'online_khong_gian_quyen_v17',{p_link:link,p_member:m,p_guest:g});
async function current(req,db,res){
 const mr=raw(req,MEMBER);
 if(mr){
  const m=hash(mr),d=await data(db.from('online_the_khach_thiet_bi_v13').select('makh').eq('ma_bam',m).eq('trang_thai','hoat_dong').gt('het_luc',new Date().toISOString()).maybeSingle());
  if(d){const s=await data(db.from('online_khong_gian_v14b').select('gio_id').eq('makh',d.makh).maybeSingle());if(s){const g=await data(db.from('online_gio_anh').select('share_token').eq('id',s.gio_id).maybeSingle());if(g?.share_token&&(await permission(db,g.share_token,m,null)).status==='ok')return {status:'member',link:g.share_token};}}
 }
 const b=guestCookieBam(req);if(b){const g=await findGuest(db,b);if(g&&(await permission(db,g.token,null,b)).status==='guest'){if(res&&Date.parse(g.het_luc)<Date.now()+89*86400000){await data(db.from('online_khach_vang_lai_v17').update({het_luc:new Date(Date.now()+90*86400000).toISOString(),cap_luc:new Date().toISOString()}).eq('gio_id',g.gio_id).eq('bam_cookie',b).gt('het_luc',new Date().toISOString()));setCookie(res,raw(req,COOKIE));}return {status:'guest',link:g.token};}}
 return {status:'public'};
}
function setCookie(res,v){res.setHeader('Set-Cookie',COOKIE+'='+v+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+90*86400);}
export async function publicShop(req,res,db,a){
 // No cross-site cookie mutation, even between official subdomains.
 if(!req.headers.origin||new URL(req.headers.origin).host!==req.headers.host)throw fail('Mở đúng địa chỉ cửa hàng.',403);
 if(a.op==='resolve'){
  const [c,r]=await Promise.all([cfg(db),current(req,db,res)]);
  if(c.bat&&r.status==='public'&&!raw(req,COOKIE))setCookie(res,crypto.randomBytes(32).toString('hex'));
  // An ordinary staff share is not a personal login; classify on the server.
  let album=false;
  if(c.bat&&process.env.ONLINE_SMARTSHOP_V19A2!=='0'&&uuid.test(a.link||'')&&a.link!==r.link){
   album=!!(await rpc(db,'online_mau_nguon_v19a2',{p_token:a.link}));
  }
  return {...r,enabled:c.bat===true,album};
 }
 if(a.op==='menu'){const c=await cfg(db);if(!c.bat)throw fail('Cửa hàng đang tạm dừng.',503);const {menuCongKhaiV17}=await import('./online_mua_sam_v1.js');return menuCongKhaiV17(db,c.cs);}
 if(a.op==='start'){
  const r=await current(req,db,res);if(r.status!=='public')return r;
  const secret=process.env.ONLINE_CRM_SESSION_SECRET;if(!secret||secret.length<32)throw fail('Thiếu cấu hình máy chủ.',503);
  let v=raw(req,COOKIE)||crypto.randomBytes(32).toString('hex');const ip=String(req.headers['x-vercel-forwarded-for']||req.socket?.remoteAddress||'unknown').split(',')[0].trim();
  const create=()=>rpc(db,'online_mua_sam_mo_v17',{p_cookie:hash(v),p_phong:crypto.randomBytes(32).toString('hex'),p_ip:crypto.createHmac('sha256',secret).update(ip).digest('hex')});
  let d=await create();if(d.status==='expired'){v=crypto.randomBytes(32).toString('hex');d=await create();}
  if(d.status!=='ok')throw fail(d.status==='rate'?'Quá nhiều phiên mới, thử lại sau ít phút.':'Cửa hàng đang tạm dừng.',d.status==='rate'?429:503);
  setCookie(res,v);return {status:'guest',link:d.token};
 }
 if(!['status','register'].includes(a.op)||!uuid.test(a.link||''))throw fail('Thao tác không hợp lệ.');
 const b=guestCookieBam(req),v=raw(req,COOKIE);if(!b||(await permission(db,a.link,null,b)).status!=='guest')throw fail('Không có quyền trên phiên này.',403);
 if(a.op==='register'){
  const name=String(a.name||'').trim(),phone=String(a.phone||'').trim();
  if(!/^0\d{9}$/.test(phone)||!name||name.length>120||a.confirm!==true)throw fail('Nhập tên, số điện thoại 10 số và xác nhận.');
  const id=crypto.randomUUID(),code=codeFor(v,id);
  const d=await rpc(db,'online_khach_dang_ky_v17',{p_link:a.link,p_cookie:b,p_id:id,p_makh:phone,p_ten:name,p_bam_ma:hash(code)});
  if(d.status==='rate')throw fail('Đã đạt số lần đăng ký hôm nay.',429);
 }
 const g=await findGuest(db,b);
 if(!g||g.token!==a.link)throw fail('Không có quyền.',403);
 if(g.trang_thai==='da_xac_nhan'){
  const k=await data(db.from('dmkhachhang').select('makh,tenkh,diem_hientai,hang_khach,active,la_ncc').eq('makh',g.makh_xac_nhan).maybeSingle());
  if(k&&k.active!==false&&!k.la_ncc){const z=await data(db.from('zalo_customer_status').select('da_tham_gia_congdong').eq('makh',k.makh).maybeSingle());return {status:'confirmed',customer:{makh:k.makh,tenkh:k.tenkh,diem_hientai:k.diem_hientai,hang_khach:k.hang_khach},joined:z?.da_tham_gia_congdong===true};}
 }
 return {status:g.trang_thai==='cho'?'pending':g.trang_thai==='da_xac_nhan'?'revoked':g.trang_thai, ...(g.trang_thai==='cho'?{name:g.ten_de_nghi,phone:g.makh_de_nghi,code:codeFor(v,g.dang_ky_id),expires:new Date(Date.parse(g.dang_ky_luc)+86400000).toISOString()}: {})};
}
export async function adminShop(db,u,a){
 if(!u.admin)throw fail('Chỉ quản lý Online.',403);
 if(a.op==='config'){
  if(typeof a.enabled!=='boolean'||!['cs1','cs2'].includes(a.cs))throw fail('Cấu hình không hợp lệ.');
  await data(db.from('online_mua_sam_cau_hinh_v17').update({bat:a.enabled,cs:a.cs,owner_uid:u.uid,cap_luc:new Date().toISOString()}).eq('id',1));
 }
 if(['approve','reject','revoke'].includes(a.op)){
  if(!uuid.test(a.id||'')||(a.op==='approve'&&(a.confirm!==true||!/^[A-F0-9]{10}$/.test(a.code||''))))throw fail('Kiểm tra chủ số điện thoại và mã trên máy khách.');
  const c=await cfg(db);
  const d=await rpc(db,'online_khach_duyet_v17',{p_id:a.id,p_bam_ma:a.op==='approve'?hash(a.code):null,p_uid:u.uid,p_manv:u.manv,p_tennv:u.name||null,p_cs:c.cs,p_lenh:({approve:'duyet',reject:'tu_choi',revoke:'thu_hoi'})[a.op]});
  if(d.status!=='ok')throw fail(({wrong:'Sai mã xác nhận.',expired:'Mã hết hạn hoặc đã sai quá nhiều lần.',invalid_customer:'Khách không hoạt động hoặc là nhà cung cấp.'})[d.status]||'Trạng thái đã thay đổi.',409);
 }else if(!['list','config'].includes(a.op))throw fail('Thao tác không hợp lệ.');
 const c=await cfg(db),page=Number.isSafeInteger(a.page)&&a.page>=0&&a.page<=10000?a.page:0;
 let q=db.from('online_khach_vang_lai_v17').select('gio_id,trang_thai,dang_ky_id,makh_de_nghi,ten_de_nghi,makh_xac_nhan,dang_ky_luc,cap_luc,het_luc');
 if(['khach','cho','da_xac_nhan','tu_choi','thu_hoi'].includes(a.filter))q=q.eq('trang_thai',a.filter);
 const records=await data(q.order('cap_luc',{ascending:false}).range(page*20,page*20+20)),items=records.slice(0,20);
 const rooms=items.length?await data(db.from('online_phong_tu_van').select('id,gio_id').in('gio_id',items.map(x=>x.gio_id))):[];
 return {enabled:c.bat,cs:c.cs,page,more:records.length>20,rows:items.map(x=>({...x,room:rooms.find(r=>r.gio_id===x.gio_id)?.id||null}))};
}
