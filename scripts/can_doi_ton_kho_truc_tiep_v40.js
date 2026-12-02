(function(){'use strict';const E=(tag,t)=>{const x=document.createElement(tag);if(t!==undefined)x.textContent=t;return x;};const B=(t,fn)=>{const b=E('button',t);b.onclick=fn;return b;};
async function xuLyYeuCau(req,oldRaw,notice){
 const sizes=[...new Set([req.size_cu,req.size_moi].filter(x=>x!=null).map(String))];
 const call=async(token=null)=>{const {data,error}=await window.supabase.rpc('rpc_xu_ly_yeu_cau_can_doi_v352',{p_masp:req.masp,p_sizes:sizes,p_xac_nhan:token});if(error)throw Error(error.message);if(data?.ok!==true)throw Error('Không xác nhận được yêu cầu kiểm kho');return data;};
 const canon=x=>Array.isArray(x)?x.map(canon):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canon(x[k])])):x;
 const snapshot=x=>{const {dau_vet,thoi_diem,yeu_cau_chuyen,...rest}=x;return JSON.stringify(canon(Object.fromEntries(Object.entries(rest).map(([k,v])=>[k,Array.isArray(v)?v.map(canon).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b))):v]))));};
 const found=await call(), rows=found.yeu_cau;if(!Array.isArray(rows))throw Error('Kết quả yêu cầu không hợp lệ');if(!rows.length)return oldRaw;
 const lines=rows.map(r=>`ID ${r.id??'khẩn'} | size ${r.size} | ${r.tu} → ${r.den} | SL ${r.sl} | ${r.trang_thai} | ${r.nguon??'—'} | ${r.ngay_tao??'—'} | ${r.co_the_huy?'Có thể hủy':'KHÔNG hủy'}`).join('\n');
 if(rows.some(r=>r.co_the_huy!==true))throw Error('Có yêu cầu đang hoạt động hoặc chưa đủ điều kiện hủy. Không thay đổi yêu cầu nào. '+lines);
 if(!confirm(`Mã ${req.masp}: ${rows.length} yêu cầu kiểm kho tự động cũ liên quan.\n${lines}\n\nChỉ xác nhận nếu đã kiểm tra và các yêu cầu này không còn cần thiết. Hủy yêu cầu, KHÔNG chuyển hàng hoặc sửa hóa đơn. Tiếp tục?`))return null;
 const before=await window.CanDoiTonKhoPopupV3.tai(req.masp);
 if(snapshot(oldRaw)!==snapshot(before.raw)||before.p.blocked||before.p.boQuaSize0||before.p.tong<0)throw Error('Dữ liệu nghiệp vụ đã thay đổi; đóng và mở lại Cân đối ngay. Chưa hủy yêu cầu.');
 const result=await call(rows);if(result.so_huy!==rows.length)throw Error('Chưa xác nhận đủ số yêu cầu đã hủy; tải lại dữ liệu');
 notice.textContent=`Đã hủy ${result.so_huy} yêu cầu kiểm kho cũ. Đang phân tích lại…`;
 const fresh=await window.CanDoiTonKhoPopupV3.tai(req.masp);
 document.dispatchEvent(new CustomEvent('cdv34-updated',{detail:{...fresh,focus:'Đã hủy yêu cầu kiểm kho cũ'}}));
 // Không dùng phương án cũ nếu có bất kỳ thay đổi nguồn nào ngoài danh sách yêu cầu.
 if(snapshot(oldRaw)!==snapshot(fresh.raw)||fresh.p.blocked||fresh.p.boQuaSize0||fresh.p.tong<0){notice.textContent+= ' Dữ liệu nghiệp vụ đã thay đổi.';throw Error('Đã hủy yêu cầu, nhưng cần đóng và mở lại Cân đối ngay để chọn phương án mới. Chưa ghi chứng từ.');}
 notice.textContent=`Đã hủy ${result.so_huy} yêu cầu cũ và phân tích lại. Kiểm tra máy chủ theo dữ liệu mới; chưa ghi chứng từ.`;
 return fresh.raw;
}
let directOpen=false;
async function openDirect(code,requested=null){
 if(directOpen||window.CanDoiV40Busy)return;directOpen=true;
 const dlg=E('dialog'),head=E('h3','Cân đối ngay · '+code),notice=E('p','Đang đọc dữ liệu mới nhất…'),host=E('div');host.className='cdv3-panel';
 const action=E('section');action.dataset.v34Action='';host.append(action);
 const close=B('Đóng',()=>{if(dlg.dataset.pending==='1')return;dlg.close();});
 dlg.className='v351dialog';dlg.append(head,notice,host,close);document.body.append(dlg);
 dlg.addEventListener('cancel',e=>e.preventDefault());dlg.addEventListener('close',()=>{directOpen=false;dlg.remove();});
 dlg.showModal();
 try{
  await import('/scripts/can_doi_ton_kho_thuc_hien_v352.js?v=352');
  const {raw,p}=await window.CanDoiTonKhoPopupV3.tai(code);if(!dlg.isConnected)return;
  const group=window.CanDoiTonKhoV3.nhom(p,raw);
  if(!['A','B'].includes(group)||p.blocked||p.boQuaSize0){notice.textContent='Mã hiện không đủ điều kiện cân đối nhanh. Mở Chi tiết để kiểm tra.';return;}
  const api=window.CanDoiTonKhoThucHienV352;
  const rank=p.toiUu?.phuong_an?.[0]?.indices||[];
  const choices=(p.goiY||[]).map((g,i)=>({g,i,k:api.lenhTuGoiY(g,code)})).filter(x=>x.k&&['ban','thieu_chuyen','chuyen_nham'].includes(x.k.loai)&&x.k.sl===1).sort((a,b)=>Number(!rank.includes(a.i))-Number(!rank.includes(b.i))||a.i-b.i);
  if(!choices.length){notice.textContent='Không có nghiệp vụ đơn lẻ phù hợp. Mở Chi tiết.';return;}
  if(requested&&(requested.vet!==raw.dau_vet||!choices.some(x=>x.i===requested.index&&x.g.noi_dung===requested.label))){notice.textContent='Dữ liệu hoặc phương án đã thay đổi. Đóng, đọc lại dữ liệu và chọn lại. Chưa ghi chứng từ.';return;}
  const filtered={...p,goiY:choices.map(x=>x.g),toiUu:{...p.toiUu,phuong_an:[{indices:choices.map((x,i)=>rank.includes(x.i)?i:-1).filter(i=>i>=0)}]}};
  notice.textContent='Chỉ sửa một nghiệp vụ đã xác minh thực tế. Không cần lập hồ sơ. Căn cứ M3 chỉ là nghi vấn, không phải bằng chứng.';
  api.mount(host,raw,filtered,async saved=>{
   notice.textContent='ĐÃ LƯU: '+saved.sohd.join(' / ')+' · Âm '+saved.am_truoc+' → '+saved.am_sau;
   try{const fresh=await window.CanDoiTonKhoPopupV3.tai(code);document.dispatchEvent(new CustomEvent('cdv34-updated',{detail:{...fresh,focus:'Đã lưu V3.5.2'}}));
    const active=document.querySelector('#sq-stock-host .sq-stock-popup');if(active?.dataset.masp===code&&window.StockQuick?.showFor)await window.StockQuick.showFor(document.body,code);
   }catch(e){notice.textContent+=' · Đã lưu, tải lại lỗi: '+e.message;}
   action.replaceChildren(E('p','Đã xác nhận giao dịch. Đóng cửa sổ để tiếp tục mã khác.'));dlg.dataset.pending='0';close.disabled=false;
  }, (req,oldRaw)=>xuLyYeuCau(req,oldRaw,notice));
  const sel=action.querySelector('select');if(sel&&(requested||choices.length===1)){const target=requested?String(choices.findIndex(x=>x.i===requested.index)):'0';if([...sel.options].some(o=>o.value===target)){sel.value=target;sel.dispatchEvent(new Event('change'));}else if(requested){notice.textContent='Phương án hiện bị chặn. Không tự chọn phương án khác.';}}
  // Preserve existing retry payload while an RPC is in flight; do not close mid-write.
  const observer=new MutationObserver(()=>{const controls=[...action.querySelectorAll('button')];const waiting=controls.some(b=>b.disabled&&b.textContent==='Kiểm tra phương án trên máy chủ');dlg.dataset.pending=waiting?'1':'0';close.disabled=waiting;});
  observer.observe(action,{subtree:true,attributes:true,attributeFilter:['disabled'],childList:true});dlg.addEventListener('close',()=>observer.disconnect(),{once:true});
 }catch(e){notice.textContent='Không mở được cân đối: '+e.message;}
}

window.CanDoiTrucTiepV40={openDirect};})();
