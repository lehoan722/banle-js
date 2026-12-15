// Pure matching for admin preview only. NOT a calibrated confidence score, NOT a customer answer.
export const chuanHoa=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/đ/g,'d').replace(/[^a-z0-9]+/g,' ').trim();
const bo=new Set('anh em chi shop minh toi ben cho hoi giup a nhe oi da ban co khong ko k vui long muon can'.split(' '));
const tu=s=>new Set(chuanHoa(s).split(' ').filter(x=>x&&!bo.has(x)));
function giong(a,b){const aa=tu(a),bb=tu(b);if(!aa.size||!bb.size)return 0;let hit=0;for(const x of aa)if(bb.has(x))hit++;return 2*hit/(aa.size+bb.size);}
export function timTriThucThu(rows,q,{daDuyet=false,soLuong=5}={}){
 const s=chuanHoa(q);if(!s||s.length>500)return [];
 const out=[];for(const r of rows){if(r.trang_thai==='ngung'||(daDuyet&&r.trang_thai!=='da_duyet'))continue;
  let diem=0,khop=false;for(const v of [r.cau_hoi,...(r.bien_the||[])]){if(chuanHoa(v)===s){diem=1;khop=true;break;}diem=Math.max(diem,giong(q,v));}
  if(diem>0)out.push({ma_cau:r.ma_cau,diem,khop,cau:r});
 }
 return out.sort((a,b)=>Number(b.khop)-Number(a.khop)||b.diem-a.diem||a.ma_cau.localeCompare(b.ma_cau)).slice(0,soLuong);
}
