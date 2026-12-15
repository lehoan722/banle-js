// C1: quy tac nghiep vu + tu dien V3; khong suy dien thi giac.
export const chuan = v=>String(v??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/đ/g,'d').replace(/[^a-z0-9]+/g,' ').trim().replace(/\s+/g,' ');
const upper=v=>String(v??'').trim().toUpperCase();
const co=(q,t)=>!!t&&(` ${q} `).includes(` ${t} `);
const aliases={
  DA:'ao khoac da|ao da|jacket da|khoac da|leather jacket', KP:'ao khoac phao|ao phao|khoac phao|puffer jacket', K:'ao khoac gio|khoac gio|ao khoac thuong|ao khoac|windbreaker|jacket',
  PB:'ao phong co be|ao phong co co|ao thun co be|ao thun co co|ao polo|polo coc tay|polo|ap be', PT:'ao phong co tron|ao thun co tron|ao phong tron|ao thun tron|ap tron|tee shirt|t shirt',
  SC:'ao so mi coc tay|so mi coc tay|so mi ngan tay|so mi coc|sm coc', SD:'ao so mi dai tay|so mi dai tay|so mi dai|sm dai', ST:'ao so mi trang|so mi trang|sm trang',
  TB:'ao thu dong co be|thu dong co be|td be|polo dai tay', TT:'ao thu dong co tron|thu dong co tron|td tron', LB:'ao len co be|len co be|polo len|len be|polo det kim', LT:'ao len co tron|len co tron|len tron', LC:'ao len coc tay|len coc tay|len coc',
  BC:'bo coc tay|bo coc|bo the thao coc tay', BK:'bo dai khoa|bo dai keo khoa|bo the thao keo khoa', BT:'bo dai chui|bo the thao chui dau', '3LO':'ao ba lo|ao 3 lo|ba lo',
  QB:'quan bo|quan jean|quan jeans|jean|jeans', QV:'quan vai|quan au|quan tay', QT:'quan tho|quan kaki', QNI:'quan ni|quan nin|quan the thao ni', NGO:'quan ngo|quan short|quan sooc',
  GD:'giay da|giay tay|giay cong so|giay oxford|giay derby', GM:'giay moi|giay luoi bet|giay moccasin', GS:'giay suc|giay lo got|giay khong got', GT:'giay the thao|giay thoi trang|giay vai luoi|giay luoi|sneaker|sneakers|giay chay bo', DE:'dep|dep le|dep xo ngon|dep tong|dep sandal|dep quai ngang|dep 1 quai|dep mot quai|dep 2 quai|dep hai quai'
};
// Chi anh xa cac ban dich V3 da biet ro nhom. Khong dung ban dich lam bang chung thuoc tinh.
const enGroups={'jeans':'QB','polo shirt':'PB','short-sleeve polo shirt':'PB','long-sleeve polo shirt':'TB','knit polo shirt':'LB','short-sleeve shirt':'SC','long-sleeve shirt':'SD','leather jacket':'DA','puffer jacket':'KP','windbreaker jacket':'K','leather shoes':'GD','dress shoes':'GD','moccasins':'GM','sneakers':'GT','mesh sneakers':'GT','running shoes':'GT','slides':'DE','sandals':'DE','flip-flops':'DE','single-strap slides':'DE','double-strap slides':'DE'};
const basicAlias=new Set(['ao khoac thuong','ao khoac','jacket','ao phong co be','ao phong co co','ao thun co be','ao thun co co','ao polo','polo coc tay','polo','ap be','ao phong co tron','ao thun co tron','ao phong tron','ao thun tron','ap tron','tee shirt','t shirt','ao so mi coc tay','so mi coc tay','so mi ngan tay','so mi coc','sm coc','ao so mi dai tay','so mi dai tay','so mi dai','sm dai','ao so mi trang','so mi trang','sm trang','ao thu dong co be','thu dong co be','td be','polo dai tay','ao thu dong co tron','thu dong co tron','td tron','ao len co be','len co be','polo len','len be','polo det kim','ao len co tron','len co tron','len tron','ao len coc tay','len coc tay','len coc','bo coc tay','bo coc','bo the thao coc tay','bo dai khoa','bo dai keo khoa','bo the thao keo khoa','bo dai chui','bo the thao chui dau','ao ba lo','ao 3 lo','ba lo','quan bo','quan jean','quan jeans','jean','jeans','quan vai','quan au','quan tay','quan tho','quan kaki','quan ni','quan the thao ni','quan ngo','quan short','quan sooc','giay da','giay tay','giay cong so','giay moi','giay suc','giay lo got','giay khong got','giay the thao','giay thoi trang','sneaker','sneakers','dep','dep le','ao khoac da','ao da','jacket da','khoac da','leather jacket','ao khoac phao','ao phao','khoac phao','puffer jacket']);
const colorAliases={DE:['den','black'],TR:['trang','white'],DO:['do','red'],GD:['ghi dam','gid','xam dam'],GN:['ghi nhat','gin','xam nhat','ghi sang'],KE:['ke','ke soc'],KM:['kem','beige'],NA:['nau','brown'],TT:['tim than','timt'],VA:['vang','yellow'],XA:['xanh','blue']};
const formAliases={RONG:['form rong','dang rong','mac rong','rong','oversize'],VUA:['form vua','dang vua','vua nguoi','regular fit'],BO:['form bo','dang bo','om sat','form om','bo sat','slim fit']};
const sizes={s:'38',m:'39',l:'40',xl:'41','2xl':'42','3xl':'43','4xl':'44','5xl':'45','6xl':'46','7xl':'47','8xl':'48'};
const pants=new Set(['QB','QV','QT','QNI','NGO','SO']);
const shoes=new Set(['GD','GM','GS','GT','DE']);
const stop=/\b(?:tim|gui|cho|xem|anh|em|toi|minh|can|muon|mau|san pham|nam|shop|loai|co|gia|khoang|tam|nhe|a|voi|giup|mot|chiec|cai)\b/g;
function longest(q, rows){return rows.filter(x=>co(q,x.t)).sort((a,b)=>b.t.length-a.t.length);}
function remove(q,t){return (` ${q} `).replace(` ${t} `,' ').trim();}
export function phanTich(raw,{nhom=[],mau=[],tuDien=[]}={}){
  let q=chuan(String(raw??'').normalize('NFC').replace(/(^|\s)đẹp(?=\s|$|[,.!?])/giu,'$1xinh').replace(/(^|\s)đồ(?=\s|$|[,.!?])/giu,'$1hang'));const gset=new Set(nhom.map(x=>upper(x.manhom)));
  let groupRows=[];
  for(const [g,ts] of Object.entries(aliases))if(gset.has(g))for(const t of ts.split('|'))groupRows.push({g,t,extra:!basicAlias.has(t),priority:2});
  for(const r of nhom){const g=upper(r.manhom),t=chuan(r.ten_hien_thi);if(t.length>=4&&t!==chuan(g)&&gset.has(g))groupRows.push({g,t,extra:false,priority:2});}
  for(const d of tuDien){const g=enGroups[String(d.en_chinh??'').toLowerCase().trim()],t=chuan(d.cum_tu_khong_dau||d.cum_tu_vi);if(d.loai==='loai_hang'&&gset.has(g)&&t)groupRows.push({g,t,extra:!basicAlias.has(t),priority:1});}
  let hits=longest(q,groupRows).sort((a,b)=>b.t.length-a.t.length||b.priority-a.priority);let hit=hits[0];
  let rest=hit?remove(q,hit.t):q;const chua=[];const loi=[];
  if(/(?:^|\s)áo\s+dạ(?:\s|$)/iu.test(String(raw).normalize('NFC')))loi.push('Áo dạ khác áo da. Hãy chọn nhóm áo dạ trong V2 hoặc mô tả cụ thể hơn.');
  // Khong mo rong sang nhom tuong duong. Hai nhom doc lap => hoi lai.
  if(hit&&longest(rest,groupRows).some(x=>x.g!==hit.g))loi.push('Có nhiều nhóm hàng. Hãy tìm từng nhóm riêng.');
  if(q==='do dep')loi.push('Hãy nêu rõ loại sản phẩm cần tìm.');
  if(!hit)loi.push('Chưa xác định được nhóm hàng. Hãy mô tả rõ hơn hoặc tìm bằng nhóm V2.');
  if(hit?.extra)chua.push(hit.t);
  // Nhan dien size truoc mau va form; khong tu dong chon khi co nhieu size.
  let size='';const sm=[...rest.matchAll(/\b(?:size|sz|co|sai)\s+(\d{1,2}|[2-8]?xl|s|m|l)\b/g)];
  if(/\b(?:size|sz)\s+\d{1,2}\s+(?:den\s+)?\d{1,2}\b/.test(rest))loi.push('C1 chưa hỗ trợ khoảng size. Hãy chọn một size.');
  if(sm.length>1)loi.push('Chỉ tìm một size trong mỗi lượt C1.');
  if(sm.length===1){const v=sm[0][1];let n=Number(v);if(sizes[v]&&!shoes.has(hit?.g))size=sizes[v];else if(n>=38&&n<=48)size=v;else if(pants.has(hit?.g)&&n>=28&&n<=38)size=String(n+10);else loi.push('Size chưa được hỗ trợ. Hãy chọn size V2 trực tiếp.');rest=remove(rest,sm[0][0]);}
  // Nguong gia niem yet, chi dung don vi ro rang. Không suy ra giá cuối cùng.
  let price=null; const p=String(raw??'').toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/đ/g,'d');
  const pm=[...p.matchAll(/(?:duoi|toi da|khong qua|tren|tu)\s+(\d+(?:[.,]\d+)*)\s*(nghin|ngan|k|trieu|tr|dong|d)(?![a-z0-9])/g)];
  if(pm.length===1){const m=pm[0],num=/^(dong|d)$/.test(m[2])&&/^\d{1,3}(?:[.,]\d{3})+$/.test(m[1])?m[1].replace(/[.,]/g,''):m[1].replace(',','.');const v=Number(num)*({k:1000,nghin:1000,ngan:1000,trieu:1000000,tr:1000000,dong:1,d:1}[m[2]]);if(Number.isSafeInteger(v)&&v>0&&v<=100000000){price={gia:v,loai:/^(tren|tu)/.test(m[0])?'min':'max',chat:/^(duoi|tren)/.test(m[0])};rest=remove(rest,chuan(m[0]));}else loi.push('Mốc giá không hợp lệ.');}else if(pm.length>1)loi.push('C1 hỗ trợ một mốc giá mỗi lượt.');
  if(/\b(size|sz)\b/.test(rest))loi.push('Chưa hiểu yêu cầu size. Hãy ghi một size rõ ràng.');
  if(/\b\d+(?:k|tr|d)\b/.test(rest)||/\b(duoi|toi da|khong qua|tren)\s+\d/.test(rest))loi.push('Chưa hiểu mức giá. Hãy nhập ví dụ dưới 500k.');
  if(/\b(khong|ngoai tru|tru|bo qua|hoac|va)\b/.test(rest))loi.push('Có phủ định hoặc nhiều lựa chọn. Hãy dùng một mô tả khẳng định, cụ thể.');
  let color='';const cs=[];for(const r of mau){const c=upper(r.mamau);for(const t of new Set([...(colorAliases[c]||[]),chuan(r.tenmau)]))if(t)cs.push({c,t});}
  // So mi trang thuoc ST dong thoi co mau trang.
  const colorHit=longest(rest,cs)[0];if(colorHit){color=colorHit.c;rest=remove(rest,colorHit.t);if(longest(rest,cs).some(x=>x.c!==color))loi.push('Có nhiều màu. Hãy tìm từng màu.');}else if(hit?.g==='ST'&&co(hit.t,'trang')&&mau.some(x=>upper(x.mamau)==='TR'))color='TR';
  let form='';const fs=Object.entries(formAliases).flatMap(([f,ts])=>ts.map(t=>({f,t})));const fh=longest(rest,fs)[0];if(fh){form=fh.f;rest=remove(rest,fh.t);if(longest(rest,fs).some(x=>x.f!==form))loi.push('Có nhiều form khác nhau.');}
  // Tu dien V3: hien thi cum da hieu nhung chua the xac minh bang cot V2.
  const ds=longest(rest,tuDien.map(d=>({t:chuan(d.cum_tu_khong_dau||d.cum_tu_vi),d})));for(const x of ds){if(co(rest,x.t)){chua.push(x.d.cum_tu_vi||x.t);rest=remove(rest,x.t);}}
  rest=rest.replace(stop,' ').replace(/\s+/g,' ').trim();if(rest)chua.push(rest);
  return {nhom:hit?.g||'',mau:color,form,size,gia:price,chua_xac_minh:[...new Set(chua)],loi:[...new Set(loi)],tu_dien:tuDien.length};
}
export function khopUngVien(sp,dk){
  if(!sp||sp.active===false||upper(sp.nhomhang)!==upper(dk.nhom))return false;
  if(dk.mau){const color=chuan(sp.mausac);const row=(dk.danh_muc_mau||[]).find(x=>upper(x.mamau)===upper(dk.mau));const expected=[chuan(dk.mau),chuan(row?.tenmau),...(colorAliases[upper(dk.mau)]||[])].filter(Boolean);if(!expected.includes(color))return false;}
  if(dk.form){const f=chuan(sp.form);if(![chuan(dk.form),`form ${chuan(dk.form)}`,...(upper(dk.form)==='BO'?['om','form om']:[])].includes(f))return false;}
  const qty=Number(sp.ton_sizes?.[dk.size]?.[dk.cs==='cs2'?'ton_cs2':'ton_cs1']||0);if(!(qty>0))return false;
  if(dk.gia){const n=Number(sp.giale);if(!Number.isFinite(n)||n<=0)return false;const {gia,loai,chat}=dk.gia;if(loai==='min'?(chat?n<=gia:n<gia):(chat?n>=gia:n>gia))return false;}
  return true;
}
