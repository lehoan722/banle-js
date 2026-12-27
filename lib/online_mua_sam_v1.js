import {timMuaSamV16} from './online_tim_mua_sam_v16.js';
import {createHash} from 'node:crypto';
import {nhomV2,timTheoV2,coAnh} from './ai_search_hub/tim_v17.js';
import {viet,noiBo} from './ai_search_hub/ho_so_v17.js';
import {docCauHinhSize,goiYSize} from './online_cau_hinh_size.js';
import {docCauHinhSmart,defaults} from './online_mua_sam_cai_dat_v12.js';
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const ma=x=>String(x||'').trim().toUpperCase();
export const kind=g=>/phu kien|tui xach|that lung|vi da/.test(viet(g.name))?'phukien':/giay|dep/.test(viet(g.name))?'giay':/\bbo\b/.test(viet(g.name))?'ao':/quan/.test(viet(g.name))?'quan':'ao';
export const scopeOf=(ver,cs,g,dk)=>createHash('sha256').update(JSON.stringify([String(ver),cs,g.id,dk.code,dk.size,dk.mau||'',dk.form||'',dk.gia||null,dk.mode])).digest('hex');
async function call(db,n,p,ms=7000){
 const {data,error}=await db.rpc(n,p).abortSignal(AbortSignal.timeout(ms));
 if(error){if(['P0001','42501'].includes(error.code))throw fail(error.message,error.code==='42501'?403:400);console.error('SmartShop RPC',n,error.code);throw fail('Chưa tải được mua sắm. Thử lại hoặc nhắn shop.',503);}
 return data;
}
const guest=(db,a,b,lenh,data={})=>call(db,'online_mua_sam_khach_v1',{p_link:a.token,p_bam:b,p_lenh:lenh,p_data:data},9000);
const guest16=(db,a,b,lenh,data={})=>call(db,'online_mua_sam_khach_v16',{p_link:a.token,p_bam:b,p_lenh:lenh,p_data:data},9000);
const menus=new Map(),anhCache=new Map();
async function menuV2(db,cs){
 const t=menus.get(cs);if(t&&Date.now()<t.den)return t.promise;
 const promise=Promise.all([call(db,'online_tkn_v2_get_config_v331',{}),call(db,'ai_hub_cau_hinh_v10',{p_diadiem:cs})]).then(([cfg,meta])=>{if(String(cfg.version)!==String(meta.phien_ban))throw fail('Danh mục vừa thay đổi, mở lại mua sắm.',409);return [cfg,meta];}).catch(e=>{if(menus.get(cs)?.promise===promise)menus.delete(cs);throw e;});
 menus.set(cs,{den:Date.now()+20000,promise});return promise;
}
export async function menuCongKhaiV17(db,cs){
 const [[cfg,meta],giaodien]=await Promise.all([menuV2(db,cs),docCauHinhSmart(db).catch(()=>({version:0,config:defaults}))]);
 const allowed=new Set(meta.nhom.map(x=>ma(x.manhom)));
 return {giaodien,groups:nhomV2(cfg.config,cs).map(g=>({id:g.id,name:g.name,kind:kind(g),items:g.items.filter(i=>allowed.has(i.code)).map(i=>({code:i.code,name:i.name}))})).filter(g=>g.items.length)};
}
export async function menuAi19a(db,cs){
 const [cfg,meta]=await menuV2(db,cs);
 const allowed=new Set(meta.nhom.map(x=>ma(x.manhom)));
 return {groups:nhomV2(cfg.config,cs).map(g=>({id:g.id,name:g.name,kind:kind(g),items:g.items.filter(i=>allowed.has(i.code)).map(i=>({code:i.code,name:i.name}))})).filter(g=>g.items.length),colors:(meta.mau||[]).map(c=>({code:String(c.mamau),name:String(c.tenmau)}))};
}
const anhDangKiemTra=new Map();
async function anhNhanh(code){const t=anhCache.get(code);if(t&&t.den>Date.now())return t.ok;if(anhDangKiemTra.has(code))return anhDangKiemTra.get(code);const p=coAnh(code).then(ok=>{if(anhCache.size>=1500)anhCache.delete(anhCache.keys().next().value);anhCache.set(code,{ok,den:Date.now()+(ok?300000:30000)});return ok;}).finally(()=>anhDangKiemTra.delete(code));anhDangKiemTra.set(code,p);return p;}
// All products are already stock-filtered. Query Storage metadata grouped, no public HTTP HEAD fan-out.
async function anhTheoLo(db,codes){
 const need=[...new Set(codes.filter(c=>!anhCache.has(c)||anhCache.get(c).den<=Date.now()))];
 if(need.length){
  try{
   const found=await call(db,'online_anh_ton_tai_v15c',{p_masps:need},3000);
   if(!Array.isArray(found))throw Error('Bad photo metadata');
   const set=new Set(found);
   for(const c of need){if(anhCache.size>=1500)anhCache.delete(anhCache.keys().next().value);anhCache.set(c,{ok:set.has(c),den:Date.now()+(set.has(c)?300000:20000)});}
  }catch{
   // Fallback to the previously deployed HEAD path, at most 10 in parallel.
   for(let i=0;i<need.length;i+=10)await Promise.all(need.slice(i,i+10).map(anhNhanh));
  }
 }
 return codes.map(c=>anhCache.get(c)?.ok===true);
}
const chunks=(a,n)=>Array.from({length:Math.ceil(a.length/n)},(_,i)=>a.slice(i*n,i*n+n));
async function boSungThe(db,d,cs,{stock=true}={}){
 const arr=d.cards||[],items=d.items||[],history=d.lich_don||[];
 const unique=[...new Set([...arr,...items].map(x=>ma(x.masp)).filter(Boolean))];
 if(!unique.length)return d;
 const meta=new Map(),fresh=new Map(),km=new Map();let kmOK=true;
 // Only codes already authorized by the room RPC. Never expose inventory counts/warehouse data.
 await Promise.all(chunks(unique,40).map(async codes=>{
  const r=await db.from('dmhanghoa').select('masp,tensp,nhomhang').in('masp',codes);if(!r.error)for(const x of r.data||[])meta.set(ma(x.masp),x);
  if(stock&&cs)try{for(const x of await call(db,'online_v2_stock_priced',{p_masps:codes,p_diadiem:cs}))fresh.set(ma(x.masp),x);}catch{}
 }));
 const saleCodes=[...new Set(arr.filter(x=>x.giam_pct20).map(x=>ma(x.masp)))];if(saleCodes.length)try{for(const codes of chunks(saleCodes,100))for(const r of await call(db,'online_mua_sam_km_v12',{p_masps:codes},6500))km.set(ma(r.masp),r);}catch{kmOK=false;}
 const detail=x=>{const m=meta.get(ma(x.masp));return {...x,ten:m?.tensp||x.ten||x.masp,nhom:m?.nhomhang||x.nhom||x.nhom_v17||''};};
 const update=async x=>{const f=fresh.get(ma(x.masp)),out=detail(x);if(!f?.active||f.gia_sau_km==null)return {...out,tinh_trang:f?'het_hang':'hoi_shop',giam_pct20:undefined,gia_bao:null,gia_sau_km:null};
  let net=+f.gia_sau_km,pct=null;
  // Previously issued V2 clearance card: refresh promotion on explicit review, not every chat poll.
  if(x.giam_pct20){if(!kmOK)return {...out,tinh_trang:'hoi_shop',gia_bao:null,gia_sau_km:null,giam_pct20:undefined};
   const row=km.get(ma(x.masp)),n=Number(row?.max_pct);if(n>0&&n<=100&&String(row?.source).toUpperCase()!=='ADMIN_LOCK'){pct=n;net=Math.min(net,+f.giale-Math.round(+f.giale*n/100));}}

  const q=f.ton_sizes?.[x.size],have=Math.max(0,Number(q?.ton_cs1)||0)+Math.max(0,Number(q?.ton_cs2)||0);
  return {...out,gia_bao:+f.giale,gia_sau_km:net,giam_pct20:pct||undefined,tinh_trang:x.size?(have>0?'con_hang':'het_hang'):'hoi_shop'};
 };
 // Bounded parallelism for clearance lookups on a 100-card gallery.
 const cards=[];for(const batch of chunks(arr,8))cards.push(...await Promise.all(batch.map(update)));
 return {...d,...(d.cards?{cards}:{}),...(d.items?{items:items.map(x=>{const f=fresh.get(ma(x.masp)),q=f?.ton_sizes?.[x.size];return {...detail(x),tinh_trang:f?.active?(Math.max(0,+q?.ton_cs1||0)+Math.max(0,+q?.ton_cs2||0)>=Number(x.so_luong||1)?'con_hang':'het_hang'):'hoi_shop'};})}:{}),...(d.lich_don?{lich_don:history.map(o=>({...o,items:o.items.map(detail)}))}:{})};
}
// Only read the validated, non-personal fitting chart after the existing room authorization.
let sizeRulesCache=null;
async function sizeRules181(db){
 if(sizeRulesCache&&sizeRulesCache.until>Date.now())return sizeRulesCache.promise;
 const promise=docCauHinhSize(db,AbortSignal.timeout(3000)).catch(e=>{if(sizeRulesCache?.promise===promise)sizeRulesCache=null;throw e;});
 sizeRulesCache={until:Date.now()+60000,promise};
 return promise;
}
export async function muaSamKhach(db,a,b,recheck=null){
 if(process.env.ONLINE_MUA_SAM_V1==='0'&&!['ss_status','ss_all','ss_favorites','ss_purchased'].includes(a.op))throw fail('Shop tạm tắt tự mua sắm.',403);
 const op=a.op.slice(3),p=a.payload||{};
 if(op==='size_rules'){const ctx=await guest(db,a,b,'context');if(!['cs1','cs2'].includes(ctx.cs))throw fail('Chưa xác định cơ sở.');return sizeRules181(db);}
 if(['status','all','favorites','purchased','draft','select','favorite','submit','reopen'].includes(op)){
  if(['select','favorite','reopen'].includes(op)&&(!/^[\p{L}\d_.+ /()-]{1,100}$/u.test(String(p.masp))||(op==='select'&&! /^(0|3[89]|4[0-8])$/.test(String(p.size)))))throw fail('Chọn mẫu và size hợp lệ.');
  if(op==='select'&&p.so_luong!==undefined&&(!Number.isInteger(p.so_luong)||p.so_luong<0||p.so_luong>10))throw fail('Số lượng từ 0 đến 10');
  if(op==='select'&&p.size_cu!==undefined&&(!/^(3[89]|4[0-8])$/.test(String(p.size_cu))||!Number.isInteger(p.so_luong)||p.so_luong<1))throw fail('Size cũ không hợp lệ');
  if(op==='submit'&&p.ma_don!==undefined&&!/^[0-9a-f-]{36}$/i.test(p.ma_don))throw fail('Mã đơn không hợp lệ');
  if(process.env.ONLINE_SMARTSHOP_V19A2!=='0'&&p.mau_chia_se_v19a2===true&&(op==='reopen'||(op==='select'&&p.so_luong!==0))){
   // The flag is not authority: the database validates current room and shared source membership.
   const ok=await call(db,'online_mau_song_hanh_cap_v19a2',{p_link:a.token,p_bam:b,p_masp:ma(p.masp),p_size:String(p.size||'')});
   if(ok!==true)throw fail('Bộ mẫu đã hết hiệu lực hoặc sản phẩm không còn trong bộ mẫu. Chọn lại mẫu.',403);
  }
  if(p.v16===true&&['all','reopen'].includes(op)){const d=await guest16(db,a,b,op,{masp:ma(p.masp),size:String(p.size||'')});return op==='all'?{...d,cards:(d.cards||[]).map(c=>({...c,tinh_trang:'hoi_shop'}))}:d;}
  if(op==='submit'&&process.env.ONLINE_SMARTSHOP_V19A!=='0'){
   // Authenticate the exact room via the existing RPC before consulting guest contact.
   await guest(db,a,b,'context');
   const {data:g,error}=await db.from('online_khach_vang_lai_v17').select('trang_thai,makh_de_nghi,ten_de_nghi,makh_xac_nhan').eq('token',a.token).maybeSingle();
   if(error)throw fail('Chưa kiểm tra được thông tin liên hệ. Thử lại.',503);
   if(g&&!(g.trang_thai==='da_xac_nhan'&&/^0\d{9}$/.test(g.makh_xac_nhan||'')||g.trang_thai==='cho'&&/^0\d{9}$/.test(g.makh_de_nghi||'')&&String(g.ten_de_nghi||'').trim()))throw fail('Vui lòng nhập tên và số điện thoại trước khi gửi đơn.',400);
  }
  const d=await guest(db,a,b,op,{masp:ma(p.masp),size:String(p.size||''),...(typeof p.value==='boolean'?{value:p.value}:{}),...(p.so_luong!==undefined?{so_luong:p.so_luong}:{}),...(p.ma_don?{ma_don:p.ma_don}:{}),...(p.size_cu?{size_cu:String(p.size_cu)}:{})});
  // The authorized snapshots have already been checked by the room RPC. Historical prices are explicitly marked as such in the gallery. Select/submit still query live stock/prices.
  if(['all','favorites','purchased'].includes(op))return {...d,cards:(d.cards||[]).map(c=>({...c,tinh_trang:'hoi_shop'}))};
  if(['draft','reopen','submit'].includes(op)){
   const ctx=d.cs?d:await guest(db,a,b,'context');if(ctx.luot!==d.luot)throw fail('Lượt ảnh đã thay đổi. Vui lòng mở lại.',409);const cs=ctx.cs;
   try{return await boSungThe(db,d,cs);}catch{return d;}
  }
  return d;
 }
 const configTask=op==='menu'?docCauHinhSmart(db).catch(()=>({version:0,config:defaults})):null;
 const ctx=await guest(db,a,b,'context');
 if(!['cs1','cs2'].includes(ctx.cs))throw fail('Chưa xác định cơ sở.');
 const [cfg,meta]=await menuV2(db,ctx.cs);
 if(String(cfg.version)!==String(meta.phien_ban))throw fail('Danh mục vừa thay đổi, mở lại mua sắm.',409);
 const allowed=new Set(meta.nhom.map(x=>ma(x.manhom)));
 const groups=nhomV2(cfg.config,ctx.cs).map(g=>({...g,items:g.items.filter(i=>allowed.has(i.code))})).filter(g=>g.items.length);
 const colors=(meta.mau||[]).map(c=>({code:String(c.mamau),name:String(c.tenmau)}));
 if(op==='menu'){const gt=await configTask;return {giaodien:gt,luot:ctx.luot,cap_luc:ctx.cap_luc,da_gui:ctx.da_gui,mo_lai_luc:ctx.mo_lai_luc,ma_da_cap:ctx.ma_da_cap,quyen_luc:ctx.quyen_luc,items:ctx.items,trang_thai:ctx.trang_thai,ma_don:ctx.ma_don,don_cap_luc:ctx.don_cap_luc,yeu_thich:ctx.yeu_thich,ho_so:ctx.ho_so,groups:groups.map(g=>({id:g.id,name:g.name,kind:kind(g),items:g.items.map(i=>({code:i.code,name:i.name}))})),colors,profile:ctx.ho_so||{}};}
 if(op!=='search')throw fail('Yêu cầu không hợp lệ.');
 const g=groups.find(g=>String(g.id)===String(p.gid)),item=g?.items.find(i=>i.code===ma(p.code));
 if(!item)throw fail('Nhóm hàng không còn mở.');
 const k=kind(g),h=ctx.ho_so||{},profile={};
 let size=null;
 const self=p.self===true;
 const chieu_cao=p.chieu_cao===''||p.chieu_cao==null?null:Number(p.chieu_cao),can_nang=p.can_nang===''||p.can_nang==null?null:Number(p.can_nang);
 if(chieu_cao!==null&&!(chieu_cao>=50&&chieu_cao<=250)||can_nang!==null&&!(can_nang>=10&&can_nang<=300))throw fail('Số đo không hợp lệ.');
 if(k==='phukien'){size='0';}
 else if(p.size){size=noiBo(p.size,k);if(!size)throw fail('Size không hợp lệ.');profile['size_'+k]=size;}
 else if(k!=='giay'){
  const cao=chieu_cao??(self?Number(h.chieu_cao):0),nang=can_nang??(self?Number(h.can_nang):0);
  if(!(cao>=50&&cao<=250&&nang>=10&&nang<=300))throw fail('Nhập chiều cao, cân nặng hoặc size thường mặc.');
  size=goiYSize((await docCauHinhSize(db,AbortSignal.timeout(3000))).noi_dung,{chieu_cao:cao,can_nang:nang})[0];
  profile['size_'+k]=null;
 }
 if(chieu_cao!==null)profile.chieu_cao=chieu_cao;if(can_nang!==null)profile.can_nang=can_nang;
 if(!size)throw fail('Anh/chị nhập size thường dùng.');
 const min=p.min==null||p.min===''?0:Number(p.min),max=p.max==null||p.max===''?100000000:Number(p.max);
 if(!Number.isSafeInteger(min)||!Number.isSafeInteger(max)||min<0||max>100000000||min>max)throw fail('Khoảng giá không hợp lệ.');
 const mau=p.mau?colors.find(c=>c.code===p.mau)?.code:null;
 if(p.mau&&!mau)throw fail('Màu không có trong danh mục.');
 if(p.form&&!['RONG','VUA','BO'].includes(p.form))throw fail('Kiểu dáng không hợp lệ.');
 const dk={code:item.code,size,label:size,mau,form:p.form||null,gia:{min,max},mode:p.sale===true?'discount':'similar'};
 if(k!=='phukien'&&self&&p.save===true&&p.next!==true)await guest(db,a,b,'save_profile',{kind:k,profile,self:true});
 const scope=scopeOf(p.strict_group===true?String(cfg.version)+':ai19a':cfg.version,ctx.cs,g,dk);
 if(p.v16===true){
  const cursor=p.next===true?Number(p.cursor):0;
  if(!Number.isSafeInteger(cursor)||cursor<0||cursor>200000||p.next===true&&p.scope!==scope)throw fail('Bộ lọc vừa thay đổi. Hãy tìm lại.',409);
  const cfgSmart=await docCauHinhSmart(db).catch(()=>({config:defaults}));
  const limit=cfgSmart.config.page_size_v16||40;
  const equivalent=new Set([item.code,...(p.strict_group!==true&&Array.isArray(cfg.config.rules?.[item.code])?cfg.config.rules[item.code].map(ma):[])]);
  // Only groups explicitly enabled for the public shop and compatible with selected size family.
  const items=groups.filter(x=>kind(x)===k).flatMap(x=>x.items).filter(i=>equivalent.has(i.code));
  const task=await guest16(db,a,b,'begin');
  try{
   const deadline=Date.now()+14000,rpc=(n,params)=>call(db,n,params,Math.max(100,Math.min(6500,deadline-Date.now())));
   // Like V2, don't run a HEAD request for each image. Missing image uses the card fallback.
   const page=await timMuaSamV16({rpc,cs:ctx.cs,ver:cfg.version,dk,items,offset:cursor,limit,deadline});
   if(recheck&&await recheck()!==b)throw fail('Phiên tư vấn vừa đổi.',403);
   const result=await guest16(db,a,b,'issue',{tac_vu:task.tac_vu,luot:task.luot,cards:page.cards});
   return {...result,scope,size,next_cursor:page.offset,more:page.more,thieu:page.thieu,unlimited:true};
  }catch(e){await guest16(db,a,b,'cancel',{tac_vu:task.tac_vu,luot:task.luot}).catch(()=>{});throw e;}
 }
 const prev=await guest(db,a,b,'history',{scope});
 // Opening the same search again displays already issued cards without spending images.
 if(prev.cards.length&&p.next!==true)return {...await boSungThe(db,prev,ctx.cs),scope,size,history:true};
 if(prev.da_gui>=100)return {...prev,cards:[],da_gui:100,scope,size};
 const task=await guest(db,a,b,'begin_search',{luot:prev.luot,dem:prev.da_gui});
 const deadline=Date.now()+14000,limit=10;
 const rpc=(n,params)=>call(db,n,params,Math.max(100,Math.min(6500,deadline-Date.now())));
 const {cards,thieu}=await timTheoV2({rpc,cs:ctx.cs,ver:cfg.version,dk,items:[item],daGui:prev.cards.map(c=>c.masp),limit,deadline,anh:anhNhanh,choGiamQuanLy:true,anhBatch:codes=>anhTheoLo(db,codes)});
 const safe=cards.map(c=>({masp:c.masp,size:c.size,size_hien_thi:c.size_hien_thi,gia_bao:c.gia_bao,gia_sau_km:c.gia_sau_km,tinh_trang:'con_hang',nhom:item.code,ten:c.ten||c.masp,...(c.giam_pct20?{giam_pct20:c.giam_pct20}:{})}));
 const result=await guest(db,a,b,'issue',{scope,luot:prev.luot,dem:prev.da_gui,tac_vu:task.tac_vu,kind:k,size,profile,cards:safe});
 return {...result,scope,size,thieu, cards:(result.cards||[]).map(c=>({...c,nhom:item.code,ten:cards.find(x=>x.masp===c.masp)?.ten||c.masp}))};
}
export async function muaSamNhanVien(db,u,a,rpc){
 const d=await rpc(db,'online_tuong_tac_nhan_vien_v32b',{p_nhan_vien_uid:u.uid,p_thao_tac:'detail',p_phong_id:a.room,p_du_lieu:{}});
 if(!d?.id||d.id!==a.room)throw fail('Không có quyền xem phòng này.',403);
 if(!d.makh && d.gio_id && ['ss_customer_info','ss_invoice_info','ss_purchase_confirm'].includes(a.op)){const r=await db.from('online_khach_vang_lai_v17').select('makh_xac_nhan').eq('gio_id',d.gio_id).eq('trang_thai','da_xac_nhan').maybeSingle();if(!r.error&&r.data)d.makh=r.data.makh_xac_nhan;}
 if(a.op==='ss_purchase_confirm'){
  if(!u?.admin)throw fail('Chỉ Admin được đối chiếu hóa đơn để xác nhận đã mua.',403);
  const p=a.payload||{},sohd=String(p.sohd||'').trim(),makh=String(d.makh||'').trim();
  if(!makh||!sohd||sohd.length>100||! /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(p.ma_don||''))throw fail('Cần mã khách, đơn đã gửi và số hóa đơn POS hợp lệ.');
  return rpc(db,'online_mua_sam_xac_nhan_mua_v121',{p_phong:a.room,p_don:p.ma_don,p_sohd:sohd,p_makh:makh,p_uid:u.uid});
 }
 if(['ss_customer_info','ss_invoice_info'].includes(a.op)){
  const makh=String(d.makh||'').trim();
  if(!makh)return {da_gan:false};
  if(a.op==='ss_invoice_info'){
   const sohd=String(a.payload?.sohd||'').trim();if(!sohd||sohd.length>100)throw fail('Mã hóa đơn không hợp lệ.');
   const {data:h,error:he}=await db.from('hoadon_banle').select('sohd,diadiem,created_at,thanhtoan,diem_tru,diem_cong').eq('makh',makh).eq('sohd',sohd).in('loaihd',['bancs1','bancs2']).maybeSingle();
   if(he||!h)throw fail('Không có quyền xem hóa đơn này.',403);
   const {data:ct,error:ce}=await db.from('ct_hoadon_banle').select('masp,size,soluong,thanhtien').eq('sohd',sohd).order('id',{ascending:true}).limit(200);
   if(ce)throw fail('Chưa đọc được chi tiết hóa đơn.',503);return {hoa_don:h,chi_tiet:ct||[]};
  }
  const [kh,hd]=await Promise.all([db.from('dmkhachhang').select('makh,tenkh,diem_hientai,hang_khach').eq('makh',makh).maybeSingle(),db.from('hoadon_banle').select('sohd,diadiem,created_at,thanhtoan,diem_tru,diem_cong').eq('makh',makh).in('loaihd',['bancs1','bancs2']).gt('thanhtoan',0).order('created_at',{ascending:false}).limit(30)]);
  if(kh.error||hd.error)throw fail('Chưa đọc được lịch sử hóa đơn. Nhắn quản lý kiểm tra.',503);
  return {da_gan:true,khach:kh.data,hoa_don:hd.data||[]};
 }
 if(!d.is_open)throw fail('Giỏ không còn mở.',403);
 return rpc(db,'online_mua_sam_cap_han_v1',{p_room:a.room});
}
export async function ganMuaSam(db,data,op){
 // Only attach metadata to rooms already authorized by the legacy employee RPC.
 const rows=op==='list'&&Array.isArray(data)?data:op==='detail'&&data?.id?[data]:[];
 const ids=[...new Set(rows.map(r=>r.gio_id).filter(Boolean))];
 if(ids.length){
  const {data:guests}=await db.from('online_khach_vang_lai_v17').select('gio_id,makh_xac_nhan,ten_de_nghi').in('gio_id',ids).eq('trang_thai','da_xac_nhan');
  for(const r of rows){const g=guests?.find(x=>x.gio_id===r.gio_id);if(g&&!r.makh){r.makh=g.makh_xac_nhan;r.tenkh=r.tenkh||g.ten_de_nghi;}}
  const {data:h,error}=await db.from('online_mua_sam_han_v1').select('gio_id,da_gui,het_luc').in('gio_id',ids);
  if(!error){const by=new Map((h||[]).map(x=>[x.gio_id,x]));for(const r of rows){r.mua_sam_da_gui=by.get(r.gio_id)?.da_gui??0;r.mua_sam_mo_lai=by.get(r.gio_id)?.het_luc?new Date(Date.parse(by.get(r.gio_id).het_luc)+3600000).toISOString():null;}}
 }
 if(op==='detail'&&rows.length){
  const {data:d,error}=await db.from('online_mua_sam_don_v1').select('items,trang_thai,ma_don,yeu_thich').eq('phong_id',data.id).maybeSingle();
  if(!error&&d)data.mua_sam_don=d;
  const {data:ld}=await db.from('online_mua_sam_lich_don_v12').select('ma_don,items,gui_luc').eq('phong_id',data.id).order('gui_luc',{ascending:false}).limit(30);if(ld){const {data:linked}=await db.from('online_mua_sam_da_mua_v121').select('ma_don').eq('phong_id',data.id);const ids=new Set((linked||[]).map(x=>x.ma_don));data.mua_sam_lich_don=ld.map(x=>({...x,da_gan_hoa_don:ids.has(x.ma_don)}));}
  const {data:f}=await db.from('online_san_pham_yeu_thich').select('masp').eq('phong_id',data.id).limit(200);if(f)data.mua_sam_don={...(data.mua_sam_don||{}),yeu_thich:f.map(x=>x.masp)};
 }
 return data;
}

