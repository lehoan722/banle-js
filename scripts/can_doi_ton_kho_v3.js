// Module thuần JS, chỉ mô phỏng, không ghi dữ liệu.
(function(root){
'use strict';
const n=v=>Number(v||0), sum=a=>a.reduce((s,x)=>s+n(x),0), cs=['cs1','cs2'];
const key=(c,s)=>JSON.stringify([c,s]);
function phanTich(d){
 const map=new Map(), canhBao=[], goiY=[], lich=d.lich_su||[], kiem=d.kiem_ton||[];
 const get=(c,s)=>{const k=key(c,s);if(!map.has(k))map.set(k,{coso:c,size:s,ton_ct:0,ton_cache:null,nhap:0,tra:0,ban:0,nhan_cn:0,xuat_cn:0});return map.get(k)};
 for(const r of d.ton||[])Object.assign(get(r.coso,r.size),r);
 const sizes=[...new Set([...map.values()].map(r=>r.size))].sort((a,b)=>a.localeCompare(b,'vi',{numeric:true}));
 for(const s of sizes)for(const c of cs)get(c,s);
 const rows=[...map.values()], valid=rows.filter(r=>cs.includes(r.coso));
 const lechCache=valid.filter(r=>n(r.ton_ct)!==n(r.ton_cache)||n(r.so_dong)>1);
 const blocked=lechCache.length>0||(d.canh_bao_du_lieu||[]).length>0||(d.hanghoa||[]).length!==1;
 const tong=sum(valid.map(r=>r.ton_ct));
 const add=(ma,muc,noi_dung,changes=[],chungtu=[],ly_do='')=>{
  const delta=new Map();for(const x of changes){const k=key(x.coso,x.size);delta.set(k,n(delta.get(k))+x.delta)}
  const preview=[...delta].map(([k,v])=>{const [coso,size]=JSON.parse(k),before=n(get(coso,size).ton_ct);return {coso,size,truoc:before,sau:before+v}});
  goiY.push({ma,muc,noi_dung,preview,chungtu,ly_do});
 };
 const sources=(c,s,types)=>lich.filter(x=>x.coso===c&&x.size===s&&types.includes(x.loaihd)&&n(x.sl)>0).sort((a,b)=>Number(n(a.ton_luy_ke)>=0)-Number(n(b.ton_luy_ke)>=0)||String(b.ngay).localeCompare(String(a.ngay)));
 if(lechCache.length)add('L01','C','Kiểm tra đồng bộ cache trước khi cân đối',[],[],'Không tạo phiếu để sửa sai lệch cache.');
 if((d.canh_bao_du_lieu||[]).length)canhBao.push('Có chứng từ thiếu cấu hình, size trống, ngày/cơ sở bất thường hoặc ngày tương lai.');
 if((d.hanghoa||[]).length!==1)canhBao.push('Mã sản phẩm chuẩn hóa không duy nhất.');
 if(tong<0)add('L09','C','Tổng tồn sản phẩm âm: kiểm tra nhập thiếu, bán trùng, kiểm kho.');
 const dangChuyen=(d.yeu_cau_chuyen||[]).filter(x=>!['da_chuyen','huy','het','khong_thay'].includes(x.trang_thai));
 if(dangChuyen.length)canhBao.push('Có yêu cầu chuyển chưa kết thúc: đối chiếu trước khi xử lý.');
 if((d.kiem_nhap_lech||[]).length)canhBao.push('Có phiếu kiểm nhập chuyển bị lệch; xem chi tiết.');
 const ktRows=[];
 for(const k of kiem){
  const a=new Map(), b=new Map();for(const x of k.du_lieu_kiem_json||[])a.set(String(x.size),n(a.get(String(x.size)))+n(x.sl));for(const x of k.du_lieu_ton_json||[])b.set(String(x.size),n(b.get(String(x.size)))+n(x.sl));
  const kk=[...new Set([...a.keys(),...b.keys()])].map(size=>({size,kiem:n(a.get(size)),may:n(b.get(size)),lech:n(a.get(size))-n(b.get(size))}));
  const usable=!k.da_loi_thoi&&!k.da_tao_nhap_kiem&&!k.da_tao_xuat_kiem&&['DA_KIEM','DA_CHOT'].includes(k.trang_thai)&&Array.isArray(k.du_lieu_kiem_json)&&Array.isArray(k.du_lieu_ton_json);
  const later=lich.filter(x=>x.coso===k.coso&&(!x.created_at||Date.parse(x.created_at)>Date.parse(k.thoi_diem_chot_ton)||Date.parse(x.updated_at)>Date.parse(k.thoi_diem_chot_ton)||Date.parse(x.ct_updated_at)>Date.parse(k.thoi_diem_chot_ton)));
  ktRows.push({...k,kk,usable,later:later.length});
  if(usable&&kk.some(x=>x.lech)){
   const total=sum(kk.map(x=>x.lech));
   if(total!==0)add('L09','C',`${k.coso.toUpperCase()}: kiểm tồn lệch tổng ${total>0?'+':''}${total}; kiểm tra nhập/xuất/trả và kiểm lại.`,[],[] ,k.so_phieu);
   if(!blocked&&total===0){for(const from of kk.filter(x=>x.lech>0))for(const to of kk.filter(x=>x.lech<0)){
    let qty=Math.min(from.lech,-to.lech); const docs=sources(k.coso,from.size,[`ban${k.coso}`]).filter(x=>x.created_at&&Date.parse(x.created_at)<=Date.parse(k.thoi_diem_chot_ton));
    qty=Math.min(qty,sum(docs.map(x=>x.sl))); if(qty>0)add('L08','C',`${k.coso.toUpperCase()}: nghi bán nhầm ${from.size} → ${to.size} × ${qty} theo kiểm tồn`,[{coso:k.coso,size:from.size,delta:qty},{coso:k.coso,size:to.size,delta:-qty}],docs,`${k.so_phieu}; ${later.length} dòng có phát sinh/sửa sau mốc kiểm. Cần kiểm lại, không cộng chênh vào tồn thật.`);
   }}
  }
 }
 const pairs=new Map();
 for(const x of lich){const m=/^(xcncs1|xcncs2|ncncs1|ncncs2)_(\d+)$/.exec(x.sohd||'');if(!m)continue;const from=['xcncs1','ncncs2'].includes(m[1])?'cs1':'cs2',k=from+'|'+m[2];if(!pairs.has(k))pairs.set(k,[]);pairs.get(k).push(x);}
 for(const [k,ds] of pairs){const amounts=new Map();for(const x of ds)amounts.set(x.size,n(amounts.get(x.size))+n(x.bien_dong));if([...amounts.values()].some(v=>v!==0))add('L06','C',`Cặp chuyển ${k}: xuất/nhập lệch size hoặc thiếu đối ứng`,[],ds,'Ghép số phiếu theo quy tắc xcn/ncn cùng hậu tố; kiểm tra chứng từ gốc.');}
 if(!blocked){
 for(const s of sizes){const r1=get('cs1',s),r2=get('cs2',s), net=n(r1.nhap)+n(r2.nhap)-n(r1.tra)-n(r2.tra), ban=n(r1.ban)+n(r2.ban);
  if(n(r1.xuat_cn)!==n(r2.nhan_cn)||n(r2.xuat_cn)!==n(r1.nhan_cn))add('L06','C',`Size ${s}: tổng xuất/nhập chuyển không khớp theo chiều`,[],[],'Cần đối chiếu từng cặp phiếu, không tự tạo phiếu bù.');
  for(const c of cs){const r=get(c,s),other=cs.find(x=>x!==c),o=get(other,s);if(n(r.ton_ct)>=0)continue;
   const qty=Math.min(-n(r.ton_ct),Math.max(0,n(o.ton_ct)));
   const causes=lich.filter(x=>x.coso===c&&x.size===s&&n(x.ton_luy_ke)<0&&n(x.bien_dong)<0);
   const transferDocs=sources(c,s,[`xcn${c}`]);const returns=sources(c,s,[`tralaincc${c}`]);
   if(transferDocs.some(x=>n(x.ton_luy_ke)<0))add('L05','C',`${c.toUpperCase()} size ${s}: kiểm tra chuyển thừa/nhầm size`,[],transferDocs,'Có phiếu xuất chuyển khi tồn lũy kế âm; thứ tự ngày/giờ chỉ là gợi ý.');
   if(returns.length)add('L07','C',`${c.toUpperCase()} size ${s}: đối chiếu trả NCC`,[],returns,'Có nghiệp vụ trả NCC; chưa khẳng định phiếu sai.');
   if(qty>0)add('L04',(dangChuyen.length||returns.length||transferDocs.some(x=>n(x.ton_luy_ke)<0))?'C':'B',`${other.toUpperCase()} → ${c.toUpperCase()} size ${s} × ${qty} (nghi thiếu chuyển)`,[{coso:c,size:s,delta:qty},{coso:other,size:s,delta:-qty}],causes,`Nhập ròng ${net}, bán ${ban}; xác nhận hàng đã chuyển thực tế, loại trừ chuyển thừa/nhầm.`);
   const docs=sources(c,s,[`ban${c}`]);if(!docs.length)continue;
   const targets=sizes.filter(t=>t!==s&&n(get(c,t).ton_ct)>0&&t!==''&&t!=='0').sort((a,b)=>{const dist=t=>/^\d+$/.test(t)&&/^\d+$/.test(s)?Math.abs(+t-+s):999;return dist(a)-dist(b)||a.localeCompare(b)});
   for(const t of targets){const q=Math.min(-n(r.ton_ct),n(get(c,t).ton_ct),sum(docs.map(x=>x.sl)));if(q>0)add(n(r1.nhap)+n(r2.nhap)===0&&ban>0?'L02':'L03','C',`${c.toUpperCase()}: nghi bán nhầm ${s} → ${t} × ${q}`, [{coso:c,size:s,delta:q},{coso:c,size:t,delta:-q}],docs,'Size gần chỉ để xếp thứ tự. Cần kiểm kho hoặc chứng từ xác nhận; không tự chọn hóa đơn.');}
  }
 }
 // Chuyển nhầm: mẫu đối xứng, kiểm tra cả hai chiều, không khẳng định cặp chứng từ.
 for(const a of sizes)for(const b of sizes){if(a===b)continue;const x=get('cs1',a),y=get('cs2',a),z=get('cs1',b),w=get('cs2',b);if(n(x.ton_ct)<0&&n(y.ton_ct)>0&&n(z.ton_ct)>0&&n(w.ton_ct)<0){const q=Math.min(-n(x.ton_ct),n(y.ton_ct),n(z.ton_ct),-n(w.ton_ct));add('L06','C',`Nghi chuyển nhầm size ${a}/${b} × ${q}`, [{coso:'cs1',size:a,delta:q},{coso:'cs2',size:a,delta:-q},{coso:'cs1',size:b,delta:-q},{coso:'cs2',size:b,delta:q}], [...sources('cs1',a,['xcncs1']),...sources('cs2',b,['xcncs2'])], 'Cần xác minh cặp xuất/nhập và size thực tế.');}}
 }
 if(goiY.filter(g=>g.preview.length).length>1)canhBao.push('L10: có nhiều phương án; không mặc định thực hiện tất cả. Chọn để mô phỏng, kiểm tra các ô dùng chung.');
 const priority={L01:0,L09:1,L05:2,L06:3,L07:4,L08:5,L02:6,L04:7,L03:8};goiY.sort((a,b)=>priority[a.ma]-priority[b.ma]);
 return {masp:d.masp,rows:valid.sort((a,b)=>a.size.localeCompare(b.size,'vi',{numeric:true})||a.coso.localeCompare(b.coso)),lechCache,blocked,tong,goiY,canhBao,ktRows,dangChuyen,lich};
}
function moPhong(p,indices){const m=new Map(p.rows.map(r=>[key(r.coso,r.size),n(r.ton_ct)])), used=new Set();let errors=[];for(const i of indices){const g=p.goiY[i];if(!g||!g.preview.length)continue;for(const r of g.preview){const k=key(r.coso,r.size),delta=r.sau-r.truoc;if(used.has(k))errors.push('Phương án dùng chung ô tồn '+r.coso+'/'+r.size+'; cần chọn lại để tránh xử lý trùng.');used.add(k);m.set(k,n(m.get(k))+delta);}}const rows=[...m].map(([k,sau])=>{const [coso,size]=JSON.parse(k);return {coso,size,sau}});if(sum(rows.map(r=>r.sau))!==p.tong)errors.push('Tổng tồn thay đổi');return {rows,errors,tong:p.tong,tongAm:sum(rows.map(r=>Math.max(0,-r.sau)))};}
const api={phanTich,moPhong};if(typeof module!=='undefined')module.exports=api;else root.CanDoiTonKhoV3=api;
})(typeof window!=='undefined'?window:globalThis);
