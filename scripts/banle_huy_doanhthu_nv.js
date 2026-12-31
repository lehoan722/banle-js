/* HOAN TUYET - V2.0 - Admin employee revenue attribution, for NEW invoices and existing invoices opened for viewing/editing.
 * Deliberately independent of hoadon.js, bangketqua.js and secure save RPC.
 * Does NOT modify money, quantity or consultation links. Employee name changes only on reassignment.
 */
(() => {
  'use strict';
  const SUFFIX = '_HUY';
  const table = document.getElementById('bangketqua');
  if (!table || !/banlemtcs[12]\.html$/i.test(location.pathname)) return;

  const style = document.createElement('style');
  style.textContent = `
    #bangketqua tbody tr[data-manv-ban$="_HUY"] > td:nth-child(9) {
      color: #b42318 !important; font-weight: 700; text-decoration: underline dotted;
    }
    body.ht-admin-ds #bangketqua tbody tr[data-entry-key] > td:nth-child(9) {
      cursor: pointer;
    }
    body.ht-admin-ds #bangketqua tbody tr[data-entry-key] > td:nth-child(9):hover {
      outline: 2px solid #e0a72f; outline-offset: -2px;
    }
  `;
  document.head.appendChild(style);

  // Permit the existing viewing/editing workflow; never change saved rows directly.
  // In 'xem' the existing Save button will request Admin edit confirmation.
  function invoiceContext() {
    const state = String(document.getElementById('hd_state')?.value || '')
      .trim().toLowerCase();
    const editing = state === 'sua' || window.HD_CTX?.mode === 'EDIT' ||
      window.dangSuaHoaDon === true || window.choPhepSua === true;
    const viewing = ['xem', 'chua xem', 'chưa xem', 'chuaxem'].includes(state);
    const fresh = state === 'moi' && !editing;
    const sohd = String(document.getElementById('sohd')?.value || '').trim();
    // Do not allow an old-invoice operation with no invoice identifier.
    return { allowed: fresh || ((viewing || editing) && !!sohd), isOld: !fresh, sohd, state };
  }
  function hasAdminHint() {
    return String(localStorage.getItem('is_admin') || '').toLowerCase() === 'true';
  }
  function updateHint() { document.body.classList.toggle('ht-admin-ds', hasAdminHint()); }
  updateHint();
  window.addEventListener('storage', updateHint);
  const original = (s) => s.endsWith(SUFFIX) ? s.slice(0, -SUFFIX.length) : s;

  // Khi tải hóa đơn cũ, bảng HTML có thể đã hiển thị trong khi
  // window.bangKetQua chưa được đồng bộ (đặc biệt trạng thái "xem").
  // Chỉ dựng lại nguồn từ DOM khi thực sự không tìm được dòng gốc.
  function findSourceRow(tr) {
    const entryKey = String(tr.dataset.entryKey || '');
    const idx = Number(tr.dataset.lineIndex);
    if (!entryKey || !Number.isInteger(idx) || idx < 0) return null;
    const find = () => {
      const item = window.bangKetQua?.[entryKey];
      return item && Array.isArray(item.manv_bans) && idx < item.manv_bans.length
        ? { entryKey, idx, item } : null;
    };
    let found = find();
    if (found) return found;
    // Dùng hàm đồng bộ DOM -> line model sẵn có ở bangketqua.js.
    // Hàm này bảo toàn manv_ban, thông tin tư vấn, giá và KM từ data-*.
    if (typeof window.capNhatBangKetQuaTuDOM === 'function') {
      window.capNhatBangKetQuaTuDOM();
      // Giữ biến module hoadon.js và biến window cùng nguồn dữ liệu.
      window.hoadonSyncFromWindow?.();
      found = find();
    }
    return found;
  }

  const branch = /banlemtcs([12])\.html$/i.exec(location.pathname)[1];
  const diadiem = `cs${branch}`;
  const normalize = value => String(value ?? '').trim().toUpperCase();

  async function activeCodes() {
    const { data, error } = await window.supabase.rpc('nhanvien_status_day_now', { p_diadiem: diadiem });
    if (error || !Array.isArray(data)) throw Error('Không tải được danh sách nhân viên đang làm.');
    return [...new Set(data.filter(r => normalize(r.diadiem) === normalize(diadiem) &&
      normalize(r.trang_thai) === 'DANG_LAM').map(r => normalize(r.manv)).filter(c => c && !c.endsWith(SUFFIX)))].sort();
  }
  async function lookupEmployee(code) {
    if (!code || code.endsWith(SUFFIX)) throw Error('Mã nhân viên không hợp lệ.');
    const { data, error } = await window.supabase.from('dmnhanvien')
      .select('manv,tennv').eq('manv', code).maybeSingle();
    if (error) throw Error('Không kiểm tra được danh mục nhân viên.');
    if (!data || normalize(data.manv) !== code || !String(data.tennv || '').trim())
      throw Error('Không tìm thấy mã nhân viên hợp lệ trong danh mục.');
    return { code: String(data.manv).trim(), name: String(data.tennv).trim() };
  }

  function chooseAction(context, current, row) {
    return new Promise(resolve => {
      const dialog = document.createElement('dialog');
      dialog.style.cssText = 'width:min(440px,90vw);max-height:85vh;overflow:auto;border:1px solid #aaa;border-radius:12px;padding:20px;color:#222;background:#fff;box-sizing:border-box';
      const add = (tag, text) => { const el = document.createElement(tag); if (text) el.textContent = text; dialog.appendChild(el); return el; };
      add('h3', 'Điều chỉnh nhân viên bán');
      add('p', `${row.cells[0]?.textContent || ''} | Size ${row.cells[2]?.textContent || ''} | NV hiện tại: ${current}`);
      add('p', context.isOld ? 'Hóa đơn cũ: nhập mã NV trong danh mục.' : `Chọn nhân viên đang làm tại ${diadiem.toUpperCase()}.`);
      const field = add(context.isOld ? 'input' : 'select');
      field.style.cssText = 'width:100%;padding:10px;box-sizing:border-box;font-size:16px';
      field.setAttribute('aria-label', 'Mã nhân viên bán mới');
      if (context.isOld) { field.placeholder = 'Ví dụ: BYEN'; field.autocomplete = 'off'; }
      else { field.add(new Option('Đang tải danh sách...', '')); field.disabled = true; }
      const status = add('p', ''); status.setAttribute('role','status');
      function button(label, handler) {
        const b = add('button', label); b.type = 'button'; b.style.cssText = 'display:block;width:100%;margin:8px 0;padding:10px;cursor:pointer;font-size:15px'; b.addEventListener('click', handler); return b;
      }
      let result = null;
      const finish = value => { result = value; dialog.close(); };
      const change = button('Đổi nhân viên bán', () => {
        const code = normalize(field.value);
        if (!code) { status.textContent = 'Vui lòng chọn hoặc nhập mã nhân viên.'; return; }
        finish({ type: 'change', code });
      });
      change.disabled = !context.isOld;
      button(current.endsWith(SUFFIX) ? 'Khôi phục doanh thu' : 'Hủy tính doanh thu', () => finish({ type: 'toggle' }));
      const close = button('Đóng – Không thay đổi', () => finish(null));
      add('p', context.isOld ? 'Chỉ có hiệu lực sau khi LƯU SỬA và xác thực.' : 'Chỉ có hiệu lực sau khi LƯU hóa đơn.');
      dialog.addEventListener('close', () => { dialog.remove(); resolve(result); }, { once: true });
      dialog.addEventListener('keydown', e => e.stopPropagation());
      dialog.addEventListener('keyup', e => e.stopPropagation());
      document.body.appendChild(dialog);
      try { dialog.showModal(); close.focus(); } catch (e) { dialog.remove(); resolve(null); return; }
      if (!context.isOld) activeCodes().then(codes => {
        if (!dialog.open) return;
        field.replaceChildren(new Option('Chọn mã nhân viên', ''));
        codes.forEach(c => field.add(new Option(c, c)));
        field.disabled = change.disabled = codes.length === 0;
        if (!codes.length) status.textContent = 'Không có nhân viên đang làm tại cơ sở này.';
      }).catch(e => { if (dialog.open) status.textContent = e.message; });
    });
  }

  // V2.3.1 - intent is tied to the loaded invoice and original DB line.
  // The server independently checks Admin and confirmed EDIT.
  function revenueIntent(context, source, displayedCode, newCode, restore) {
    if (!context.isOld) return;
    const key = String(source.item.line_keys?.[source.idx] || source.item.line_key || '');
    const m = /^DB_([1-9][0-9]*)$/.exec(key);
    if (!m) return; // a not-yet-saved line, nothing to restore on DB
    const id = Number(m[1]), ctx = window.HD_CTX;
    if (ctx?.bm23_sohd !== context.sohd || !ctx.bm23_loaded_ids?.includes(id)) {
      throw Error('Hãy tải lại hóa đơn trước khi điều chỉnh doanh thu.');
    }
    const changes = ctx.bm231_dt || (ctx.bm231_dt = Object.create(null));
    const first = changes[key]?.goc || displayedCode;
    changes[key] = {goc:first, khoi_phuc: restore && first === displayedCode &&
      first.endsWith(SUFFIX) && original(first) === newCode ? first : null,
      masp:normalize(source.item.masp),size:normalize(source.item.sizes?.[source.idx])};
  }

  let busy = false;
  table.addEventListener('click', async (event) => {
    const td = event.target.closest('td');
    const tr = td?.closest('tr');
    if (!td || !tr || !tr.closest('#bangketqua tbody') || td.cellIndex !== 8) return;
    // No effect on normal row selection or ordinary staff operation.
    if (!hasAdminHint()) return;
    if (!tr.dataset.entryKey) return;  // Pasted DOM rows not backed by line model.
    event.stopPropagation();
    if (busy) return;
    const context = invoiceContext();
    if (!context.allowed) {
      alert('Hãy mở hóa đơn mới hoặc tải hóa đơn cũ hợp lệ trước khi đổi mã NV bán.');
      return;
    }
    const entryKey = tr.dataset.entryKey;
    const idx = Number(tr.dataset.lineIndex);
    if (!Number.isInteger(idx) || idx < 0) return;
    const displayedCode = String(tr.dataset.manvBan || tr.cells[8]?.textContent || '').trim().toUpperCase();
    if (!displayedCode) {
      alert('Dòng chưa có mã nhân viên bán nên không thể HỦY/khôi phục.');
      return;
    }
    const nextCode = displayedCode.endsWith(SUFFIX)
      ? original(displayedCode) : `${displayedCode}${SUFFIX}`;
    if (!nextCode) return;
    busy = true;
    try {
      if (!window.supabase?.rpc) throw Error('Không thể xác thực quyền Admin với Supabase.');
      const { data: isAdmin, error } = await window.supabase.rpc('is_admin');
      if (error || isAdmin !== true) throw Error('Tài khoản không có quyền Admin hoặc không xác thực được quyền.');
      const action = await chooseAction(context, displayedCode, tr);
      if (!action) return;
      let employee = null;
      if (action.type === 'change') {
        if (!context.isOld && !(await activeCodes()).includes(action.code))
          throw Error('Nhân viên không còn đang làm tại cơ sở này.');
        employee = await lookupEmployee(action.code);
      }
      const verified = await window.supabase.rpc('is_admin');
      if (verified.error || verified.data !== true) throw Error('Không xác thực được quyền Admin.');
      const liveContext = invoiceContext();
      const liveRow = [...table.querySelectorAll('tbody tr')].find(r =>
        r.dataset.entryKey === entryKey && Number(r.dataset.lineIndex) === idx);
      if (!liveContext.allowed || liveContext.isOld !== context.isOld ||
          liveContext.state !== context.state || liveContext.sohd !== context.sohd ||
          liveRow !== tr || !liveRow ||
          normalize(liveRow.dataset.manvBan || liveRow.cells[8]?.textContent) !== displayedCode) {
        throw Error('Hóa đơn hoặc dòng hàng đã thay đổi, vui lòng thao tác lại.');
      }
      const source = findSourceRow(liveRow);
      if (!source || normalize(source.item.manv_bans[source.idx]) !== displayedCode) {
        throw Error('Không đồng bộ được dòng dữ liệu nguồn. Hãy tải lại hóa đơn rồi thử lại.');
      }
      const saveNotice = context.isOld
        ? '\n\nHóa đơn cũ: phải bấm LƯU SỬA và xác thực sửa hóa đơn để thay đổi có hiệu lực.'
        : '\n\nHóa đơn mới: phải bấm LƯU để thay đổi có hiệu lực.';
      if (employee) {
        if (employee.code === displayedCode) return;
        if (!confirm(`Đổi nhân viên bán: ${displayedCode} → ${employee.code} (${employee.name})?` + saveNotice)) return;
        if (!Array.isArray(source.item.tennv_bans)) throw Error('Dữ liệu tên nhân viên chưa đồng bộ.');
        revenueIntent(context,source,displayedCode,employee.code,false);
        source.item.manv_bans[source.idx] = employee.code;
        source.item.tennv_bans[source.idx] = employee.name;
        liveRow.dataset.manvBan = employee.code;
        liveRow.dataset.tennvBan = employee.name;
        liveRow.cells[8].textContent = employee.code;
      } else {
        const message = (displayedCode.endsWith(SUFFIX)
          ? `Khôi phục doanh thu nhân viên: ${displayedCode} → ${nextCode}?`
          : `Không tính doanh thu cho ${displayedCode} trên dòng này?\nMã lưu thành: ${nextCode}`) + saveNotice;
        if (!confirm(message)) return;
        revenueIntent(context,source,displayedCode,nextCode,displayedCode.endsWith(SUFFIX));
        source.item.manv_bans[source.idx] = nextCode;
        liveRow.dataset.manvBan = nextCode;
        liveRow.cells[8].textContent = nextCode;
      }
    } catch (e) {
      alert(`Không thực hiện được: ${e?.message || e}`);
    } finally { busy = false; }
  });
})();
