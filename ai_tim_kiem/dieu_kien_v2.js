// Chi trich dieu kien ro rang. Khong bat buoc nhan dien nhom (giu suc manh V3).
const chuan=s=>String(s??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/đ/g,'d');
const colorWords={DE:['den','black'],TR:['trang','white'],DO:['do','red'],GD:['ghi dam','gid','xam dam'],GN:['ghi nhat','gin','xam nhat','ghi sang'],KE:['ke soc','ke'],KM:['kem','beige'],NA:['nau','brown'],TT:['tim than','timt'],VA:['vang','yellow'],XA:['xanh','blue']};
export function docDieuKien(raw,colors=[]){
 const q=chuan(raw).trim(),word=' '+q.replace(/[^a-z0-9]+/g,' ').trim()+' ';
 const has=t=>word.includes(' '+t+' '), ambiguous=/\b(khong|hoac|ngoai tru|tru)\b/.test(q.replace(/\bkhong qua\b/g,''));
 // Khong tu gan mau/form khi cau co phu dinh, nhieu lua chon.
 const mauHits=[];if(!ambiguous)for(const x of colors){const code=String(x.mamau||'').toUpperCase();const ts=colorWords[code]||[];if(ts.some(t=>code==='KE'?has('mau ke'):t==='do'?has('mau do'):has(t)))mauHits.push(code);}
 const fs=ambiguous?[]:[['RONG',['form rong','dang rong','oversize']],['VUA',['form vua','dang vua','regular fit']],['BO',['form bo','form om','dang bo','om sat','slim fit']]].filter(([,ts])=>ts.some(has)).map(([k])=>k);
 const s=q.match(/\b(?:size|sz|sai|co)\s*[:\-]?\s*(2[8-9]|3[0-7])\b/);const size=s&&/\bquan\b/.test(q)?String(Number(s[1])+10):'';
 // Dung cung gia moc V2 (gia mac, <= / >=); khong tinh gia KM tu noi dung.
 let gia=null;const matches=[...q.matchAll(/\b(duoi|toi da|khong qua|tren|tu)\s+(\d+(?:[.,]\d+)?)\s*(k|nghin|ngan|trieu|tr|dong|d)\b/g)];
 if(matches.length===1){const m=matches[0],v=Number(m[2].replace(',','.'))*({k:1000,nghin:1000,ngan:1000,trieu:1000000,tr:1000000,dong:1,d:1}[m[3]]);if(Number.isSafeInteger(v)&&v>0&&v<=100000000)gia={mode:/^(tren|tu)$/.test(m[1])?'premium':'cheaper',ref:v};}
 // Nhom co ban da co trong cau hinh V2; chi dung khi V3 chua nhan ra taxonomy.
 let nhomAi=[];
 if(!ambiguous){
   if(has('ao phong')||has('ao thun'))nhomAi=has('co be')||has('co co')?['PB']:has('co tron')?['PT']:['PT','PB'];
   else if(has('quan bo')||has('quan jean')||has('quan jeans'))nhomAi=['QB'];
   else if(has('ao phao')||has('ao khoac phao'))nhomAi=['KP'];
 }
 return {mau:mauHits.length===1?mauHits[0]:'',form:fs.length===1?fs[0]:'',size,gia,nhomAi};
}
