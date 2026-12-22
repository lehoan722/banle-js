import {createHash} from 'node:crypto';
import {nhomV2,timTheoV2} from './ai_search_hub/tim_v17.js';
import {viet,noiBo} from './ai_search_hub/ho_so_v17.js';
import {docCauHinhSize,goiYSize} from './online_cau_hinh_size.js';
const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const ma=x=>String(x||'').trim().toUpperCase();
export const kind=g=>/giay|dep/.test(viet(g.name))?'giay':/quan/.test(viet(g.name))?'quan':'ao';
export const scopeOf=(ver,cs,g,dk)=>createHash('sha256').update(JSON.stringify([String(ver),cs,g.id,dk.code,dk.size,dk.mau||'',dk.form||'',dk.gia||null,dk.mode])).digest('hex');
async function call(db,n,p,ms=7000){
 const {data,error}=await db.rpc(n,p).abortSignal(AbortSignal.timeout(ms));
 if(error){if(['P0001','42501'].includes(error.code))throw fail(error.message,error.code==='42501'?403:400);console.error('SmartShop RPC',n,error.code);throw fail('Chưa tải được mua sắm. Thử lại hoặc nhắn shop.',503);}
 return data;
}
const guest=(db,a,b,lenh,data={})=>call(db,'online_mua_sam_khach_v1',{p_link:a.token,p_bam:b,p_lenh:lenh,p_data:data},9000);
export async function muaSamKhach(db,a,b){
 if(process.env.ONLINE_MUA_SAM_V1==='0')throw fail('Shop tạm tắt tự mua sắm.',403);
 const op=a.op.slice(3),p=a.payload||{};
 if(['draft','select','favorite','submit'].includes(op)){
  if(['select','favorite'].includes(op)&&(!/^[\p{L}\d_.+ /()-]{1,100}$/u.test(String(p.masp))||! /^(3[89]|4[0-8])$/.test(String(p.size))))throw fail('Chọn mẫu và size hợp lệ.');
  return guest(db,a,b,op,{masp:ma(p.masp),size:String(p.size||'')});
 }
 const ctx=await guest(db,a,b,'context');
 if(!['cs1','cs2'].includes(ctx.cs))throw fail('Chưa xác định cơ sở.');
 const [cfg,meta]=await Promise.all([call(db,'online_tkn_v2_get_config_v331',{}),call(db,'ai_hub_cau_hinh_v10',{p_diadiem:ctx.cs})]);
 if(String(cfg.version)!==String(meta.phien_ban))throw fail('Danh mục vừa thay đổi, mở lại mua sắm.',409);
 const allowed=new Set(meta.nhom.map(x=>ma(x.manhom)));
 const groups=nhomV2(cfg.config,ctx.cs).map(g=>({...g,items:g.items.filter(i=>allowed.has(i.code))})).filter(g=>g.items.length);
 const colors=(meta.mau||[]).map(c=>({code:String(c.mamau),name:String(c.tenmau)}));
 if(op==='menu')return {groups:groups.map(g=>({id:g.id,name:g.name,kind:kind(g),items:g.items.map(i=>({code:i.code,name:i.name}))})),colors,profile:ctx.ho_so||{},size_khoa:ctx.size_khoa,da_gui:ctx.da_gui};
 if(op!=='search')throw fail('Yêu cầu không hợp lệ.');
 const g=groups.find(g=>String(g.id)===String(p.gid)),item=g?.items.find(i=>i.code===ma(p.code));
 if(!item)throw fail('Nhóm hàng không còn mở.');
 const k=kind(g),h=ctx.ho_so||{},profile={};
 if(h.doi_tuong==='nguoi_khac'&&p.self!==true)throw fail('Xác nhận mua cho bản thân hoặc nhắn shop để mua hộ.');
 let size=ctx.size_khoa?.[k]||noiBo(h['size_'+k],k);
 if(size){if(p.size&&noiBo(p.size,k)!==size)throw fail('Size mua sắm đã được cố định theo hồ sơ. Nhắn shop nếu muốn size khác.');}
 else if(p.size){
  size=noiBo(p.size,k);if(!size)throw fail('Size không hợp lệ.');
  profile['size_'+k]=String(p.size).trim().toUpperCase();
 }else if(k!=='giay'){
  const chieu_cao=Number(p.chieu_cao||h.chieu_cao),can_nang=Number(p.can_nang||h.can_nang);
  if(!(chieu_cao>=50&&chieu_cao<=250&&can_nang>=10&&can_nang<=300))throw fail('Nhập chiều cao, cân nặng hoặc size thường mặc.');
  size=goiYSize((await docCauHinhSize(db,AbortSignal.timeout(3000))).noi_dung,{chieu_cao,can_nang})[0];
  if(p.chieu_cao||p.can_nang)Object.assign(profile,{chieu_cao,can_nang});
 }
 if(!size)throw fail('Anh/chị nhập size thường dùng.');
 const min=p.min==null||p.min===''?0:Number(p.min),max=p.max==null||p.max===''?100000000:Number(p.max);
 if(!Number.isSafeInteger(min)||!Number.isSafeInteger(max)||min<0||max>100000000||min>max)throw fail('Khoảng giá không hợp lệ.');
 const mau=p.mau?colors.find(c=>c.code===p.mau)?.code:null;
 if(p.mau&&!mau)throw fail('Màu không có trong danh mục.');
 if(p.form&&!['RONG','VUA','BO'].includes(p.form))throw fail('Kiểu dáng không hợp lệ.');
 const dk={code:item.code,size,label:h['size_'+k]||profile['size_'+k]||size,mau,form:p.form||null,gia:{min,max},mode:p.sale===true?'discount':'similar'};
 const scope=scopeOf(cfg.version,ctx.cs,g,dk),prev=await guest(db,a,b,'history',{scope});
 // Opening the same search again displays already issued cards without spending images.
 if(prev.cards.length&&p.next!==true)return {...prev,cards:prev.cards.slice(-10),scope,size,history:true};
 if(prev.da_gui>=100)return {cards:[],da_gui:100,scope,size};
 const task=await guest(db,a,b,'begin_search',{luot:ctx.luot,dem:prev.da_gui});
 const deadline=Date.now()+14000,limit=Math.min(10,100-prev.da_gui);
 const rpc=(n,params)=>call(db,n,params,Math.max(100,Math.min(6500,deadline-Date.now())));
 const {cards,thieu}=await timTheoV2({rpc,cs:ctx.cs,ver:cfg.version,dk,items:[item],daGui:prev.cards.map(c=>c.masp),limit,deadline});
 const safe=cards.map(c=>({masp:c.masp,size:c.size,size_hien_thi:c.size_hien_thi,gia_bao:c.gia_bao,gia_sau_km:c.gia_sau_km,...(c.giam_pct20?{giam_pct20:c.giam_pct20}:{})}));
 const result=await guest(db,a,b,'issue',{scope,luot:ctx.luot,dem:prev.da_gui,tac_vu:task.tac_vu,kind:k,size,profile,cards:safe});
 return {...result,scope,size,thieu};
}
export async function muaSamNhanVien(db,u,a,rpc){
 const d=await rpc(db,'online_tuong_tac_nhan_vien_v32b',{p_nhan_vien_uid:u.uid,p_thao_tac:'detail',p_phong_id:a.room,p_du_lieu:{}});
 if(!d?.is_open||d.id!==a.room)throw fail('Không có quyền cấp ảnh cho phòng này.',403);
 return rpc(db,'online_mua_sam_cap_han_v1',{p_room:a.room});
}
export async function ganMuaSam(db,data,op){
 // Only attach metadata to rooms already authorized by the legacy employee RPC.
 const rows=op==='list'&&Array.isArray(data)?data:op==='detail'&&data?.id?[data]:[];
 const ids=[...new Set(rows.map(r=>r.gio_id).filter(Boolean))];
 if(ids.length){
  const {data:h,error}=await db.from('online_mua_sam_han_v1').select('gio_id,da_gui').in('gio_id',ids);
  if(!error){const by=new Map((h||[]).map(x=>[x.gio_id,x.da_gui]));for(const r of rows)r.mua_sam_da_gui=by.get(r.gio_id)??0;}
 }
 if(op==='detail'&&rows.length){
  const {data:d,error}=await db.from('online_mua_sam_don_v1').select('items,trang_thai,ma_don,yeu_thich').eq('phong_id',data.id).maybeSingle();
  if(!error&&d)data.mua_sam_don=d;
 }
 return data;
}
