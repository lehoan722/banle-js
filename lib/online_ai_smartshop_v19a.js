import {viet,noiBo,ho,kichCo} from './ai_search_hub/ho_so_v17.js';
import {docQuyTac,khop} from './ai_search_hub/quy_tac_v19.js';
import {docHoc} from './ai_search_hub/hoc_v16.js';
import {nhomGemini20,soDo20} from './ai_search_hub/phan_loai_v20.js';
import {docNhom,giaV17} from './ai_search_hub/tim_v17.js';
import {kho,giaOK} from './ai_search_hub/ton_mau_v19.js';
import {menuAi19a} from './online_mua_sam_v1.js';
import {ganHanhDong19a,hanhDong19a} from '../scripts/online_ai_hanh_dong_v19a.js';
const ma=x=>String(x||'').trim().toUpperCase();
const output=(answer,a=null,tim={})=>({answer:ganHanhDong19a(answer,a),cards:[],quick:true,source:'smartshop_v19a',smart19a:true,tim});
const product=/\b(tim|xem|mau|san pham|hang|size|sai|sz|ao|quan|giay|dep|polo|jean|jeans|sneaker|phoi|mac|mua|ton|con hang|het hang)\b/;
const policy=/\b(doi tra|bao hanh|chinh sach|phi ship|phi van chuyen|thanh toan|chuyen khoan|dia chi|gio mo cua|tich diem|tru diem|doi hang|tra hang|khieu nai|gap nhan vien|nhan vien tu van)\b/;
const similar=/\b(giong|tuong tu|mau khac|them mau|gui them|re hon|dat hon|cao cap hon|kieu nay|giong vay|giong nay)\b/;
const follow=/\b(mau|size|sai|sz|re hon|dat hon|them|tiep|khac|rong|om|vua|den|trang|xanh|do|ghi|nau|tim|het|con|gia|bao nhieu|kg|cm)\b/;
const rawSize=q=>q.match(/\b(?:size|sai|sz|co)\s*([2-8]\s*x(?:\s*l)?|xxxl|xxl|xl|mo|lo|et|s|m|l|\d{2})\b/)?.[1]||q.match(/\b([2-8]\s*x(?:\s*l)?|xxxl|xxl|xl)\b/)?.[1]||q.match(/^(\d{2}|s|m|l|mo|lo|et)$/)?.[1]||'';
export function maThamChieu19a(text,masp){
 const matches=String(text||'').match(/[A-Z0-9]+(?:-[A-Z0-9]+)+(?:\.[A-Z0-9]*)?/gi)||[];
 return ma(matches.find(x=>/\d/.test(x.split('-')[0])&&/^[A-Z]/i.test(x.split('-')[1]||''))||masp).replace(/\.$/,'');
}
async function rpc(db,n,p){const {data,error}=await db.rpc(n,p).abortSignal(AbortSignal.timeout(4500));if(error)throw Error('TRA_CUU');return data;}
export async function tuVanSmart19a(db,job,{menu=menuAi19a,call=rpc,rules=null,learn=docHoc,classify=nhomGemini20}={}){
 const txt=String(job.cau_hoi||''),q=viet(txt),old=job.tim_v17?.smart19a||{};
 if(/^khach gui don chon mua\b/.test(q))return output('Dạ, đơn chọn mua đã được ghi nhận. Shop sẽ kiểm tra hàng, xác nhận thanh toán và giao nhận. Anh có thể tiếp tục mua sắm.');
 if(/\b(gio hang|chot don|dat hang|gui don|chon mua|lay luon|giu hang)\b/.test(q)&&!maThamChieu19a(txt,job.masp)&&!policy.test(q))return output('Anh mở giỏ hàng, kiểm tra size và số lượng rồi chọn Xác nhận đặt hàng. Nếu chưa có thông tin liên hệ, trang sẽ yêu cầu tên và số điện thoại trước khi gửi đơn. Chưa thanh toán hay trừ điểm tại bước này.',{op:'cart'});
 if(policy.test(q)&&!job.masp)return null;
 let ref=maThamChieu19a(txt,job.masp);
 const raw=rawSize(q);
 const explicitTopic=/\b(ao|quan|giay|dep|polo|jean|jeans|sneaker|so mi|bo coc|bo dai|len)\b/.test(q);
 const isPhoto=txt.startsWith('[Ảnh mẫu]');
 const c=rules||await docQuyTac(db).then(x=>x.c).catch(()=>null);
 const rule=c&&khop(c.bai||[],q);
 if(!ref&&rule?.loai==='nhan_vien')return {...output('Dạ, em chuyển yêu cầu này để nhân viên shop hỗ trợ anh nhé.'),handoff:true};
 if(!ref&&rule?.loai==='tra_loi'&&!/\b(gia|ton kho|con hang|het hang|con size|size nao)\b/.test(q))return output(rule.dich);
 if(!ref&&!product.test(q)&&!raw&&!isPhoto&&!rule&&!(old.code&&(follow.test(q)||raw)))return null;
 if(isPhoto&&!ref)return output('Anh có thể chọn nhóm hàng và size trên trang Tự mua sắm. Nếu ảnh có mã sản phẩm của shop, anh nhắn mã đó để em tìm đúng nhóm; ảnh khác em chưa thể khẳng định mẫu giống.',{op:'start'});
 const d=await menu(db,job.diadiem),groups=d.groups||[],flat=groups.flatMap(g=>g.items.map(i=>({g,i})));
 const matchCode=x=>flat.find(y=>ma(y.i.code)===ma(x));
 let hit=null,record=null,oldSame=false,group=null,uncertain=false,choices=null;
 // A typed reference always wins. Unknown references never reuse earlier unrelated groups.
 if(ref){
  const rows=await call(db,'online_ho_ma_v19',{p_ma:ref,p_anh:false});
  const family=(Array.isArray(rows)?rows:[]).filter(x=>ma(x.masp).split('.')[0]===ref.split('.')[0]);
  record=family.find(x=>ma(x.masp)===ref)||null;
  if(ref.includes('.')&&!record)return output('Em chưa xác minh được mã '+ref+'. Anh kiểm tra lại mã trên ảnh giúp em nhé.',{op:'start'});
  const keys=[...new Set((record?[record]:family).map(x=>ma(x.nhomhang)))];
  if(keys.length!==1||!(hit=matchCode(keys[0])))return output('Em chưa xác định được nhóm hàng của mã '+ref+' trong danh mục mua sắm. Anh chọn nhóm hoặc kiểm tra lại mã nhé.',{op:'start'});
 }else{
  let found=rule?.loai==='nhom'&&matchCode(rule.dich)?{code:ma(rule.dich)}:docNhom(q,groups);
  // Keep manually taught aliases and old language classifier. Suggestions are not stock facts.
  if(!found&&product.test(q)&&(!old.code||explicitTopic)){const words=await learn(db).catch(()=>[]);const w=words.find(w=>(' '+q+' ').includes(' '+viet(w.cum_tu)+' '));if(w)found=docNhom(q+' '+viet(w.nghia),groups);}
  if(!found&&(!old.code||explicitTopic)&&product.test(q)){found=await classify(txt,groups,{},Date.now()+6500);uncertain=!!found;}
  if(found?.code)hit=matchCode(found.code);
  else if(found?.g){group=found.g;choices=found.subset?.filter(c=>group.items.some(i=>i.code===c))||null;}
  else if(old.code&&!explicitTopic&&(follow.test(q)||raw)){hit=matchCode(old.code);oldSame=!!hit;}
  if(!hit&&group){
   const size=noiBo(raw||kichCo(txt)['size_'+group.kind],group.kind);
   const color=(d.colors||[]).filter(c=>viet(c.name).length>=2&&(' '+q+' ').includes(' '+viet(c.name)+' ')).sort((a,b)=>viet(b.name).length-viet(a.name).length)[0];
   const price=giaV17(txt),measure=soDo20(txt),height=Number(measure.chieu_cao),weight=Number(measure.can_nang);
   const a=hanhDong19a({op:'group',group:String(group.id),choices:choices?.length?choices:undefined,size,mau:color?.code,min:price?.min,max:price?.max,self:!ho.test(q),...(height>=50&&height<=250&&weight>=10&&weight<=300?{height,weight}:{})});
   return output('Dạ, anh chọn kiểu '+group.name+' muốn xem. '+(size?'Em đã giữ size '+size+' trong bộ lọc. ':'')+(color?'Màu '+color.name+' đã được chọn. ':'')+'Trang sẽ tải mẫu sau khi chọn kiểu và size.',a||{op:'group',group:String(group.id)},{smart19a:{group:String(group.id)}});
  }
  if(!hit&&!explicitTopic&&old.group&&raw){const g=groups.find(x=>String(x.id)===old.group);if(g)return output('Anh chọn kiểu hàng rồi chọn size '+raw.toUpperCase()+' để xem mẫu nhé.',{op:'group',group:String(g.id)});}
  if(!hit)return output('Anh muốn xem nhóm hàng nào và size nào ạ? Anh có thể mở Tự mua sắm để chọn nhóm trực tiếp.',{op:'start'});
 }
 const {g,i}=hit,kind=g.kind;
 const gift=ho.test(q)||(!/\b(ban than|cho minh|cho toi)\b/.test(q)&&(oldSame&&old.self===false||job.ho_so?.doi_tuong==='nguoi_khac'));
 const sized=raw||kichCo(txt)['size_'+kind]||'';
 const measures=soDo20(txt),height=Number(measures.chieu_cao),weight=Number(measures.can_nang);
 const hasMeasures=height>=50&&height<=250&&weight>=10&&weight<=300;
 const size=kind==='phukien'?'0':noiBo(sized,kind)||(!sized&&!hasMeasures&&oldSame?old.size:'')||(!sized&&!hasMeasures&&!gift?noiBo(job.ho_so?.['size_'+kind],kind):'')||'';
 if(sized&&!noiBo(sized,kind)&&kind!=='phukien')return output('Size '+sized.toUpperCase()+' chưa phù hợp với bảng size của nhóm '+i.name+'. Anh chọn size trực tiếp trong bộ lọc nhé.',{op:'search',group:String(g.id),code:i.code,self:!gift});
 const colors=(d.colors||[]).filter(c=>viet(c.name).length>=2&&(' '+q+' ').includes(' '+viet(c.name)+' ')).sort((a,b)=>viet(b.name).length-viet(a.name).length);
 let price=giaV17(txt);
 if(ref&&record&&/\b(re hon|dat hon|cao cap hon)\b/.test(q)){
  const rows=await call(db,'online_v2_stock_priced',{p_diadiem:job.diadiem,p_masps:[ref]});
  const verified=rows?.find(x=>ma(x.masp)===ref&&x.active===true&&giaOK(x));if(verified&&Number(verified.gia_sau_km)>0){const v=Number(verified.gia_sau_km);price=/\bre hon\b/.test(q)?{min:0,max:v-1}:{min:v+1,max:100000000};}
 }
 const form=/\b(rong|rong rai)\b/.test(q)?'RONG':/\b(om|bo sat)\b/.test(q)?'BO':/\b(vua van|form vua)\b/.test(q)?'VUA':oldSame?old.form:'';
 const a=hanhDong19a({op:'search',group:String(g.id),code:i.code,size,mau:colors[0]?.code||(oldSame?old.mau:''),form,min:price?.min??(oldSame?old.min:undefined),max:price?.max??(oldSame?old.max:undefined),sale:/\b(giam gia|sale|khuyen mai)\b/.test(q)||(oldSame&&old.sale),self:!gift,...(hasMeasures?{height,weight}:{})});
 if(!a)return output('Anh mở Tự mua sắm và chọn tiêu chí trực tiếp nhé.',{op:'start'});
 const tim={smart19a:{...a,ref:ref||oldSame&&old.ref||''}};
 // Direct follow-up on a verified exact product, e.g. “3XL?”.
 if(!ref&&oldSame&&old.ref&&(raw||/\b(con hang|het hang|con khong|gia|bao nhieu)\b/.test(q))&&!similar.test(q)){
  const found=await call(db,'online_ho_ma_v19',{p_ma:old.ref,p_anh:false});
  if(found?.some(x=>ma(x.masp)===old.ref&&ma(x.nhomhang)===ma(i.code)))ref=old.ref;
 }
 if(ref&&ref.includes('.')&&!similar.test(q)){
  const rows=await call(db,'online_v2_stock_priced',{p_diadiem:job.diadiem,p_masps:[ref]});
  const r=(Array.isArray(rows)?rows:[]).find(x=>ma(x.masp)===ref&&x.active===true);
  const z=kho(r,size),label=size?'Size '+(sized?ma(sized)+' / '+size:size):'';
  let msg='Dạ, mã '+ref+(giaOK(r)?' · Giá '+Number(r.gia_sau_km).toLocaleString('vi-VN')+' đ':'')+'. ';
  if(!size)msg+='Anh muốn kiểm tra size nào? ';
  else if(!r)msg+=label+': chưa xác minh được trạng thái bán. ';
  else if(z.tong)msg+=label+': '+(z.tong===1?'hệ thống ghi nhận còn 1 tại ':'còn hàng tại ')+z.cs+(z.du?'. ':', cơ sở còn lại chưa xác minh. ')+(z.tong===1?'Shop cần xác nhận hàng thực tế trước khi giao. ':'');
  else if(z.du)msg+=label+': hiện hết hàng tại hai cơ sở. ';
  else if(r.ton_sizes&&typeof r.ton_sizes==='object'&&!Array.isArray(r.ton_sizes)&&!Object.hasOwn(r.ton_sizes,size))msg+=label+': hệ thống không ghi nhận tồn size này tại hai cơ sở. ';
  else msg+=label+': chưa đủ dữ liệu tồn để khẳng định còn hay hết. ';
  return output(msg+'Anh có thể xem các mẫu cùng nhóm '+i.name+' với bộ lọc bên dưới.',a,tim);
 }
 return output((uncertain?'Dạ, có phải anh muốn xem nhóm ':'Dạ, em đã chọn nhóm ')+i.name+(size&&size!=='0'?' · size '+(sized?ma(sized)+' / '+size:size):'')+(colors[0]?' · '+colors[0].name:'')+'. '+(size||hasMeasures?'Bấm nút bên dưới để xem các mẫu từ bộ tìm kiếm của shop; giá và tồn được kiểm tra trên trang.':'Bấm nút bên dưới, chọn size hoặc số đo rồi xem mẫu.'),a,tim);
}
