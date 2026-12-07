// V1.1: pure planning functions; no database writes.
const n=v=>Number(v)||0;
export function lapKeHoach(rows,q,days,period,mode){
 if(!Number.isInteger(q)||q<0||q>10000000||!Number.isInteger(days)||days<1||days>730||!(period>0))throw Error('Thông số mô phỏng không hợp lệ');
 const weights=rows.map(r=>Math.max(0,n(r.xuatban))), sum=weights.reduce((a,b)=>a+b,0), stocks=rows.map(r=>Math.max(0,n(r.ton_duong)));
 let allocations=rows.map(()=>null);
 if(mode==='bu_ton') allocations=rows.map((r,i)=>weights[i]>0?Math.max(0,Math.ceil(weights[i]*days/period)-stocks[i]):null);
 else if(sum>0){
 let raw=weights.map(w=>q*w/sum);
 if(mode==='can_doi'){
 // Find common post-purchase days of coverage among sizes that receive stock.
 let lo=0,hi=(q+stocks.reduce((a,b)=>a+b,0))/sum;
 for(let j=0;j<70;j++){let mid=(lo+hi)/2;let need=weights.reduce((a,w,i)=>a+Math.max(0,mid*w-stocks[i]),0);if(need>q)hi=mid;else lo=mid;}
 raw=weights.map((w,i)=>Math.max(0,hi*w-stocks[i]));
 }
 let cum=0,prev=0;allocations=raw.map(v=>{cum+=v;let next=Math.min(q,Math.round(cum));let a=next-prev;prev=next;return a;});
 }
 return rows.map((r,i)=>{const b=weights[i],t=stocks[i],target=b>0?Math.ceil(b*days/period):null,add=allocations[i],after=add==null?null:t+add;
 return {...r,ty_ban:sum>0?100*b/sum:null,ban_tb_30:b>0?b*30/period:null,ton_muc_tieu:target,thua_thieu:target==null?null:t-target,can_bu:target==null?null:Math.max(0,target-t),de_xuat:add,ton_sau_nhap:after,ngay_sau_nhap:b>0&&after!=null?after*period/b:null,de_xuat_xu_ly:target==null?'Chưa có bán dương':t>target?'Hạn chế nhập':t<target?'Xem xét bổ sung':'Đạt mục tiêu'};
 });
}