// This read uses the authorized room and current epoch, never customer IDs supplied by the browser.
export async function ganHanMucKhach(db,a,b,data){
 if(!data||typeof data!=='object')return data;
 let q;try{q=await guest(db,a,b,'status');}catch(e){q={da_gui:null,ma_da_cap:[],luot:null,yeu_thich:data.favorites||[]};}
 // Album is explicitly shared by the employee, independent of the browsing quota.
 // Always authorize the exact device/room first; do not accept an album id from the client.
 let shopAlbum,shopVersion,shopAck;
 if(['start','read'].includes(a.op)&&process.env.ONLINE_SMARTSHOP_V19A2!=='0'){
  const source=a.payload?.mau_shop_nhan;
  const wants=typeof source==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(source);
  if(!q.gio||!q.phong||!q.luot){shopAlbum=[];if(wants)shopAck='retry';}
  else try{
   const d=await call(db,'online_mau_song_hanh_doc_v19a2',{p_link:a.token,p_bam:b,p_nguon:wants?source:null,p_phien_biet:String(a.payload?.mau_shop_phien||'').slice(0,100),p_lan_dau:a.op==='start'},4500);
   if(Array.isArray(d?.items)){shopAlbum=d.items;shopVersion=d.version;}
   if(wants)shopAck=['ok','invalid'].includes(d?.nhan)?d.nhan:'retry';
  }catch(e){if(wants)shopAck='retry';}
 }else if(['start','read'].includes(a.op)){
  if(!q.gio||!q.phong||!q.luot)shopAlbum=[];
  else try{
   const {data:g,error}=await db.from('online_gio_anh').select('updated_at').eq('id',q.gio).eq('share_token',a.token).eq('trang_thai','chia_se').gt('share_expires_at',new Date().toISOString()).maybeSingle().abortSignal(AbortSignal.timeout(2000));
   if(error)throw error;
   if(!g)shopAlbum=[];
   else {
    const version=String(g.updated_at||'');
    if(a.op==='start'||!version||a.payload?.mau_shop_phien!==version){
     const album=await call(db,'online_v2_xem_gio',{p_token:a.token},3500);
     shopAlbum=Array.isArray(album?.items)?album.items:[];shopVersion=version;
    }
   }
  }catch(e){/* Do not replace an already authorized album on a transient read failure. */}
 }
 const allowed=new Set(q.ma_da_cap||[]);
 const messages=(data.messages||[]).map(m=>m.the_san_pham&&!allowed.has(ma(m.the_san_pham.masp||m.masp))?{...m,the_san_pham:null,anh_het_han_v11:true}:m);
 return {...data,...(Array.isArray(data.messages)?{messages}:{}),favorites:q.yeu_thich,smartshop:{...(shopAck?{mau_shop_nhan:shopAck}:{}),...(shopAlbum!==undefined?{mau_shop_gui:shopAlbum,mau_shop_phien:shopVersion||null}:{}),luot:q.luot,cap_luc:q.cap_luc,da_gui:q.da_gui,mo_lai_luc:q.mo_lai_luc,ma_da_cap:q.ma_da_cap,quyen_luc:q.quyen_luc,items:q.items,yeu_thich:q.yeu_thich,trang_thai:q.trang_thai,ma_don:q.ma_don,don_cap_luc:q.don_cap_luc,ho_so:q.ho_so}};
}
export async function kiemTraTheKhach(db,a,b,card){
 const q=await guest(db,a,b,'status');
 const {data:m,error}=await db.from('online_tin_nhan').select('masp').eq('id',a.payload.tin_nhan_id).eq('phong_id',q.phong).maybeSingle();
 if(error||!card||!m||!q.ma_da_cap.includes(ma(m.masp)))throw fail('Ảnh thuộc lượt cũ; vào Xem lại ảnh hoặc cấp lại mẫu.',403);
 return card;
}
