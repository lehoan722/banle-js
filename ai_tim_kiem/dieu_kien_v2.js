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

// V1.1: chi bo qua vector khi TOAN BO mo ta duoc giai thich bang dieu kien V2.
// Cum tu chua biet, phu dinh, hoa tiet, chat lieu... quay ve SigLIP V3.
const nhomCoBan=[
 ['ao phong co be','PB'],['ao phong co co','PB'],['ao thun co be','PB'],['ao thun co co','PB'],['ao polo','PB'],['polo','PB'],
 ['ao phong co tron','PT'],['ao thun co tron','PT'],
 ['ao phong','PT PB'],['ao thun','PT PB'],['t shirt','PT PB'],
 ['quan bo','QB'],['quan jean','QB'],['quan jeans','QB'],['quan vai','QV'],['quan tho','QT'],['quan ni','QNI'],['quan ngo','NGO'],
 ['ao so mi coc tay','SC'],['ao so mi dai tay','SD'],['ao so mi trang','ST'],['ao so mi','SC SD ST'],
 ['ao len coc tay','LC'],['ao len ngan tay','LC'],['ao len tay ngan','LC'],['ao len coc','LC'],['len coc','LC'],['len ngan tay','LC'],['len tay ngan','LC'],['ao len tay coc','LC'],['len tay coc','LC'],['ao len be','LB'],['len be','LB'],['ao len tron','LT'],['len tron','LT'],['ao len','LC LB LT'],
 ['ao phao','KP'],['ao khoac phao','KP'],['ao khoac da','DA'],['ao khoac thuong','K'],
 ['giay da','GD'],['giay tay','GD'],['giay moi','GM'],['giay thoi trang','GT'],['dep','DE']
].sort((a,b)=>b[0].length-a[0].length);
export function docMoTaCoCauTruc(raw,colors=[],groups=[]){
 let q=chuan(raw).trim().replace(/\s+/g,' ');
 if(/\bdạ(?=\s|$)/iu.test(String(raw)))return null;
 // Ao da / ao da (da wool coat) trung khi bo dau; chi chap nhan chu da co dau ro hoac "ao khoac da".
 if(/^áo da(?:\s|$)/iu.test(String(raw)))q=q.replace(/^ao da(?= |$)/,'ao khoac da');else if(/^ao da(?: |$)/.test(q))return null;
 const entry=[...nhomCoBan,...tenNhomDong(groups)].sort((a,b)=>b[0].length-a[0].length).find(([x])=>q===x||q.startsWith(x+' '));if(!entry)return null;
 let rest=q.slice(entry[0].length).trim();
 const active=new Set(groups.map(x=>String(x.manhom||'').trim().toUpperCase()));
 const nhomAi=entry[1].split(' ').filter(x=>active.has(x));if(!nhomAi.length)return null;
 let mau='',form='',size='',gia=null;
 const take=pattern=>{const m=rest.match(pattern);if(m)rest=rest.slice(m[0].length).trim();return m};
 const words=colors.flatMap(x=>{const code=String(x.mamau||'').toUpperCase();return (colorWords[code]||[]).filter(w=>w!=='ke'&&w!=='ke soc').map(w=>[w,code]);}).sort((a,b)=>b[0].length-a[0].length);
 while(rest){
  let m;
  if((m=take(/^(?:size|sz|sai|co)\s*[: -]?\s*(8xl|7xl|6xl|5xl|4xl|3xl|2xl|xl|l|m|s|[0-9]{2})(?= |$)/))){
   if(size)return null;const a={s:38,m:39,l:40,xl:41,'2xl':42,'3xl':43,'4xl':44,'5xl':45,'6xl':46,'7xl':47,'8xl':48};let n=a[m[1]]||Number(m[1]);if(entry[0].startsWith('quan ')&&n>=28&&n<=37)n+=10;if(n<38||n>48)return null;size=String(n);continue;
  }
  if((m=take(/^(?:form|dang) (rong|vua|bo|om)(?= |$)/))){if(form)return null;form={rong:'RONG',vua:'VUA',bo:'BO',om:'BO'}[m[1]];continue;}
  if((m=take(/^(duoi|toi da|khong qua|tren|tu) (\d+(?:[.,]\d+)?)\s*(k|nghin|ngan|trieu|tr|dong|d)(?= |$)/))){if(gia)return null;const v=Number(m[2].replace(',','.'))*({k:1000,nghin:1000,ngan:1000,trieu:1000000,tr:1000000,dong:1,d:1}[m[3]]);if(!Number.isSafeInteger(v)||v<=0||v>100000000)return null;gia={mode:/^(tren|tu)$/.test(m[1])?'premium':'cheaper',ref:v};continue;}
  const colorRest=rest.replace(/^mau /,'');const hit=words.find(([w])=>colorRest===w||colorRest.startsWith(w+' '));
  if(hit){if(mau)return null;mau=hit[1];rest=colorRest.slice(hit[0].length).trim();continue;}
  return null;
 }
 return {nhomAi,mau,form,size,gia};
}

function tenNhomDong(groups){return groups.flatMap(g=>{const n=chuan(g.ten_hien_thi||'').trim().replace(/\s+/g,' '),code=String(g.manhom||'').trim().toUpperCase();return code&&n.length>=4&&n.includes(' ')?[[n,code],...(!n.startsWith('ao ')?[['ao '+n,code]]:[])]:[];});}
// Nhom chinh lay tu ten nhom V2 dang hoat dong + cac cach goi thong dung.
// Khong tu dong gan nhom cho phu dinh/nhieu lua chon hoac "ao da" khong dau.
export function nhanDienNhomChinh(raw,groups=[]){
 const q=chuan(raw).trim().replace(/\s+/g,' '),active=new Set(groups.map(x=>String(x.manhom||'').trim().toUpperCase()));
 if(/\b(khong|hoac|ngoai tru|tru)\b/.test(q.replace(/\bkhong qua\b/g,''))||/^ao da(?: |$)/.test(q)&&!/^áo da(?:\s|$)/iu.test(String(raw)))return [];
 const text=q.replace(/^áo /,'ao ').replace(/^ao da(?= |$)/,'ao khoac da');
 const aliases=[...nhomCoBan,...tenNhomDong(groups)];
 const matches=aliases.filter(([a,b])=>b.split(' ').some(x=>active.has(x))&&(text===a||text.startsWith(a+' '))).sort((a,b)=>b[0].length-a[0].length);
 if(!matches.length)return [];
 return [...new Set(matches.filter(x=>x[0].length===matches[0][0].length).flatMap(x=>x[1].split(' ')).filter(x=>active.has(x)))];
}
// Chuan hoa tu rut gon theo ngu canh, khong sua tu dien goc.
export function chuanMoTaThiGiac(raw){
 let q=String(raw||'').trim();
 if(/^(?:len|ao len)(?: |$)/.test(chuan(q))) {
  if(/^len(?: |$)/.test(chuan(q)))q='áo '+q;
  q=q.replace(/\b(?:tay)\s+(?:cộc|coc)(?=\s|$)/giu,'cộc tay');
  q=q.replace(/\b(?:cộc|coc)(?!\s+(?:tay))(?=\s|$)/giu,'cộc tay');
 }
 // 'kẻ' khong co huong = striped; khong tu suy dien ngang.
 q=q.replace(/(?:^|\s)(?:kẻ|ke)(?=\s|$)(?!\s+(?:ngang|dọc|doc|sọc|soc|caro|ca ro))/giu,m=>m[0]===' '? ' kẻ sọc':m.replace(/(?:kẻ|ke)$/iu,'kẻ sọc'));
 return q;
}
