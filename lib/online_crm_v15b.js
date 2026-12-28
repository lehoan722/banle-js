// HOANTUYET CRM V1.5B: server-only, Online V2 auth checked by session.js.
// No POS writes, new link creation, polling or changes to customer shopping.
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const code=v=>typeof v==='string'&&/^0[0-9]{9}$/.test(v);
const pageOf=v=>Number.isSafeInteger(v)&&v>=0&&v<=10000?v:0;
const PAGE=20;
const cust='makh,tenkh,hang_khach,diem_hientai,so_lan_mua,tong_chi_tieu,lan_mua_cuoi,active,la_ncc';
const cart='id,makh,tieu_de,diadiem,kenh,trang_thai,updated_at,share_expires_at';
const room='id,gio_id,hoat_dong_cuoi,ho_so_cap_nhat_luc,ho_so_tu_van,khach_hoat_dong_luc,ai_trang_thai';
const eligible=q=>q.or('active.is.null,active.eq.true').or('la_ncc.is.null,la_ncc.eq.false');
const valid=k=>k&&k.active!==false&&!k.la_ncc&&code(k.makh);
const strip=k=>{if(!k)return null;const {active,la_ncc,...out}=k;return out;};
const literalLike=s=>s.replace(/[\\%_]/g,x=>'\\'+x);
async function data(q){const r=await q;if(r.error)throw fail('Không tải được dữ liệu CRM. Vui lòng thử lại hoặc báo quản lý.',503);return r.data;}
function owner(q,u,col='owner_uid'){return u.admin?q:q.eq(col,u.uid);}
function pagination(rows,p){return {rows:rows.slice(0,PAGE),page:p,more:rows.length>PAGE};}
async function related(db,u,makh){
 const [main,guests]=await Promise.all([data(owner(db.from('online_gio_anh').select(cart).eq('makh',makh),u).order('updated_at',{ascending:false}).order('id').limit(21)),data(db.from('online_khach_vang_lai_v17').select('gio_id').eq('makh_xac_nhan',makh).eq('trang_thai','da_xac_nhan').limit(21))]);
 const extra=guests.length?await data(owner(db.from('online_gio_anh').select(cart).in('id',guests.map(x=>x.gio_id)),u)):[];
 return [...main,...extra].sort((a,b)=>String(b.updated_at).localeCompare(String(a.updated_at))).slice(0,21);
}
async function customers(db,u,a){
 const p=pageOf(a.page),q=String(a.keyword??'').trim();
 if(q.length>100)throw fail('Từ khóa tối đa 100 ký tự.');
 if(u.admin){
  let z=eligible(db.from('dmkhachhang').select(cust)).like('makh','0_________');
  if(q)z=/^[0-9]+$/.test(q)?z.ilike('makh','%'+literalLike(q)+'%'):z.ilike('tenkh','%'+literalLike(q)+'%');
  const raw=await data(z.order('makh').range(p*PAGE,p*PAGE+PAGE)),result=pagination(raw,p);
  const keys=result.rows.filter(valid).map(x=>x.makh);
  const spaces=keys.length?await data(db.from('online_khong_gian_v14b').select('makh,gio_id').in('makh',keys)):[];
  const by=new Map(spaces.map(x=>[x.makh,x.gio_id]));
  return {...result,scope:'directory',rows:result.rows.filter(valid).map(k=>({...strip(k),gio_id:by.get(k.makh)||null}))};
 }
 // Staff may browse their own canonical spaces, not the whole customer directory.
 if(q&&!/^[0-9]{1,10}$/.test(q))throw fail('Nhân viên tìm danh mục theo số điện thoại; tên khách tìm trong Tin nhắn hoặc công cụ giỏ.');
 let z=db.from('online_khong_gian_v14b').select('makh,gio_id,online_gio_anh!inner(id,owner_uid)').eq('online_gio_anh.owner_uid',u.uid);
 if(q)z=z.ilike('makh','%'+q+'%');
 const result=pagination(await data(z.order('makh').range(p*PAGE,p*PAGE+PAGE)),p);
 const ids=result.rows.filter(x=>code(x.makh)).map(x=>x.makh);
 const people=ids.length?await data(eligible(db.from('dmkhachhang').select(cust)).in('makh',ids)):[];
 const by=new Map(people.filter(valid).map(x=>[x.makh,strip(x)]));
 return {...result,scope:'owned_spaces',rows:result.rows.filter(x=>by.has(x.makh)).map(x=>({...by.get(x.makh),gio_id:x.gio_id}))};
}
async function profile(db,u,a){
 if(!code(a.makh))throw fail('Mã khách phải là số điện thoại 10 số.');
 const carts=await related(db,u,a.makh);
 if(!u.admin&&!carts.length)throw fail('Chưa có không gian thuộc quyền của bạn. Dùng Tạo / mở khách hàng theo quy trình hiện có.',403);
 const k=await data(db.from('dmkhachhang').select(cust+(u.admin?',ghi_chu_chamsoc,marketing_opt_in,zalo_sms_opt_in':'')).eq('makh',a.makh).maybeSingle());
 if(!valid(k))throw fail('Không tìm thấy khách hàng đang hoạt động.',404);
 const primary=await data(db.from('online_khong_gian_v14b').select('gio_id').eq('makh',a.makh).maybeSingle());
 let main=null;
 if(primary?.gio_id)main=await data(owner(db.from('online_gio_anh').select(cart).eq('id',primary.gio_id).eq('makh',a.makh),u).maybeSingle());
 const selected=carts.slice(0,20);
 if(main&&!selected.some(x=>x.id===main.id))selected.unshift(main);
 const ids=selected.map(x=>x.id);
 const rooms=ids.length?await data(db.from('online_phong_tu_van').select(room).in('gio_id',ids).order('hoat_dong_cuoi',{ascending:false}).order('id').limit(51)):[];
 const by=new Map(selected.map(x=>[x.id,x]));
 const latest=rooms.filter(x=>x.ho_so_tu_van&&Object.keys(x.ho_so_tu_van).length).sort((a,b)=>(Date.parse(b.ho_so_cap_nhat_luc)||0)-(Date.parse(a.ho_so_cap_nhat_luc)||0))[0];
 const roomIds=rooms.slice(0,50).map(r=>r.id);
 const favorites=roomIds.length?await data(db.from('online_mua_sam_yt_luu_v121').select('masp,thu_tu').in('phong_id',roomIds).order('thu_tu',{ascending:false}).limit(100)):[];
 const fav=[...new Set(favorites.map(x=>x.masp))].slice(0,50);
 let deviceStatus=null,community=null;
 if(main||u.admin){
  const [dev,joined]=await Promise.all([
   data(db.from('online_the_khach_thiet_bi_v13').select('trang_thai,het_luc').eq('makh',a.makh).eq('trang_thai','hoat_dong').gt('het_luc',new Date().toISOString()).limit(2)),
   data(db.from('zalo_customer_status').select('da_tham_gia_congdong').eq('makh',a.makh).limit(1))
  ]);
  deviceStatus=dev.length?'Đã gắn thiết bị':'Chưa có thiết bị hoạt động';
  community=joined.some(x=>x.da_tham_gia_congdong===true);
 }

 return {khach:strip(k),device_status:deviceStatus,community_joined:community,main:main?.id||null,carts:selected,more_carts:carts.length>20,more_rooms:rooms.length>50,
  rooms:rooms.slice(0,50).map(({ho_so_tu_van,...r})=>({...r,tieu_de:by.get(r.gio_id)?.tieu_de,diadiem:by.get(r.gio_id)?.diadiem})),
  profile:Object.fromEntries(Object.entries(latest?.ho_so_tu_van||{}).filter(([k,v])=>['chieu_cao','can_nang','size_ao','size_quan','size_giay','form_mac','doi_tuong','tuoi','nhu_cau'].includes(k)&&['string','number'].includes(typeof v))),profile_at:latest?.ho_so_cap_nhat_luc||null,favorites:fav,favorites_partial:favorites.length===100||rooms.length>50||carts.length>20};
}
async function note(db,u,a){
 if(!u.admin)throw fail('Chỉ Admin Online được sửa ghi chú chăm sóc.',403);
 if(!code(a.makh)||typeof a.note!=='string'||a.note.length>2000||!(a.previous===null||typeof a.previous==='string'&&a.previous.length<=10000))throw fail('Ghi chú tối đa 2.000 ký tự.');
 let q=eligible(db.from('dmkhachhang').update({ghi_chu_chamsoc:a.note.trim()}).eq('makh',a.makh));
 q=a.previous===null?q.is('ghi_chu_chamsoc',null):q.eq('ghi_chu_chamsoc',a.previous);
 const r=await data(q.select('makh,ghi_chu_chamsoc').maybeSingle());
 if(!r)throw fail('Ghi chú đã thay đổi hoặc khách không còn hợp lệ. Mở lại hồ sơ trước khi lưu.',409);
 return r;
}
async function orders(db,u,a){
 const p=pageOf(a.page),mode=['draft','pending','done'].includes(a.mode)?a.mode:'sent',makh=a.makh;
 if(makh!=null&&!code(makh))throw fail('Mã khách không hợp lệ.');
 if(a.phong_id!=null&&(typeof a.phong_id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(a.phong_id)))throw fail('Mã hội thoại không hợp lệ.');
 const nested='online_phong_tu_van!inner(id,gio_id,online_gio_anh!inner(id,makh,tieu_de,diadiem,owner_uid))';
 const root=mode==='draft'?'online_mua_sam_don_v1':'online_mua_sam_lich_don_v12';
 const stamp=mode==='draft'?'cap_luc':'gui_luc';
 // V1.9A.4: FK ma_don -> lich_don exists since V1.2.1. Filter before pagination.
 const relation='online_mua_sam_da_mua_v121';
 const embed=mode==='done'?','+relation+'!inner(ma_don)':mode==='pending'?','+relation+'()':'';
 let q=db.from(root).select('ma_don,phong_id,items,'+stamp+','+nested+embed);
 if(mode==='pending')q=q.is(relation,null);
 const prefix='online_phong_tu_van.online_gio_anh.';
 q=owner(q,u,prefix+'owner_uid');
 if(a.phong_id)q=q.eq('phong_id',a.phong_id);
 if(makh){const g=await data(db.from('online_khach_vang_lai_v17').select('gio_id').eq('makh_xac_nhan',makh).eq('trang_thai','da_xac_nhan').limit(200));q=g.length?q.or('makh.eq.'+makh+',id.in.('+g.map(x=>x.gio_id).join(',')+')',{referencedTable:'online_phong_tu_van.online_gio_anh'}):q.eq(prefix+'makh',makh);}
 if(mode==='draft')q=q.eq('trang_thai','nhap');
 // JSON arrays are nonempty on submitted orders. Empty drafts omitted by exact JSON inequality.
 if(mode==='draft')q=q.neq('items','[]');
 const result=pagination(await data(q.order(stamp,{ascending:false}).order('ma_don').range(p*PAGE,p*PAGE+PAGE)),p);
 const keys=result.rows.map(x=>x.ma_don);
 const confirmed=mode!=='draft'&&keys.length?await data(db.from('online_mua_sam_da_mua_v121').select('ma_don,sohd,xac_nhan_luc').in('ma_don',keys)):[];
 const by=new Map(confirmed.map(x=>[x.ma_don,x]));
 const gids=[...new Set(result.rows.map(x=>x.online_phong_tu_van?.online_gio_anh?.id).filter(Boolean))];
 const guests=gids.length?await data(db.from('online_khach_vang_lai_v17').select('gio_id,trang_thai,makh_xac_nhan,makh_de_nghi,ten_de_nghi').in('gio_id',gids)):[];const phones=new Map(guests.filter(x=>x.trang_thai==='da_xac_nhan').map(x=>[x.gio_id,x.makh_xac_nhan]));const contacts=new Map(guests.filter(x=>x.trang_thai==='cho').map(x=>[x.gio_id,{ten:x.ten_de_nghi,phone:x.makh_de_nghi,verified:false}]));
 return {...result,mode,rows:result.rows.map(x=>{
  const g=x.online_phong_tu_van?.online_gio_anh;const c=by.get(x.ma_don);
  return {ma_don:x.ma_don,phong_id:x.phong_id,gio_id:g?.id,makh:g?.makh||phones.get(g?.id)||null,lien_he:mode!=='draft'?contacts.get(g?.id)||null:null,tieu_de:g?.tieu_de,diadiem:g?.diadiem,luc:x[stamp],items:(Array.isArray(x.items)?x.items:[]).map(i=>({masp:i.masp,ten:i.ten||i.tensp,size:i.size,so_luong:i.so_luong,gia:i.gia})),
    status:mode==='draft'?'nhap':c?'da_doi_chieu':'da_gui',...(u.admin&&c?{sohd:c.sohd}:{}),xac_nhan_luc:c?.xac_nhan_luc};
 })};
}
export async function smartCRM(db,u,a={}){
 if(!u?.uid)throw fail('Cần phiên Online hợp lệ.',403);
 switch(a.op){case 'customers':return customers(db,u,a);case 'profile':return profile(db,u,a);case 'note':return note(db,u,a);case 'orders':return orders(db,u,a);default:throw fail('Thao tác CRM không hợp lệ.');}
}
