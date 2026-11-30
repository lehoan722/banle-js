// Only tralaincccs1/2. Keep the existing save model: one entry per actual size.
import { setMaspspDangChon, getMaspspDangChon } from './hoadon.js';
import { capNhatThongTinTong } from './utils.js';
const isPage = () => /\/tralaincccs[12]\.html$/i.test(location.pathname);
const txt = v => String(v ?? '').trim();
const money = v => Number(txt(v).replace(/[.,\s]/g,'')) || 0;
const fmt = v => Number(v).toLocaleString('vi-VN');
const sizeOrder = (a,b) => a.localeCompare(b,'vi',{numeric:true});
const groupKey = (m,g,k) => JSON.stringify([m,g,k]);
const lineKey = (m,g,k,s) => 'TL_'+JSON.stringify([m,g,k,s]);
const tbody = () => document.querySelector('#bangketqua tbody');
let busy = false;
export function normalizeReturn(raw, order = []) {
    const out = Object.create(null), groups = new Map();
    const keys = [...new Set([...order.filter(k=>Object.hasOwn(raw||{},k)), ...Object.keys(raw||{})])];
    for (const key of keys) {
        const item = raw[key], masp = txt(item?.masp).toUpperCase();
        if (!masp) continue;
        const gia = Number(item.gia)||0;
        for (let i=0;i<(item.sizes||[]).length;i++) {
            const size = txt(item.sizes[i])||'0', sl = Number(item.soluongs?.[i]);
            if (!Number.isFinite(sl) || sl === 0) continue;
            const km = Number(item.kms?.[i] ?? item.km)||0;
            const k = lineKey(masp,gia,km,size), gk = groupKey(masp,gia,km);
            if (!out[k]) out[k] = {masp,tensp:item.tensp||'',dvt:item.dvt||'',gia,km,kms:[km],sizes:[size],soluongs:[0],tong:0,line_key:k,line_keys:[k]};
            out[k].soluongs[0] += sl; out[k].tong += sl;
            if (!groups.has(gk)) groups.set(gk,[]);
            if (!groups.get(gk).includes(k)) groups.get(gk).push(k);
        }
    }
    for (const k of Object.keys(out)) if (!out[k].tong) delete out[k];
    return {lines:out, groups:[...groups.values()].map(ks=>ks.filter(k=>out[k]).sort((a,b)=>sizeOrder(out[a].sizes[0],out[b].sizes[0]))).filter(ks=>ks.length)};
}
function sync(lines) {
    window.bangKetQua=lines;
    window.hoadonSyncFromWindow?.();
    window.groupOrder=Object.keys(lines);
}
function summary(lines, groups) {
    if (txt(document.getElementById('hd_state')?.value).toLowerCase()==='xem' || window.dangXemHoaDon) return;
    capNhatThongTinTong(lines);
    const el=document.getElementById('mathang'); if(el) el.value=String(groups.length);
}
let stockGeneration=0;
async function refreshReturnStock(body) {
    const generation=++stockGeneration;
    const rows=[...body.rows].filter(r=>r.dataset.returnSizes);
    if(!rows.length)return;
    try {
        const {data,error}=await window.supabase.rpc('timton_hientai_v2',{masp_list:[...new Set(rows.map(r=>r.cells[0].textContent))]});
        if(error)throw error;
        if(generation!==stockGeneration)return;
        const map=new Map((data||[]).map(r=>[JSON.stringify([txt(r.masp).toUpperCase(),txt(r.size)]),r]));
        for(const row of rows){
            if(!row.isConnected)continue;
            const vals=JSON.parse(row.dataset.returnSizes).map(sz=>map.get(JSON.stringify([row.cells[0].textContent,sz]))||{});
            for(const branch of [1,2])row.querySelector(`[data-tl-stock="${branch}"]`).textContent=vals.reduce((n,v)=>n+(Number(v[`ton_cs${branch}`])||0),0);
        }
    }catch(e){console.warn('[TL NCC] Tồn kho:',e);}
}
function render(raw, lastAdded, totalsReady=false) {
    if (busy || !tbody()) return;
    busy=true;
    try {
        const order=window.groupOrder||[];
        const {lines,groups}=normalizeReturn(raw,order);
        sync(lines);
        const body=tbody(); body.replaceChildren();
        const old=getMaspspDangChon();
        const active=old?.entryKey;
        for(const keys of groups){
            const first=lines[keys[0]], sl=keys.reduce((n,k)=>n+lines[k].tong,0);
            const tr=body.insertRow(); tr.dataset.returnKeys=JSON.stringify(keys);
            tr.dataset.returnSizes=JSON.stringify(keys.map(k=>lines[k].sizes[0]));
            tr.dataset.entryKey=keys[0];
            const sp=window.sanPhamData?.[first.masp];
            const branch=txt(document.getElementById('diadiem')?.value||window.diadiem).toLowerCase();
            const vitri=(branch==='cs2'?sp?.vitrikho2:sp?.vitrikho1)||'';
            const values=[first.masp,first.tensp,'',sl,first.dvt,fmt(first.gia),fmt(first.km*sl),fmt((first.gia-first.km)*sl),vitri];
            values.forEach(v=>tr.insertCell().textContent=v);
            for(const branch of [1,2]){const cell=tr.insertCell();cell.dataset.tlStock=String(branch);cell.textContent='…';}
            const choose=k=>{
                const item=lines[k]; if(!item)return;
                setMaspspDangChon({entryKey:k,lineKey:k,masp:item.masp,size:item.sizes[0],index:0});
                body.querySelectorAll('tr').forEach(r=>r.classList.toggle('row-selected',r===tr));
                body.querySelectorAll('.tl-size').forEach(s=>s.classList.toggle('tl-selected',s.dataset.key===k));
            };
            keys.forEach(k=>{
                const item=lines[k], span=document.createElement('span');
                span.className='tl-size'; span.dataset.key=k; span.textContent=`${item.sizes[0]}/${item.tong}`;
                span.title='Bấm để chọn size cần sửa hoặc xóa';
                span.addEventListener('click',e=>{e.stopPropagation();choose(k);});
                tr.cells[2].appendChild(span);
            });
            tr.addEventListener('click',()=>choose(keys.includes(active)?active:keys[0]));
            if(keys.includes(active))choose(active);
            if(lastAdded?.masp===first.masp && keys.some(k=>lines[k].sizes[0]===String(lastAdded.size)))tr.classList.add('highlight');
        }
        if(totalsReady){if(!window.dangXemHoaDon && txt(document.getElementById("hd_state")?.value).toLowerCase()!=="xem"){const el=document.getElementById("mathang");if(el)el.value=String(groups.length);}}else summary(lines,groups);
        void refreshReturnStock(body);
        return lines;
    } finally {busy=false;}
}
function fromDOM(){
    if(busy)return window.bangKetQua||{};
    const raw=Object.create(null), current=window.bangKetQua||{};
    let index=0;
    for(const tr of tbody()?.rows||[]){
        if(tr.dataset.returnKeys){
            for(const k of JSON.parse(tr.dataset.returnKeys))if(current[k])raw[k]=current[k];
            continue;
        }
        const c=tr.cells;if(c.length<6)continue;
        const masp=txt(c[0].textContent).toUpperCase(), sl=Number(txt(c[3].textContent));
        if(!masp||!Number.isFinite(sl)||!sl||!txt(c[5].textContent))continue;
        const gia=money(c[5].textContent),km=money(c[6]?.textContent)/sl;
        const size=txt(c[2].textContent)||'0';
        raw['PASTE_'+(++index)]={masp,tensp:txt(c[1].textContent),dvt:txt(c[4].textContent),gia,km,sizes:[size],soluongs:[sl]};
    }
    const {lines,groups}=normalizeReturn(raw);sync(lines);
    if([...tbody()?.rows||[]].some(r=>!r.dataset.returnKeys))render(lines);
    return lines;
}
function copyRows(){
    const lines=fromDOM();
    return Object.values(lines).map(i=>[i.masp,i.tensp,i.sizes[0],i.tong,i.dvt,i.gia,i.km*i.tong,(i.gia-i.km)*i.tong].join('\t')).join('\n');
}
export function initTraLaiNccGrouped(){
    if(!isPage()||window.__TL_NCC_GROUPED_V1)return;
    window.__TL_NCC_GROUPED_V1=true;
    const style=document.createElement('style');style.textContent='#bangketqua tr[data-return-keys] td[data-col=ton_cs1],#bangketqua tr[data-return-keys] td[data-col=ton_cs2]{display:none!important} #bangketqua .tl-size{display:block;cursor:pointer;white-space:nowrap} #bangketqua .tl-size.tl-selected{background:#b9dcff;font-weight:bold}';document.head.append(style);
    window.ccnAfterRenderAdapter=({bangKetQua,lastAdded})=>render(bangKetQua,lastAdded,true);
    window.capNhatBangKetQuaTuDOM=fromDOM;
    window.capNhatBangHTML=window.renderBangKetQua=raw=>render(raw);
    window.capNhatTongTien=raw=>{const n=normalizeReturn(raw);summary(n.lines,n.groups);};
    window.capNhatThongTinTong=window.capNhatTongTien;
    const correctCount=()=>queueMicrotask(()=>{
        if(window.dangXemHoaDon || txt(document.getElementById('hd_state')?.value).toLowerCase()==='xem')return;
        const el=document.getElementById('mathang');if(el)el.value=String(normalizeReturn(window.bangKetQua).groups.length);
    });
    document.getElementById('chietkhau')?.addEventListener('blur',correctCount);
    document.getElementById('khachtra')?.addEventListener('input',correctCount);
    const copy=document.getElementById('btnCopy');if(copy)copy.onclick=()=>navigator.clipboard.writeText(copyRows()).then(()=>alert('Đã copy dữ liệu theo từng size.')).catch(()=>alert('Không copy được dữ liệu.'));
    // Popup ngang uses a MASP-keyed model. Reconcile only through the scoped hook.
    window.htTraLaiNccApplyWide=(wide,sizes)=>{
        const old=normalizeReturn(window.bangKetQua).lines, byMasp=new Map();
        for(const i of Object.values(old)){if(!byMasp.has(i.masp))byMasp.set(i.masp,[]);byMasp.get(i.masp).push(i);}
        const next={...old};let seq=0;
        for(const row of wide){
            const list=byMasp.get(row.masp)||[];
            if(new Set(list.map(i=>groupKey(i.masp,i.gia,i.km))).size>1)throw new Error('Mã '+row.masp+' có nhiều mức giá/KM. Hãy sửa theo từng size ở bảng dọc.');
            const sp=window.sanPhamData?.[row.masp]||{}, base=list[0]||{masp:row.masp,tensp:sp.tensp||'',dvt:sp.dvt||'',gia:Number(sp.gianhap)||0,km:0};
            for(const [k,i] of Object.entries(next))if(i.masp===row.masp&&sizes.map(String).includes(i.sizes[0]))delete next[k];
            for(const s of sizes){const sl=Number(row[s])||0;if(sl>0)next['WIDE_'+(++seq)]={...base,sizes:[String(s)],soluongs:[sl],kms:[base.km],tong:sl};}
        }
        render(next);
    };
    if(Object.keys(window.bangKetQua||{}).length)render(window.bangKetQua);
}


