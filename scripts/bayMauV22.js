// V2.2: dùng chung giữa popup BM và chấm công. Không tự chạy truy vấn khi mở trang.
export function bmMaGoc(code) {
    return String(code || '').trim().toUpperCase().replace(/(?:_HUY)+$/, '');
}
export const bmMaSize = row => [row.masp, row.size].filter(x => String(x ?? '').trim()).join('/');
const norm = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase().trim();
export async function bmFetch(supabase, diadiem, manv, mode = 'mt') {
    const {data,error} = await supabase.rpc('ht_bm_get_v22',{p_diadiem:diadiem,p_mode:mode,p_manv:manv || null});
    if (error) throw error;
    if (!data || !Array.isArray(data.rows) || typeof data.is_admin !== 'boolean') throw new Error('Dữ liệu bày mẫu không hợp lệ. Kiểm tra SQL V2.2.');
    return data;
}
export async function bmSave(supabase,diadiem,manv,ids,action) {
    const {data,error} = await supabase.rpc('ht_bm_save_v22',{p_diadiem:diadiem,p_manv:manv,p_ids:ids,p_action:action});
    if (error) throw error;
    if (!data || !Array.isArray(data.rows) || data.rows.length!==ids.length) throw new Error('Máy chủ chưa xác nhận đủ dòng. Vui lòng làm mới.');
    return data.rows;
}
export function bmTime(row, now) {
    if (row.predicted) return {key:row.resolved?'pred_done':'pred',label:row.resolved?'Dự kiến · Đã xử lý':'Dự kiến · Chưa tính giờ',remaining:0};
    if (row.is_huy) return {key:'huy',label:'Đã hủy',remaining:0};
    if (row.resolved) return {key:'done',label:'Đã xử lý',remaining:0};
    if (row.admin_sale) return {key:'admin',label:'Admin',remaining:0};
    if (!row.deadline_at) return {key:'none',label:'Không áp hạn',remaining:0};
    const ms = Date.parse(row.deadline_at)-now;
    if (!Number.isFinite(ms)) return {key:'none',label:'—',remaining:0};
    const sec=Math.ceil(ms/1000);
    if (sec<=0) return {key:'overdue',label:'Quá 30 phút',remaining:sec};
    return {key:sec<=300?'urgent':'ok',label:Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0'),remaining:sec};
}
const el = (tag,cls,text) => { const e=document.createElement(tag); if(cls)e.className=cls;if(text!=null)e.textContent=text;return e; };
function select(opts){const e=el('select');for(const [v,t] of opts){const o=el('option',null,t);o.value=v;e.append(o);}return e;}
const noteOpts=[['','— Chọn —'],['Hết','Hết'],['Không thấy','Không thấy']];
const fmtDate = t => t ? new Date(t).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}) : '';
const PAGE=250;
function styles() {
    if(document.getElementById('ht-bm-v22-css'))return;
    const s=el('style');s.id='ht-bm-v22-css';s.textContent=`
    .htbm22-overlay{position:fixed;inset:0;z-index:9998;background:#0005;display:grid;place-items:center;padding:6px;box-sizing:border-box}
    .htbm22-panel{width:min(1330px,100%);height:min(82dvh,790px);background:#fff8e6;border:1px solid #b68b3e;border-radius:8px;box-shadow:0 8px 25px #0005;display:flex;flex-direction:column;overflow:hidden;color:#182631;font:15px Arial,sans-serif}
    .htbm22-head{display:flex;align-items:center;gap:7px;padding:8px;background:#f4c985;border-bottom:1px solid #bd9b59;flex-wrap:wrap}
    .htbm22-title{font-weight:800;flex:1 1 220px;font-size:17px}.htbm22-panel button{padding:7px 10px;font:inherit;cursor:pointer;border:1px solid #b7b7b7;border-radius:4px;background:white;color:#13436a}
    .htbm22-panel button:disabled{opacity:.5;cursor:wait}.htbm22-panel .htbm22-close{background:#a82121;color:white;border-color:#a82121;font-weight:bold}
    .htbm22-body{overflow:auto;flex:1;min-height:0}.htbm22-panel table{border-collapse:separate;border-spacing:0;width:100%;min-width:730px;text-align:left;table-layout:fixed}
    .htbm22-panel th,.htbm22-panel td{border-right:1px solid #ccc2b4;border-bottom:1px solid #ccc2b4;padding:7px 6px;vertical-align:middle;overflow-wrap:anywhere}
    .htbm22-panel thead th{position:sticky;top:0;z-index:2;background:#eae6df;vertical-align:top;font-weight:700}
    .htbm22-panel th input,.htbm22-panel th select,.htbm22-panel td select{box-sizing:border-box;width:100%;font:inherit;min-height:34px;border:1px solid #aaa;border-radius:3px;background:white;color:#111;margin-top:4px}
    .htbm22-panel th input:focus,.htbm22-panel select:focus{outline:2px solid #1587bd}
    .htbm22-panel input[type=checkbox]{width:23px;height:23px;cursor:pointer;accent-color:#127cb7;vertical-align:middle}
    .htbm22-panel .htbm22-check{text-align:center;width:70px}.htbm22-panel .htbm22-code{color:#075f9f;font-weight:800;cursor:pointer;text-decoration:underline}
    .htbm22-panel tr.htbm22-old td{background:#ffe0df}.htbm22-panel tr.htbm22-today td{background:#fff5d9}.htbm22-panel tr.htbm22-processed td{background:#e3f4e6}.htbm22-panel tr.htbm22-selected td{background:#fff0a7}
    .htbm22-panel tr.htbm22-pred td{background:#dceefe!important}.htbm22-panel .htbm22-huy{font-weight:bold;color:#a72020}.htbm22-panel .htbm22-time{font-weight:700;font-variant-numeric:tabular-nums}
    .htbm22-time[data-state=pred],.htbm22-time[data-state=pred_done]{color:#1565a0}.htbm22-time[data-state=urgent]{background:#ffe1bb;color:#805500}.htbm22-time[data-state=overdue],.htbm22-time[data-state=huy]{color:#a72020}
    .htbm22-sub{font-size:12px;color:#3f4a53;display:block;line-height:1.3;margin-top:3px}.htbm22-foot{display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:7px;background:#f4c985;border-top:1px solid #bd9b59}
    .htbm22-msg{flex:1;min-width:180px;font-size:14px}.htbm22-msg[data-error=true]{color:#a72020;font-weight:bold}
    @media(max-width:600px){.htbm22-panel{height:90dvh;width:100%;font-size:14px}.htbm22-head{gap:4px}.htbm22-title{font-size:15px}}
    `;document.head.append(s);
}
// Mở một bảng có bộ lọc cột. mode nv chỉ nhận các việc của NV + admin chưa xử lý từ SQL.
// Mọi thay đổi đều được lưu ngay; không tích rồi chờ đóng, tránh tính quá hạn do lưu muộn.
export function openBayMauV22({supabase,diadiem,manv,mode='mt',initial, onClose, onStock}) {
    styles();
    let data=initial, rows=[...data.rows], viewMode=mode, page=1, busy=false, closed=false, selectedId=null;
    let serverBase = Date.parse(data.server_now), perfBase=performance.now();
    const now=()=>Number.isFinite(serverBase)?serverBase+performance.now()-perfBase:Date.now();
    const overlay=el('div','htbm22-overlay');overlay.id=mode==='nv'?'baymau-cc-overlay':'ht-bm-v22-overlay';
    const panel=el('div','htbm22-panel');overlay.append(panel);
    const header=el('div','htbm22-head');const title=el('div','htbm22-title');header.append(title);
    const refresh=el('button',null,'Làm mới'), clear=el('button',null,'Xóa bộ lọc');
    const history=el('button',null,'Lịch sử');if(mode==='mt'&&data.is_admin)header.append(history);
    const close=el('button','htbm22-close',mode==='nv'?'Xong / Tan ca':'Đóng ×');
    header.append(refresh,clear,close);panel.append(header);
    const body=el('div','htbm22-body');panel.append(body);
    const table=el('table'),thead=el('thead'),head=el('tr'),tbody=el('tbody');table.append(thead,tbody);thead.append(head);body.append(table);
    const cols=[['Bày mẫu',null,'72px'],['Mã SP / Size','masp','27%'],['NV bán','nv','20%'],['Ghi chú','note','28%'],['Thời hạn','time','23%']];
    if(mode==='mt'&&data.is_admin)cols.push(['QL',null,'68px']);
    const filters={};
    for(const [label,key,width] of cols){
        const th=el('th',key?'':'htbm22-check',label);th.style.width=width;
        if(key){
            let f;
            if(key==='note') f=select([['all','Tất cả'],['','Chưa xử lý'],['Hết','Hết'],['Không thấy','Không thấy'],['legacy','Ghi chú cũ']]);
            else if(key==='time') f=select([['all','Tất cả'],['pred','Dự kiến (tất cả)'],['pred_done','Dự kiến đã xử lý'],['huy','Đã hủy (_HUY)'],['overdue','Quá 30 phút'],['soon','Sắp hết hạn ≤5p'],['ok','Trong hạn'],['done','Đã xử lý'],['admin','Admin'],['none','Không áp hạn']]);
            else { f=el('input');f.type='search';f.placeholder=key==='masp'?'Mã / size…':'Mã / tên NV / _HUY…'; }
            f.setAttribute('aria-label','Lọc '+label);filters[key]=f;th.append(f);
            f.addEventListener(key==='note'||key==='time'?'change':'input',()=>{page=1;render();});
        }
        head.append(th);
    }
    const footer=el('div','htbm22-foot'),status=el('span','htbm22-msg');footer.append(status);
    const confirmAll=el('button',null,'QL xác nhận dòng đã lọc');if(mode==='mt'&&data.is_admin)footer.append(confirmAll);
    const prev=el('button',null,'◀'),pageInfo=el('span'),next=el('button',null,'▶');footer.append(prev,pageInfo,next);panel.append(footer);document.body.append(overlay);
    const message=(s,err=false)=>{status.textContent=s;status.dataset.error=String(err);};
    const getRows=()=>rows.filter(r=>{
        if(viewMode==='mt'&&!r.predicted&&(r.baymau_by||(r.baymau_admin_confirm_by&&r.note_status)))return false;
        if(viewMode==='nv'&&(r.predicted||r.resolved))return false;
        return true;
    });
    const filtered=()=>getRows().filter(r=>{
        const n=filters.note.value, t=filters.time.value, tm=bmTime(r,now()).key;
        return norm(bmMaSize(r)).includes(norm(filters.masp.value))
            && norm(String(r.nvban||'')+' '+String(r.nvten||'')).includes(norm(filters.nv.value))
            && (n==='all'||(n==='legacy'?!!r.baymau_note&&!r.note_status:n===''?!r.baymau_note:n===r.note_status))
            && (t==='all'||(t==='soon'?tm==='urgent':t==='pred'?['pred','pred_done'].includes(tm):tm===t));
    });
    function setBusy(v){busy=v;for(const b of [close,refresh,clear,history,confirmAll])b.disabled=v;tbody.querySelectorAll('input,select,button').forEach(x=>x.disabled=v||x.dataset.lock==='1');}
    function merge(updated){const map=new Map(updated.map(x=>[String(x.id_ct),x]));rows=rows.map(r=>map.has(String(r.id_ct))?{...r,...map.get(String(r.id_ct))}:r);}
    async function act(ids,action){
        if(busy||closed||viewMode==='history')return;
        setBusy(true);
        try{
            const changed=await bmSave(supabase,diadiem,manv,ids,action);merge(changed);
            message('Đã lưu '+ids.length+' dòng.');
        }catch(error){
            message('Lỗi lưu: '+(error?.message||error),true);
            alert('Không lưu được bày mẫu: '+(error?.message||error));
        }finally{setBusy(false);render();}
    }
    function render(){
        if(closed)return;
        const all=getRows(), list=filtered(), totalPages=Math.max(1,Math.ceil(list.length/PAGE));page=Math.max(1,Math.min(page,totalPages));
        title.textContent=(viewMode==='history'?'LỊCH SỬ BÀY MẪU (31 NGÀY)':mode==='nv'?'BÀY MẪU TRƯỚC KHI CHẤM CÔNG':'YÊU CẦU BÀY MẪU SP')+' | Trước hôm nay: '+all.filter(r=>r.task_age!=='TODAY'&&!r.predicted).length+' | Hôm nay: '+all.filter(r=>r.task_age==='TODAY'&&!r.predicted).length+(mode==='mt'&&viewMode==='mt'?' | Dự kiến: '+all.filter(r=>r.predicted).length:'');
        history.textContent=viewMode==='history'?'Yêu cầu đang mở':'Lịch sử';
        confirmAll.hidden=viewMode==='history';
        pageInfo.textContent=page+'/'+totalPages+' ('+list.length+' dòng)';
        prev.disabled=page<=1;next.disabled=page>=totalPages;
        tbody.replaceChildren();
        const chunk=list.slice((page-1)*PAGE,page*PAGE);
        for(const r of chunk){
            const tr=el('tr',r.predicted?'htbm22-pred':r.resolved?'htbm22-processed':r.task_age==='TODAY'?'htbm22-today':'htbm22-old');
            if(selectedId===r.id_ct)tr.classList.add('htbm22-selected');
            const tdDone=el('td','htbm22-check'), chk=el('input');chk.type='checkbox';chk.checked=!!r.baymau_by;
            chk.dataset.lock=(viewMode==='history'||r.baymau_by)?'1':'0';chk.disabled=busy||chk.dataset.lock==='1';chk.setAttribute('aria-label','Bày mẫu '+bmMaSize(r));chk.onchange=()=>{if(chk.checked)act([r.id_ct],'done');};
            tdDone.append(chk);if(r.predicted&&r.baymau_by)tdDone.append(el('span','htbm22-sub',r.baymau_by));
            const tdCode=el('td','htbm22-code',bmMaSize(r));tdCode.title='Mở tồn kho mã '+r.masp;tdCode.onclick=()=>{selectedId=r.id_ct;tbody.querySelectorAll('.htbm22-selected').forEach(x=>x.classList.remove('htbm22-selected'));tr.classList.add('htbm22-selected');onStock?.(r.masp,tdCode);};
            const tdNV=el('td',r.is_huy?'htbm22-huy':'',r.nvban||'—');
            if(r.nvten&&norm(r.nvten)!==norm(r.nvban))tdNV.append(el('span','htbm22-sub',r.nvten));
            const tdNote=el('td'), note=select(noteOpts);note.value=r.note_status||'';note.dataset.lock=(viewMode==='history'||r.baymau_by||r.baymau_admin_confirm_by)?'1':'0';note.disabled=busy||note.dataset.lock==='1';
            note.onchange=()=>{if(note.value)act([r.id_ct],note.value==='Hết'?'het':'khong_thay');else note.value=r.note_status||'';};
            tdNote.append(note);if(r.baymau_note)tdNote.append(el('span','htbm22-sub',r.baymau_note));
            const tdTime=el('td'),tim=el('span','htbm22-time');tim.dataset.id=String(r.id_ct);const t=bmTime(r,now());tim.dataset.state=t.key;tim.textContent=t.label;tdTime.append(tim,el('span','htbm22-sub',(r.predicted?'NV bán: ':'Bán: ')+fmtDate(r.created_at)));
            tr.append(tdDone,tdCode,tdNV,tdNote,tdTime);
            if(mode==='mt'&&data.is_admin){const td=el('td','htbm22-check'),c=el('input');c.type='checkbox';c.checked=!!r.baymau_admin_confirm_by;c.dataset.lock=(viewMode==='history'||r.predicted||c.checked||!r.note_status)?'1':'0';c.disabled=busy||c.dataset.lock==='1';c.onchange=()=>{if(c.checked)act([r.id_ct],'confirm');};td.append(c);tr.append(td);}
            tbody.append(tr);
        }
        if(!chunk.length){const tr=el('tr'),td=el('td',null,'Không có dòng phù hợp.');td.colSpan=cols.length;tr.append(td);tbody.append(tr);}
        if(!data.active&&!status.textContent)message('Chế độ thử nghiệm: chưa bật tự động 30 phút.');
        else if(!status.textContent)message(mode==='nv'?'Chỉ hiện dòng chưa xử lý của bạn và admin.':'Thay đổi được lưu ngay. Bộ lọc áp dụng toàn bộ dữ liệu đã tải.');
    }
    async function reload(target=viewMode, background=false){
        if(busy||closed)return;setBusy(true);
        try{
            const d=await bmFetch(supabase,diadiem,manv,target);
            data=d;rows=[...d.rows];viewMode=target;serverBase=Date.parse(d.server_now);perfBase=performance.now();if(!background)page=1;message('Đã làm mới từ máy chủ.');
        }catch(error){message('Lỗi tải: '+(error?.message||error),true);if(!background)alert('Không tải được bày mẫu: '+(error?.message||error));}
        finally{setBusy(false);render();}
    }
    refresh.onclick=()=>reload();history.onclick=()=>reload(viewMode==='history'?'mt':'history');
    clear.onclick=()=>{for(const [k,f] of Object.entries(filters))f.value=k==='note'||k==='time'?'all':'';page=1;render();};
    prev.onclick=()=>{page--;render();body.scrollTop=0;};next.onclick=()=>{page++;render();body.scrollTop=0;};
    confirmAll.onclick=async()=>{
        if(busy||viewMode==='history')return;
        const ids=filtered().filter(r=>!r.predicted&&r.note_status&&!r.baymau_admin_confirm_by).map(r=>r.id_ct);
        if(!ids.length)return;
        if(!confirm('Xác nhận '+ids.length+' dòng có ghi chú đúng bộ lọc hiện tại?'))return;
        setBusy(true);
        try{for(let i=0;i<ids.length;i+=200)merge(await bmSave(supabase,diadiem,manv,ids.slice(i,i+200),'confirm'));message('Đã xác nhận '+ids.length+' dòng.');}
        catch(e){message('Có lỗi; hãy làm mới trước khi tiếp tục: '+(e?.message||e),true);alert(status.textContent);}
        finally{setBusy(false);render();}
    };
    function finish(ok){
        if(busy||closed)return;closed=true;clearInterval(timer);clearInterval(refreshTimer);overlay.remove();onClose?.(ok);
    }
    close.onclick=()=>{if(mode==='nv'&&getRows().length){if(!confirm('Còn sản phẩm chưa xử lý. Đóng bảng và hủy thao tác chấm công?'))return;finish(false);}else finish(true);};
    // Đồng hồ hiển thị theo mốc server; không quyết định trạng thái doanh số.
    const timer=setInterval(()=>{if(closed||busy)return;
        const byId=new Map(rows.map(r=>[String(r.id_ct),r]));
        let filterChanged=false;
        for(const node of tbody.querySelectorAll('.htbm22-time')){const r=byId.get(node.dataset.id);if(r){const t=bmTime(r,now());if(node.dataset.state!==t.key)filterChanged=true;node.textContent=t.label;node.dataset.state=t.key;}}
        if(filterChanged&&filters.time.value!=='all')render();
    },1000);
    const refreshTimer=setInterval(()=>{if(!closed&&!busy&&viewMode!=='history')reload(viewMode,true);},15000);
    render();
    return {close:()=>finish(mode!=='nv'||!getRows().length)};
}
export async function bmEnforceBeforeChamCong({supabase,diadiem,manv,onStock}){
    try{
        if(!supabase||!manv)throw new Error('Thiếu phiên đăng nhập');
        while(true){
            const initial=await bmFetch(supabase,diadiem,manv,'nv');
            if(!initial.rows.length)return true;
            const ok=await new Promise(resolve=>openBayMauV22({supabase,diadiem,manv,mode:'nv',initial,onStock,onClose:resolve}));
            if(!ok)return false;
            // Kiểm tra lại DB sau lưu; không cho qua chỉ dựa vào dữ liệu trên popup.
        }
    }catch(e){alert('Không kiểm tra được yêu cầu bày mẫu. Vui lòng thử lại hoặc báo quản lý. '+(e?.message||e));return false;}
}
