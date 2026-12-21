import {ma,maOK,co} from './quy_tac_v19.js';
import {viet,kichCo,ho} from './ho_so_v17.js';
import {loai18,size18,maHoi18} from './tu_van_v18.js';
import {maDaGuiV15} from './bo_nho_v15.js';
import {coAnh} from './tim_v17.js';
export const dap=(answer,tim={},extra={})=>({answer,tim,quick:true,cards:[],source:'shop_v19',...extra});
export function dichDanh(job){
 const t=String(job.cau_hoi||'');
 const r=maHoi18(t).replace(/\.+$/,'');
 const k=ma(t.match(/(?:^|\s)([a-z0-9]+(?:-[a-z0-9]+)+\.[a-z0-9]+)(?=[\s,.?!]|$)/i)?.[1]);
 return (maOK(r)&&/\d|[-.]/.test(r)?r:'')||ma(job.masp)||k;
}
export const hoiMau=t=>/\b(mau gi|mau nao|may mau|bao nhieu mau|nhung mau|cac mau|mau sac|doi mau|mau khac khong|con mau|co mau|mau den|mau trang|mau tim|mau nau|mau xanh|trang va den)\b/.test(viet(t))||/màu khác/i.test(t);
export const soLuong=t=>{
 const n=viet(t).match(/\b(\d{1,2}|mot|hai|ba|bon|nam) (?:cai|chiec|doi|bo|ao|quan)\b/);
 return n?Number(({mot:1,hai:2,ba:3,bon:4,nam:5})[n[1]]||n[1])||1:0;
};
export function kho(r,size){
 const v=r?.ton_sizes?.[size],qty=x=>(typeof x==='number'||typeof x==='string'&&x.trim())&&Number.isInteger(+x)?Math.max(0,+x):null;
 const a=qty(v?.ton_cs1),b=qty(v?.ton_cs2);
 return {a,b,du:a!==null&&b!==null,tong:(a||0)+(b||0),cs:[a?'CS1':'',b?'CS2':''].filter(Boolean).join(' và ')};
}
const tenCS=k=>k.a>0&&k.b>0?'cả hai cơ sở':k.a>0?'cơ sở 1':'cơ sở 2';
export function traTon(k,n,c){
 if(!k.du)return (k.tong?'Còn hàng tại '+tenCS(k)+'. ':'')+'Em cần xác minh thêm dữ liệu tồn của cơ sở chưa có kết quả.';
 if(!k.tong)return 'Hiện hết hàng ở cả hai cơ sở. '+c.het;
 const base='Còn hàng tại '+tenCS(k)+'. ';
 if(n>k.tong)return base+'Chưa đủ số lượng anh cần. '+c.thieu;
 if(n>Math.max(k.a,k.b))return base+'Em cần xác nhận việc gom hàng trước khi chốt. '+c.con;
 return base+(k.tong===1?c.it:c.con);
}
export const giaOK=r=>r&&r.gia_sau_km!=null&&r.gia_sau_km!==''&&+r.giale>0&&+r.gia_sau_km>=0&&+r.gia_sau_km<=+r.giale;
export function the(r,size,label){
 return {masp:ma(r.masp),size,size_hien_thi:ma(label||size),gia_bao:+r.giale,gia_sau_km:+r.gia_sau_km};
}
export function choPhep(job,meta,x){
 return maOK(ma(x.masp))&&(meta.nhom.some(g=>ma(g.manhom)===ma(x.nhomhang))||
 (job.ma_da_gui||[]).some(m=>ma(m)===ma(x.masp))||(job.gio||[]).some(m=>ma(m.masp)===ma(x.masp)));
}
export async function traMa19({rpc,job,c,ref,mau=false,photo='',xacMinhAnh='',meta,anh=coAnh,deadline,trace}){
 const old=job.tim_v17?.sp19||{},txt=job.cau_hoi,q=viet(txt),cs=job.diadiem;
 if(!maOK(ref))return dap('Anh chọn “Hỏi mẫu này” dưới ảnh hoặc nhắn mã sản phẩm giúp em nhé.');
 const [rows,cfg]=await Promise.all([rpc('online_ho_ma_v19',{p_ma:ref,p_anh:false}),meta||rpc('ai_hub_cau_hinh_v10',{p_diadiem:cs})]);
 const list=rows.filter(x=>choPhep(job,cfg,x)&&ma(x.masp).split('.')[0]===ref.split('.')[0]);
 const exact=list.find(x=>ma(x.masp)===ref);
 if(!exact&&(ref.includes('.')||!list.length))return dap('Em chưa xác minh được mã '+ref+' trong danh mục tư vấn. Anh kiểm tra lại mã giúp em nhé.');
 const m=exact||list[0],k=loai18(m),gift=ho.test(q)||job.ho_so?.doi_tuong==='nguoi_khac';
 const same=old.ref===ref&&old.gift===gift;
 const direct=q.match(/\b(?:size|sai|sz|co)\s*([2-8]xl|xxxl|xxl|xl|s|m|l|\d{2})\b/)?.[1]||kichCo(txt)['size_'+k]||q.match(/^(\d\d|[2-8]xl|xxxl|xxl|xl|s|m|l)$/)?.[1];
 const raw=direct||(same&&old.raw)||(!gift&&job.ho_so?.['size_'+k])||(!gift&&(job.gio||[]).find(x=>ma(x.masp)===ref)?.size)||'';
 const size=size18(raw,k),n=soLuong(txt)||(same&&old.n)||1;
 mau=mau||!exact||(!dichDanh(job)&&same&&old.mau&&!!direct);
 const tim={sp19:{ref,gift,nhom:ma(m.nhomhang),loai:k,raw:ma(raw),n,mau,photo:photo||(same?old.photo:'')}};
 trace.loai=mau?'Tra màu':'Tra mã';trace.ma=ref;trace.sl=n;
 const active=(mau?list:[m]).filter(x=>x.active!==false);
 if(!active.length)return dap('Mẫu '+ref+' hiện không ở trạng thái bán. Anh muốn xem mẫu khác không ạ?',tim);
 const store=new Map();
 for(let i=0;i<active.length;i+=30){
  const batch=await rpc('online_v2_stock_priced',{p_diadiem:cs,p_masps:active.slice(i,i+30).map(x=>x.masp)});
  for(const r of batch)if(r.active===true)store.set(ma(r.masp),r);
 }
 const r=store.get(ref);
 const pre='Dạ, '+(xacMinhAnh==='trung'?'em nhận ra đúng ảnh của shop, mã ':xacMinhAnh==='ocr'?'em đọc được mã trên ảnh: ':photo?'mẫu đối chiếu mã ':'mã ')+ref+(giaOK(r)?', giá '+Number(r.gia_sau_km).toLocaleString('vi-VN')+' đ':'')+'. ';
 const names=x=>String(x.tenmau||x.mamau||x.masp);
 if(!size)return dap(pre+(mau?'Các màu/mã đang bán gồm '+active.map(names).join(', ').slice(0,480)+'. ':'')+'Anh muốn kiểm tra size nào'+(n>1?' cho '+n+' sản phẩm':'')+' ạ?',tim);
 const label='Size '+ma(raw);
 const send=async candidates=>{
  const cards=[];
  for(let i=0;i<candidates.length&&cards.length<c.gioi_han&&Date.now()+450<deadline;i+=4){
   const batch=candidates.slice(i,i+4);
   const check=await Promise.all(batch.map(async x=>{try{return await anh(x.masp)}catch{return false}}));
   batch.forEach((x,j)=>{if(check[j]&&cards.length<c.gioi_han)cards.push(the(x,size,raw))});
  }
  return cards;
 };
 const canCard=x=>/^(3[89]|4[0-8])$/.test(size)&&giaOK(x)&&ma(x.masp)===x.masp;
 if(!mau){
  const z=kho(r,size);
  trace.kho=z.du?(z.cs||'Hết'):'Chưa rõ';
  const text=pre+label+' · '+traTon(z,n,c);
  const cards=photo&&z.tong&&canCard(r)?await send([r]):[];
  return dap(text,tim,{cards,again:!!photo});
 }
 const lines=[],available=[];
 let unknown=false;
 const sorted=active.map(x=>({x,r:store.get(ma(x.masp))}));
 for(const {x,r} of sorted){
  const z=kho(r,size);
  if(!z.du)unknown=true;
  const flag=z.tong?'còn hàng tại '+tenCS(z)+(n>1&&z.du&&z.tong<n?' (chưa đủ số lượng)':n>Math.max(z.a||0,z.b||0)&&z.tong>=n?' (cần gom hàng)':'')+(z.du?'':' (cần kiểm tra thêm)'):z.du?'hết ở cả hai cơ sở':'chưa xác minh';
  lines.push(names(x)+' — '+flag);
  if(z.tong&&canCard(r))available.push(r);
 }
 trace.kho=unknown?'Một phần chưa rõ':'Đã tra hai CS';
 const used=maDaGuiV15(job);
 const cards=await send(available.filter(x=>!used.has(ma(x.masp))));
 let body='Dạ, '+ref.split('.')[0]+' · '+label+'\n';
 for(const l of lines){if(body.length+l.length>860){body+='Còn màu khác, anh muốn kiểm tra màu nào ạ?';break}body+=l+'\n'}
 return dap(body.trim(),tim,{cards});
}