// Bảng ngang riêng của trang trả NCC, dựa trên popupNgang gốc.
// popupNgang.js — Popup bảng ngang (NHẬP NHANH size + Lưu về bangKetQua)
// Bản đã gồm: save-close, Tổng SL bỏ size 0, wrap Mã SP, ô nhập như text,
// và colgroup/biến --sizeW để cột Mã rộng gấp 3 lần các cột size.
export const popupNgangTraLaiNcc = (() => {
  let styleEl, wrap, tableEl, overlay, saveBtn, closeBtn;
  let currentSizes = [0, 38, 39, 40, 41, 42, 43, 44, 45, 46];

  function ensureDom() {
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.textContent = `
        .pn-overlay{position:fixed;inset:0;background:rgba(0,0,0,.15);z-index:9997;}
        .pn-wrap{
          position:fixed;left:50%;top:6%;transform:translateX(-50%);
          width:min(1150px,96vw);height:88vh;background:#fff;border-radius:12px;
          box-shadow:0 20px 60px rgba(0,0,0,.25);z-index:9998;display:flex;flex-direction:column;overflow:hidden;
          font-family:system-ui,Segoe UI,Roboto,Arial,sans-serif;
          /* (NEW) kích thước cột qua biến: Mã = 3×sizeW */
          --sizeW: 72px;
        }
        .pn-head{display:flex;align-items:center;gap:8px;padding:10px 14px;background:#0aa;color:#fff}
        .pn-title{font-weight:600;font-size:16px;flex:1}
        .pn-status{margin-left:8px;font-weight:600}
        .pn-btn{border:0;background:#fff;color:#0aa;border-radius:8px;padding:6px 10px;cursor:pointer}
        .pn-btn-save{background:#ffe066;color:#5a3d00;font-weight:600}
        .pn-body{padding:10px;overflow:auto;background:#f8fafc}
        .pn-table{width:100%;border-collapse:collapse;background:#fff;table-layout:fixed}
        .pn-table th,.pn-table td{border:1px solid #e5e7eb;padding:6px 8px;text-align:center;white-space:nowrap}
        .pn-table th{position:sticky;top:0;background:#eef;z-index:1}
        /* (3) Mã SP: cho phép xuống dòng để không che cột size */
        .pn-col-left{text-align:left;white-space:normal;word-break:break-word;line-height:1.2}

        /* (NEW) kiểm soát độ rộng cột bằng colgroup */
        .pn-table .pn-col-masp{ width: calc(var(--sizeW) * 3); }
        .pn-table .pn-col-size{ width: var(--sizeW); }
        .pn-table .pn-col-total{ width: var(--sizeW); }

        /* (4) Ô nhập như text: borderless, trong suốt */
        .pn-input{width:100%;max-width:100%;border:0;background:transparent;padding:0;text-align:center;font:inherit;-webkit-appearance:none;appearance:none;height:28px}
        .pn-input:focus{outline:0;box-shadow:inset 0 -2px 0 rgba(0,170,170,.6)}
        .pn-total-cell{font-weight:600;background:#f6fff6}
        tfoot .pn-total-cell{background:#f0fdf4}
        body.pn-locked{overflow:hidden}

        /* (NEW) Tô màu dòng lệch: size 0 khác tổng các size chi tiết */
        .pn-mismatch td{background:#fff1f2}
        .pn-mismatch td.pn-total-cell{background:#ffd1d6}
        .pn-mismatch td.pn-m0{background:#ffd1d6}


        /* Mobile: co nhỏ một chút vẫn giữ tỉ lệ Mã = 3× size */
        @media (max-width: 480px){
          .pn-wrap{ --sizeW: 40px; }
        }
      `;
      document.head.appendChild(styleEl);
    }
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.className = 'pn-overlay';
      overlay.style.display = 'none';
      overlay.addEventListener('click', close);
      document.body.appendChild(overlay);
    }
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.className = 'pn-wrap';
      wrap.style.display = 'none';
      wrap.innerHTML = `
        <div class="pn-head">
          <div class="pn-title">Bảng ngang (nhập nhanh size)</div>
          <div class="pn-status"></div>
          <button type="button" class="pn-btn pn-btn-save">💾 Lưu dữ liệu</button>
          <button type="button" class="pn-btn pn-btn-close">Đóng (Esc)</button>
        </div>
        <div class="pn-body"></div>
      `;
      document.body.appendChild(wrap);

      saveBtn = wrap.querySelector('.pn-btn-save');
      closeBtn = wrap.querySelector('.pn-btn-close');

      saveBtn.addEventListener('click', onSaveClick);
      closeBtn.addEventListener('click', close);
      document.addEventListener('keydown', (e) => {
        if (wrap.style.display === 'none') return;
        if (e.key === 'Escape') close();
      }, true);
    }
  }

  // rows: [{masp, size, sl, tensp/tenhang?}]
  function groupToWide(rows, sizes = currentSizes) {
    const map = new Map();
    for (const r of rows || []) {
      const masp = String(r.masp || '').trim().toUpperCase();
      if (!masp) continue;
      const size = parseInt(r.size, 10);
      const sl = Number(r.sl) || 0;
      if (!map.has(masp)) {
        map.set(masp, { masp, tenhang: r.tenhang || r.tensp || '', bySize: new Map(), total: 0 });
      }
      const obj = map.get(masp);
      obj.bySize.set(size, (obj.bySize.get(size) || 0) + sl);
      obj.total += sl;
      if ((r.tenhang || r.tensp) && !obj.tenhang) obj.tenhang = r.tenhang || r.tensp;
    }
    const out = [];
    for (const obj of map.values()) {
      const row = { masp: obj.masp, tenhang: obj.tenhang, total: obj.total };
      sizes.forEach(s => row[s] = obj.bySize.get(s) || 0);
      out.push(row);
    }
    return out;
  }

  // Map hiển thị nhãn tiêu đề cho từng size
  const SIZE_LABELS = new Map([
    [0, '0'],
    [38, '38/S/46'],
    [39, '39/M/48'],
    [40, '40/L/50'],
    [41, '41/XL/52'],
    [42, '42/2X/54'],
    [43, '43/3X/56'],
    [44, '44/4X/58'],
    [45, '45/5X/60'],
    [46, '46/6X'],
  ]);

  function renderTableEditable(wideRows, sizes = currentSizes) {
    const body = wrap.querySelector('.pn-body');
    body.innerHTML = '';
    const table = document.createElement('table');
    table.className = 'pn-table';
    tableEl = table;

    // (NEW) colgroup: 1 cột Mã, N cột size, 1 cột Tổng
    const colgroup = document.createElement('colgroup');
    const colM = document.createElement('col');
    colM.className = 'pn-col-masp';
    colgroup.appendChild(colM);

    sizes.forEach(() => {
      const c = document.createElement('col');
      c.className = 'pn-col-size';
      colgroup.appendChild(c);
    });
    const colT = document.createElement('col');
    colT.className = 'pn-col-total';
    colgroup.appendChild(colT);
    table.appendChild(colgroup);

    // header
    const thead = document.createElement('thead');
    const trh = document.createElement('tr');
    const h0 = document.createElement('th');
    h0.textContent = 'Mã SP';
    h0.className = 'pn-col-left';
    trh.appendChild(h0);
    sizes.forEach(s => {
      const th = document.createElement('th');
      const label = SIZE_LABELS.get(s) || String(s);
      // “38/S/46” -> 3 dòng
      th.innerHTML = label.includes('/') ? label.split('/').map(x => `<div>${x}</div>`).join('') : label;
      trh.appendChild(th);
    });

    const ht = document.createElement('th');
    ht.textContent = 'Tổng SL';
    trh.appendChild(ht);
    thead.appendChild(trh);

    // body
    const tbody = document.createElement('tbody');

    wideRows.forEach((r, rowIdx) => {
      const tr = document.createElement('tr');

      const td0 = document.createElement('td');
      td0.className = 'pn-col-left';
      td0.textContent = r.masp;
      td0.title = r.tenhang || '';
      tr.appendChild(td0);

      // (2) Tổng SL theo dòng: chỉ cộng các size 38→46 (bỏ size 0)
      let rowTotal = 0;

      sizes.forEach((s, colIdx) => {
        const td = document.createElement('td');
        if (String(s) === '0') td.classList.add('pn-m0');
        const v = Number(r[s]) || 0;
        if (String(s) !== '0') rowTotal += v;

        const inp = document.createElement('input');
        inp.type = 'text';
        inp.inputMode = 'text';
        inp.className = 'pn-input';
        inp.value = v > 0 ? String(v) : '';
        inp.dataset.masp = r.masp;
        inp.dataset.size = String(s);
        inp.dataset.row = String(rowIdx);
        inp.dataset.col = String(colIdx);

        // NEW: gợi ý “Next” và bắt phím Return của iOS
        inp.setAttribute('enterkeyhint', 'next');   // iOS 15+
        inp.autocapitalize = 'off';
        inp.autocorrect = 'off';

        // Chọn hết khi focus
        inp.addEventListener('focus', () => inp.select());

        // Chuẩn hóa & tính lại tổng (bỏ 0)
        const normalize = () => {
          let val = inp.value.replace(/[^0-9]/g, '');
          if (val === '') val = '';
          else val = String(Math.max(0, parseInt(val, 10) || 0));
          if (inp.value !== val) inp.value = val;

          // recalc row total (skip size 0)
          let sum = 0;
          tr.querySelectorAll('input.pn-input').forEach(i => {
            if (i.dataset.size === '0') return;
            const vv = Number(i.value) || 0;
            sum += vv;
          });
          const cell = tr.querySelector('td[data-role="row-total"]');
          if (cell) cell.textContent = sum > 0 ? String(sum) : '';

          // (NEW) check lệch size 0 vs tổng size
          applyRowMismatchStyle(tr);

          // recalc footer
          recalcFooterTotals();
        };
        inp.addEventListener('input', normalize);
        inp.addEventListener('blur', normalize);

        // NEW: iOS Return (phím trống) -> move next
        inp.addEventListener('beforeinput', (e) => {
          // Người dùng bấm Return trên iOS
          if (e.inputType === 'insertParagraph' || e.inputType === 'insertLineBreak') {
            e.preventDefault();
            moveFocusToNext(inp, sizes);
            return;
          }
          // Tuỳ chọn: coi '.' hoặc ',' là Enter (một số layout số có phím '.')
          if (e.inputType === 'insertText' && (e.data === '.' || e.data === ','|| e.data === '00')) {
            e.preventDefault();
            moveFocusToNext(inp, sizes);
          }
        });

        // Enter → nhảy ô; hết hàng → xuống hàng dưới, size đầu
        inp.addEventListener('keydown', (e) => {
          if (e.key !== 'Enter') return;
          e.preventDefault();
          moveFocusToNext(inp, sizes);
        });

        td.appendChild(inp);
        tr.appendChild(td);
      });

      const tdt = document.createElement('td');
      tdt.className = 'pn-total-cell';
      tdt.textContent = rowTotal > 0 ? String(rowTotal) : '';
      tdt.dataset.role = 'row-total';
      tr.appendChild(tdt);

      applyRowMismatchStyle(tr);

      tbody.appendChild(tr);
    });

    // footer totals
    const tfoot = document.createElement('tfoot');
    const trf = document.createElement('tr');
    const tf0 = document.createElement('td');
    tf0.className = 'pn-col-left';
    tf0.textContent = 'TỔNG CỘNG';
    trf.appendChild(tf0);

    sizes.forEach((s) => {
      let csum = 0;
      wideRows.forEach(r => csum += Number(r[s]) || 0);
      const td = document.createElement('td');
      td.className = 'pn-total-cell';
      td.dataset.role = 'col-total';
      td.dataset.size = String(s);
      td.textContent = csum > 0 ? String(csum) : '';
      trf.appendChild(td);
    });

    // Grand total: chỉ tính 38→46 (bỏ size 0)
    const tfT = document.createElement('td');
    tfT.className = 'pn-total-cell';
    tfT.dataset.role = 'grand-total';
    const grand = sizes.reduce((acc, s) => {
      if (String(s) === '0') return acc;
      let csum = 0;
      wideRows.forEach(r => csum += Number(r[s]) || 0);
      return acc + csum;
    }, 0);
    tfT.textContent = grand > 0 ? String(grand) : '';
    trf.appendChild(tfT);

    tfoot.appendChild(trf);

    table.appendChild(thead);
    table.appendChild(tbody);
    table.appendChild(tfoot);
    body.appendChild(table);

    // focus ô đầu tiên
    const firstInput = table.querySelector('tbody input.pn-input');
    if (firstInput) firstInput.focus();
  }

  function recalcFooterTotals() {
    if (!tableEl) return;
    let grand = 0;
    currentSizes.forEach((s) => {
      let csum = 0;
      tableEl.querySelectorAll('tbody tr').forEach(tr => {
        const inp = tr.querySelector(`input.pn-input[data-size="${s}"]`);
        const v = Number(inp && inp.value ? inp.value : 0) || 0;
        csum += v;
      });
      const cell = tableEl.querySelector(`tfoot td[data-role="col-total"][data-size="${s}"]`);
      if (cell) cell.textContent = csum > 0 ? String(csum) : '';
      if (String(s) !== '0') grand += csum; // bỏ size 0 khi cộng grand
    });
    const gcell = tableEl.querySelector('tfoot td[data-role="grand-total"]');
    if (gcell) gcell.textContent = grand > 0 ? String(grand) : '';
  }

  
  // (NEW) So sánh size 0 vs tổng size chi tiết để tô màu dòng bị lệch
  function applyRowMismatchStyle(tr) {
    if (!tr) return;
    const inp0 = tr.querySelector('input.pn-input[data-size="0"]');
    const v0 = Number(inp0 && inp0.value ? inp0.value : 0) || 0;

    let sum = 0;
    tr.querySelectorAll('input.pn-input').forEach(i => {
      if (i.dataset.size === '0') return;
      sum += Number(i.value) || 0;
    });

    const mismatch = (v0 != sum) && (v0 > 0 || sum > 0);
    tr.classList.toggle('pn-mismatch', mismatch);
  }

