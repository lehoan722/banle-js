// V3.3: rules are business data, never instructions from chat. Only exact active V2 labels/codes are resolved.
export const chuanHoa=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase().replace(/[^a-z0-9\s]/g,' ').replace(/\s+/g,' ').trim();
const has=(s,w)=>!!w&&(' '+s+' ').includes(' '+w+' ');
const r=(id,category,aliases,groups=[],question='',visual=[],parent='')=>({id,category,aliases,groups,question,visual,parent});
export const MAC_DINH=[
 r('khoac','aokhoac',['áo khoác','áo rét','jacket'],[],'Anh thích áo khoác gió, thô hoặc nỉ mỏng, áo phao ấm hay áo da ạ?'),
 r('khoac_gio','aokhoac',['áo khoác gió','áo gió','áo khoác thô','áo khoác nỉ','gió','thô nỉ mỏng','nỉ mỏng'],['AOKHOAC','Áo khoác'],'',[],'khoac'),
 r('phao','aokhoac',['áo phao','áo khoác phao','khoác phao','phao'],['KHOAC PHAO','Áo phao'],'',[],'khoac'),
 r('da','aokhoac',['áo khoác da','áo da','da'],['AODA','AO DA'],'',[],'khoac'),
 r('phong','aophong',['áo phông','áo thun','áo phông hè','áo thun hè'],[],'Anh thích áo phông cổ tròn hay cổ bẻ polo ạ? Shop cũng có bộ cộc mùa hè nếu anh muốn xem thêm.'),
 r('phong_tron','aophong',['áo phông cổ tròn','áo thun cổ tròn','cổ tròn','áo cổ tròn'],['APTR','AP TRON','Áo phông tròn','Áo phông cổ tròn'],'',[],'phong'),
 r('polo','polo',['áo phông cổ bẻ','áo thun cổ bẻ','polo','cổ bẻ'],['APB','AP BE','Áo phông bẻ','Áo phông cổ bẻ'],'',[],'phong'),
 r('somi','somi',['áo sơ mi','sơ mi','somi'],[],'Anh muốn sơ mi cộc tay hay dài tay, màu trắng hay màu khác ạ?'),
 r('sm_coc','somi',['sơ mi cộc','sơ mi ngắn tay','sơ mi cộc tay','cộc tay','ngắn tay'],['SMC','Sơ mi cộc','Sơ mi cộc tay'],'',[],'somi'),
 r('sm_dai','somi',['sơ mi dài','sơ mi dài tay','dài tay'],['SMD','Sơ mi dài','Sơ mi dài tay'],'',[],'somi'),
 r('sm_trang_coc','somi',['sơ mi trắng cộc','sơ mi trắng ngắn tay','sơ mi cộc trắng','trắng cộc'],['SM TRANG COC','Sơ mi trắng cộc','Sơ mi trắng cộc tay','SMC'],'',[],'somi'),
 r('sm_trang_dai','somi',['sơ mi trắng dài','sơ mi dài trắng','trắng dài'],['SM TRANG DAI','Sơ mi trắng dài','Sơ mi trắng dài tay','SMD'],'',[],'somi'),
 r('thu_dong','aokhoac',['áo giữ nhiệt','áo thu đông','áo mặc trong','thu đông mặc trong','áo thu đông mặc trong'],[],'Anh thích áo thu đông cổ tròn, cổ bẻ, len cổ bẻ, len cổ tròn hay len cộc ạ?'),
 r('td_be','aokhoac',['thu đông cổ bẻ','thu đông bẻ','td bẻ','cổ bẻ'],['TD BE','Thu đông bẻ'],'',[],'thu_dong'),
 r('td_tron','aokhoac',['thu đông cổ tròn','thu đông tròn','td tròn','cổ tròn'],['TD TRON','Thu đông tròn'],'',[],'thu_dong'),
 r('len','len',['áo len','len mặc trong'],[],'Anh thích len cổ bẻ, len cổ tròn hay len cộc ạ?'),
 r('len_be','len',['len cổ bẻ','len bẻ','cổ bẻ'],['LEN BE','Len cổ bẻ'],'',[],'len'),
 r('len_tron','len',['len cổ tròn','len tròn','cổ tròn'],['LEN TRON','Len cổ tròn'],'',[],'len'),
 r('len_coc','len',['len cộc','len cộc tay','cộc'],['LEN COC','Len cộc tay'],'',[],'len'),
 r('bo_coc','aophong',['bộ cộc','bộ hè','bộ thể thao hè'],['BOC','BO COC','Bộ cộc']),
 r('bo_dai','aokhoac',['bộ thể thao thu đông','bộ thể thao mùa đông','bộ dài','bộ thể thao'],[],'Anh muốn bộ thể thao kéo khóa hay bộ chui đầu ạ?'),
 r('bo_khoa','aokhoac',['bộ dài khóa','bộ kéo khóa','bộ thể thao kéo khóa','kéo khóa','khóa'],['BO DAI KHOA','Bộ dài khóa'],'',[],'bo_dai'),
 r('bo_chui','aokhoac',['bộ dài chui','bộ chui đầu','bộ thể thao chui','chui đầu','chui'],['BO DAI CHUI','Bộ dài chui'],'',[],'bo_dai'),
 r('quan','quantay',['quần','quần nam'],[],'Anh thích quần bò, quần âu (quần vải), quần thô kaki hay quần nỉ ạ?'),
 r('jean','jean',['quần bò','quần jean','jean','denim','bò'],['QB','Quần bò'],'',[],'quan'),
 r('jean_rach','jean',['quần bò rách','quần jean rách','jean rách','bò rách','rách'],['QB','Quần bò'],'',['quần bò rách','jean rách','ripped jeans','distressed jeans'],'jean'),
 r('quan_vai','quantay',['quần vải','quần âu','quần tây','âu','vải'],['QV','Quần vải','Quần âu'],'',[],'quan'),
 r('quan_tho','quantay',['quần thô','quần kaki','kaki','thô'],['QT','Quần thô'],'',[],'quan'),
 r('quan_ni','quantay',['quần nỉ','nỉ'],['QNI','Quần nỉ'],'',[],'quan'),
 r('giay','giay',['giày','giày nam'],[],'Anh thích giày tây, giày mọi, giày thể thao hay giày sục ạ?'),
 r('giay_tay','giay',['giày tây','giày da','giày công sở','tây'],['GIAYDA','GIAY DA','Giày da'],'',[],'giay'),
 r('giay_moi','giay',['giày mọi','giày bệt','giày lười','loafer','mọi','bệt'],['GIAY MOI','GIAY BET','Giày mọi','Giày bệt'],'',[],'giay'),
 r('giay_tt','giay',['giày thể thao','sneaker','thể thao'],[],'Anh thích giày thể thao lưới thoáng hay thể thao da ạ?',[],'giay'),
 r('tt_luoi','giay',['giày thể thao lưới','thể thao lưới','giày lưới','lưới'],['GIAY TT LUOI','GIAY THE THAO LUOI','Thể thao lưới','Giày thể thao lưới'],'',[],'giay_tt'),
 r('tt_da','giay',['giày thể thao da','thể thao da','da'],['GIAY TT DA','GIAY THE THAO DA','Thể thao da','Giày thể thao da'],'',[],'giay_tt'),
 r('suc','giay',['giày sục','sục','mule'],['GIAYSUC','GIAY SUC','Giày sục'],'',[],'giay'),
 r('dep','dep',['dép','sandal'],['DEP','Dép'])
];
const allowed=new Set(['polo','aophong','somi','aokhoac','len','jean','quantay','giay','dep']);
export function kiemTraTuDien(rows){if(!Array.isArray(rows)||rows.length<1||rows.length>100)throw new Error('Từ điển cần 1–100 dòng');const ids=new Set();const out=rows.map(x=>{if(!x||typeof x!=='object'||!/^\w{1,40}$/.test(x.id)||ids.has(x.id)||!allowed.has(x.category))throw new Error('Mã quy tắc/loại không hợp lệ hoặc bị trùng');ids.add(x.id);const a=k=>{if(!Array.isArray(x[k])||x[k].length>30||x[k].some(y=>typeof y!=='string'||!y.trim()||y.length>100))throw new Error('Danh sách '+k+' không hợp lệ');return [...new Set(x[k].map(y=>y.trim()))];};const aliases=a('aliases'),groups=a('groups'),visual=a('visual');if(!aliases.length||(!groups.length&&!x.question))throw new Error('Mỗi dòng cần từ khóa và nhóm hoặc câu hỏi');if(typeof x.question!=='string'||x.question.length>350||typeof x.parent!=='string')throw new Error('Câu hỏi/nhóm cha không hợp lệ');return {id:x.id,category:x.category,aliases,groups,question:x.question.trim(),visual,parent:x.parent};});for(const x of out){let k=x.parent;const seen=new Set([x.id]);while(k){if(seen.has(k)||!ids.has(k))throw new Error('Nhóm cha không hợp lệ');seen.add(k);k=out.find(r=>r.id===k).parent;}}return out;}
export function phanLoai(question,rows=MAC_DINH,history=[]){const q=chuanHoa(question);const ancestors=(id)=>{const out=new Set();while(id&&!out.has(id)){out.add(id);id=rows.find(r=>r.id===id)?.parent;}return out;};const find=(s,ctx=null)=>{let hits=[];for(const x of rows)for(const raw of x.aliases){const a=chuanHoa(raw);if(!has(s,a))continue; // Short aliases need compatible conversation, or explicit parent in current question.
 const short=['da','gio','phao','bo','au','vai','tho','ni','rach','tay','moi','bet','luoi','khoa','chui','coc','the thao'].includes(a)||['co be','co tron','dai tay','coc tay','ngan tay','trang coc','trang dai','keo khoa','chui dau','tho ni mong','ni mong'].includes(a);
 if(x.parent&&short&&!ancestors(ctx?.id).has(x.parent)&&!rows.find(r=>r.id===x.parent)?.aliases.some(z=>has(s,chuanHoa(z))))continue;
 hits.push({x,a,score:a.length});}hits=hits.filter(h=>!hits.some(z=>z.x.id!==h.x.id&&ancestors(z.x.id).has(h.x.id)));hits.sort((a,b)=>b.score-a.score);return hits[0]?.x||null;};let prior=null;for(const h of history.slice(-12)){const text=typeof h==='string'?h:h?.noi_dung;const hit=find(chuanHoa(text),prior);if(hit)prior=hit;}// 'Anh hỏi áo da cơ đây là áo khoác thường' is a correction, not a request for ordinary jackets.
 const correction=q.match(/(?:^|\s)(?:anh|em|toi|minh|khach)\s+(?:hoi|can|muon|tim)\s+(.+?)\s+(?:co\s+day\s+la|chu\s+khong\s+phai|khong\s+phai|ma\s+sao|sao\s+lai|co\s+ma|co\s+sao)(?:\s|$)/);
 const negFirst=q.match(/^(?:khong phai|khong can|khong muon)\s+.+?\s+(?:ma la|ma muon|anh muon|toi muon|cho anh)\s+(.+)$/);
 const positive=negFirst?.[1]||correction?.[1];
 const normalJacket=!positive&&/\bao khoac thuong\b/.test(q)&&!find(q,prior)?.groups?.length?rows.find(x=>x.id==='khoac_gio'):null;
 const current=(positive&&find(positive,prior))||normalJacket||find(q,prior);return current||(/\b(re hon|dat hon|cao cap hon|mau khac|them mau|gui them|mau den|mau trang|mau xanh|size|sai|gia|bao nhieu|con hang)\b/.test(q)?prior:null);}
