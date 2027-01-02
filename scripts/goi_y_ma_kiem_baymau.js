// Kiểm bày mẫu — tái sử dụng gợi ý Kiểm vị trí kho V1.8.2 — gợi ý mã từ dmhanghoa, chỉ đọc.
// Giữ nguyên handleScan, xác minh mã/size, beep và tự động lưu.
export function khoiTaoGoiYMaKiemBayMau({ supabase, input, popup, coTheTim }) {
  if (!input || !popup) return { dong() {}, chonBangEnter() { return false; } };
  const MIN = 2;
  const DELAY = 120;
  let timer = null;
  let ticket = 0;
  let abort = null;
  let rows = [];
  let cursor = -1;
  let pointerInside = false;
  const norm = v => String(v || '').trim().toUpperCase();
  const getQuery = () => norm(input.value);
  const canSearch = () => !input.disabled && coTheTim();
  function hide() {
    popup.hidden = true;
    popup.replaceChildren();
    rows = [];
    cursor = -1;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
  }
  function dong() {
    ++ticket;
    clearTimeout(timer);
    timer = null;
    abort?.abort();
    abort = null;
    hide();
  }
  function choose(index) {
    if (!canSearch() || popup.hidden || !rows[index]) { dong(); return false; }
    const code = rows[index].masp;
    dong();
    // Chọn đề xuất KHÔNG ghi dữ liệu; giữ mã để người dùng xác nhận bằng Enter.
    input.value = code;
    input.focus({ preventScroll: true });
    input.setSelectionRange(code.length, code.length);
    return true;
  }
  function highlight(index) {
    if (!rows.length || popup.hidden) return;
    cursor = (index + rows.length) % rows.length;
    [...popup.children].forEach((el, i) => el.setAttribute('aria-selected', String(i === cursor)));
    const selected = popup.children[cursor];
    input.setAttribute('aria-activedescendant', selected.id);
    selected.scrollIntoView({ block: 'nearest' });
  }
  function render(data, query) {
    const seen = new Set();
    rows = [];
    for (const item of data) {
      const masp = norm(item?.masp);
      if (!masp || !masp.includes(query) || seen.has(masp)) continue;
      seen.add(masp);
      rows.push({masp, tensp: String(item.tensp || '')});
    }
    // Ưu tiên mã khớp hoàn toàn rồi mã bắt đầu bằng chuỗi nhập.
    const rank = x => x.masp === query ? 0 : x.masp.startsWith(query) ? 1 : 2;
    rows.sort((a,b) => rank(a)-rank(b) || a.masp.localeCompare(b.masp, 'vi', {numeric:true}));
    if (!rows.length) { hide(); return; }
    cursor = -1;
    const fragment = document.createDocumentFragment();
    rows.forEach((item, index) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.tabIndex = -1;
      btn.id = `kbm-masp-option-${index}`;
      btn.setAttribute('role','option');
      btn.setAttribute('aria-selected','false');
      const code = document.createElement('b');
      code.textContent = item.masp;
      btn.append(code);
      if (item.tensp) {
        const name = document.createElement('small');
        name.textContent = item.tensp;
        btn.append(name);
      }
      btn.addEventListener('click', () => choose(index));
      fragment.append(btn);
    });
    popup.replaceChildren(fragment);
    popup.hidden = false;
    input.setAttribute('aria-expanded','true');
  }
  async function search(q, version) {
    if (version !== ticket || !canSearch() || getQuery() !== q) return;
    const ctrl = new AbortController();
    abort = ctrl;
    const isCurrent = () => version === ticket && !ctrl.signal.aborted && canSearch()
      && getQuery() === q && document.activeElement === input;
    try {
      // Escape các ký tự wildcard SQL, ví dụ mã có dấu gạch dưới.
      const pattern = q.replace(/[\\%_]/g, '\\$&');
      const {data,error} = await supabase.from('dmhanghoa')
        .select('masp,tensp')
        .ilike('masp', `%${pattern}%`)
        .order('masp', {ascending:true})
        .limit(100)
        .abortSignal(ctrl.signal);
      if (!isCurrent()) return;
      if (error) throw error;
      render(Array.isArray(data) ? data : [], q);
    } catch(e) {
      // Không ảnh hưởng quy trình quét và không ghi trạng thái phiên kiểm.
      if (isCurrent()) { hide(); console.warn('[KBM] Không tải được gợi ý mã:', e?.message || e); }
    } finally {
      if (abort === ctrl) abort = null;
    }
  }
  function schedule(e) {
    dong();
    if (e?.isComposing || !canSearch() || document.activeElement !== input) return;
    const q = getQuery();
    // '*' là ký hiệu wildcard của PostgREST; không gửi truy vấn gợi ý cho chuỗi này.
    if (q.length < MIN || q.includes('*')) return;
    const version = ticket;
    timer = setTimeout(() => { timer = null; void search(q, version); }, DELAY);
  }
  input.addEventListener('input', schedule);
  input.addEventListener('compositionend', () => { input.value = input.value.toUpperCase(); schedule(); });
  input.addEventListener('keydown', e => {
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === 'Escape') { if (!popup.hidden) e.preventDefault(); dong(); return; }
    if (popup.hidden || !rows.length) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); highlight(cursor + 1); }
    if (e.key === 'ArrowUp') { e.preventDefault(); highlight(cursor < 0 ? rows.length - 1 : cursor - 1); }
  });
  popup.addEventListener('pointerdown', () => { pointerInside = true; });
  popup.addEventListener('mousedown', e => e.preventDefault());
  document.addEventListener('pointerup', () => { setTimeout(() => { pointerInside = false; }, 0); });
  document.addEventListener('pointercancel', () => { pointerInside = false; if (document.activeElement !== input) dong(); });
  input.addEventListener('blur', () => {
    setTimeout(() => {
      if (!pointerInside && document.activeElement !== input && !popup.contains(document.activeElement)) dong();
    }, 0);
  });
  document.addEventListener('pointerdown', e => {
    if (e.target !== input && !popup.contains(e.target)) { pointerInside = false; dong(); }
  });
  return {
    dong,
    chonBangEnter() { return !popup.hidden && cursor >= 0 && choose(cursor); }
  };
}
