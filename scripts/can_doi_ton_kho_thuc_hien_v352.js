(function(root){'use strict';
// Adapter cho 3 nghiep vu pilot. Khong goi ghi tu dong; server tu kiem tra toan bo.
function lenhTuGoiY(g,masp){
 if(!g||!g.preview?.length||g.preview.some(r=>String(r.size).trim()==='0'))return null;
 const a=g.preview.map(r=>({...r,delta:Number(r.sau)-Number(r.truoc)}));
 const up=a.filter(r=>r.delta>0),down=a.filter(r=>r.delta<0);
 if(g.ma==='L04'&&g.muc==='B'&&a.length===2&&up.length===1&&down.length===1&&up[0].size===down[0].size&&up[0].coso!==down[0].coso&&up[0].delta===-down[0].delta){
  return {loai:'thieu_chuyen',masp,coso:down[0].coso,size_cu:down[0].size,sl:up[0].delta};
 }
 if(['L02','L03','L08'].includes(g.ma)&&a.length===2&&up.length===1&&down.length===1&&up[0].coso===down[0].coso&&up[0].delta===1&&down[0].delta===-1){
  const c=up[0].coso,docs=(g.chungtu||[]).filter(x=>x.coso===c&&x.loaihd===`ban${c}`&&x.size===up[0].size&&Number(x.sl)===1&&Number(x.bien_dong)===-1&&x.id!=null);
  if(!docs.length)return null;
  return {loai:'ban',masp,coso:c,size_cu:up[0].size,size_moi:down[0].size,sl:1,docs};
 }
 if(g.ma==='L06'&&a.length===4&&a.every(r=>Math.abs(r.delta)===1)&&g.chungtu?.length===2){
  const x=g.chungtu.find(t=>t.loaihd===`xcn${t.coso}`&&Number(t.sl)===1),y=g.chungtu.find(t=>t.loaihd===`ncn${t.coso}`&&Number(t.sl)===1);
  if(!x||!y||x.coso===y.coso||x.size!==y.size||x.id==null||y.id==null||y.sohd!==`ncn${y.coso}_${String(x.sohd).split('_')[1]}`||x.ngay!==y.ngay)return null;
  const src=up.find(r=>r.coso===x.coso&&r.size===x.size),dest=down.find(r=>r.coso===x.coso&&r.size!==x.size);
  if(!src||!dest||!up.some(r=>r.coso===y.coso&&r.size===dest.size)||!down.some(r=>r.coso===y.coso&&r.size===x.size))return null;
  return {loai:'chuyen_nham',masp,coso:x.coso,size_cu:x.size,size_moi:dest.size,sl:1,ct_id:x.id,ct_doi_ung_id:y.id};
 }
 return null;
}
const label={ban:'Sửa size bán lẻ',thieu_chuyen:'Tạo cặp phiếu chuyển bổ sung',chuyen_nham:'Sửa size cặp phiếu chuyển'};
const cfgKey={ban:'mo_ban_nham',thieu_chuyen:'mo_thieu_chuyen',chuyen_nham:'mo_chuyen_nham'};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function button(txt){const b=document.createElement('button');b.type='button';b.textContent=txt;return b;}
async function rpc(p,write=false){const {data,error}=await root.supabase.rpc('rpc_thuc_hien_can_doi_v34',{p_lenh:p,p_thuc_hien:write});if(error)throw Error(error.message);if(data?.ok!==true)throw Error('RPC không trả kết quả hợp lệ');return data;}
function mount(el,raw,p,onSaved,truocKiemTra){
 const host=el.querySelector('[data-v34-action]');if(!host)return;
 host.replaceChildren();
 const config=raw.cai_dat_v34||{},num=r=>Number(r||0),am=p.rows.reduce((s,r)=>s+Math.max(0,-num(r.ton_ct)),0);
 const title=document.createElement('h4');title.textContent='SMART ACTION · Xác nhận từng nghiệp vụ';host.append(title);
 const status=document.createElement('p');status.setAttribute('role','status');host.append(status);
 status.textContent='Kiểm tra trên máy chủ trước khi lưu. Không tự sửa chứng từ. Mỗi lần chỉ thực hiện một nghiệp vụ.';
 if(p.boQuaSize0){status.textContent='Tạm bỏ qua: mã có tồn size 0. Không ghi chứng từ.';return;}
 if(am===0&&!p.blocked){status.textContent='Không còn tồn âm'+((raw.log_can_doi||[]).length?' – đã có lịch sử cân đối.':'.');return;}
 const choices=p.goiY.map((g,i)=>({g,i,k:lenhTuGoiY(g,p.masp)})).filter(x=>x.k).filter(x=>{if(x.k.loai!=='chuyen_nham')return true;const r=root.CanDoiTonKhoV3.receiptState(raw,x.g.chungtu);return r.known&&!r.blocked;});
 if(p.blocked||p.tong<0||am>=Number(config.nguong_am_lon??10)||!raw.dau_vet){status.textContent='Chặn thao tác: dữ liệu chưa nhất quán, tổng tồn âm, lượng âm lớn hoặc chưa cài SQL V3.4.';return;}
 if(!choices.length){status.textContent='Chưa có nghiệp vụ nằm trong phạm vi pilot. Dùng phân tích và kiểm tra thủ công.';return;}
 const select=document.createElement('select');select.style.maxWidth='100%';const blank=document.createElement('option');blank.value='';blank.textContent='-- Chọn đúng nghiệp vụ đã xác minh --';select.append(blank);
 // Phuong an uu tien hien truoc, cac phuong an doc lap van co the chon.
 const rank=p.toiUu?.phuong_an?.[0]?.indices||[];
 choices.sort((a,b)=>Number(!rank.includes(a.i))-Number(!rank.includes(b.i))||a.i-b.i);
 for(const x of choices){const o=document.createElement('option');o.value=String(x.i);o.textContent=`${rank.includes(x.i)?'★ ':''}${x.g.noi_dung}`;select.append(o);}
 host.append(select);const body=document.createElement('div');host.append(body);
 let running=false,gen=0;select.onchange=()=>{if(running)return;const stamp=++gen;body.replaceChildren();if(select.value==='')return;
 const item=choices.find(x=>String(x.i)===select.value);if(!item)return;const {docs,...base}=item.k;
 const note=document.createElement('p');note.textContent=`${label[base.loai]} — ${config[cfgKey[base.loai]]?'đã bật ghi thử nghiệm':'chưa bật ghi; chỉ kiểm tra'} — ${item.g.ly_do||''}`;body.append(note);
 let docSelect=null,price=null,km=null;
 if(docs){docSelect=document.createElement('select');docSelect.style.maxWidth='100%';const o=document.createElement('option');o.value='';o.textContent='-- Chọn chính xác dòng hóa đơn SL=1 --';docSelect.append(o);for(const d of docs){const opt=document.createElement('option');opt.value=String(d.id);opt.textContent=`${d.sohd} | ${d.ngay} | ID ${d.id} | size ${d.size} | tồn lúc bán ${d.ton_luy_ke}`;docSelect.append(opt);}body.append(docSelect);}
 if(base.loai==='thieu_chuyen'){
  const l=document.createElement('label');l.textContent='Giá chuyển (gợi ý từ giá lẻ danh mục, phải xác minh): ';price=document.createElement('input');price.type='number';price.min='0';price.step='0.01';price.placeholder='Giá / SP';if(raw.gia_chuyen_tham_khao?.gia!=null)price.value=String(raw.gia_chuyen_tham_khao.gia);l.append(price);body.append(l);
  const kl=document.createElement('label');kl.textContent=` Tiền KM / SP (danh mục: ${raw.gia_chuyen_tham_khao?.khuyenmai_danh_muc??'trống'}; nhập 0 nếu không có): `;km=document.createElement('input');km.type='number';km.min='0';km.step='0.01';km.placeholder='KM / SP';const k=String(raw.gia_chuyen_tham_khao?.khuyenmai_danh_muc??'').trim();if(k===''||/^[0-9]{1,12}(\.[0-9]{1,2})?$/.test(k))km.value=k||'0';kl.append(km);body.append(kl);
 }
 const check=button('Kiểm tra phương án trên máy chủ');body.append(check);const out=document.createElement('div');body.append(out);
 const reset=()=>{out.replaceChildren();};if(docSelect)docSelect.onchange=reset;if(price)price.oninput=reset;if(km)km.oninput=reset;
 check.onclick=async()=>{
  if(running)return;const req={...base,dau_vet:raw.dau_vet};
  if(docSelect){if(!docSelect.value){out.textContent='Chọn dòng hóa đơn đã xác minh.';return;}req.ct_id=Number(docSelect.value);}
  if(price){if(!/^[0-9]{1,12}(\.[0-9]{1,2})?$/.test(price.value)){out.textContent='Nhập giá chuyển đúng nghiệp vụ.';return;}req.gia=price.value;if(!/^[0-9]{1,12}(\.[0-9]{1,2})?$/.test(km.value)||Number(km.value)>Number(price.value)){out.textContent='Nhập tiền KM mỗi SP, 0 nếu không có, không vượt giá.';return;}req.km=km.value;}
  running=true;select.disabled=check.disabled=true;if(docSelect)docSelect.disabled=true;if(price)price.disabled=true;if(km)km.disabled=true;out.textContent='Đang kiểm tra số liệu hiện tại…';
  try{if(truocKiemTra){const fresh=await truocKiemTra(req,raw);if(!fresh){out.textContent="Đã dừng; chưa ghi chứng từ.";return;}raw=fresh;req.dau_vet=raw.dau_vet;}const res=await rpc(req);if(stamp!==gen||!el.isConnected)return;
   out.innerHTML=`<p><b>Kiểm tra máy chủ:</b> ${esc(res.nghiep_vu)}; tồn tổng ${esc(res.tong)}; tổng lượng âm ${esc(res.am_truoc)} → ${esc(res.am_sau)}.</p><table class="cdv3-table"><thead><tr><th>CS</th><th>Size</th><th>Trước</th><th>Sau</th></tr></thead><tbody>${res.preview.map(r=>`<tr><td>${esc(r.coso)}</td><td>${esc(r.size)}</td><td>${esc(r.truoc)}</td><td>${esc(r.sau)}</td></tr>`).join('')}</tbody></table><p>Chứng từ: ${esc((res.sohd||[]).join(' / ')||'Cấp số mới khi lưu')}</p>${base.loai==='thieu_chuyen'?`<p>Giá chuyển xác nhận: ${esc(res.gia_chuyen)}; KM mỗi SP: ${esc(res.km_chuyen)}; giá lẻ danh mục tham khảo: ${esc(res.gia_niem_yet_tham_khao)}. Không chuyển hàng vật lý lần nữa.</p>`:''}`;
   if(res.kiem_ton_can_danh_dau_loi_thoi?.length){const k=document.createElement('p');k.textContent=`Khi lưu, đánh dấu ${res.kiem_ton_can_danh_dau_loi_thoi.length} dòng kiểm tồn cũ của mã này tại cơ sở liên quan là lỗi thời; giữ nguyên số liệu gốc. Cần kiểm lại nếu còn sai lệch.`;out.append(k);}
   if(!res.duoc_bat){out.append(document.createTextNode('Đang tắt ghi trong SQL. Chỉ xem kết quả kiểm tra; không có chứng từ được tạo/sửa.'));return;}
   const reason=document.createElement('textarea');reason.rows=2;reason.maxLength=500;reason.placeholder='Ghi căn cứ xác nhận, số phiếu kiểm hoặc người xác nhận (10–500 ký tự)';reason.style.width='95%';out.append(reason);const hint=document.createElement('small');hint.textContent=' Ghi số phiếu kiểm, người xác minh hoặc căn cứ thực tế; tối thiểu 10 ký tự.';out.append(hint);
   const l=document.createElement('label'),cb=document.createElement('input');cb.type='checkbox';l.append(cb,document.createTextNode(base.loai==='thieu_chuyen'?' Tôi xác nhận hàng đã chuyển thực tế nhưng thiếu phiếu; giá, KM, chiều, size và SL đúng. Tôi đồng ý đánh dấu các kiểm tồn cũ được liệt kê là lỗi thời.':' Tôi xác nhận đã kiểm tra đúng dòng chứng từ và size thực tế; không dùng chỉ để làm hết số âm. Tôi đồng ý đánh dấu các kiểm tồn cũ được liệt kê là lỗi thời.'));out.append(l);
   const save=button('Xác nhận và thực hiện đúng nghiệp vụ');save.disabled=true;out.append(save);
   const msg=document.createElement('p');msg.setAttribute('role','status');out.append(msg);
   const enable=()=>{save.disabled=running||!cb.checked||reason.value.trim().length<10;};cb.onchange=reason.oninput=enable;
   let payload=null;
   save.onclick=async()=>{if(running||save.disabled)return;
    if(!root.crypto?.randomUUID){msg.textContent='Trình duyệt không hỗ trợ mã yêu cầu an toàn; không lưu.';return;}
    if(!payload){if(!confirm(`Ghi dữ liệu thật: ${label[base.loai]} / ${p.masp}. Xác nhận lần cuối?`))return;payload={...req,ma_yeu_cau:root.crypto.randomUUID(),ly_do:reason.value.trim(),xac_nhan:true};}
    running=true;select.disabled=check.disabled=save.disabled=cb.disabled=reason.disabled=true;if(docSelect)docSelect.disabled=true;if(price)price.disabled=true;if(km)km.disabled=true;msg.textContent='Đang thực hiện một giao dịch…';
    try{const saved=await rpc(payload,true);if(saved.da_luu!==true)throw Error('Chưa xác nhận đã lưu');msg.textContent=`Đã lưu ${saved.sohd.join(' / ')}. Mã yêu cầu: ${saved.ma_yeu_cau}. Đang tải lại dữ liệu…`;
     try{await onSaved(saved);}catch(e){msg.textContent+=` Đã lưu nhưng tải lại lỗi: ${e.message}. Hãy mở lại sản phẩm, không lưu lần nữa.`;}
    }catch(e){msg.textContent=`Chưa xác nhận giao dịch thành công: ${e.message}. Nếu mất kết nối, kiểm tra lịch sử trước khi làm lại. Mã yêu cầu ${payload.ma_yeu_cau}.`;
     // Giữ nguyên payload để thử lại an toàn bằng cùng mã yêu cầu, kể cả lỗi mạng.
     save.textContent='Kiểm tra / thử lại cùng mã yêu cầu';save.disabled=false;
    }finally{running=false;}
   };
  }catch(e){out.textContent='Máy chủ từ chối: '+e.message;}finally{running=false;if(stamp===gen){select.disabled=check.disabled=false;if(docSelect)docSelect.disabled=false;if(price)price.disabled=false;if(km)km.disabled=false;}}
 };
 };
}
const api={lenhTuGoiY,mount};if(typeof module!=='undefined')module.exports=api;else root.CanDoiTonKhoThucHienV352=api;
})(typeof window!=='undefined'?window:globalThis);