export function nhomDangHoatDong(payload){return (payload?.config?.groups||[]).filter(g=>g.active).flatMap(g=>(g.items||[]).filter(i=>i.active).map(i=>({code:String(i.code).trim().toUpperCase(),name:i.name})));}
// Canonical comparison handles AOKHOAC / AO KHOAC, QUANBO / QUAN BO.
const compact=s=>chuanHoa(s).replace(/ /g,'');
// V3.3.2: A confirmed catalog code wins over display labels/equivalences.
export function giaiNhom(rule,live,catalog=[]){
 if(!rule)return [];
 const names=new Set(rule.groups.map(compact).filter(Boolean));
 const active=new Set(live.map(g=>String(g.code).trim().toUpperCase()));
 const cat=catalog.map(g=>({code:String(g.manhom??'').trim().toUpperCase(),name:g.tennhom})).filter(g=>g.code);
 const explicit=cat.filter(g=>names.has(compact(g.code)));
 const named=cat.filter(g=>names.has(compact(g.name)));
 const canonical=[...new Set([...explicit,...named].map(g=>g.code))];
 // Default rule codes are canonical, not additional equivalent categories.
 const preferred=(maCu[rule.id]||[]).filter(c=>names.has(compact(c)));
 if(preferred.length)return preferred.filter(c=>active.has(c));
 if(canonical.length)return canonical.filter(c=>active.has(c));
 // Live name can be used for a custom group only if catalog does not contradict it.
 return [...new Set(live.filter(g=>names.has(compact(g.code))||(!cat.some(c=>c.code===g.code)&&names.has(compact(g.name)))).map(g=>g.code))];
}
// Only use mappings confirmed by the catalog for legacy default aliases; respect the live enabled list.
const maCu={khoac_gio:['K'],phao:['KP'],da:['DA'],phong_tron:['PT'],polo:['PB'],sm_coc:['SC'],sm_dai:['SD'],td_be:['TB'],td_tron:['TT'],len_be:['LB'],len_tron:['LT'],len_coc:['LC'],bo_coc:['BC'],bo_khoa:['BK'],bo_chui:['BT'],jean:['QB'],jean_rach:['QB'],quan_vai:['QV'],quan_tho:['QT'],quan_ni:['QNI'],giay_tay:['GD'],giay_moi:['GM'],suc:['GS'],dep:['DE']};
export function boSungMaNhom(rule){if(!rule)return rule;const base=MAC_DINH.find(r=>r.id===rule.id);if(!base||!rule.groups.some(g=>base.groups.some(b=>compact(g)===compact(b))))return rule;return {...rule,groups:[...new Set([...rule.groups,...(maCu[rule.id]||[])])]};}

