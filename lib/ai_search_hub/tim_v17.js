import {maDaGuiV15} from './bo_nho_v15.js';
import {createHash} from 'node:crypto';
import {soDo20,boNhoQuaTang20,nhomGemini20} from './phan_loai_v20.js';
import {phanTichAnh18} from './anh_v18.js';
// Điều phối các truy vấn V2 có cấu trúc. Không nhận tham số RPC từ trình duyệt.
import {viet,noiBo,kichCo,ho,capNhatTuTin} from './ho_so_v17.js';
import {docCauHinhSize,duSoDo,goiYSize} from '../online_cau_hinh_size.js';
import {trongKhoangGiaV2} from '../../scripts/khoang_gia_v2.js';
import {sizeOnly,personal} from './hoi_thoai_v14.js';
const ma=s=>String(s||'').toUpperCase().trim();
const word=(q,x)=>(' '+q+' ').includes(' '+x+' ');
const alias=[
 ['KP','ao phao|khoac phao'],['DA','ao da|ao khoac da'],['TB','thu dong co be|thu dong be|ao thu dong be|ao thu dong co be'],['BK','bo dai keo khoa|bo dai khoa'],['TT','thu dong co tron'],['LB','len co be|len be|ao len co be'],['LC','len coc|len ngan tay'],['LT','len co tron|len tron|ao len co tron'],
 ['K','ao khoac'],['GT','giay the thao|giay thoi trang|sneaker|giay sneaker|the thao da|the thao luoi'],['GM','giay moi|giay luoi'],['GS','giay suc|giay lo|suc'],['GD','giay da|giay tay'],['DE','dep|sandal'],
 ['PB','polo|ao co be|phong co be|thun co be'],['PT','ao co tron|phong co tron|thun co tron'],['3LO','ao ba lo|ba lo nam|ao 3 lo'],['ST','so mi trang'],['SC','so mi coc|so mi ngan tay'],['SD','so mi dai'],['BC','bo coc'],
 ['QB','quan bo|jean|jeans|denim|bo rach'],['QV','quan vai|quan au|quan tay'],['QT','quan tho'],['QNI','quan ni'],['NG','quan ngo'],['SO','quan sooc|quan short']
];
export function nhomV2(c,cs){
 return c.groups.filter(g=>g.active).map(g=>({...g,items:g.items.filter(i=>i.active&&(!i.cs||['all',cs].includes(String(i.cs).toLowerCase()))).map(i=>({...i,code:ma(i.code)}))})).filter(g=>g.items.length);
}
function loai(g){return /giay|dep/.test(viet(g.name))?'giay':/quan/.test(viet(g.name))?'quan':'ao';}
export function docNhom(q,groups){
 const flat=groups.flatMap(g=>g.items.map(i=>({g,i})));
 // Chỉ dùng các mã thật đang bật trong V2, không giả định mọi shop có cùng mã.
 if(/\b(?:ao )?len\b/.test(q)&&/\b(dai tay|tay dai)\b/.test(q)&&!/\b(co tron|co be|len tron|len be)\b/.test(q)){
  const g=groups.find(g=>g.items.some(i=>/\blen\b/.test(viet(i.name))||['LT','LB','LC'].includes(i.code)));
  if(g){const subset=g.items.filter(i=>(/\blen\b/.test(viet(i.name))||['LT','LB'].includes(i.code))&&i.code!=='LC'&&!/\b(coc|ngan tay|tay ngan)\b/.test(viet(i.name))).map(i=>i.code);if(subset.length)return subset.length===1?{g,code:subset[0]}:{g,subset};}
 }
 if(/\bbo ni\b/.test(q)&&!/\b(khoa|chui)\b/.test(q)){
  const g=groups.find(g=>g.items.some(i=>/\bbo (?:dai|ni)\b/.test(viet(i.name))||['BK'].includes(i.code)));
  if(g){const subset=g.items.filter(i=>/\bbo (?:dai|ni)\b/.test(viet(i.name))||i.code==='BK').map(i=>i.code);return subset.length===1?{g,code:subset[0]}:{g,subset};}
 }

 const hit=flat.map(o=>({...o,len:Math.max(0,...[viet(o.i.name),...(alias.find(a=>a[0]===o.i.code)?.[1]||'').split('|')].filter(w=>w.length>=3&&word(q,w)).map(w=>w.length))})).filter(x=>x.len).sort((a,b)=>b.len-a.len);
 if(hit.length&&!((/\b(?:ao )?len\b/.test(q)&&!(/\b(tron|be|coc|ngan tay|dai tay)\b/.test(q)))&&['LB','LT','LC'].includes(hit[0].i.code)))return {g:hit[0].g,code:hit[0].i.code};
 const key=/\b(giay|day xa lach|sneaker|dep)\b/.test(q)?'giay':/\b(ao ret|ao am|ao dong|ao mua dong|ao len|ao giu nhiet|ao thu dong|ao lanh)\b/.test(q)?'ao ret':/\b(ao he|ao mua he|ao phong|ao thun|ao so mi|so mi)\b/.test(q)?'ao he':/\bquan\b/.test(q)?'quan':'';
 const candidates=/\b(ao phong|ao thun)\b/.test(q)?['PT','PB']:/\bso mi\b/.test(q)?['SC','ST','SD']:/\blen\b/.test(q)?['LB','LC','LT']:[];
 const g=groups.find(x=>word(q,viet(x.name)))||groups.find(x=>key&&viet(x.name).includes(key))||groups.map(x=>({x,n:x.items.filter(i=>candidates.includes(i.code)).length})).filter(x=>x.n).sort((a,b)=>b.n-a.n)[0]?.x;
 if(!g)return null;
 const subset=/\b(ao phong|ao thun)\b/.test(q)?['PT','PB']:/\bso mi\b/.test(q)?['SC','ST','SD']:/\b(?:ao )?len\b/.test(q)?g.items.filter(i=>/\blen\b/.test(viet(i.name))||['LB','LC','LT'].includes(i.code)).map(i=>i.code):null;
 return {g,subset};
}
const tien=s=>{
 const t=s.replace(/\s/g,''),v=parseFloat(t.replace(',','.'));
 return /tr/.test(t)?Math.round(v*1e6):/[.,]\d{3}/.test(t)?Number(t.replace(/\D/g,'')):Math.round(v*(v<10000?1000:1));
};
export function giaV17(txt,bien=50000){
 const q=String(txt).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/đ/g,'d').replace(/[–—]/g,'-').replace(/\b(?:cao |nang )?(?:khoang |tam )?\d+(?:[.,]\d+)?\s*(?:kg|can|cm|tuoi)\b/g,' ');
 const n='(\\d+(?:[.,]\\d+)*\\s*(?:trieu|tr|k|nghin|ngan|dong|d)?)';
 const a=q.match(new RegExp('(?:^|\\s)'+n+'\\s*(?:den|toi|-)\\s*'+n+'(?![a-z0-9])'));
 if(a&&(!/size\s*$/.test(q.slice(0,a.index)))&&(tien(a[1])>=100000||/tu |gia |nghin|ngan|trieu|\dk\b/.test(q)))return {min:tien(a[1]),max:tien(a[2])};
 const b=q.match(new RegExp('\\b(khoang|tam|khong qua|toi da|duoi|tren|tu|gia)\\s+'+n+'(?![a-z0-9])'));
 if(!b)return null;
 const v=tien(b[2]);if(!v||v>100000000)return null;
 if(/khoang|tam/.test(b[1]))return {min:Math.max(0,v-bien),max:v+bien};
 if(/khong qua|toi da|duoi/.test(b[1]))return {min:0,max:v-Number(b[1]==='duoi')};
 if(/tren|tu/.test(b[1]))return {min:v+Number(b[1]==='tren'),max:1e8};
 return {min:v,max:v};
}
export async function coAnh(code){
 const base=process.env.SUPABASE_URL||process.env.NEXT_PUBLIC_SUPABASE_URL;
 if(!base)throw Error('Thieu cau hinh anh');
 if(!code||/[/\\?#]/.test(code))return false;
 try{
  const r=await fetch(base.replace(/\/$/,'')+'/storage/v1/object/public/anhsanpham/'+encodeURIComponent(code)+'.JPG',{method:'HEAD',redirect:'error',signal:AbortSignal.timeout(2100)});
  if(!r.ok&&![400,404].includes(r.status))throw Error('ANH');
  return r.ok&&/^image\//.test(r.headers.get('content-type')||'');
 }catch{throw Error('Khong kiem tra duoc anh');}
}
const cardCode=x=>ma(x.masp);
async function mapGioiHan(items,n,fn){
 let i=0;const res=[];
 await Promise.all(Array.from({length:Math.min(n,items.length)},async()=>{while(i<items.length){const k=i++;res[k]=await fn(items[k]);}}));
 return res;
}
export async function timTheoV2({rpc,cs,ver,tuAnh,dk,items,daGui=[],limit=10,anh=coAnh,deadline=Infinity,choGiamQuanLy=false,anhBatch=null}){
 const daiDien=!dk.code, used=new Set(daGui.map(ma)),cards=[];
 let thieu=false;
 async function loc(item){
  const result=[];
  for(let offset=0;offset<20000;offset+=40){
   if(Date.now()+450>=deadline){thieu=true;break;}
   const args={p_diadiem:cs,p_nhomhang:item.code,p_size:dk.size||'',p_mausac:dk.mau||null,p_config_version:ver,p_offset:offset,p_limit:40};
   const sale=dk.mode==='discount';
   const rows=await rpc(sale?'online_giam_v17':'online_tim_v17',sale?{...args,...(choGiamQuanLy&&dk.size==='0'?{p_size:'38'}:{}),p_den_ngay:new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh'}).format(new Date())}:{...args,p_mode:dk.mode||'similar',p_form:dk.form||null,p_reference_price:dk.ref||0,p_source_masp:null});
   if(!Array.isArray(rows))throw Error('V2');
   const fit=rows.filter(x=>(!tuAnh||tuAnh.has(cardCode(x)))&&ma(x.nhomhang)===item.code&&!used.has(cardCode(x))&&x.active&&(!dk.form||ma(x.form)===dk.form)&&(!dk.size||Number(x.ton_sizes?.[dk.size]?.['ton_'+cs])>0));
   const fresh=fit.length?await rpc('online_v2_stock_priced',{p_masps:fit.map(cardCode),p_diadiem:cs}):[];
   const m=new Map(fresh.map(x=>[cardCode(x),x]));
   const list=[];
   for(const row of fit){
    const code=cardCode(row),f=m.get(code);
    if(!f?.active||f.gia_sau_km==null||!(+f.giale>0)||!(+f.gia_sau_km>=0&&+f.gia_sau_km<=+f.giale))continue;
    const admin=sale&&choGiamQuanLy&&String(row.giam_gia_nguon).toUpperCase()==='ADMIN_LOCK'&&+f.gia_sau_km<+f.giale;
    const pct=sale?Number(row.giam_gia_hieu_luc):0;
    if(sale&&!admin&&(!Number.isInteger(pct)||pct<=0||pct>100||String(row.giam_gia_nguon).toUpperCase()==='ADMIN_LOCK'))continue;
    const net=sale&&!admin?+f.giale-Math.round(+f.giale*pct/100):+f.gia_sau_km;
    if(sale&&net>+f.gia_sau_km||dk.gia&&!trongKhoangGiaV2(net,dk.gia))continue;
    const size=(dk.size?[dk.size]:Object.keys(f.ton_sizes||{})).find(k=>(/^(3[89]|4[0-8])$/.test(k)||(choGiamQuanLy&&dk.size==='0'&&k==='0'))&&Number(f.ton_sizes?.[k]?.['ton_'+cs])>0&&Number(row.ton_sizes?.[k]?.['ton_'+cs])>0);
    if(size)list.push({masp:code,size,size_hien_thi:dk.label||size,gia_bao:+f.giale,gia_sau_km:net,...(choGiamQuanLy?{ten:String(row.tensp||code),nhom:item.code}:{}),...(sale&&!admin?{giam_pct20:pct}:{}),...(daiDien?{nhom_v17:item.code,ten_v17:item.name}:{})});
   }
   const batch=anhBatch?40:daiDien?1:choGiamQuanLy?10:5;
   for(let i=0;i<list.length;i+=batch){
    if(Date.now()+350>=deadline){thieu=true;return result;}
    const part=list.slice(i,i+batch);
    const ok=anhBatch?await anhBatch(part.map(x=>x.masp)):await Promise.all(part.map(async x=>{try{return await anh(x.masp)}catch{thieu=true;return false}}));
    for(const [k,x] of part.entries())if(ok[k]&&!used.has(x.masp)){
     used.add(x.masp);result.push(x);if(result.length>=(daiDien?1:Math.min(10,limit)))return result;
    }
   }
   if(rows.length<40||offset+40>=Number(rows[0]?.total_count))break;
   if(offset===19960)thieu=true;
  }
  return result;
 }
 const groups=items.filter(i=>!dk.code||i.code===dk.code);
 for(const batch of await mapGioiHan(groups,3,loc))cards.push(...batch);
 return {cards:cards.slice(0,Math.min(10,limit)),thieu};
}
const reply=(answer,tim,cards=[],extra={})=>({answer,tim,cards,quick:true,source:'hub_v17_v2',...extra});
export async function tuVanV17(db,job,deadline,anh=coAnh){
 const txt=String(job.cau_hoi||''),q=viet(txt),cs=job.diadiem;
 if(!['cs1','cs2'].includes(cs)||job.masp||!q||personal(txt)||txt.length>240||/\b(nhan vien|doi tra|bao hanh|khieu nai|chot don|thanh toan|van chuyen|giao hang|ship|kiem tra don|tra hang|giu hang|phoi do|dam cuoi|ma san pham|tu van giup toi ma)\b/.test(q))return null;
 const rpc=async(n,p)=>{
  const ms=deadline-Date.now();if(ms<80)throw Error('HET_GIO');
  const {data,error}=await db.rpc(n,p).abortSignal(AbortSignal.timeout(Math.min(6500,ms)));
  if(error||data==null)throw Error(n);return data;
 };
 const h=job.ho_so||{},gift=h.doi_tuong==='nguoi_khac'||ho.test(q);
 const old=job.tim_v17||{};
 const photo=txt.startsWith('[Ảnh mẫu]');
 const docAnh=id=>rpc('online_doc_anh_v17',{p_tin:String(id),p_phong:job.phong_id,p_ai:true});
 let pic=photo?await docAnh(job.tin_id):null;
 const choNV=()=>reply('Em chưa xác định được món trong ảnh. Em chuyển nhân viên xem giúp anh nhé.',{},[],{handoff:true});
 if(photo&&!pic?.jpeg&&!pic?.nhom)return choNV();
 const explicit=kichCo(txt),patch=capNhatTuTin(txt);
 const ask=/\b(size|sai|co) (?:ao |quan |giay )?(?:bao nhieu|gi|nao|may)\b/.test(q)&&/\b(nho|biet|thuong|minh|toi|anh|chi)\b/.test(q);
 if(old.gid&&/\b(?:vua noi|noi roi|da bao|bao roi|khong nho)\b/.test(q)&&!/\d/.test(q)){
  const label=old.label||(!gift&&h['size_'+old.loai]);
  if(label&&!!gift===!!old.ho)return reply('Dạ, em nhớ '+({giay:'giày',ao:'áo',quan:'quần'}[old.loai]||'mẫu')+' size '+label+'. Anh muốn em gửi thêm mẫu theo yêu cầu vừa rồi ạ?',old);
 }
 if(ask&&!gift){
  const names=[['size_ao','áo'],['size_quan','quần'],['size_giay','giày']];
  const only=names.filter(([k])=>word(q,k.slice(5)));
  const data=(only.length?only:names).filter(([k])=>h[k]).map(([k,t])=>t+' '+h[k]);
  return reply(data.length?'Dạ, theo hồ sơ anh đã cung cấp, anh dùng '+data.join(', ')+'. Anh muốn xem mẫu nào ạ?':'Dạ, em chưa thấy anh xác nhận size này trong hồ sơ. Anh thường dùng size nào ạ?');
 }
 const tiep=!!old.gid&&/^(?:anh |chi |em |minh )?(?:vua noi roi ma|noi roi ma|gui luon|cho xem nua|tiep|nua|ok|dung vay|uh|u|gui them di)$/.test(q);
 const more=/\b(doi kieu|loai khac|cac kieu|cac loai|tat ca|gia re|hang re|mau re|re tien|tiet kiem|khuyen mai|sale|thanh ly)\b/.test(q)||!!old.moi_giam20&&/^(co|vang|dong y)$/.test(q)||tiep||/\b(gui tiep|xem tiep|them|mau khac|khac nua|tiep di|dung roi|gui di|gui lai|xem lai|re hon|cao cap hon|dat hon|hang xa|giam gia|hang moi)\b/.test(q);
 const again=/\b(gui lai|xem lai)\b/.test(q);
 const selection=txt.trim().match(/^ch[oọ]n ki[eể]u\s+([a-z0-9_.-]{1,24})(?=\s|$)/i);
 const one=sizeOnly(txt)||q.match(/\b(?:giay|day xa lach|sneaker|dep)(?: [a-z]+){0,5} (3[89]|4[0-8])\b(?! (?:kg|can|tuoi|nghin|ngan|trieu|k|tr))(?!.{0,5}\bden \d)/)?.[1]||q.match(/\b(?:size|sai|sz|co)\s*([2-8]xl|xxxl|xxl|xl|s|m|l|\d\d)\b/)?.[1];
 const range=giaV17(txt,Math.min(500000,Math.max(0,Number(process.env.ONLINE_BIEN_GIA_V17||50000)||0)));
 if(!old.gid&&Object.keys(patch).some(k=>k.startsWith('size_'))&&!/\b(tim|chon|gui|xem|lay|mua|co mau)\b/.test(q)&&!gift){
  return reply('Dạ, em đã ghi nhận thông tin size của anh. Anh muốn xem mẫu nào ạ?');
 }
 const soDo=gift?boNhoQuaTang20(job,txt,old):h;
 const freshBody=Object.keys(soDo20(txt)).length>0||patch.chieu_cao||patch.can_nang;
 const giftChange=gift&&!old.ho;
 const ordinal=/^(?:so |mau |kieu |anh )?\d{1,2}$/.test(q)&&old.lua_chon?.length;
 if(!job.nhomLon19&&!job.maNhom19&&!photo&&!ordinal&&!selection&&!more&&!one&&!range&&!freshBody&&!giftChange&&!/^(da|moi|suc|thoi trang)$/.test(q)&&!/\b(ao|polo|quan|giay|day xa|dep|jean|jeans|sneaker|so mi|sandal|the thao|den|trang|mau|form|kieu|tron|be|khoac|len|bo ni|bo dai|bo coc|tim|xem|gui)\b/.test(q))return null;
 // Chi tiết thị giác ngoài bộ lọc đi tiếp theo luồng Gemini/SigLIP V1.6.
 if(!job.maNhom19&&!selection&&/\b(rach|ao phong hinh|ao thun hinh|in hinh|hoa tiet|ke soc|ke caro|rui|theu|logo|mui tron|mom dai|khong lay|khong thich|tru mau)\b/.test(q))return null;
 const [cfg,meta]=await Promise.all([rpc('online_tkn_v2_get_config_v331',{}),rpc('ai_hub_cau_hinh_v10',{p_diadiem:cs})]);
 if(String(cfg.version)!==String(meta.phien_ban))return reply('Shop vừa thay đổi nhóm hàng. Anh nhắn lại giúp em nhé.');
 const allowed=new Set(meta.nhom.map(x=>ma(x.manhom)));
 const groups=nhomV2(cfg.config,cs).map(g=>({...g,items:g.items.filter(i=>allowed.has(i.code))})).filter(g=>g.items.length);
 const prev=groups.find(g=>g.id===old.gid&&(!old.code||g.items.some(i=>i.code===old.code)));
 let found=docNhom(q,groups);
 // Chuyển sang mua hộ có thể làm RPC cũ xóa trạng thái tìm. Khôi phục duy nhất nhóm hỏi ngay trước đó.
 if(!found&&gift&&!prev&&(giftChange||freshBody)){
  for(const m of (job.hoi_thoai_khach||job.hoi_thoai||[]).slice(-12).reverse()){
   if(m.nguoi_gui!=='customer'||m.masp||String(m.id)===String(job.tin_id))continue;
   const d=docNhom(viet(m.noi_dung),groups);if(d){found=d;break;}
  }
 }
 let usage20;
 if(!found&&!photo&&!selection&&!job.maNhom19&&!job.nhomLon19&&!freshBody&&!one&&(!prev||/\b(ao|quan|giay|dep|len|bo ni|bo dai)\b/.test(q))&&/\b(tim|xem|gui|ao|quan|giay|dep|len|bo|co)\b/.test(q)){
  const d=await nhomGemini20(txt,groups,old,deadline);if(d){found=d;usage20=d.usage;}
 }
 if(job.nhomLon19){
  const g=groups.find(x=>x.id===job.nhomLon19);
  if(!g)return reply('Nhóm này hiện chưa mở tư vấn.');
  found={g};
 }
 if(job.maNhom19){
  const g=groups.find(x=>x.items.some(i=>i.code===job.maNhom19));
  if(!g)return reply('Nhóm này hiện chưa mở tư vấn tại cơ sở của anh. Anh muốn em tìm nhóm khác không ạ?');
  found={g,code:job.maNhom19};
 }
 if(photo){
  if(!pic.nhom){pic=await phanTichAnh18({rpc,pic,job,meta,deadline});if(!pic)return choNV();}
  const code=ma(pic.nhom),g=groups.find(x=>x.items.some(i=>i.code===code));
  if(!g)return choNV();
  found={g,code};
 }
 if(freshBody&&prev&&explicit.size_giay&&old.loai!=='giay'&&!/\b(tim|gui|xem|chon)\b/.test(q))found=null;
 const pick=selection?ma(selection[1]):prev&&old.lua_chon?.[Number(q.match(/^(?:so |mau |kieu |anh )?(\d{1,2})$/)?.[1])-1];
 if(pick){
  const g=groups.find(x=>x.items.some(i=>i.code===pick));
  if(!g)return reply('Kiểu này hiện không còn trong danh sách tư vấn của cơ sở. Anh muốn xem kiểu nào khác ạ?');
  found={g,code:pick};
 }
 if(!found&&prev&&old.loai==='giay'&&/^(?:loai |kieu )?(?:the thao|thoi trang|da|moi|suc)(?: size \d{2})?$/.test(q)){
  const code=/the thao|thoi trang/.test(q)?'GT':word(q,'da')?'GD':word(q,'moi')?'GM':'GS';
  if(prev.items.some(x=>x.code===code))found={g:prev,code};
 }
 if(!found&&prev&&/^(?:co )?(tron|be)$/.test(q)){
   const k=old.subset?.includes('LT')?(q.endsWith('tron')?'LT':'LB'):(q.endsWith('tron')?'PT':'PB');
   if(prev.items.some(i=>i.code===k))found={g:prev,code:k};
 }
 // Generic request after choosing one subtype means continue that subtype unless explicitly broadening.
 if(found&&!found.code&&found.g.id===prev?.id&&old.code&&(!found.subset||found.subset.includes(old.code))&&!/\b(cac kieu|loai khac|doi kieu|tat ca|cac loai)\b/.test(q))found={g:found.g,code:old.code};
 if(found&&!found.code&&found.g.id===prev?.id&&old.code&&old.loai==='giay'&&one&&/^(?:(?:anh|toi|minh) )?(?:di )?giay (?:(?:size|sai|co) )?\d{2}$/.test(q))found.code=old.code;
 if(!found&&prev&&!one&&!freshBody&&!pick&&/\b(ao|quan|giay|dep|len|bo ni|bo dai)\b/.test(q)&&/\b(tim|gui|xem|mua|co)\b/.test(q))return reply('Anh muốn xem loại nào cụ thể ạ? Em chưa xác định được nhóm hàng này.',old,[],usage20?{usage:usage20,phanLoaiGemini:true}:{});
 const colorQ=viet(txt.toLowerCase().replace(/đến(?=\s*\d)/g,' ').replace(/\bden (?=\d)/g,' ')).replace(/\bthoi trang\b/g,' ').trim();
 const mau=!photo&&!pick&&meta.mau.filter(c=>viet(c.tenmau).length>=2&&word(colorQ,viet(c.tenmau))).sort((a,b)=>b.tenmau.length-a.tenmau.length)[0];
 const form=({rong:'RONG',vua:'VUA',om:'BO',bo:'BO'})[q.match(/\b(?:form|dang) (rong|vua|om|bo)\b/)?.[1]];
 if(!found&&!(prev&&(one||more||range||mau||form||freshBody||giftChange)))return null;
 const g=found?.g||prev, type=loai(g);

 const same=!pick&&!photo&&g.id===old.gid&&!!old.ho===!!gift&&(!found?.code||!old.code||found.code===old.code);
 const dk={...(same?old:{}),gid:g.id,loai:type,ho:gift,lich_nhom20:(old.lich_nhom20||[]).slice(-30)};
 delete dk.sp19;delete dk.phoi;delete dk.thi_giac;
 if(gift)dk.so_do_ho20=soDo;
 if(!same&&g.id===old.gid&&!!old.ho===!!gift){for(const k of ['mau','form','gia','mode','ref','gia_moc'])if(old[k]!=null)dk[k]=old[k];}

 if(photo)dk.anh_id=String(job.tin_id);
 else if(found&&!more)delete dk.anh_id;
 if(!found&&old.code&&old.loai==='giay'&&word(q,'da')&&/the thao/.test(q))dk.da=true;
 if(range||mau||form||one&&!pick)dk.da_xem=[];
 if(!same&&type===old.loai&&!!old.ho===!!gift&&old.label){dk.label=old.label;dk.size=old.size;}
 delete dk.lua_chon;delete dk.luc;
 if(found){dk.code=found.code||'';dk.subset=found.subset||null;if(!same||again)dk.da_xem=[];}
 const revisit=!!found?.code&&!pick&&!photo&&((old.lich_nhom20||[]).includes(found.code)&&(old.code!==found.code||old.het20&&!more)||again);
 if(revisit){dk.code='';dk.subset=[found.code];dk.da_xem=[];dk.xac_nhan20=true;}
 else if(pick)delete dk.xac_nhan20;

 if(!found&&/\b(doi kieu|loai khac|cac kieu|cac loai|tat ca)\b/.test(q)){dk.code='';dk.da_xem=[];}
 if(!dk.code&&old.lua_chon?.length===1&&more&&!found&&/^(dung roi|dung vay|ok|gui di|gui luon)$/.test(q)){dk.code=old.lua_chon[0];delete dk.xac_nhan20;}
 if(!dk.code&&old.lua_chon?.length>1&&word(q,'dung roi')&&!found)return reply('Anh chọn giúp em một kiểu bằng nút bên dưới ảnh hoặc nhắn tên loại nhé.');
 if(mau)dk.mau=mau.mamau;
 if(form)dk.form=form;
 if(range){if(range.min>range.max)return reply('Anh muốn xem từ mức giá thấp đến mức nào ạ?');dk.gia=range;dk.mode='similar';}
 if(/\b(re hon|cao cap hon|dat hon)\b/.test(q)){
  dk.ref=old.gia_moc||range?.max;
  if(!dk.ref)return reply('Anh muốn em so với mức giá bao nhiêu ạ?',dk);
  dk.mode=word(q,'re hon')?'cheaper':'premium';delete dk.gia;
 }
 if(/\b(giam gia|hang xa|khuyen mai|sale|thanh ly)\b/.test(q)||old.moi_giam20&&/^(ok|co|vang|dung roi|gui di|gui luon|dong y)$/.test(q)){dk.mode='discount';delete dk.moi_giam20;}
 if(found&&!same&&!range&&!/\b(giam gia|hang xa|khuyen mai|sale|thanh ly)\b/.test(q)&&old.mode==='discount')delete dk.mode;

 const direct=pick?null:explicit['size_'+type]||one||q.match(/\b([2-8]xl|xxl|xxxl|xl)\b/)?.[1];
 const label=direct||dk.label||(!gift&&h['size_'+type]);
 if(gift&&freshBody&&!direct&&dk.uoc){delete dk.size;delete dk.uoc;}
 if(label){
  dk.size=noiBo(label,type);dk.label=ma(label);
  if(!dk.size)return reply('Anh xác nhận giúp em size '+(type==='giay'?'giày':type==='quan'?'quần':'áo')+' cần tìm nhé.',{...dk,label:''});
 }else if(type!=='giay'&&(duSoDo(soDo)||Number.isFinite(soDo?.can_nang))){
  const c=await docCauHinhSize(db,AbortSignal.timeout(1600));
  const row=c.noi_dung.can_nang[0];
  dk.size=duSoDo(soDo)?goiYSize(c.noi_dung,soDo)[0]||'':(row.den===null||soDo.can_nang<row.den||row.bao_gom_den&&soDo.can_nang===row.den)?String(row.tu_size):'';
  dk.uoc=!!dk.size;
 }
 if(direct)dk.uoc=false;
 if(found?.code==='GT'&&/\b(?:the thao|thoi trang|giay) da\b/.test(q))dk.da=true;
 if(!dk.code&&pick==null&&found)delete dk.da;
 if(dk.anh_id&&!dk.size)return reply('Em đã nhận ảnh. '+(gift?'Người anh mua hộ':'Anh')+' thường '+(type==='giay'?'đi giày':'mặc '+(type==='quan'?'quần':'áo'))+' size nào để em lọc mẫu tương tự ạ?',dk,[],{usage:pic?.usage,phanLoaiGemini:true,source:'hub_v17_anh'});
 if(!dk.size&&(dk.code||dk.mode==='discount'))return reply('Dạ, '+(gift?'người anh mua hộ':'anh')+' thường '+(type==='giay'?'đi giày':'mặc '+(type==='quan'?'quần':'áo'))+' size bao nhiêu ạ?',dk);
 const limit=pick||!dk.code?(job.gioiHan19||10):Math.min(job.gioiHan19||10,Number(q.match(/\b(\d{1,2}) (?:mau|doi|chiec|cai)\b/)?.[1])||10);
 let items=g.items.filter(i=>dk.code?i.code===dk.code:!dk.subset||dk.subset.includes(i.code));
 if(!dk.code&&type==='giay'&&!word(q,'dep'))items=items.filter(i=>i.code!=='DE'&&!/^dep\b/.test(viet(i.name)));
 if(!dk.code&&more&&!again&&!found&&!mau&&!range&&!one&&!form)items=items.filter(i=>!dk.da_xem?.includes(i.code));
 if(!items.length){dk.da_xem=[];items=g.items.filter(i=>!dk.subset||dk.subset.includes(i.code));}
 if(!items.length)return reply('Anh muốn xem kiểu nào khác trong nhóm này ạ?',dk);
 let tuAnh;
 if(dk.anh_id){
  const v=pic||await docAnh(dk.anh_id);
  if(ma(v?.nhom)!==dk.code)return reply('Ảnh không còn dùng được. Anh gửi lại ảnh hoặc nhắn tên kiểu nhé.',{});
  if(v.vector?.length===768){
  try{const hits=await rpc('ai_hub_loc_nhom_v10',{p_vectors:['['+v.vector.map(x=>x.toPrecision(9)).join(',')+']'],p_diadiem:cs,p_nhomhang:'',p_size:dk.size||'',p_form:dk.form||null,p_mausac:dk.mau||null,p_mode:'similar',p_reference_price:0,p_source_masp:null,p_offset:0,p_limit:40,p_config_version:meta.phien_ban,p_nhom_ai:[dk.code]});
  tuAnh=new Set(hits.filter(x=>x.active&&ma(x.nhomhang)===dk.code&&Number(x.diem_thi_giac)>0).map(cardCode));}catch{tuAnh=undefined;}
  }
 }
 const key=createHash('sha256').update(JSON.stringify([g.id,dk.code,dk.code?null:dk.subset,dk.size,dk.mau,dk.form,dk.gia,dk.mode,dk.ref,dk.ho,dk.anh_id])).digest('hex').slice(0,24);
 const sameScope=old.khoa20===key&&!again&&!revisit;
 dk.khoa20=key;dk.da_gui20=sameScope?(old.da_gui20||[]):(!old.khoa20&&more&&!again&&(old.code===dk.code||old.sp19?.nhom===dk.code)?[...maDaGuiV15(job)].slice(0,100):[]);
 dk.lich_nhom20=[...new Set([...(dk.lich_nhom20||[]),...(dk.code?[dk.code]:[])])].slice(-30);
 let {cards,thieu}=await timTheoV2({rpc,cs,ver:cfg.version,tuAnh,dk,items,daGui:dk.da_gui20,limit,anh,deadline});
 if(!thieu&&!tuAnh&&cards.length<limit&&Date.now()+3500<deadline){
  const cs2=cs==='cs1'?'cs2':'cs1';
  const allowed2=new Set(nhomV2(cfg.config,cs2).flatMap(g=>g.items.map(i=>i.code)));
  const pending=items.filter(i=>allowed2.has(i.code)&&(dk.code||!cards.some(x=>x.nhom_v17===i.code)));
  if(pending.length){
   try{
    const add=await timTheoV2({rpc,cs:cs2,ver:cfg.version,dk,items:pending,daGui:[...dk.da_gui20,...cards.map(cardCode)],limit:limit-cards.length,anh,deadline});
    cards.push(...add.cards);thieu=add.thieu;
   }catch{thieu=true;}
  }
 }

 const extra20={again:true,...(usage20?{usage:usage20,phanLoaiGemini:true}:{})};
 if(!cards.length&&!thieu&&!tuAnh&&dk.code&&dk.mode!=='discount'&&(range||/\b(gia re|hang re|mau re|tiet kiem|re tien)\b/.test(q))){
  const offer=await timTheoV2({rpc,cs,ver:cfg.version,dk:{...dk,mode:'discount'},items,limit:1,anh,deadline});
  if(offer.cards.length){dk.moi_giam20=true;return reply('Dạ, shop có mẫu giảm giá phù hợp khoảng này. Anh muốn em gửi các mẫu đó không ạ?',dk);}
 }

 if(dk.anh_id&&!tuAnh&&cards.length)return reply('Em nhận định ảnh thuộc nhóm '+items[0].name+'. Em gửi các mẫu cùng nhóm, đúng size để anh tham khảo; chưa xác nhận giống hệt ảnh.',dk,cards,{usage:pic?.usage,phanLoaiGemini:true,source:'hub_v17_anh'});
 if(dk.anh_id&&!tuAnh&&!cards.length)return reply('Em đã nhận dạng nhóm trong ảnh nhưng chưa tìm được mẫu cùng nhóm và size. Anh muốn đổi size hoặc nhờ nhân viên xem ảnh không ạ?',dk,[],{usage:pic?.usage,phanLoaiGemini:true,source:'hub_v17_anh'});
 if(tuAnh&&cards.length){dk.thi_giac=true;return reply('Em gửi anh mẫu '+items[0].name+' để so với ảnh. Anh thấy kiểu nào gần nhất ạ?',dk,cards,{...extra20,usage:pic?.usage,phanLoaiGemini:!!pic?.usage,source:pic?.usage?'hub_v17_anh':'hub_v15_siglip'});}
 if(tuAnh&&!cards.length)return reply('Em chưa thấy thêm mẫu gần ảnh đáp ứng các điều kiện vừa chọn. Anh muốn đổi điều kiện nào hay nhờ nhân viên xem ảnh ạ?',dk,[],{usage:pic?.usage,phanLoaiGemini:true,source:'hub_v17_anh'});
 if(!cards.length){
  if(!thieu)dk.het20=true;
  if(thieu)return reply('Em chưa kiểm tra hết danh sách trong lượt này. Anh muốn em kiểm tra tiếp không ạ?',dk);
  if(dk.code&&dk.da_gui20.length)return reply('Dạ, em đã gửi hết các mẫu mới tìm được theo lựa chọn này. Anh muốn xem lại các mẫu vừa gửi, đổi màu, giá hoặc xem kiểu khác ạ?',dk);
  return reply('Dạ, em chưa thấy mẫu đáp ứng đủ điều kiện. Anh muốn thử kiểu tương đương, đổi màu hoặc khoảng giá không ạ?',dk);
 }
 delete dk.het20;
 dk.gia_moc=cards[0].gia_bao;
 if(dk.code&&!dk.anh_id&&!tuAnh&&dk.mode!=='discount'&&(range||/\b(gia re|hang re|mau re|tiet kiem|re tien)\b/.test(q))&&Date.now()+3500<deadline){
  try{const offer=await timTheoV2({rpc,cs,ver:cfg.version,dk:{...dk,mode:'discount'},items,limit:1,anh,deadline:Math.min(deadline,Date.now()+2800)});if(offer.cards.length)dk.moi_giam20=true;}catch{}
 }
 if(!dk.code){
  dk.da_xem=[...new Set([...(dk.da_xem||[]),...cards.map(c=>c.nhom_v17)])].slice(-80);
  return reply((dk.xac_nhan20?'Anh muốn xem lại kiểu này đúng không ạ? Anh bấm “Chọn kiểu này” hoặc nhắn đúng rồi nhé.':'Anh xem các kiểu dưới đây và bấm “Chọn kiểu này” giúp em nhé.')+(!dk.size?' Em đang gửi ảnh để anh chọn kiểu trước, chưa chọn theo size.':''),dk,cards,{source:'hub_v17_nhom',...extra20});
 }
 return reply('Dạ, em gửi anh '+cards.length+' mẫu '+items[0].name+(dk.uoc?' theo size tham khảo của bảng shop':'')+'. '+(dk.da?'Em cần đối chiếu thêm chất liệu da từng đôi. ':'')+'Anh thích mẫu nào ạ?'+(dk.moi_giam20?' Shop còn có mẫu giảm giá trong khoảng phù hợp, anh muốn em gửi không ạ?':''),dk,cards,extra20);
}
