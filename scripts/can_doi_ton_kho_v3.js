// Module thuần JS, chỉ mô phỏng, không ghi dữ liệu.
(function(root){
'use strict';
const n=v=>Number(v||0), sum=a=>a.reduce((s,x)=>s+n(x),0), cs=['cs1','cs2'];
const key=(c,s)=>JSON.stringify([c,s]);
function receiptState(d,docs){
 const names=new Set((docs||[]).map(x=>x.sohd));
 const tokens=s=>String(s??'').match(/[a-zA-Z0-9_]+/g)||[];
 const related=(d.kiem_nhap_day_du||[]).filter(k=>[k.sohd_xuat_cn,k.sohdccn,k.sohdccn_phieu].some(v=>tokens(v).some(t=>names.has(t))));
 const flags=(d.trang_thai_chuyen||[]).filter(k=>names.has(k.sohd)&&['kiem_nhapkho','kiem_ncn','admin_xnccn','ketqua'].some(v=>String(k[v]??'')!==''));
 const old=(d.kiem_nhap_lech||[]).filter(k=>tokens(k.sohdccn).some(t=>names.has(t)));
 return {known:Array.isArray(d.kiem_nhap_day_du)&&Array.isArray(d.trang_thai_chuyen),related,flags,old,blocked:!!(related.length||flags.length||old.length)};
}
// V343: evidence is separate from permission to write. No probability claims.
function bangChung(d,p,g){
 const docs=g.chungtu||[], out=docs.find(x=>x.loaihd===`xcn${x.coso}`), ins=docs.find(x=>x.loaihd===`ncn${x.coso}`);
 const rec=receiptState(d,docs), notes=[], proofs=[], conflicts=[];let level=3;
 const tokens=v=>[...new Set(String(v??'').match(/xcncs[12]_\d+/g)||[])];
 const parse=v=>{const m=new Map();for(const line of String(v??'').trim().split(/\n/).filter(Boolean)){const a=/^([^/\s]+)\s*\/\s*(\d+)$/.exec(line.trim());if(!a)return null;m.set(a[1],(m.get(a[1])||0)+Number(a[2]));}return m;};
 const validTotals=(m,t)=>m&&t!=null&&sum([...m.values()])===Number(t);
 const norm=v=>String(v??'').trim().toUpperCase();
 if(g.ma==='L06'&&g.preview.length===4&&out&&ins){
  const a=out.size,b=g.preview.find(x=>x.coso===out.coso&&x.sau<x.truoc)?.size,q=g.preview.find(x=>x.coso===out.coso&&x.size===a)?.sau-g.preview.find(x=>x.coso===out.coso&&x.size===a)?.truoc;
  for(const k of rec.related){
   if(norm(k.che_do_kiem)!=='SIZE'){notes.push(`${k.so_hd_kiemnhap}: không kiểm từng size`);continue;}
   if(norm(k.masp_nhap)!==norm(d.masp)||norm(k.masp_xuat)!==norm(d.masp)||k.tu_co_so!==out.coso||k.den_co_so!==ins.coso||!k.ngay_kiem||k.ngay_kiem<out.ngay){notes.push(`${k.so_hd_kiemnhap}: chưa xác định đúng mã, chiều hoặc thời điểm`);continue;}
   const x=parse(k.size_sl_xuat),y=parse(k.size_sl_nhap);if(!validTotals(x,k.tongsl_xuat)||!validTotals(y,k.tongsl_nhap)){notes.push(`${k.so_hd_kiemnhap}: dữ liệu size không khớp tổng`);continue;}
   const delta=[...new Set([...x.keys(),...y.keys()])].map(size=>({size,lech:(y.get(size)||0)-(x.get(size)||0)})).filter(r=>r.lech);
   const src=tokens(k.sohd_xuat_cn),all=[...new Set([...src,...tokens(k.sohdccn),...tokens(k.sohdccn_phieu)])];
   const match=delta.length===2&&delta.some(r=>r.size===a&&r.lech===-q)&&delta.some(r=>r.size===b&&r.lech===q);
   const ledger=new Map();for(const t of d.lich_su||[])if(t.sohd===out.sohd&&t.loaihd===out.loaihd)ledger.set(t.size,(ledger.get(t.size)||0)+n(t.sl));
   const exact=src.length===1&&src[0]===out.sohd&&all.length===1&&all[0]===out.sohd&&[...new Set([...x.keys(),...ledger.keys()])].every(s=>(x.get(s)||0)===(ledger.get(s)||0));
   if(match&&src.includes(out.sohd)&&norm(k.trangthai)==='LECH'){proofs.push({phieu:k.so_hd_kiemnhap,id:k.id,ngay:k.ngay_kiem,delta,pham_vi:exact?'rieng_phieu':'gop_phieu',nguon:src});level=Math.min(level,exact?1:2);}
   else if(src.includes(out.sohd)&&(!delta.length||delta.some(r=>r.size===a||r.size===b)))conflicts.push(`${k.so_hd_kiemnhap}: kiểm nhận không xác nhận phương án này`);
  }
  if(rec.blocked)notes.push('Đã có kiểm nhập/xác nhận: chỉ lập hồ sơ đối chiếu, không sửa phiếu gốc.');
  if(!rec.known)notes.push('Thiếu nguồn kiểm nhập đầy đủ.');
 }
 const first=docs.filter(x=>Number.isFinite(Number(x.ton_luy_ke))&&x.ton_luy_ke!=null&&n(x.bien_dong)<0&&n(x.ton_luy_ke)<0&&n(x.ton_luy_ke)-n(x.bien_dong)>=0).sort((a,b)=>String(a.ngay).localeCompare(String(b.ngay))||String(a.created_at).localeCompare(String(b.created_at)));
 if(first.length)notes.push('Có '+first.length+' dòng ứng viên vượt từ tồn không âm xuống âm; chưa chứng minh sai chứng từ.');
 for(const k of p.ktRows||[]){if(!k.usable)continue;const changes=g.preview.filter(x=>x.coso===k.coso);if(!changes.length)continue;const diff=new Map(k.kk.map(x=>[x.size,x.lech]));const before=docs.length&&docs.every(x=>x.created_at&&Date.parse(x.created_at)<=Date.parse(k.thoi_diem_chot_ton)&&(!x.updated_at||Date.parse(x.updated_at)<=Date.parse(k.thoi_diem_chot_ton))&&(!x.ct_updated_at||Date.parse(x.ct_updated_at)<=Date.parse(k.thoi_diem_chot_ton)));if(before&&changes.every(x=>diff.get(x.size)===x.sau-x.truoc)){notes.push(`${k.so_phieu}: chênh kiểm tồn phù hợp, ${k.later} dòng phát sinh/sửa sau mốc kiểm; cần kiểm lại.`);if(k.later===0&&docs.length===1&&first.length===1&&sum(k.kk.map(x=>x.lech))===0)level=Math.min(level,2);}}
 if(conflicts.length)level=4;
 if(p.blocked||p.boQuaSize0||p.tong<0||p.rows.reduce((s,x)=>s+Math.max(0,-n(x.ton_ct)),0)>=Number(d.cai_dat_v34?.nguong_am_lon??10)||!g.preview.length)level=4;
 return {muc:level,diem:[0,100,70,30,0][level],bang_chung:proofs,mau_thuan:conflicts,ghi_chu:notes,kiem_nhap_chan:rec.blocked&&g.ma==='L06',dong_gay_am:first.map(x=>({id:x.id,sohd:x.sohd,ngay:x.ngay,coso:x.coso,size:x.size,ton_truoc:n(x.ton_luy_ke)-n(x.bien_dong),ton_sau:x.ton_luy_ke}))};
}
function danhSachDuyet(p){return p.goiY.map((g,i)=>({g,i})).filter(({g})=>g.preview.length&&g.bang_chung.muc<=2&&!g.bang_chung.mau_thuan.length).map(({g,i})=>({index:i,noi_dung:g.noi_dung,muc:g.bang_chung.muc,sohd:g.chungtu.map(x=>x.sohd),trang_thai:g.bang_chung.kiem_nhap_chan?'DOI_CHIEU_KIEM_NHAP':'CHO_ADMIN_XAC_MINH',tu_dong_ghi:false}));}

function phanTich(d){
 const map=new Map(), canhBao=[], goiY=[], biLoai=[], lich=d.lich_su||[], kiem=d.kiem_ton||[];
 const get=(c,s)=>{const k=key(c,s);if(!map.has(k))map.set(k,{coso:c,size:s,ton_ct:0,ton_cache:null,nhap:0,tra:0,ban:0,nhan_cn:0,xuat_cn:0});return map.get(k)};
 for(const r of d.ton||[])Object.assign(get(r.coso,r.size),r);
 const sizes=[...new Set([...map.values()].map(r=>r.size))].sort((a,b)=>a.localeCompare(b,'vi',{numeric:true}));
 for(const s of sizes)for(const c of cs)get(c,s);
 const rows=[...map.values()], valid=rows.filter(r=>cs.includes(r.coso));
 const lechCache=valid.filter(r=>n(r.ton_ct)!==n(r.ton_cache)||n(r.so_dong)>1);
 const blocked=lechCache.length>0||(d.canh_bao_du_lieu||[]).length>0||(d.hanghoa||[]).length!==1;
 const tong=sum(valid.map(r=>r.ton_ct));
 const size0=valid.filter(r=>String(r.size).trim()==='0'&&n(r.ton_ct)!==0);
 const boQuaSize0=size0.length>0;
 const size0Cache=valid.some(r=>String(r.size).trim()==='0'&&n(r.ton_cache)!==0);
 if(boQuaSize0)canhBao.push('L14: Tạm bỏ qua toàn bộ mã có tồn size 0 tại một cơ sở; không cân đối nghiệp vụ.');
 const hh=(d.hanghoa||[])[0]||{};
 const managed=c=>hh.chungloai==='GD'||hh.quanlykichco===true||(hh.quanlysize_nhom===true&&['ALL',c.toUpperCase()].includes(String(hh.diadiem_nhom||'ALL').toUpperCase()));
 const suspect=s=>s==='0'||/[^0-9A-Za-z]/.test(s);
 const logs=d.log_can_doi||[];
 const logged=x=>logs.some(l=>l.sohd===x.sohd); // kể cả log hoàn tác: cần xác minh thủ công
 const eligible=(c,s)=>s!==''&&(s!=='0'||!managed(c));
 if(!Object.hasOwn(hh,'chungloai')||!Object.hasOwn(hh,'diadiem_nhom'))canhBao.push('Thiếu chủng loại/địa điểm nhóm trong dữ liệu xuất cũ; phương án liên quan size 0 chỉ là giả thuyết.');
 for(const c of cs){const rr=valid.filter(r=>r.coso===c&&n(r.ton_ct)!==0);if(rr.some(r=>suspect(r.size))&&(rr.some(r=>r.size!=='0')||managed(c)))canhBao.push(`L11: ${c.toUpperCase()} có size 0 hoặc mã size đặc biệt; kiểm tra chủng loại, nhóm, thiết lập lúc lập phiếu. Không tự chuẩn hóa size.`);}
 if(logs.length)canhBao.push('Có lịch sử cân đối: loại chứng từ đã xuất hiện trong log khỏi ứng viên mô phỏng; cần xem cả lịch sử hoàn tác.');
 const add=(ma,muc,noi_dung,changes=[],chungtu=[],ly_do='')=>{
  const delta=new Map();for(const x of changes){const k=key(x.coso,x.size);delta.set(k,n(delta.get(k))+x.delta)}
  const preview=[...delta].map(([k,v])=>{const [coso,size]=JSON.parse(k),before=n(get(coso,size).ton_ct);return {coso,size,truoc:before,sau:before+v}});
  const g={ma,muc,noi_dung,preview,chungtu,ly_do};
  if(preview.length){const bad=preview.some(r=>r.sau<Math.min(0,r.truoc)||!Number.isFinite(r.sau));const conserved=sum(preview.map(r=>r.sau-r.truoc))===0;const improves=sum(preview.map(r=>Math.max(0,-r.sau)))<sum(preview.map(r=>Math.max(0,-r.truoc)));
   if(bad||!conserved||!improves||blocked||boQuaSize0||size0Cache||preview.some(r=>r.size==='0')){biLoai.push({...g,ly_do_loai:bad?'Tạo/tăng tồn âm':!conserved?'Không bảo toàn tổng':blocked?'Dữ liệu bị chặn':boQuaSize0||size0Cache||preview.some(r=>r.size==='0')?'Tạm bỏ qua size 0':'Không giảm tồn âm'});return;}}
  goiY.push(g);
 };
 const sources=(c,s,types)=>lich.filter(x=>x.coso===c&&x.size===s&&types.includes(x.loaihd)&&n(x.sl)>0&&!logged(x)).sort((a,b)=>Number(n(a.ton_luy_ke)>=0)-Number(n(b.ton_luy_ke)>=0)||String(b.ngay).localeCompare(String(a.ngay)));
 if(lechCache.length)add('L01','C','Kiểm tra đồng bộ cache trước khi cân đối',[],[],'Không tạo phiếu để sửa sai lệch cache.');
 if((d.canh_bao_du_lieu||[]).length)canhBao.push('Có chứng từ thiếu cấu hình, size trống, ngày/cơ sở bất thường hoặc ngày tương lai.');
 if((d.hanghoa||[]).length!==1)canhBao.push('Mã sản phẩm chuẩn hóa không duy nhất.');
 if(tong<0)add('L09','C','Tổng tồn sản phẩm âm: kiểm tra nhập thiếu, bán trùng, kiểm kho.');
 const tongAm=sum(valid.map(r=>Math.max(0,-n(r.ton_ct))));
 const nguongAm=Number(d.cai_dat_v34?.nguong_am_lon??10);
 if(tongAm>=nguongAm)add('L12','C',`Bất thường số lượng lớn: tổng các ô âm ${tongAm}, tồn ròng ${tong}. Đối chiếu tồn đầu kỳ/đơn vị tính; không ghi tự động.`);
 // Phân biệt nhập mới với nguồn hàng ghi nhận. Giữ cả nhập kiểm, xuất kiểm và nhập đổi.
 for(const r of valid){const ls=lich.filter(x=>x.coso===r.coso&&x.size===r.size);r.nhap_kiem=sum(ls.filter(x=>x.loaihd===`nhapkiem${r.coso}`&&n(x.bien_dong)>0).map(x=>x.bien_dong));r.xuat_kiem=-sum(ls.filter(x=>x.loaihd===`xuatkiem${r.coso}`&&n(x.bien_dong)<0).map(x=>x.bien_dong));r.nguon_duong=sum(ls.filter(x=>n(x.bien_dong)>0).map(x=>x.bien_dong));r.nghiep_vu_khac=n(r.ton_ct)-(n(r.nhap)-n(r.tra)-n(r.ban)+n(r.nhan_cn)-n(r.xuat_cn)+r.nhap_kiem-r.xuat_kiem);}

 const terminal=['da_chuyen','huy','het','khong_thay','loi_thoi'];
 const dangChuyen=(d.yeu_cau_chuyen||[]).filter(x=>!terminal.includes(String(x.trang_thai||'').toLowerCase()));
 const vanChuyen=dangChuyen.filter(x=>['moi','dang_chuyen','giao_ca'].includes(String(x.trang_thai||'').toLowerCase()));
 if(dangChuyen.some(x=>!vanChuyen.includes(x)))canhBao.push('Có yêu cầu kiểm kho hoặc trạng thái chưa xác định; không coi là hàng đã chuyển.');
 if(vanChuyen.length)canhBao.push('Có yêu cầu chuyển đang chờ/đang chuyển: đối chiếu trước khi xử lý.');
 if((d.kiem_nhap_lech||[]).length)canhBao.push('Có phiếu kiểm nhập chuyển bị lệch; xem chi tiết. Phiếu kiểm gộp nhiều số chứng từ không xác định được riêng từng phiếu.');
 const ktRows=[];
 for(const k of kiem){
  const a=new Map(), b=new Map();for(const x of k.du_lieu_kiem_json||[])a.set(String(x.size),n(a.get(String(x.size)))+n(x.sl));for(const x of k.du_lieu_ton_json||[])b.set(String(x.size),n(b.get(String(x.size)))+n(x.sl));
  const kk=[...new Set([...a.keys(),...b.keys()])].map(size=>({size,kiem:n(a.get(size)),may:n(b.get(size)),lech:n(a.get(size))-n(b.get(size))}));
  const usable=Number.isFinite(Date.parse(k.thoi_diem_chot_ton))&&!k.da_loi_thoi&&!k.da_tao_nhap_kiem&&!k.da_tao_xuat_kiem&&['DA_KIEM','DA_CHOT'].includes(k.trang_thai)&&Array.isArray(k.du_lieu_kiem_json)&&Array.isArray(k.du_lieu_ton_json);
  const later=lich.filter(x=>x.coso===k.coso&&(!x.created_at||Date.parse(x.created_at)>Date.parse(k.thoi_diem_chot_ton)||Date.parse(x.updated_at)>Date.parse(k.thoi_diem_chot_ton)||Date.parse(x.ct_updated_at)>Date.parse(k.thoi_diem_chot_ton)));
  ktRows.push({...k,kk,usable,later:later.length});
  if(usable&&kk.some(x=>x.lech)){
   const total=sum(kk.map(x=>x.lech));
   if(total!==0)add('L09','C',`${k.coso.toUpperCase()}: kiểm tồn lệch tổng ${total>0?'+':''}${total}; kiểm tra nhập/xuất/trả và kiểm lại.`,[],[] ,k.so_phieu);
   if(!blocked&&!boQuaSize0&&total===0){for(const from of kk.filter(x=>x.lech>0))for(const to of kk.filter(x=>x.lech<0)){
    let qty=Math.min(from.lech,-to.lech); const docs=sources(k.coso,from.size,[`ban${k.coso}`]).filter(x=>x.created_at&&Date.parse(x.created_at)<=Date.parse(k.thoi_diem_chot_ton));
    qty=Math.min(qty,sum(docs.map(x=>x.sl)),Math.max(0,n(get(k.coso,to.size).ton_ct))); if(!eligible(k.coso,to.size))qty=0; if(qty>0)add('L08','C',`${k.coso.toUpperCase()}: nghi bán nhầm ${from.size} → ${to.size} × ${qty} theo kiểm tồn`,[{coso:k.coso,size:from.size,delta:qty},{coso:k.coso,size:to.size,delta:-qty}],docs,`${k.so_phieu}; ${later.length} dòng có phát sinh/sửa sau mốc kiểm. Cần kiểm lại, không cộng chênh vào tồn thật.`);
   }}
  }
 }
 const pairs=new Map();
 for(const x of lich){const m=/^(xcncs1|xcncs2|ncncs1|ncncs2)_(\d+)$/.exec(x.sohd||'');if(!m)continue;const from=['xcncs1','ncncs2'].includes(m[1])?'cs1':'cs2',k=from+'|'+m[2].replace(/^0+(?=\d)/,'');if(!pairs.has(k))pairs.set(k,[]);pairs.get(k).push(x);}
 for(const [k,ds] of pairs){const amounts=new Map();for(const x of ds)amounts.set(x.size,n(amounts.get(x.size))+n(x.bien_dong));if([...amounts.values()].some(v=>v!==0))add('L06','C',`Cặp chuyển ${k}: xuất/nhập lệch size hoặc thiếu đối ứng`,[],ds,'Ghép số phiếu theo quy tắc xcn/ncn cùng hậu tố; kiểm tra chứng từ gốc.');}
 if(!blocked&&!boQuaSize0){
 for(const s of sizes){const r1=get('cs1',s),r2=get('cs2',s), net=n(r1.nhap)+n(r2.nhap)-n(r1.tra)-n(r2.tra), ban=n(r1.ban)+n(r2.ban);
  if(n(r1.xuat_cn)!==n(r2.nhan_cn)||n(r2.xuat_cn)!==n(r1.nhan_cn))add('L06','C',`Size ${s}: tổng xuất/nhập chuyển không khớp theo chiều`,[],[],'Cần đối chiếu từng cặp phiếu, không tự tạo phiếu bù.');
  for(const c of cs){const r=get(c,s),other=cs.find(x=>x!==c),o=get(other,s);if(n(r.ton_ct)>=0)continue;
   const qty=Math.min(-n(r.ton_ct),Math.max(0,n(o.ton_ct)));
   const causes=lich.filter(x=>x.coso===c&&x.size===s&&n(x.ton_luy_ke)<0&&n(x.bien_dong)<0);
   const transferDocs=sources(c,s,[`xcn${c}`]);const returns=sources(c,s,[`tralaincc${c}`]);
   if(transferDocs.some(x=>n(x.ton_luy_ke)<0))add('L05','C',`${c.toUpperCase()} size ${s}: kiểm tra chuyển thừa/nhầm size`,[],transferDocs,'Có phiếu xuất chuyển khi tồn lũy kế âm; thứ tự ngày/giờ chỉ là gợi ý.');
   if(returns.length)add('L07','C',`${c.toUpperCase()} size ${s}: đối chiếu trả NCC`,[],returns,'Có nghiệp vụ trả NCC; chưa khẳng định phiếu sai.');
   if(qty>0)add('L04',(dangChuyen.some(x=>x.size===s)||returns.length||transferDocs.some(x=>n(x.ton_luy_ke)<0))?'C':'B',`${other.toUpperCase()} → ${c.toUpperCase()} size ${s} × ${qty} (nghi thiếu chuyển)`,[{coso:c,size:s,delta:qty},{coso:other,size:s,delta:-qty}],causes,`Nhập ròng ${net}, bán ${ban}, nhập kiểm ${n(r1.nhap_kiem)+n(r2.nhap_kiem)}; xác nhận hàng đã chuyển thực tế, loại trừ chuyển thừa/nhầm.`);
   const docs=sources(c,s,[`ban${c}`]);if(!docs.length)continue;
   const salesBelow=docs.filter(x=>n(x.ton_luy_ke)<0);
   const first=salesBelow.slice().sort((a,b)=>String(a.ngay).localeCompare(String(b.ngay))||String(a.created_at||'').localeCompare(String(b.created_at||'')))[0];
   const hadSupply=lich.some(x=>x.size===s&&n(x.bien_dong)>0&&(!first||!x.ngay||x.ngay<=first.ngay));
   const noSupply=!!first&&!hadSupply;
   const targets=sizes.filter(t=>t!==s&&n(get(c,t).ton_ct)>0&&eligible(c,t)).sort((a,b)=>{const dist=t=>/^\d+$/.test(t)&&/^\d+$/.test(s)?Math.abs(+t-+s):999;return dist(a)-dist(b)||a.localeCompare(b)});
   for(const t of targets){const q=Math.min(-n(r.ton_ct),n(get(c,t).ton_ct),sum(docs.map(x=>x.sl)));if(q>0)add(noSupply?'L02':'L03','C',`${c.toUpperCase()}: nghi bán nhầm ${s} → ${t} × ${q}`, [{coso:c,size:s,delta:q},{coso:c,size:t,delta:-q}],docs,(noSupply?'Chưa thấy nguồn hàng dương của size trước ngày bán gây âm (gồm nhập kiểm và nhận chuyển). ':'Có nguồn hàng hoặc chưa xác định được mốc phát sinh âm. ')+'Size gần chỉ để xếp thứ tự. Cần kiểm kho hoặc chứng từ xác nhận; không tự chọn hóa đơn.');}
  }
 }
 // Chỉ mô phỏng chuyển nhầm khi tìm được cặp xuất/nhập cùng size, cùng lượng.
 for(const [pk,ds] of pairs){const c=pk.split('|')[0],o=cs.find(x=>x!==c);
  const outs=ds.filter(x=>x.loaihd===`xcn${c}`&&x.coso===c),ins=ds.filter(x=>x.loaihd===`ncn${o}`&&x.coso===o);
  if(!outs.length||!ins.length||new Set(outs.map(x=>x.sohd)).size!==1||new Set(ins.map(x=>x.sohd)).size!==1)continue;
  for(const x of outs){const a=x.size;if(logged(x)||n(get(c,a).ton_ct)>=0||n(x.sl)<=0)continue;
   const matches=ins.filter(y=>y.size===a&&n(y.sl)===n(x.sl)&&!logged(y));if(matches.length!==1||outs.filter(y=>y.size===a).length!==1||ins.filter(y=>y.size===a).length!==1)continue;
   const y=matches[0];const receipt=receiptState(d,[x,y]);const checks=(d.kiem_nhap_lech||[]).filter(k=>String(k.sohdccn||'').split(/[;,]/).map(v=>v.trim()).includes(x.sohd));
   const exact=checks.filter(k=>String(k.sohdccn).trim()===x.sohd);
   for(const b of sizes){if(a===b||!eligible(c,b)||!eligible(o,b))continue;
    const q=Math.min(-n(get(c,a).ton_ct),n(get(o,a).ton_ct),n(get(c,b).ton_ct),-n(get(o,b).ton_ct),n(x.sl));if(q<=0)continue;
    const evidence=exact.some(k=>k.size===a&&n(k.sl_lech)<0)&&exact.some(k=>k.size===b&&n(k.sl_lech)>0);
    add('L06','C',`Nghi chuyển nhầm ${c.toUpperCase()} → ${o.toUpperCase()}: ${a} → ${b} × ${q}`,[{coso:c,size:a,delta:q},{coso:o,size:a,delta:-q},{coso:c,size:b,delta:-q},{coso:o,size:b,delta:q}],[x,y],`Cặp xuất/nhập ${x.sohd} / ${y.sohd}. ${receipt.blocked?'Có kiểm nhập hoặc xác nhận liên quan: CHẶN ghi; giữ lịch sử gốc.':!receipt.known?'Dữ liệu kiểm nhập đầy đủ chưa được cung cấp; chưa thể kết luận.':evidence||checks.length?'Có dấu hiệu kiểm nhập liên quan; kiểm tra thủ công.':'Chưa thấy trạng thái kiểm nhập liên quan trong dữ liệu đã đọc.'} Chỉ mô phỏng; cần xác minh hàng thực tế và đối ứng, không tự sửa phiếu.`);
   }
  }
 }

 }
 if(goiY.filter(g=>g.preview.length).length>1)canhBao.push('L10: có nhiều phương án; không mặc định thực hiện tất cả. Chọn để mô phỏng, kiểm tra các ô dùng chung.');
 for(const t of canhBao.filter(x=>x.startsWith('L11:')))add('L11','C',t);
 if(boQuaSize0)add('L14','C','Tạm bỏ qua tồn size 0 tại một trong hai cơ sở',[],[],'Không cộng gộp hai cơ sở. Dữ liệu vẫn được xuất báo cáo.');
 if(!goiY.length&&tongAm>0)add('L13','C','Chưa đủ căn cứ mô phỏng: kiểm lại hàng, nguồn nhập, phiếu chuyển và chứng từ phát sinh âm.',[],lich.filter(x=>n(x.ton_luy_ke)<0&&n(x.bien_dong)<0).slice(-20));
 const priority={L14:0,L11:1,L12:1,L13:9,L01:0,L09:1,L05:2,L06:3,L07:4,L08:5,L02:6,L04:7,L03:8};goiY.sort((a,b)=>priority[a.ma]-priority[b.ma]);
 const result={phien_ban:"3.4.3",boQuaSize0,size0,masp:d.masp,rows:valid.sort((a,b)=>a.size.localeCompare(b.size,'vi',{numeric:true})||a.coso.localeCompare(b.coso)),lechCache,blocked,tong,goiY,canhBao,ktRows,dangChuyen,lich,biLoai};
 for(const g of result.goiY)g.bang_chung=bangChung(d,result,g); result.toiUu=toiUu(result);result.danh_sach_duyet=danhSachDuyet(result);result.moc_am=lich.filter(x=>x.ton_luy_ke!=null&&Number.isFinite(Number(x.ton_luy_ke))&&n(x.bien_dong)<0&&n(x.ton_luy_ke)<0&&n(x.ton_luy_ke)-n(x.bien_dong)>=0).map(x=>({id:x.id,sohd:x.sohd,ngay:x.ngay,coso:x.coso,size:x.size,ton_truoc:n(x.ton_luy_ke)-n(x.bien_dong),ton_sau:x.ton_luy_ke}));return result;
}
function moPhong(p,indices){
 const m=new Map(p.rows.map(r=>[key(r.coso,r.size),n(r.ton_ct)])),used=new Set(),docs=new Set(),errors=[];
 for(const i of indices){const g=p.goiY[i];if(!g||!g.preview.length){errors.push('Phương án không hợp lệ');continue;}
 if(p.blocked||p.boQuaSize0)errors.push('Dữ liệu bị chặn');
 for(const x of g.chungtu||[]){if(!x.sohd)continue;const k=x.sohd;if(docs.has(k))errors.push('Trùng chứng từ '+k);}
 for(const x of g.chungtu||[])if(x.sohd)docs.add(x.sohd);
 for(const r of g.preview){const k=key(r.coso,r.size),delta=r.sau-r.truoc;if(used.has(k))errors.push('Phương án dùng chung ô tồn '+r.coso+'/'+r.size);used.add(k);m.set(k,n(m.get(k))+delta);}}
 const rows=[...m].map(([k,sau])=>{const [coso,size]=JSON.parse(k);return {coso,size,sau}});
 const original=new Map(p.rows.map(r=>[key(r.coso,r.size),n(r.ton_ct)]));
 if(rows.some(r=>!Number.isFinite(r.sau)||r.sau<Math.min(0,n(original.get(key(r.coso,r.size))))))errors.push('Tạo hoặc tăng tồn âm');
 if(sum(rows.map(r=>r.sau))!==p.tong)errors.push('Tổng tồn thay đổi');
 return {rows,errors,tong:p.tong,tongAm:sum(rows.map(r=>Math.max(0,-r.sau)))};
}
function toiUu(p){
 const base=sum(p.rows.map(r=>Math.max(0,-n(r.ton_ct))));
 const score=g=>g.bang_chung?.diem??0;
 const candidates=p.goiY.map((g,i)=>({g,i})).filter(x=>x.g.preview.length).sort((a,b)=>score(b.g)-score(a.g)||a.i-b.i);
 let beam=[{indices:[],tongAm:base,score:0,min:101,totalScore:0}];
 for(const {g,i} of candidates){const next=beam.slice();for(const st of beam){const indices=[...st.indices,i],m=moPhong(p,indices);if(!m.errors.length)next.push({indices,tongAm:m.tongAm,min:Math.min(st.min,score(g)),totalScore:st.totalScore+score(g),score:(st.totalScore+score(g))/indices.length});}
  beam=next.sort((a,b)=>b.min-a.min||a.tongAm-b.tongAm||a.indices.length-b.indices.length||b.score-a.score).slice(0,32);}
 return {ban_dau:base,phuong_an:beam.filter(x=>x.indices.length).slice(0,3),gioi_han:32,ghi_chu:'Tìm kiếm giới hạn: ưu tiên mức bằng chứng yếu nhất của tổ hợp, rồi giảm âm, ít nghiệp vụ và điểm trung bình. Không coi hết âm là bằng chứng.'};
}
function nhom(p,raw){
 const am=p.toiUu.ban_dau;
 if(p.boQuaSize0)return 'E';
 if(p.lechCache.length)return 'D';
 if(p.blocked)return 'C';
 if(am===0)return 'G';
 if(am>=Number(raw.cai_dat_v34?.nguong_am_lon??10)||p.tong<0)return 'F';
 const g=p.goiY.filter(x=>x.preview.length);
 if(g.length===1&&g[0].muc==='B'&&p.toiUu.phuong_an[0]?.tongAm===0)return 'A';
 return g.length?'B':'C';
}
const api={phanTich,moPhong,nhom,receiptState,bangChung,danhSachDuyet};if(typeof module!=='undefined')module.exports=api;else root.CanDoiTonKhoV3=api;
})(typeof window!=='undefined'?window:globalThis);