export async function docTuDien(db,signal){let q=db.from('online_cau_hinh_v32').select('noi_dung,phien_ban').eq('khoa','tu_dien_ai_v33');if(signal)q=q.abortSignal(signal);const {data,error}=await q.single();if(error||!data)throw Object.assign(new Error('Chưa đọc được từ điển AI'),{status:503});return {noi_dung:kiemTraTuDien(data.noi_dung.quy_tac),phien_ban:data.phien_ban};}
export async function luuTuDien(db,u,a){if(!u.admin)throw Object.assign(new Error('Chỉ quản lý được sửa từ điển'),{status:403});let rules;try{rules=kiemTraTuDien(a.noi_dung);}catch(e){e.status=400;throw e;}if(!Number.isSafeInteger(a.phien_ban)||a.phien_ban<1)throw Object.assign(new Error('Phiên bản không hợp lệ'),{status:400});const {data,error}=await db.from('online_cau_hinh_v32').update({noi_dung:{quy_tac:rules},phien_ban:a.phien_ban+1,cap_nhat_luc:new Date().toISOString()}).eq('khoa','tu_dien_ai_v33').eq('phien_ban',a.phien_ban).select('noi_dung,phien_ban').maybeSingle();if(error||!data)throw Object.assign(new Error('Không lưu được hoặc cấu hình đã thay đổi, hãy tải lại'),{status:409});return {noi_dung:data.noi_dung.quy_tac,phien_ban:data.phien_ban};}
