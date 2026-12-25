// KBM V1.9: module độc lập; không thay đổi bảng quét hay lưu phiên gốc.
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
  const css=node('style');
  css.textContent=`
  .kbmkt-dialog{font:16px Arial,sans-serif;color:#183145;border:1px solid #abc2d3;border-radius:14px;width:min(1120px,96vw);max-width:96vw;max-height:94dvh;padding:0;box-shadow:0 16px 60px #0005}
  .kbmkt-dialog::backdrop{background:#172b4399}
  .kbmkt-dialog *{box-sizing:border-box}
  .kbmkt-head,.kbmkt-foot{padding:12px 16px;background:#f7fafc}
  .kbmkt-head h2{font-size:22px;margin:0;color:#075d98}
  .kbmkt-line{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:8px}
  .kbmkt-dialog button{font:inherit;font-weight:600;padding:9px 12px;border:1px solid #b0c6d5;border-radius:7px;background:#fff;color:#075d98;cursor:pointer}
  .kbmkt-dialog button:disabled{opacity:.45;cursor:not-allowed}
  .kbmkt-dialog .kbmkt-primary{background:#076caa;color:white}
  .kbmkt-dialog input[type=checkbox]{width:22px;height:22px;accent-color:#0874ab;vertical-align:middle;flex:none}
  .kbmkt-dialog input[type=search]{font:inherit;padding:8px;border:1px solid #b0c6d5;border-radius:6px;min-width:120px;flex:1}
  .kbmkt-tablewrap{overflow:auto;max-height:53dvh;border-block:1px solid #bccbd3}
  .kbmkt-dialog table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:15px}
  .kbmkt-dialog th,.kbmkt-dialog td{padding:8px;border:1px solid #cad5d9;vertical-align:top;overflow-wrap:anywhere}
  .kbmkt-dialog th{position:sticky;top:0;background:#eaf0f5;z-index:1;vertical-align:middle}
  .kbmkt-dialog tr.kbmkt-diff{background:#e1f1e5}
  .kbmkt-dialog tr.kbmkt-block{color:#5e6570}
  .kbmkt-dialog .kbmkt-size{display:block;min-height:22px;white-space:nowrap}
  .kbmkt-dialog .kbmkt-red{color:#a52624;font-weight:700}
  .kbmkt-dialog .kbmkt-small{font-size:13px;color:#52616c;margin:4px 0}
  .kbmkt-dialog .kbmkt-notice{white-space:pre-line;font-size:14px;margin:8px 0;color:#90521f}
  .kbmkt-dialog .kbmkt-confirm{display:flex;gap:8px;align-items:center;font-weight:600}
  @media(max-width:650px){.kbmkt-dialog{font-size:14px}.kbmkt-head,.kbmkt-foot{padding:8px}.kbmkt-dialog table{font-size:13px}.kbmkt-dialog th,.kbmkt-dialog td{padding:5px}.kbmkt-dialog .kbmkt-size{min-height:20px}.kbmkt-tablewrap{max-height:44dvh}}
  `;
  const head=node('div',undefined,'kbmkt-head'), foot=node('div',undefined,'kbmkt-foot');
  const title=node('h2','Kiểm tra tồn kho hàng loạt · '+coso.toUpperCase());
  const subtitle=node('div','Đang tải phiên kiểm…','kbmkt-small');
  const line=node('div',undefined,'kbmkt-line');
  const btn=(label,fn,cls)=>{const x=node('button',label,cls);x.type='button';x.addEventListener('click',fn);return x;};
  const all=btn('Tích chọn toàn bộ',()=>{for(const r of rows)if(!r.ly_do)selected.add(r.masp);render();});
  const none=btn('Bỏ tích toàn bộ',()=>{selected.clear();render();});
  const reload=btn('Tải lại đối chiếu',()=>load());
  const close=btn('Đóng',()=>dlg.close());
  const search=node('input');search.type='search';search.placeholder='Tìm mã sản phẩm';search.setAttribute('aria-label','Tìm mã sản phẩm');search.addEventListener('input',render);
  const filter=node('input');filter.type='checkbox';filter.addEventListener('change',render);
  const filterLabel=node('label');filterLabel.append(filter,document.createTextNode(' Chỉ dòng lệch'));
  line.append(all,none,reload,search,filterLabel,close);
  const notice=node('div','','kbmkt-notice');notice.setAttribute('role','status');
  head.append(title,subtitle,line,notice);
  const wrap=node('div',undefined,'kbmkt-tablewrap'), table=node('table'), thead=node('thead'), tbody=node('tbody'), hr=node('tr');
  for(const [label,width] of [['Chọn','9%'],['Mã kiểm','23%'],['Size kiểm','15%'],['Mã tồn máy','23%'],['Size tồn','15%'],['Kết quả','15%']]){
    const th=node('th',label);th.style.width=width;hr.append(th);
  }
  thead.append(hr);table.append(thead,tbody);wrap.append(table);
  const confirm=node('input');confirm.type='checkbox';confirm.addEventListener('change',updateControls);
  const confirmLabel=node('label',undefined,'kbmkt-confirm');confirmLabel.append(confirm,document.createTextNode('Tôi xác nhận đã kiểm đủ toàn bộ hàng thực tế (kho + bày mẫu), các mã đã chọn không còn hàng chưa quét và chưa phát sinh thay đổi chưa kiểm lại.'));
  const stats=node('div','','kbmkt-small');
  const save=btn('Lưu dữ liệu kiểm kho đã chọn',()=>commit(),'kbmkt-primary');
  foot.append(confirmLabel,stats,save);
  dlg.append(css,head,wrap,foot);document.body.append(dlg);
  let rows=[],selected=new Set(),busy=false,receipt='';
  const contextKey=[phienId,coso,manv,kind].join('|');
  function updateControls(){
    all.disabled=busy||!rows.some(r=>!r.ly_do);none.disabled=busy||!selected.size;reload.disabled=busy;close.disabled=busy;
    search.disabled=filter.disabled=confirm.disabled=busy;
    save.disabled=busy||!selected.size||!confirm.checked;
    save.textContent=busy?'Đang xử lý…':'Lưu dữ liệu kiểm kho đã chọn';
    stats.textContent='Đã chọn '+selected.size+'/'+rows.length+' mã · '+rows.filter(r=>r.ly_do).length+' mã không thể chọn · '+rows.filter(r=>r.thua||r.thieu).length+' mã lệch';
    for(const input of tbody.querySelectorAll('input'))input.disabled=busy||input.dataset.block==='1';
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
      const c1=node('td',r.masp);c1.append(node('div','Tổng: '+r.tong_kiem,'kbmkt-small'));
      const c2=node('td'),c3=node('td',r.masp),c4=node('td'),c5=node('td');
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
  async function api(action,extra={}){
    const {data,error}=await supabase.auth.getSession();
    if(error||!data?.session?.access_token)throw new Error('Hãy đăng nhập lại.');
    const resp=await fetch('/api/online/session',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json',Authorization:'Bearer '+data.session.access_token},body:JSON.stringify({action:"kbm_kiem_ton_hang_loat_v19",args:{action,phien_id:phienId,coso,manv,kind,...extra}})});
    let json;try{json=await resp.json();}catch{throw new Error('API chưa triển khai hoặc phản hồi không hợp lệ.');}
    if(!resp.ok||!json.ok)throw new Error(json.error||'Không xử lý được yêu cầu.');
    return json.data;
  }
  async function load(){
    if(busy)return;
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
    if(busy||!confirm.checked||!selected.size)return;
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
  dlg.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
  dlg.addEventListener('close',()=>{active=null;dlg.remove();},{once:true});
  dlg.showModal();await load();
}