function moveFocusToNext(inp, sizes) {
    const row = parseInt(inp.dataset.row, 10);
    const col = parseInt(inp.dataset.col, 10);
    let targetRow = row, targetCol = col + 1;
    if (targetCol >= sizes.length) { targetRow = row + 1; targetCol = 0; }
    const next = tableEl.querySelector(`input.pn-input[data-row="${targetRow}"][data-col="${targetCol}"]`);
    if (next) next.focus();
  }

  // Đọc DOM → mảng wide [{masp, [size], total}]
  function readTableAsWide() {
    const wide = [];
    const tbody = tableEl?.querySelector('tbody');
    if (!tbody) return wide;
    Array.from(tbody.rows).forEach(tr => {
      const masp = (tr.cells[0]?.textContent || '').trim().toUpperCase();
      if (!masp) return;
      const row = { masp, tenhang: '', total: 0 };
      currentSizes.forEach((s) => {
        const inp = tr.querySelector(`input.pn-input[data-size="${s}"]`);
        const v = Number(inp && inp.value ? inp.value : 0) || 0;
        row[s] = v;
        if (String(s) !== '0') row.total += v; // total bỏ 0
      });
      wide.push(row);
    });
    return wide;
  }

  // Ghi về window.bangKetQua và refresh bảng dọc
  function updateBangKetQuaFromWide(wide) {
    if (typeof window.htTraLaiNccApplyWide === 'function' && /\/tralaincccs[12]\.html$/i.test(location.pathname)) {
      window.htTraLaiNccApplyWide(wide, currentSizes);
      return;
    }
    throw new Error('Module trả nhà cung cấp chưa khởi tạo');
  }

  function flashStatus(msg = '', ms = 2000) {
    const st = wrap?.querySelector('.pn-status');
    if (!st) return;
    st.textContent = msg;
    if (ms > 0) setTimeout(() => { if (st.textContent === msg) st.textContent = ''; }, ms);
  }

  async function onSaveClick() {
    try {
      flashStatus('Đang lưu…', 0);
      const wide = readTableAsWide();
      updateBangKetQuaFromWide(wide);
      // Scoped hook has already rendered and updated totals.
      flashStatus('Đã lưu vào bảng kết quả ✓', 1200);
      close();                      // ← đóng popup ngay sau khi lưu
    } catch (err) {
      console.error('[popupNgang] Lỗi khi lưu:', err);
      flashStatus('Lỗi khi lưu! Xem console.', 3000);
      alert('Không lưu được dữ liệu. Vui lòng mở Console để xem chi tiết lỗi.');
    }
  }

  function open(rows, opts = {}) {
    if(!isPage() || !window.__TL_NCC_GROUPED_V1)return;
    const groups=normalizeReturn(window.bangKetQua).groups;
    const lines=normalizeReturn(window.bangKetQua).lines;
    const codes=groups.map(g=>lines[g[0]].masp);
    if(new Set(codes).size!==codes.length){alert('Có mã hàng nhiều mức giá/KM. Vui lòng sửa từng size ở bảng dọc.');return;}
    if(rows.some(r=>!/^\d+$/.test(String(r.size)))){alert('Có size không phải số. Vui lòng sửa ở bảng dọc.');return;}
    ensureDom();
    currentSizes = Array.isArray(opts.sizes) && opts.sizes.length ? opts.sizes.slice() : currentSizes;
    const actualSizes = [...new Set(rows.map(r=>Number(r.size)).filter(Number.isFinite))];
    currentSizes = [...new Set([...currentSizes,...actualSizes])].sort((a,b)=>a-b);
    const wide = groupToWide(rows, currentSizes);
    renderTableEditable(wide, currentSizes);
    document.body.classList.add('pn-locked');
    overlay.style.display = 'block';
    wrap.style.display = 'flex';
  }

  function close() {
    if (!wrap) return;
    wrap.style.display = 'none';
    overlay.style.display = 'none';
    document.body.classList.remove('pn-locked');
  }

  return { open, close, groupToWide };
})();
