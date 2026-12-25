// KBM V1.9.5: module độc lập; không thay đổi bảng quét hay lưu phiên gốc.
export function sizeRows(row) {
  const a=row.kiem||{}, b=row.ton_sau_kiem||{}, raw=row.ton_chung_tu||{};
  const keys=[...new Set([...Object.keys(a),...Object.keys(b),...Object.keys(raw)])];
  keys.sort((x,y)=>(Number(x)||0)-(Number(y)||0)||x.localeCompare(y));
  const fmt=(s,n)=>n===0?'--':n===1?(s||'?'):(s||'?')+'('+n+')';
  return keys.map(s=>({size:s,kiem:fmt(s,Number(a[s]||0)),ton:fmt(s,Number(b[s]||0)),raw:fmt(s,Number(raw[s]||0)),diff:Number(a[s]||0)-Number(b[s]||0)}));
}
let active=null;
const requests=new Map();
function node(tag,txt,cls){const x=document.createElement(tag);if(txt!==undefined)x.textContent=txt;if(cls)x.className=cls;return x;}
export async function openKiemTonHangLoat({supabase,phienId,coso,manv,kind,onSaved}) {
  if(active){active.focus();return;}
  const dlg=node('dialog',undefined,'kbmkt-dialog');active=dlg;
  dlg.setAttribute('aria-labelledby','kbmkt-title');
  const previousFocus=document.activeElement;
  const main=document.getElementById('app-container');
  const wasInert=main?.inert;
  let stockOpening=false;
  const css=node('style');
  css.textContent=`
  /* Không showModal(): top layer của dialog sẽ che mọi StockQuick được gắn vào body.
     Lớp 9000 thấp hơn StockQuick (9999), ảnh, phát sinh, chi tiết X/N. */
  body.kbmkt-open{overflow:hidden}
  body.kbmkt-open #dhkhan-fab{display:none!important}
  .kbmkt-dialog[open]{position:fixed;inset:0;z-index:9000;display:flex;flex-direction:column;font:16px Arial,sans-serif;color:#183145;background:#fff;border:0;border-radius:0;width:100%;max-width:none;height:100vh;height:100dvh;max-height:none;margin:0;padding:0;overflow:hidden}
  .kbmkt-dialog *{box-sizing:border-box}
  .kbmkt-head,.kbmkt-foot{flex:0 0 auto;padding:8px 12px;background:#f7fafc}
  .kbmkt-title-row{display:flex;align-items:center;justify-content:space-between;gap:12px}
  .kbmkt-head h2{font-size:21px;margin:0;color:#075d98}
  .kbmkt-line{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:5px}
  .kbmkt-dialog button{width:auto;min-height:34px;flex:none;font:inherit;font-size:14px;font-weight:600;padding:5px 10px;border:1px solid #b0c6d5;border-radius:6px;background:#fff;color:#075d98;cursor:pointer;white-space:nowrap}
  .kbmkt-dialog button:disabled{opacity:.45;cursor:not-allowed}
  .kbmkt-dialog .kbmkt-primary{background:#076caa;color:white;border-color:#076caa}
  .kbmkt-dialog .kbmkt-code{padding:0;min-height:0;white-space:normal;overflow-wrap:anywhere;text-align:left;border:0;border-radius:0;background:none;font:inherit;font-weight:700;color:#075d98;text-decoration:underline}
  .kbmkt-dialog input[type=checkbox]{width:22px;height:22px;min-height:0;padding:0;margin:0;accent-color:#0874ab;vertical-align:middle;flex:none}
  .kbmkt-dialog input[type=search]{width:auto;max-width:100%;min-height:34px;font:inherit;font-size:14px;padding:5px 8px;border:1px solid #b0c6d5;border-radius:6px;min-width:120px;flex:1 1 200px}
  .kbmkt-filter{display:flex;align-items:center;gap:5px;white-space:nowrap;margin:0;font-size:14px}
  .kbmkt-tablewrap{flex:1 1 0;min-height:0;overflow:auto;border-block:1px solid #bccbd3;overscroll-behavior:contain}
  .kbmkt-dialog table{width:100%;min-width:580px;border-collapse:separate;border-spacing:0;table-layout:fixed;font-size:15px}
  .kbmkt-dialog th,.kbmkt-dialog td{padding:6px 8px;border-right:1px solid #cad5d9;border-bottom:1px solid #cad5d9;vertical-align:top;overflow-wrap:anywhere}
  .kbmkt-dialog th{position:sticky;top:0;background:#eaf0f5;z-index:1;vertical-align:middle}
  .kbmkt-dialog td:first-child{text-align:center}
  .kbmkt-dialog tr.kbmkt-diff{background:#e1f1e5}
  .kbmkt-dialog tr.kbmkt-block{color:#5e6570}
  .kbmkt-dialog .kbmkt-size{display:block;min-height:20px;white-space:nowrap}
  .kbmkt-dialog .kbmkt-red{color:#a52624;font-weight:700}
  .kbmkt-dialog .kbmkt-small{font-size:13px;color:#52616c;margin:3px 0}
  .kbmkt-dialog .kbmkt-notice{white-space:pre-line;font-size:13px;margin:5px 0 0;color:#90521f;max-height:72px;overflow:auto}
  .kbmkt-dialog .kbmkt-confirm{display:flex;gap:8px;align-items:center;font-weight:600;margin:0;font-size:14px}
  .kbmkt-bottom{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:6px}
  .kbmkt-stock-status{font-size:13px;color:#075d98;margin:3px 0}
  .kbmkt-stock-status:empty{display:none}
  @media(max-width:680px){
    .kbmkt-dialog[open]{font-size:14px}
    .kbmkt-head,.kbmkt-foot{padding:6px}
    .kbmkt-head h2{font-size:17px}
    .kbmkt-title-row{gap:5px}
    .kbmkt-line{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px}
    .kbmkt-line button{width:100%;min-width:0;white-space:normal;padding:4px;font-size:12px}
    .kbmkt-dialog input[type=search]{grid-column:span 2;width:100%;min-width:0}
    .kbmkt-filter{font-size:12px;white-space:normal}
    .kbmkt-dialog table{font-size:13px}
    .kbmkt-dialog th,.kbmkt-dialog td{padding:5px}
    .kbmkt-dialog .kbmkt-confirm{font-size:12px}
    .kbmkt-bottom{flex-wrap:wrap;gap:3px}
    .kbmkt-bottom .kbmkt-primary{width:100%}
  }
  `;
  const head=node('div',undefined,'kbmkt-head'), foot=node('div',undefined,'kbmkt-foot');
  const title=node('h2','Kiểm tra tồn kho hàng loạt · '+coso.toUpperCase());
  title.id='kbmkt-title';title.tabIndex=-1;
  const titleRow=node('div',undefined,'kbmkt-title-row');
  const subtitle=node('div','Đang tải phiên kiểm…','kbmkt-small');
  const line=node('div',undefined,'kbmkt-line');
  const btn=(label,fn,cls)=>{const x=node('button',label,cls);x.type='button';x.addEventListener('click',fn);return x;};
  const all=btn('Tích chọn toàn bộ',()=>{for(const r of rows)if(!r.ly_do)selected.add(r.masp);render();});
  const none=btn('Bỏ tích toàn bộ',()=>{selected.clear();render();});
  const reload=btn('Tải lại đối chiếu',()=>load());
  const close=btn('Đóng ×',()=>{if(!busy&&!stockOpening)closeBulk();});
  const search=node('input');search.type='search';search.placeholder='Tìm mã sản phẩm';search.setAttribute('aria-label','Tìm mã sản phẩm');search.addEventListener('input',render);
  const filter=node('input');filter.type='checkbox';filter.addEventListener('change',render);
  const filterLabel=node('label',undefined,'kbmkt-filter');filterLabel.append(filter,document.createTextNode(' Chỉ dòng lệch'));
  line.append(all,none,reload,search,filterLabel);
  titleRow.append(title,close);
  const notice=node('div','','kbmkt-notice');notice.setAttribute('role','status');
  const stockStatus=node('div','','kbmkt-stock-status');stockStatus.setAttribute('role','status');
  head.append(titleRow,subtitle,line,notice,stockStatus);
  const wrap=node('div',undefined,'kbmkt-tablewrap'), table=node('table'), thead=node('thead'), tbody=node('tbody'), hr=node('tr');
  for(const [label,width] of [['Chọn','9%'],['Mã kiểm','23%'],['Size kiểm','15%'],['Mã tồn máy','23%'],['Size tồn','15%'],['Kết quả','15%']]){
    const th=node('th',label);th.style.width=width;hr.append(th);
  }
  thead.append(hr);table.append(thead,tbody);wrap.append(table);
  const confirm=node('input');confirm.type='checkbox';confirm.addEventListener('change',updateControls);
  const confirmLabel=node('label',undefined,'kbmkt-confirm');confirmLabel.append(confirm,document.createTextNode('Tôi xác nhận đã kiểm đủ toàn bộ hàng thực tế (kho + bày mẫu), các mã đã chọn không còn hàng chưa quét và chưa phát sinh thay đổi chưa kiểm lại.'));
  const stats=node('div','','kbmkt-small');
  const save=btn('Lưu dữ liệu kiểm kho đã chọn',()=>commit(),'kbmkt-primary');
  const bottom=node('div',undefined,'kbmkt-bottom');bottom.append(stats,save);
  foot.append(confirmLabel,bottom);
  dlg.append(css,head,wrap,foot);document.body.append(dlg);
  let rows=[],selected=new Set(),busy=false,receipt='';
  const contextKey=[phienId,coso,manv,kind].join('|');
  function updateControls(){
    all.disabled=busy||!rows.some(r=>!r.ly_do);none.disabled=busy||!selected.size;reload.disabled=busy||stockOpening;close.disabled=busy||stockOpening;
    search.disabled=filter.disabled=confirm.disabled=busy;
    save.disabled=busy||stockOpening||!selected.size||!confirm.checked;
    save.textContent=busy?'Đang xử lý…':'Lưu dữ liệu kiểm kho đã chọn';
    stats.textContent='Đã chọn '+selected.size+'/'+rows.length+' mã · '+rows.filter(r=>r.ly_do).length+' mã không thể chọn · '+rows.filter(r=>r.thua||r.thieu).length+' mã lệch';
    for(const input of tbody.querySelectorAll('input'))input.disabled=busy||input.dataset.block==='1';
    for(const code of tbody.querySelectorAll('.kbmkt-code'))code.disabled=busy||stockOpening;
  }
  function render(){
    tbody.replaceChildren();
    const query=search.value.trim().toUpperCase();
    for(const r of rows){
      if(query&&!r.masp.includes(query)||filter.checked&&!r.thua&&!r.thieu)continue;
      const tr=node('tr',undefined,(r.thua||r.thieu?'kbmkt-diff ':'')+(r.ly_do?'kbmkt-block':''));
      const cb=node('input');cb.type='checkbox';cb.checked=selected.has(r.masp);cb.dataset.block=r.ly_do?'1':'0';cb.setAttribute('aria-label','Chọn '+r.masp);
      cb.addEventListener('change',()=>{if(cb.checked)selected.add(r.masp);else selected.delete(r.masp);updateControls();});
      const c0=node('td');c0.append(cb);
      const c1=node('td');c1.append(codeLink(r.masp));c1.append(node('div','Tổng: '+r.tong_kiem,'kbmkt-small'));
      const c2=node('td'),c3=node('td'),c4=node('td'),c5=node('td');
      c3.append(codeLink(r.masp));
      const total=Object.values(r.ton_sau_kiem||{}).reduce((a,b)=>a+Number(b),0);
      c3.append(node('div','Tổng: '+total,'kbmkt-small'));
      for(const s of sizeRows(r)){
        c2.append(node('span',s.kiem,'kbmkt-size'+(s.diff?' kbmkt-red':'')));
        const v=node('span',s.ton,'kbmkt-size'+(s.diff?' kbmkt-red':''));
        if(s.raw!==s.ton)v.title='Tồn chứng từ: '+s.raw;
        c4.append(v);
      }
      c5.append(node('strong',r.thua||r.thieu?[r.thua?'Thừa '+r.thua:'',r.thieu?'Thiếu '+r.thieu:''].filter(Boolean).join(' / '):'OK'));
      if(r.ly_do)c5.append(node('div',r.ly_do,'kbmkt-small'));
      if(r.phieu_da_luu)c5.append(node('div',r.phieu_da_luu,'kbmkt-small'));
      tr.append(c0,c1,c2,c3,c4,c5);tbody.append(tr);
    }
    updateControls();
  }
  function codeLink(masp){
    const link=btn(masp,async e=>{
      e.stopPropagation();
      if(busy||stockOpening)return;
      if(typeof window.stockQuickPopup!=='function'){
        stockStatus.textContent='StockQuickPopup chưa sẵn sàng. Hãy tải lại trang.';
        return;
      }
      stockOpening=true;stockStatus.textContent='Đang mở tồn kho '+masp+'…';updateControls();
      try{
        await window.stockQuickPopup(masp);
        stockStatus.textContent='';
      }catch(err){stockStatus.textContent='Không mở được tồn kho '+masp+': '+(err?.message||err);}
      finally{stockOpening=false;updateControls();}
    },'kbmkt-code');
    link.title='Xem tồn kho nhanh '+masp;
    link.setAttribute('aria-label','Xem tồn kho nhanh '+masp);
    return link;
  }
  function closeBulk(){
    // StockQuick của trang là singleton; không để nó còn mở sau khi rời bảng.
    document.querySelectorAll('.sq-stock-popup.show').forEach(p=>p.classList.remove('show'));
    dlg.close();
  }
  async function api(action,extra={}){
    const {data,error}=await supabase.auth.getSession();
    if(error||!data?.session?.access_token)throw new Error('Hãy đăng nhập lại.');
    const resp=await fetch('/api/online/session',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json',Authorization:'Bearer '+data.session.access_token},body:JSON.stringify({action:"kbm_kiem_ton_hang_loat_v19",args:{action,phien_id:phienId,coso,manv,kind,...extra}})});
    let json;try{json=await resp.json();}catch{throw new Error('API chưa triển khai hoặc phản hồi không hợp lệ.');}
    if(!resp.ok||!json.ok)throw new Error(json.error||'Không xử lý được yêu cầu.');
    return json.data;
  }
  async function load(){
    if(busy||stockOpening)return;
    busy=true;rows=[];selected.clear();confirm.checked=false;notice.textContent=receipt||'Đang lấy tồn máy và dữ liệu phiên đã lưu…';render();
    try{
      const data=await api('xem');
      if(!Array.isArray(data?.rows))throw new Error('Dữ liệu đối chiếu không hợp lệ.');
      rows=data.rows;
      subtitle.textContent=data.maphien+' · '+rows.length+' mã · Tồn máy đã tính điều chỉnh kiểm tồn trước đó; rê chuột lên size để xem tồn chứng từ nếu khác.';
      notice.textContent=receipt||'Dòng xanh: lệch tồn. Tích toàn bộ chỉ chọn các mã đủ điều kiện, kể cả dòng đang bị bộ lọc ẩn.';
    }catch(e){notice.textContent=(receipt?receipt+'\n':'')+'Không tải được: '+e.message;}
    finally{busy=false;render();}
  }
  async function commit(){
    if(busy||stockOpening||!confirm.checked||!selected.size)return;
    const chosen=rows.filter(r=>selected.has(r.masp)&&!r.ly_do);
    if(chosen.length!==selected.size)return;
    if(!window.confirm('Lưu '+chosen.length+' mã vào một phiếu kiểm tồn '+coso.toUpperCase()+'? Các mã đã chọn sẽ dùng số lượng kiểm thực tế.'))return;
    const chon=Object.fromEntries(chosen.map(r=>[r.masp,r.token]));
    const signature=JSON.stringify(chon);
    const old=requests.get(contextKey);
    const requestId=old?.signature===signature?old.id:crypto.randomUUID();
    requests.set(contextKey,{signature,id:requestId});
    busy=true;notice.textContent='Đang lưu phiếu kiểm tồn…';updateControls();
    try{
      const result=await api('luu',{chon,confirm_full_stock:true,request_id:requestId});
      if(!result?.ok||!result.so_phieu)throw new Error('Chưa nhận được xác nhận lưu.');
      receipt='Đã lưu '+result.tong_masp+' mã · Phiếu '+result.so_phieu;
      requests.delete(contextKey);
      rows=rows.map(r=>selected.has(r.masp)?{...r,ly_do:'Đã lưu',phieu_da_luu:result.so_phieu}:r);
      selected.clear();confirm.checked=false;notice.textContent=receipt;busy=false;render();
      try{onSaved?.(receipt);}catch{}
      await load();
    }catch(e){
      notice.textContent='Chưa xác nhận lưu: '+e.message+'\nNếu mất kết nối, thử lại cùng lựa chọn; nếu tồn/phiên đã đổi, tải lại và kiểm lại hàng.';
      busy=false;render();
    }
  }
  dlg.addEventListener('keydown',e=>{
    if(e.key!=='Escape')return;
    if(busy||stockOpening){e.preventDefault();return;}
    // Khi StockQuick đang mở, Escape vẫn dành cho bộ đóng popup hiện có.
    if(document.querySelector('.sq-stock-popup.show, .sq-image-fullscreen, .ps90-backdrop, .ps90-detail, .sq-kn-info, .sq-kn-invoice-mask, #dhkhan-create-box, #sq-dat-hang-ncc'))return;
    e.preventDefault();e.stopPropagation();closeBulk();
  });
  dlg.addEventListener('close',()=>{
    active=null;dlg.remove();
    document.body.classList.remove('kbmkt-open');
    if(main)main.inert=wasInert;
    if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true});
  },{once:true});
  // Dialog không modal để các popup gắn trực tiếp vào body không bị chặn/inert.
  dlg.show();
  document.body.classList.add('kbmkt-open');
  if(main)main.inert=true;
  title.focus({preventScroll:true});
  await load();
}
