// V2.4: lich su Da bay theo ngay + admin xem tat ca tai co so.
// V2.3: SAFE EDIT + lịch sử Đã bày của chính người tích trong ngày; giữ lưu khi đóng.
// V2.2: dùng chung giữa popup BM và chấm công. Không tự chạy truy vấn khi mở trang.
export function bmMaGoc(code) {
    return String(code || '').trim().toUpperCase().replace(/(?:_HUY)+$/, '');
}
export const bmMaSize = row => [row.masp, row.size].filter(x => String(x ?? '').trim()).join('/');
const norm = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase().trim();
export async function bmFetch(supabase, diadiem, manv, mode = 'mt', ngay = null) {
    const {data,error} = mode==='done'
        ? await supabase.rpc('ht_bm_da_bay_v24',{p_diadiem:diadiem,p_ngay:ngay})
        : await supabase.rpc('ht_bm_get_v22',{p_diadiem:diadiem,p_mode:mode,p_manv:manv || null});
    if (error) throw error;
    if (!data || !Array.isArray(data.rows) || typeof data.is_admin !== 'boolean') throw new Error('Dữ liệu bày mẫu không hợp lệ. Kiểm tra SQL V2.2.');
    if(mode==='done'&&(!/^\d{4}-\d{2}-\d{2}$/.test(data.selected_date||'')||!/^\d{4}-\d{2}-\d{2}$/.test(data.today||''))) throw new Error('Thiếu ngày lịch sử. Kiểm tra SQL V2.4.');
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
    .htbm22-panel{width:min(1330px,100%);height:calc(100vh - 12px);height:calc(100dvh - 12px);max-height:100%;box-sizing:border-box;background:#fff8e6;border:1px solid #b68b3e;border-radius:8px;box-shadow:0 8px 25px #0005;display:flex;flex-direction:column;overflow:hidden;color:#182631;font:15px Arial,sans-serif}
    .htbm22-head{display:flex;align-items:center;gap:7px;padding:8px;background:#f4c985;border-bottom:1px solid #bd9b59;flex-wrap:wrap}
    .htbm22-title{font-weight:800;flex:1 1 220px;font-size:17px}.htbm22-panel button{padding:7px 10px;font:inherit;cursor:pointer;border:1px solid #b7b7b7;border-radius:4px;background:white;color:#13436a}
    .htbm22-panel button:disabled{opacity:.5;cursor:wait}.htbm22-panel .htbm22-close{background:#a82121;color:white;border-color:#a82121;font-weight:bold}
    .htbm22-body{overflow:auto;flex:1;min-height:0}.htbm22-panel table{border-collapse:separate;border-spacing:0;width:100%;min-width:730px;text-align:left;table-layout:fixed}
    .htbm22-panel th,.htbm22-panel td{border-right:1px solid #ccc2b4;border-bottom:1px solid #ccc2b4;padding:7px 6px;vertical-align:middle;overflow-wrap:anywhere}
    .htbm22-panel thead th{position:sticky;top:0;z-index:2;background:#eae6df;vertical-align:top;font-weight:700}
    .htbm22-panel th input,.htbm22-panel th select,.htbm22-panel td select{box-sizing:border-box;width:100%;font:inherit;min-height:34px;border:1px solid #aaa;border-radius:3px;background:white;color:#111;margin-top:4px}
    .htbm22-panel th input:focus,.htbm22-panel select:focus{outline:2px solid #1587bd}
    .htbm22-panel input[type=checkbox]{display:block;width:100%;height:48px;margin:0;box-sizing:border-box;cursor:pointer;accent-color:#127cb7;vertical-align:middle}
    .htbm22-panel .htbm22-check{text-align:center;width:78px;padding:3px 4px}.htbm22-panel .htbm22-check input[type=checkbox]{width:100%;height:48px;min-height:48px}.htbm22-panel .htbm22-check input:disabled{cursor:default}.htbm22-panel thead .htbm22-check input[type=checkbox]{height:40px;min-height:40px;margin-top:4px}.htbm22-panel tr.htbm22-draft td{box-shadow:inset 0 -2px #c79b30}.htbm22-panel .htbm22-pending{font-weight:bold;color:#895500}.htbm22-panel .htbm22-code{color:#075f9f;font-weight:800;cursor:pointer;text-decoration:underline}
    .htbm22-panel tr.htbm22-old td{background:#ffe0df}.htbm22-panel tr.htbm22-today td{background:#fff5d9}.htbm22-panel tr.htbm22-processed td{background:#e3f4e6}.htbm22-panel tr.htbm22-selected td{background:#fff0a7}
    .htbm22-panel tr.htbm22-pred td{background:#dceefe!important}.htbm22-panel .htbm22-huy{font-weight:bold;color:#a72020}.htbm22-panel .htbm22-time{font-weight:700;font-variant-numeric:tabular-nums}
    .htbm22-time[data-state=pred],.htbm22-time[data-state=pred_done]{color:#1565a0}.htbm22-time[data-state=urgent]{background:#ffe1bb;color:#805500}.htbm22-time[data-state=overdue],.htbm22-time[data-state=huy]{color:#a72020}
    .htbm22-sub{font-size:12px;color:#3f4a53;display:block;line-height:1.3;margin-top:3px}.htbm22-foot{display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:7px;background:#f4c985;border-top:1px solid #bd9b59}
    .htbm22-msg{flex:1;min-width:180px;font-size:14px}.htbm22-msg[data-error=true]{color:#a72020;font-weight:bold}
    .htbm22-date{display:flex;align-items:center;gap:5px;white-space:nowrap;font-weight:bold}
    .htbm22-date[hidden],.htbm22-panel button[hidden]{display:none!important}
    .htbm22-date input{min-height:33px;border:1px solid #aaa;border-radius:4px;padding:3px 5px;background:white;color:#182631;font:inherit;box-sizing:border-box}
    @media(max-width:600px){.htbm22-panel{width:100%;font-size:14px}.htbm22-head{gap:4px}.htbm22-title{font-size:15px}}
    `;document.head.append(s);
}
// Mở một bảng có bộ lọc cột. mode nv chỉ nhận các việc của NV + admin chưa xử lý từ SQL.
// Bản nháp chỉ tồn tại trong popup; chỉ gửi RPC khi đóng / Xong.
export function openBayMauV22({supabase,diadiem,manv,mode='mt',initial, onClose, onStock}) {
    styles();
    let data=initial, rows=[...data.rows], viewMode=mode, page=1, busy=false, closed=false, selectedId=null;
    const drafts=new Map(), idOf=r=>String(r.id_ct);
    const readOnly=()=>viewMode==='history'||viewMode==='done';
    const timeOf=(r)=>viewMode==='done'?{key:'done',label:'Đã bày',remaining:0}:bmTime(r,now());
    let savedFilters=null;
    const baseline=r=>({done:!!r.baymau_by,note:r.note_status||'',check:!!r.baymau_admin_confirm_by});
    const desired=r=>drafts.get(idOf(r))||baseline(r);
    let selectAll=null, nvLabel=null;
    const warning=e=>{if(drafts.size||busy){e.preventDefault();e.returnValue='';}};
    globalThis.addEventListener?.('beforeunload',warning);
    let serverBase = Date.parse(data.server_now), perfBase=performance.now();
    const now=()=>Number.isFinite(serverBase)?serverBase+performance.now()-perfBase:Date.now();
    const overlay=el('div','htbm22-overlay');overlay.id=mode==='nv'?'baymau-cc-overlay':'ht-bm-v22-overlay';
    const panel=el('div','htbm22-panel');overlay.append(panel);
    const header=el('div','htbm22-head');const title=el('div','htbm22-title');header.append(title);
    const refresh=el('button',null,'Làm mới'), clear=el('button',null,'Xóa bộ lọc');
    const doneButton=el('button',null,'Đã bày');
    header.append(doneButton);
    const dateBox=el('label','htbm22-date','Chọn ngày');
    const datePicker=el('input');datePicker.type='date';datePicker.setAttribute('aria-label','Ngày đã bày');
    dateBox.append(datePicker);dateBox.hidden=true;header.append(dateBox);
    const todayButton=el('button',null,'Hôm nay');todayButton.hidden=true;header.append(todayButton);
    const history=el('button',null,'Lịch sử');if(mode==='mt'&&data.is_admin)header.append(history);
    const close=el('button','htbm22-close',mode==='nv'?'Lưu / Tan ca':'Lưu & Đóng ×');
    header.append(refresh,clear,close);panel.append(header);
    const body=el('div','htbm22-body');panel.append(body);
    const table=el('table'),thead=el('thead'),head=el('tr'),tbody=el('tbody');table.append(thead,tbody);thead.append(head);body.append(table);
    const cols=[['Bày mẫu',null,'72px'],['Mã SP / Size','masp','27%'],['NV bán','nv','20%'],['Ghi chú','note','28%'],['Thời hạn','time','23%']];
    if(mode==='mt'&&data.is_admin)cols.push(['QL',null,'78px']);
    const filters={};
    for(const [label,key,width] of cols){
        const th=el('th',key?'':'htbm22-check',label);th.style.width=width;if(key==='nv')nvLabel=th.firstChild;
        if(key){
            let f;
            if(key==='note') f=select([['all','Tất cả'],['','Chưa xử lý'],['Hết','Hết'],['Không thấy','Không thấy'],['legacy','Ghi chú cũ']]);
            else if(key==='time') f=select([['all','Tất cả'],['pred','Dự kiến (tất cả)'],['pred_done','Dự kiến đã xử lý'],['huy','Đã hủy (_HUY)'],['overdue','Quá 30 phút'],['soon','Sắp hết hạn ≤5p'],['ok','Trong hạn'],['done','Đã xử lý'],['admin','Admin'],['none','Không áp hạn']]);
            else { f=el('input');f.type='search';f.placeholder=key==='masp'?'Mã / size…':'Mã / tên NV / _HUY…'; }
            f.setAttribute('aria-label','Lọc '+label);filters[key]=f;th.append(f);
            f.addEventListener(key==='note'||key==='time'?'change':'input',()=>{page=1;render();});
        }
        if(label==='QL'){
            selectAll=el('input');selectAll.type='checkbox';
            selectAll.setAttribute('aria-label','QL tích tất cả dòng có ghi chú hợp lệ theo bộ lọc');
            selectAll.title='Tích/bỏ tất cả dòng đủ điều kiện trong bộ lọc, kể cả trang khác';
            selectAll.onchange=()=>{if(busy||readOnly())return;const checked=selectAll.checked;
                for(const r of filtered().filter(canConfirm)) stage(r,{check:checked},false);
                draftMessage();render();
            };
            th.append(selectAll);
        }
        head.append(th);
    }
    const footer=el('div','htbm22-foot'),status=el('span','htbm22-msg');footer.append(status);
    const undo=el('button',null,'Bỏ thay đổi chưa lưu');footer.append(undo);
    const prev=el('button',null,'◀'),pageInfo=el('span'),next=el('button',null,'▶');footer.append(prev,pageInfo,next);panel.append(footer);document.body.append(overlay);
    const message=(s,err=false)=>{status.textContent=s;status.dataset.error=String(err);};
    const getRows=()=>rows.filter(r=>{
        if(viewMode==='mt'&&!r.predicted&&(r.baymau_by||(r.baymau_admin_confirm_by&&r.note_status)))return false;
        if(viewMode==='nv'&&(r.predicted||r.resolved))return false;
        return true;
    });
    const filtered=()=>getRows().filter(r=>{
        const n=filters.note.value, t=filters.time.value, tm=timeOf(r).key;
        return norm(bmMaSize(r)).includes(norm(filters.masp.value))
            && norm(String(r.nvban||'')+' '+String(r.nvten||'')+(viewMode==='done'?' '+String(r.baymau_by||''):'')).includes(norm(filters.nv.value))
            && (n==='all'||(n==='legacy'?!!r.baymau_note&&!r.note_status:n===''?!r.baymau_note:n===r.note_status))
            && (t==='all'||(t==='soon'?tm==='urgent':t==='pred'?['pred','pred_done'].includes(tm):tm===t));
    });
    function canConfirm(r){
        const d=desired(r);
        return viewMode==='mt' && data.is_admin && !r.predicted && !r.baymau_admin_confirm_by
            && !r.baymau_by && !d.done && ['Hết','Không thấy'].includes(d.note);
    }
    function stage(r,delta,redraw=true){
        if(busy||closed||readOnly())return;
        const base=baseline(r), d={...desired(r),...delta};
        if(d.done){d.note=base.note;d.check=base.check;}
        if(!d.note)d.check=base.check;
        if(d.done===base.done&&d.note===base.note&&d.check===base.check)drafts.delete(idOf(r));
        else drafts.set(idOf(r),d);
        if(redraw){draftMessage();render();}
    }
    function draftMessage(){
        message(drafts.size?'Chờ lưu '+drafts.size+' dòng. Có thể sửa; bấm Lưu & Đóng để ghi dữ liệu.'
            :(data.active?'Chọn rồi đóng để lưu.':'Chưa bật 30 phút. Chọn rồi đóng để lưu.'));
    }
    function setBusy(v){
        busy=v;
        for(const b of [close,refresh,clear,history,doneButton,datePicker,todayButton,undo,prev,next,...Object.values(filters)])b.disabled=v;
        if(selectAll)selectAll.disabled=v;
        tbody.querySelectorAll('input,select,button').forEach(x=>x.disabled=v||x.dataset.lock==='1');
    }
    function mergeOne(id,result){
        rows=rows.map(r=>idOf(r)===id?{...r,...result,id_ct:r.id_ct}:r);
        const r=rows.find(r=>idOf(r)===id), d=drafts.get(id);
        if(r&&d){const b=baseline(r);if(b.done===d.done&&b.note===d.note&&b.check===d.check)drafts.delete(id);}
    }
    function applied(result,action){
        return action==='done'?!!result.baymau_by:action==='confirm'?!!result.baymau_admin_confirm_by:
          result.note_status===(action==='het'?'Hết':'Không thấy')&&!result.baymau_by;
    }
    // Source may have become a real sale while editing. Resolve ONLY the existing exact source ID.
    async function savePredicted(r,action){
        try{return (await bmSave(supabase,diadiem,manv,[r.id_ct],action))[0];}
        catch(first){
            if(!r.sohd||!supabase.from)throw first;
            const {data:linked,error}=await supabase.from('ct_hoadon_banle')
                .select('id,sohd,diadiem,masp,size,tu_van_ct_id,tu_van_sohd')
                .eq('tu_van_ct_id',r.id_ct).eq('tu_van_sohd',r.sohd).eq('diadiem',diadiem).limit(3);
            const exact=(linked||[]).filter(x=>String(x.sohd||'').toLowerCase().startsWith('ban'+String(diadiem).toLowerCase()+'_')
                && String(x.tu_van_ct_id)===idOf(r)&&x.tu_van_sohd===r.sohd
                && String(x.masp||'').trim().toUpperCase()===String(r.masp||'').trim().toUpperCase()&&String(x.size||'').trim().toUpperCase()===String(r.size||'').trim().toUpperCase());
            if(error||exact.length!==1)throw first;
            return (await bmSave(supabase,diadiem,manv,[exact[0].id],action))[0];
        }
    }
    async function saveDrafts(){
        // Keep only confirmed operations. A failed batch must not silently discard remaining drafts.
        for(const action of ['done','het','khong_thay','confirm']){
            const pending=rows.filter(r=>{
                const d=drafts.get(idOf(r));if(!d)return false;const b=baseline(r);
                if(action==='done')return d.done&&!b.done;
                if(action==='confirm')return d.check&&!b.check&&!d.done;
                return !d.done&&d.note!==b.note&&d.note===(action==='het'?'Hết':'Không thấy');
            });
            const official=pending.filter(r=>!r.predicted), predicted=pending.filter(r=>r.predicted);
            for(let i=0;i<official.length;i+=200){
                const chunk=official.slice(i,i+200);
                const changed=await bmSave(supabase,diadiem,manv,chunk.map(r=>r.id_ct),action);
                let failed=[];
                for(const r of chunk){
                    const x=changed.find(x=>String(x.id_ct)===idOf(r));
                    if(x&&applied(x,action)){mergeOne(idOf(r),x);
                        // Done can leave an existing persisted note; only that action was requested.
                        if(action==='done'||action==='confirm')drafts.delete(idOf(r));
                    }else failed.push(bmMaSize(r));
                }
                if(failed.length)throw new Error('Dòng đã thay đổi trên máy chủ: '+failed.join(', '));
            }
            for(const r of predicted){
                const x=await savePredicted(r,action);
                if(!applied(x,action))throw new Error('Dòng đã thay đổi: '+bmMaSize(r));
                mergeOne(idOf(r),x);drafts.delete(idOf(r));
            }
        }
        if(drafts.size)throw new Error('Còn thao tác chưa xác nhận. Kiểm tra lại các dòng.');
    }
    function render(){
        if(closed)return;
        const all=getRows(), list=filtered(), totalPages=Math.max(1,Math.ceil(list.length/PAGE));page=Math.max(1,Math.min(page,totalPages));
        title.textContent=viewMode==='done'
          ? 'ĐÃ BÀY '+(data.selected_date===data.today?'HÔM NAY':data.selected_date.split('-').reverse().join('/'))+' | '+(data.actor||manv||'')+' | '+all.length+' dòng'
          : (viewMode==='history'?'LỊCH SỬ BÀY MẪU (31 NGÀY)':mode==='nv'?'BÀY MẪU TRƯỚC KHI CHẤM CÔNG':'YÊU CẦU BÀY MẪU SP')+' | Trước hôm nay: '+all.filter(r=>r.task_age!=='TODAY'&&!r.predicted).length+' | Hôm nay: '+all.filter(r=>r.task_age==='TODAY'&&!r.predicted).length+(mode==='mt'&&viewMode==='mt'?' | Dự kiến: '+all.filter(r=>r.predicted).length:'');
        dateBox.hidden=viewMode!=='done';
        todayButton.hidden=viewMode!=='done'||data.selected_date===data.today;
        if(viewMode==='done'){datePicker.max=data.today;datePicker.value=data.selected_date;}
        if(nvLabel)nvLabel.textContent=viewMode==='done'?'NV bán / người bày':'NV bán';
        filters.nv.placeholder=viewMode==='done'?'Mã NV bán / người bày…':'Mã / tên NV / _HUY…';
        history.textContent=viewMode==='history'?'Yêu cầu đang mở':'Lịch sử';
        doneButton.textContent=viewMode==='done'?'Yêu cầu đang mở':'Đã bày';
        doneButton.style.fontWeight=viewMode==='done'?'bold':'normal';
        undo.hidden=!drafts.size;
        if(selectAll){const eligible=filtered().filter(canConfirm);const count=eligible.filter(r=>desired(r).check).length;selectAll.checked=eligible.length>0&&count===eligible.length;selectAll.indeterminate=count>0&&count<eligible.length;selectAll.disabled=busy||!eligible.length;}
        pageInfo.textContent=page+'/'+totalPages+' ('+list.length+' dòng)';
        prev.disabled=page<=1;next.disabled=page>=totalPages;
        tbody.replaceChildren();
        const chunk=list.slice((page-1)*PAGE,page*PAGE);
        for(const r of chunk){
            const tr=el('tr',viewMode==='done'?'htbm22-processed':r.predicted?'htbm22-pred':r.resolved?'htbm22-processed':r.task_age==='TODAY'?'htbm22-today':'htbm22-old');
            const d=desired(r);if(drafts.has(idOf(r)))tr.classList.add('htbm22-draft');
            if(selectedId===r.id_ct)tr.classList.add('htbm22-selected');
            const tdDone=el('td','htbm22-check'), chk=el('input');chk.type='checkbox';chk.checked=d.done;
            chk.dataset.lock=(readOnly()||r.baymau_by)?'1':'0';chk.disabled=busy||chk.dataset.lock==='1';chk.setAttribute('aria-label','Bày mẫu '+bmMaSize(r));chk.onchange=()=>stage(r,{done:chk.checked,check:!!r.baymau_admin_confirm_by});
            tdDone.append(chk);if(viewMode!=='done'&&r.predicted&&r.baymau_by)tdDone.append(el('span','htbm22-sub',r.baymau_by));
            const tdCode=el('td','htbm22-code',bmMaSize(r));tdCode.title='Mở tồn kho mã '+r.masp;tdCode.onclick=()=>{selectedId=r.id_ct;tbody.querySelectorAll('.htbm22-selected').forEach(x=>x.classList.remove('htbm22-selected'));tr.classList.add('htbm22-selected');onStock?.(r.masp,tdCode);};
            if(viewMode==='done')tdCode.append(el('span','htbm22-sub',r.sohd||''));
            if(Number(r.soluong)>1)tdCode.append(el('span','htbm22-sub','SL: '+r.soluong));
            const tdNV=el('td',r.is_huy?'htbm22-huy':'',r.nvban||'—');
            if(r.nvten&&norm(r.nvten)!==norm(r.nvban))tdNV.append(el('span','htbm22-sub',r.nvten));
            const tdNote=el('td'), note=select(noteOpts);note.value=d.note;note.dataset.lock=(readOnly()||r.baymau_by||r.baymau_admin_confirm_by)?'1':'0';note.disabled=busy||note.dataset.lock==='1';
            note.onchange=()=>stage(r,{note:note.value||baseline(r).note,done:false,check:false});
            tdNote.append(note);if(drafts.has(idOf(r)))tdNote.append(el('span','htbm22-sub htbm22-pending','Chờ lưu'));if(r.baymau_note)tdNote.append(el('span','htbm22-sub',r.baymau_note));
            const tdTime=el('td'),tim=el('span','htbm22-time');tim.dataset.id=String(r.id_ct);const t=timeOf(r);tim.dataset.state=t.key;tim.textContent=t.label;
            const isNewTask=r.sale_created_at&&r.created_at!==r.sale_created_at;
            tdTime.append(tim,el('span','htbm22-sub',viewMode==='done'?'Bày: '+fmtDate(r.baymau_at)
                :(r.predicted?'NV bán: ':isNewTask?'Phát sinh: ':'Bán: ')+fmtDate(r.created_at)));
            if(viewMode==='done'&&r.predicted)tdTime.append(el('span','htbm22-sub','Từ yêu cầu dự kiến'));
            if(viewMode==='done')tdDone.append(el('span','htbm22-sub','Bày: '+(r.baymau_by||'')));
            tr.append(tdDone,tdCode,tdNV,tdNote,tdTime);
            if(mode==='mt'&&data.is_admin){const td=el('td','htbm22-check'),c=el('input');c.type='checkbox';c.checked=d.check;c.dataset.lock=canConfirm(r)?'0':'1';c.disabled=busy||c.dataset.lock==='1';c.onchange=()=>stage(r,{check:c.checked});td.append(c);tr.append(td);}
            tbody.append(tr);
        }
        if(!chunk.length){const tr=el('tr'),td=el('td',null,'Không có dòng phù hợp.');td.colSpan=cols.length;tr.append(td);tbody.append(tr);}
        if(!data.active&&!status.textContent)message('Chế độ thử nghiệm: chưa bật tự động 30 phút.');
        else if(!status.textContent)message(mode==='nv'?'Chỉ hiện dòng chưa xử lý của bạn và admin.':'Thay đổi lưu khi đóng. Bộ lọc áp dụng toàn bộ dữ liệu đã tải.');
    }
    async function reload(target=viewMode, background=false, ngay=target==='done'&&viewMode==='done'?data.selected_date:null){
        if(busy||closed)return;
        if(drafts.size){if(!background)message('Còn thay đổi chưa lưu. Lưu & Đóng hoặc bỏ thay đổi trước khi làm mới / xem lịch sử.',true);return;}
        setBusy(true);
        try{
            const d=await bmFetch(supabase,diadiem,manv,target,ngay);
            if(target==='done'&&viewMode!=='done'){
                savedFilters=Object.fromEntries(Object.entries(filters).map(([k,f])=>[k,f.value]));
                for(const [k,f] of Object.entries(filters))f.value=k==='note'||k==='time'?'all':'';
            }else if(target!=='done'&&viewMode==='done'&&savedFilters){
                for(const [k,f] of Object.entries(filters))f.value=savedFilters[k]??'';
                savedFilters=null;
            }
            data=d;rows=[...d.rows];viewMode=target;serverBase=Date.parse(d.server_now);perfBase=performance.now();
            if(!background)page=1;
            message(viewMode==='done'?(data.is_admin?'Bạn đang xem tất cả người bày tại '+diadiem.toUpperCase()+'.':'Chỉ xem sản phẩm chính bạn đã tích.')+' Bấm mã để kiểm tra hàng thực tế.':'Đã làm mới từ máy chủ.');
        }catch(error){message('Lỗi tải: '+(error?.message||error),true);if(!background)alert('Không tải được bày mẫu: '+(error?.message||error));}
        finally{setBusy(false);render();}
    }
    refresh.onclick=()=>reload();history.onclick=()=>reload(viewMode==='history'?'mt':'history');
    doneButton.onclick=()=>reload(viewMode==='done'?mode:'done');
    datePicker.onchange=()=>{if(viewMode==='done'&&datePicker.value)reload('done',false,datePicker.value);else render();};
    todayButton.onclick=()=>reload('done',false,null);
    clear.onclick=()=>{for(const [k,f] of Object.entries(filters))f.value=k==='note'||k==='time'?'all':'';page=1;render();};
    prev.onclick=()=>{page--;render();body.scrollTop=0;};next.onclick=()=>{page++;render();body.scrollTop=0;};
    undo.onclick=()=>{if(!busy&&drafts.size&&confirm('Bỏ tất cả lựa chọn CHƯA lưu trong popup này?')){drafts.clear();draftMessage();render();}};
    function finish(ok){
        if(closed)return;closed=true;clearInterval(timer);clearInterval(refreshTimer);
        globalThis.removeEventListener?.('beforeunload',warning);overlay.remove();onClose?.(ok);
    }
    async function requestClose(){
        if(busy||closed)return;
        const count=drafts.size;setBusy(true);
        try{
            if(count){message('Đang lưu '+count+' dòng…');await saveDrafts();}
            if(mode==='nv'){
                const latest=await bmFetch(supabase,diadiem,manv,'nv');
                if(latest.rows.length){
                    data=latest;rows=[...latest.rows];viewMode='nv';serverBase=Date.parse(latest.server_now);perfBase=performance.now();
                    if(savedFilters){for(const [k,f] of Object.entries(filters))f.value=savedFilters[k]??'';savedFilters=null;}
                    if(!confirm('Còn sản phẩm chưa xử lý. Đóng bảng và hủy thao tác chấm công?')){
                        message('Còn sản phẩm chưa xử lý.');return;
                    }
                    finish(false);return;
                }
            }
            finish(true);
        }catch(e){
            message('Chưa lưu hết: '+(e?.message||e)+'. Dòng đã lưu vẫn được giữ kết quả; kiểm tra phần còn lại.',true);
            alert(status.textContent);
        }finally{if(!closed){setBusy(false);render();}}
    }
    close.onclick=requestClose;
    // Đồng hồ hiển thị theo mốc server; không quyết định trạng thái doanh số.
    const timer=setInterval(()=>{if(closed||busy||viewMode==='done')return;
        const byId=new Map(rows.map(r=>[String(r.id_ct),r]));
        let filterChanged=false;
        for(const node of tbody.querySelectorAll('.htbm22-time')){const r=byId.get(node.dataset.id);if(r){const t=bmTime(r,now());if(node.dataset.state!==t.key)filterChanged=true;node.textContent=t.label;node.dataset.state=t.key;}}
        if(filterChanged&&filters.time.value!=='all')render();
    },1000);
    const refreshTimer=setInterval(()=>{if(!closed&&!busy&&!readOnly()&&!drafts.size)reload(viewMode,true);},15000);
    render();
    return {close:requestClose};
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
