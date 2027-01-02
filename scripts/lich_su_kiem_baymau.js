// KBM V2.1: đọc lịch sử độc lập, không đụng đến dữ liệu đang quét.
export function khoiTaoLichSuKiemBayMau({supabase,getContext,onOpenSession,onStock}) {
  const $ = id => document.getElementById('kbm-history-' + id);
  const modal = $('modal'), results = $('results');
  const pageSize = 50;
  let generation=0, applied=null, offset=0, total=0, busy=false, openingCurrent=false;
  const text = (tag,value,className='') => {
    const el=document.createElement(tag); el.textContent=value??'';
    if(className) el.className=className;
    return el;
  };
  const btn=(label,fn)=>{const b=text('button',label);b.type='button';b.addEventListener('click',fn);return b;};
  const fmt = new Intl.DateTimeFormat('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',dateStyle:'short',timeStyle:'short',hourCycle:'h23'});
  const time = v => {const d=new Date(v||'');return Number.isFinite(d.getTime())?fmt.format(d):'Không có thời gian';};
  const status = msg => {$('status').textContent=msg;};
  function paging() {
    $('pages').hidden=!applied || !total;
    $('prev').disabled=busy||offset===0;
    $('next').disabled=busy||offset+pageSize>=total;
    $('page').textContent=total ? `${offset+1}–${Math.min(offset+pageSize,total)} / ${total}`:'';
    $('submit').disabled=busy;
  }
  function close(){
    if(openingCurrent)return;
    generation++;busy=false;applied=null;total=0;paging();modal.classList.remove('show');
  }
  function open(q=''){
    const {coso,isAdmin}=getContext();
    generation++;busy=false;applied=null;total=0;offset=0;
    $('form').hidden=false;$('form').reset();
    $('branch').value=coso;$('branch').disabled=!isAdmin;
    $('code').value=String(q||'').trim().toUpperCase();
    results.replaceChildren();status('Nhập ít nhất 2 ký tự mã sản phẩm để tìm lịch sử.');
    paging();modal.classList.add('show');$('code').focus();
    if($('code').value.length>=2) void search();
  }
  function parameters(){
    const q=$('code').value.trim().toUpperCase();
    if(q.length<2||q.length>100) throw Error('Nhập mã sản phẩm từ 2 đến 100 ký tự.');
    if($('from').value&&$('to').value&&$('from').value>$('to').value) throw Error('Từ ngày phải trước hoặc bằng đến ngày.');
    const {coso,isAdmin}=getContext();
    return {p_masp:q,p_coso:isAdmin?$('branch').value:coso,p_tu_ngay:$('from').value||null,
      p_den_ngay:$('to').value||null,p_size:$('size').value?Number($('size').value):null,
      p_vitri:$('location').value.trim()||null,p_loai:$('type').value,p_limit:pageSize};
  }
  async function search(){
    try { applied=parameters(); } catch(e){status(e.message);return;}
    await fetchPage(0);
  }
  function table(rows,preview=false){
    const t=document.createElement('table'), head=document.createElement('thead'), tr=document.createElement('tr');
    for(const h of ['Mã sản phẩm','Size','Vị trí','Thời gian kiểm']) tr.append(text('th',h));
    head.append(tr);t.append(head);
    const body=document.createElement('tbody');
    for(const row of rows){
      const r=document.createElement('tr'), cell=document.createElement('td');
      cell.append(btn(row.masp,()=>onStock(row.masp)));
      if(row.phien_nguon) cell.append(text('div','Nguồn: '+row.phien_nguon,'kbm-history-meta'));
      r.append(cell,text('td',row.size??'—'),text('td',row.vitri_baymau||'—'));
      const stamp=document.createElement('td');
      stamp.append(text('div',row.thoi_gian_kiem?time(row.thoi_gian_kiem):row.ngay_tham_chieu?time(row.ngay_tham_chieu):'—'));
      if(!row.thoi_gian_kiem) stamp.append(text('div',row.ngay_tham_chieu?'Ngày tạo phiên nguồn':'Không có giờ kiểm','kbm-history-meta'));
      r.append(stamp);body.append(r);
    }
    t.append(body);return t;
  }
  async function openMatch(row){
    if(busy)return;
    const ctx=getContext();
    if(ctx.coso===row.coso){
      busy=true;openingCurrent=true;paging();
      try {
        const ok=await onOpenSession(row);
        openingCurrent=false;
        if(ok) close();
        else status('Chưa tải phiên. Hãy kiểm tra thông báo của trang hoặc lưu phiên đang kiểm trước.');
      } catch(e) {status('Không tải được phiên: '+(e.message||e));}
      finally {openingCurrent=false;busy=false;paging();}
    } else if(ctx.isAdmin) {
      // Chỉ mở phiên khác cơ sở ở chế độ đọc, không thay đổi cơ sở đang kiểm.
      const request=++generation;busy=true;paging();status('Đang tải phiên để xem...');
      try {
        const {data,error}=await supabase.rpc('kbm_load_session',{p_phien_id:row.id_phien});
        if(request!==generation)return;
        if(error)throw error;
        const p=Array.isArray(data)?data[0]:data;
        if(!p||String(p.coso).toLowerCase()!==row.coso||!getContext().isAdmin)throw Error('Phiên không còn hợp lệ.');
        const query=(row.filterMasp||row.masp).toUpperCase();
        const matches=(p.rows||[]).filter(r=>String(r.masp||'').toUpperCase().includes(query));
        // Không suy diễn ngày giờ cho dòng cũ không có thời gian.
        results.replaceChildren();
        const section=text('section','','kbm-history-group');
        const header=document.createElement('header');
        header.append(text('strong',row.maphien+' · '+row.coso.toUpperCase()),btn('Trở lại kết quả',()=>fetchPage(offset)));
        section.append(header,table(matches,true));results.append(section);
        $('form').hidden=true;$('pages').hidden=true;
        status('CHỈ XEM · '+matches.length+' dòng phù hợp mã '+query+'; không thay đổi phiên đang kiểm.');
      } catch(e){if(request===generation)status('Không tải được phiên: '+(e.message||e));}
      finally{if(request===generation){busy=false;paging();if($('form').hidden)$('pages').hidden=true;}}
    }
  }
  function render(rows){
    results.replaceChildren();
    // Giữ thứ tự lần kiểm mới nhất. Một phiên có thể xuất hiện tại nhiều trang.
    const groups=new Map();
    for(const r of rows){if(!groups.has(r.id_phien))groups.set(r.id_phien,[]);groups.get(r.id_phien).push(r);}
    for(const group of groups.values()){
      const r=group[0], section=text('section','','kbm-history-group'), head=document.createElement('header'), info=document.createElement('div');
      info.append(text('strong',r.maphien+' · '+r.coso.toUpperCase()+(r.is_phien_ghep?' · GHÉP':' · NGUỒN')+(r.is_standard?' · CHUẨN':'')),
        text('div',[r.tennv_tao||r.manv_tao,r.khu_vuc,'Tạo: '+time(r.ngay_tao)].filter(Boolean).join(' · '),'kbm-history-meta'));
      head.append(info,btn(r.coso===getContext().coso?'Tải phiên':'Xem phiên',()=>openMatch({...r,filterMasp:applied.p_masp})));
      section.append(head,table(group));results.append(section);
    }
    if(!rows.length) results.append(text('p','Không tìm thấy sản phẩm phù hợp.'));
  }
  async function fetchPage(nextOffset){
    if(!applied)return;
    const request=++generation, params={...applied,p_offset:nextOffset};
    busy=true; $('form').hidden=false; paging();status('Đang tìm lịch sử...');
    results.replaceChildren();
    try{
      const {data,error}=await supabase.rpc('kbm_tim_lich_su_san_pham',params);
      if(request!==generation)return;
      if(error)throw error;
      if(!data||!Array.isArray(data.rows))throw Error('Kết quả RPC không đúng định dạng.');
      total=Number(data.total||0);offset=nextOffset;
      if(offset>=total&&offset>0){await fetchPage(Math.max(0,Math.floor((total-1)/pageSize)*pageSize));return;}
      render(data.rows);
      status(`${data.luot_kiem||0} lượt kiểm nguồn · ${data.so_phien||0} phiên · ${total} dòng kết quả (gồm phiên ghép nếu chọn).`);
    }catch(e){
      if(request!==generation)return;
      total=0;status('Không tìm được lịch sử: '+(e.message||e)+' (kiểm tra SQL V2.1 và phiên đăng nhập).');
    }finally{if(request===generation){busy=false;paging();}}
  }
  $('close').addEventListener('click',close);
  modal.addEventListener('click',e=>{if(e.target===modal)close();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&modal.classList.contains('show'))close();});
  $('form').addEventListener('submit',e=>{e.preventDefault();if(!busy)void search();});
  $('prev').addEventListener('click',()=>{if(!busy&&offset>0)void fetchPage(Math.max(0,offset-pageSize));});
  $('next').addEventListener('click',()=>{if(!busy&&offset+pageSize<total)void fetchPage(offset+pageSize);});
  return {open,close};
}
