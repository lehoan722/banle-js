// HOÀNTUYẾT: mirror of goiYSize in lib/online_cau_hinh_size.js.
// Configuration is supplied by the authorized shopping API. No hardcoded size chart.
export const duSoDo181=(h,w)=>Number.isFinite(h)&&Number.isFinite(w)&&h>=50&&h<=250&&w>=10&&w<=300;
export function goiYSize181(c,h,w){
 if(!duSoDo181(h,w)||!c)return [];
 const pick=(key,v)=>c[key]?.find(r=>r.den===null||v<r.den||(r.bao_gom_den&&v===r.den));
 const a=pick('chieu_cao',h),b=pick('can_nang',w);if(!a||!b)return [];
 const r=a.tu_size>b.tu_size?a:b.tu_size>a.tu_size?b:a.den_size>=b.den_size?a:b;
 return Array.from({length:r.den_size-r.tu_size+1},(_,i)=>String(r.tu_size+i));
}
// Inverse is not unique. Choose a representative pair from actual configured bands,
// preferring a pair whose forward recommendation starts at the chosen size.
export function soDoTuSize181(c,size,h,w){
 const target=Number(size);if(!c||!Number.isInteger(target)||target<38||target>48)return null;
 function points(key,min,max,anchor,current){
  let prev=null;
  return (c[key]||[]).map(r=>{
   const low=prev?prev.den:min,high=r.den===null?max:r.den;
   const lo=prev&&prev.bao_gom_den?Math.floor(low)+1:Math.ceil(low);
   const hi=r.den!==null&&!r.bao_gom_den?Math.ceil(high)-1:Math.floor(high);
   const mid=prev&&r.den!==null?(low+high)/2:anchor;
   // Keep a real measurement when it falls in this interval; otherwise take a representative point.
   const fits=Number.isFinite(current)&&current>=min&&current<=max&&(!prev||current>low||current===low&&!prev.bao_gom_den)&&(r.den===null||current<high||current===high&&r.bao_gom_den);
   const v=fits?current:lo<=hi?Math.min(hi,Math.max(lo,Math.round(mid))):(low+high)/2;
   prev=r;
   return {v,r};
  });
 }
 const hs=points('chieu_cao',50,250,170,h),ws=points('can_nang',10,300,70,w);
 let best=null;
 for(const a of hs)for(const b of ws){
  const list=goiYSize181(c,a.v,b.v);if(!list.includes(String(target)))continue;
  const own=[a.r,b.r].filter(r=>r.tu_size<=target&&target<=r.den_size).length;
  const score=(list[0]===String(target)?0:10000)+(2-own)*1000+
   Math.abs(a.v-(Number.isFinite(h)&&h>=50&&h<=250?h:170))/5+
   Math.abs(b.v-(Number.isFinite(w)&&w>=10&&w<=300?w:70))/5;
  if(!best||score<best.score)best={chieu_cao:a.v,can_nang:b.v,score};
 }
 return best?{chieu_cao:best.chieu_cao,can_nang:best.can_nang}:null;
}
export function loiGio181(e){
 const raw=String(e?.message||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').toLowerCase();
 if(/so luong hang khong du|chua xac minh gia|het hang|khong du ton|khong con hang/.test(raw))return 'Số lượng hàng không đủ hoặc giá chưa được xác minh. Hãy chọn size khác hoặc nhắn shop.';
 if(/khuyen mai vua thay doi|gia.*thay doi/.test(raw))return 'Giá hoặc khuyến mại vừa thay đổi. Hãy tải lại giỏ hàng để kiểm tra.';
 return 'Chưa xác nhận được thay đổi. Hãy tải lại giỏ hàng trước khi thử lại.';
}

// Do not persist inferred body measurements as real customer data.
export function locSoDoGoiY181(q,tallEstimated,weightEstimated){return {...q,chieu_cao:tallEstimated&&q.size?'':q.chieu_cao,can_nang:weightEstimated&&q.size?'':q.can_nang};}
