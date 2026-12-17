// Ten nhom/cau hinh V2 hien hanh la nguon chuan. Bang cach goi gan voi TEN, khong gan ma.
export const chuan=s=>String(s??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/đ/g,'d').replace(/[^a-z0-9.,]+/g,' ').trim().replace(/\s+/g,' ');
const key=s=>chuan(s).replace(/[^a-z0-9]/g,'');
const rules=[
 ['ao phong co be','phong be|ap be|ao phong be|ao phong co be|ao thun be|ao thun co be|ao phong co co|ao thun co co|ao polo|polo','ao phong|ao thun|t shirt'],
 ['ao phong co tron','phong tron|ap tron|ao phong tron|ao phong co tron|ao thun tron|ao thun co tron','ao phong|ao thun|t shirt'],
 ['ao len coc tay','len coc|ao len coc|ao len coc tay|len coc tay|len ngan tay|ao len ngan tay|len tay ngan|ao len tay ngan|len tay coc|ao len tay coc','ao len'],
 ['ao len co be','len be|ao len be|len co be|ao len co be','ao len'],
 ['ao len co tron','len tron|ao len tron|len co tron|ao len co tron','ao len'],
 ['quan short','sooc nam|soc nam|quan sooc|quan soc|quan short|quan shop|short nam|quan sort|quan shorts',''],
 ['quan ngo','quan ngo|quan lung',''],['quan bo','quanbo|quan bo|quan jean|quan jeans|jean|jeans',''],
 ['quan vai','quanvai|quan vai|quan au',''],['quan tho','quantho|quan tho',''],['quan ni','quan ni',''],
 ['ao so mi coc tay','so mi coc|ao so mi coc|so mi coc tay|ao so mi coc tay|so mi ngan tay|ao so mi ngan tay','ao so mi|so mi'],
 ['ao so mi dai tay','so mi dai|ao so mi dai|so mi dai tay|ao so mi dai tay','ao so mi|so mi'],
 ['ao so mi trang','so mi trang|ao so mi trang','ao so mi|so mi'],
 ['ao khoac da','ao da|ao khoac da',''],['ao khoac phao','khoac phao|ao phao|ao khoac phao',''],['ao khoac','ao khoac|ao khoac thuong',''],
 ['bo dai chui','bo dai chui|bo dai chui dau','bo dai'],['bo dai khoa','bo dai khoa|bo dai keo khoa','bo dai'],['bo coc','bo coc|bo coc tay|bo ngan tay',''],
 ['ao 3 lo','ao 3lo|ao 3 lo|ao ba lo',''],['giay da','giay da|giay tay',''],['giay moi','giay moi|giay bet',''],['giay suc','giay lo suc|giay lo|giay suc',''],
 ['giay the thao','giay thoi trang|giay the thao|sneaker|giay sneaker',''],['dep','dep',''],['sip nam','sip nam|quan sip|quan lot nam',''],
 ['ao thu dong co be','thu dong be|td be|ao thu dong be|ao thu dong co be',''],['ao thu dong co tron','td tron|thu dong tron|ao thu dong tron|ao thu dong co tron',''],['ao thu dong','ao thu dong',''],
 ['that lung','that lung|day lung',''],['vi nam','vinam|vi nam|bop nam',''],['mu','mu|non',''],['ao vest','ao vec|bo vec|ao vest|bo vest',''],['phu kien','phu kien','']
].map(([prompt,aliases,family])=>({prompt,aliases:[prompt,...aliases.split('|')],family:family?family.split('|'):[]}));
const aliasesTen=s=>String(s??'').split(/[,;/]+/).map(chuan).filter(Boolean);
const prefixes=q=>q.replace(/^(?:(?:da|cho|gui|xin|tim|xem|mau|anh|em|chi|minh|toi|muon|can|co|san pham|giup|nho) +)+/,'');
const matchPrefix=(q,a)=>q===a||q.startsWith(a+' ');
export function nhanDienPhamVi(raw,groups){
 const q=prefixes(chuan(raw));
 if(!q||/\b(hoac|ngoai tru|khong)\b/.test(q.replace(/\bkhong qua\b/g,'')))return null;
 if(/^dep(?: |$)/.test(q)&&(/(?:^|\s)đẹp(?:\s|$)/iu.test(raw)||/^dep (?:nhat|hon|qua)(?: |$)/.test(q)))return null;
 if(/^quan soc(?: |$)/.test(q)&&/sọc(?:\s|$)/iu.test(raw))return null;
 if(/^ao da(?: |$)/.test(q)&&/\bdạ(?:\s|$)/iu.test(raw))return null;
 const entries=[];const add=(alias,code,prompt,family=false)=>{if(alias&&alias.length>=2)entries.push({alias,code,prompt,family})};
 for(const g of groups||[]){
  const code=String(g.manhom||'').trim().toUpperCase();if(!code)continue;
  const official=aliasesTen(g.tennhom),display=aliasesTen(g.ten_hien_thi);
  const ruleFor=n=>rules.find(r=>r.aliases.some(a=>key(a)===key(n)));
  const hit=(official.length?official:display).map(ruleFor).find(Boolean);
  const names=[...official,...display.filter(n=>!ruleFor(n)||!official.length||ruleFor(n)===hit)];
  // Nhom moi tu ten danh muc: ten viet lien va ten co khoang trang cung duoc nhan dien.
  const qTokens=q.split(' ');
  for(const n of names){
   add(n,code,hit?.prompt||n);
   if(!n.startsWith('ao ')&&/^(len|phong|so mi|thu dong)\b/.test(n))add('ao '+n,code,hit?.prompt||n);
   if(!n.includes(' ')&&n.length>=5)for(let k=1;k<=Math.min(8,qTokens.length);k++){const a=qTokens.slice(0,k).join(' ');if(key(a)===key(n))add(a,code,hit?.prompt||a);}
  }
  if(hit){for(const a of hit.aliases)add(a,code,hit.prompt);for(const a of hit.family)add(a,code,a,true);}
  // Nhom con moi duoc dua vao cach hoi RONG khi ten danh muc the hien ro ho hang.
  const primary=official.length?official:display;
  if(!hit)for(const n of primary){
   if(/^(?:ao )?(?:phong|thun|ap)(?: |$)/.test(n))for(const a of ['ao phong','ao thun','t shirt'])add(a,code,a,true);
   if(/^(?:ao )?len(?: |$)/.test(n))add('ao len',code,'ao len',true);
   if(/^(?:ao )?so mi(?: |$)/.test(n))for(const a of ['ao so mi','so mi'])add(a,code,a,true);
  }
 }
 // Neu mot chu loai da biet co ten cu the dai hon nhung nhom nay chua duoc bat, khong rut gon sang nhom rong.
 const known=rules.flatMap(r=>r.aliases).filter(a=>matchPrefix(q,a));
 const longestKnown=Math.max(0,...known.map(a=>a.length));
 const hits=entries.filter(x=>matchPrefix(q,x.alias)).sort((a,b)=>b.alias.length-a.alias.length);
 if(!hits.length||hits[0].alias.length<longestKnown)return null;
 const best=hits.filter(x=>x.alias===hits[0].alias),codes=[...new Set(best.map(x=>x.code))];
 if(codes.length>1&&!best.every(x=>x.family))return null; // ten trung, yeu cau chon nhom ro hon
 return {nhomAi:codes,tuNhom:best[0].alias,prompt:best[0].prompt,rest:q.slice(best[0].alias.length).trim()};
}
const colorAlias={den:['black'],trang:['white'],do:['red'],xanh:['blue'],kem:['beige'],nau:['brown'],gid:['ghi dam','xam dam'],gin:['ghi nhat','xam nhat','ghi sang'],timt:['tim than'],vang:['yellow']};
export function phanTichMoTa(raw,groups,colors){
 const n=nhanDienPhamVi(raw,groups);if(!n)return null;
 let rest=n.rest,mau='',form='',size='',gia=null;const visual=[];
 const words=(colors||[]).flatMap(x=>{const name=chuan(x.tenmau),code=String(x.mamau||'').toUpperCase();return [name,...(colorAlias[name]||[])].filter(x=>x&&x!=='ke').map(w=>[w,code]);}).sort((a,b)=>b[0].length-a[0].length);
 const take=re=>{const m=rest.match(re);if(m)rest=rest.slice(m[0].length).trim();return m};
 while(rest){let m;
  if((m=take(/^(?:size|sz|sai|co)\s+(8xl|7xl|6xl|5xl|4xl|3xl|2xl|xl|l|m|s|\d{2})(?= |$)/))){if(size)throw Error('Chỉ chọn một size.');let v=({s:38,m:39,l:40,xl:41,'2xl':42,'3xl':43,'4xl':44,'5xl':45,'6xl':46,'7xl':47,'8xl':48})[m[1]]||Number(m[1]);if(n.prompt.startsWith('quan ')&&v>=28&&v<=37)v+=10;if(v<38||v>48)throw Error('Size chưa có quy đổi V2.');size=String(v);continue;}
  if((m=take(/^(?:form|dang) (rong|vua|bo|om)(?= |$)/))){if(form)throw Error('Chỉ chọn một form.');form={rong:'RONG',vua:'VUA',bo:'BO',om:'BO'}[m[1]];continue;}
  if((m=take(/^(duoi|toi da|khong qua|tren|tu) (\d+(?:[.,]\d+)?)\s*(k|nghin|ngan|trieu|tr|dong|d)(?= |$)/))){if(gia)throw Error('Nhập một mốc giá.');const v=Number(m[2].replace(',','.'))*({k:1000,nghin:1000,ngan:1000,trieu:1000000,tr:1000000,dong:1,d:1}[m[3]]);if(!Number.isSafeInteger(v)||v<=0||v>100000000)throw Error('Giá không hợp lệ.');gia={mode:/^(tren|tu)$/.test(m[1])?'premium':'cheaper',ref:v};continue;}
  const cr=rest.replace(/^mau /,'');const hit=words.find(([w])=>matchPrefix(cr,w));
  if(hit){if(mau)throw Error('Chỉ chọn một màu.');mau=hit[1];rest=cr.slice(hit[0].length).trim();continue;}
  if(/^(?:size|sz|sai|form|mau|duoi|tren|toi da|khong qua|tu|gia)(?: |$)/.test(rest)||/^co(?:$| \d)/.test(rest)||/^\d+(?:[.,]\d+)?\s*(?:k|nghin|ngan|trieu|tr|dong|d)(?: |$)/.test(rest))throw Error('Điều kiện màu, size, form hoặc giá chưa rõ.');
  if((m=take(/^(?:hoa tiet|kieu)(?= |$)/))){continue;}
  const t=rest.split(' ')[0];visual.push(t);rest=rest.slice(t.length).trim();
 }
 let detail=visual.join(' ').replace(/\bcoc\b(?! tay\b)/g,'coc tay').replace(/\bke\b(?! (?:ngang|doc|soc|caro|ca ro)\b)/g,'ke soc');
 // Nhom moi dung ten danh muc, prompt tu dien V3 se xu ly neu co; khong mo rong ngoai nhom.
 return {...n,mau,form,size,gia,chiTiet:detail,moTaThiGiac:[n.prompt,detail].filter(Boolean).join(' '),coCauTruc:!detail};
}
