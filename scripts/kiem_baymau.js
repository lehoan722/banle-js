// Kiểm bày mẫu V2.1 — Smart Menu & Search
import { khoiTaoLichSuKiemBayMau } from './lich_su_kiem_baymau.js?v=2.1';
import { khoiTaoGoiYMaKiemBayMau } from './goi_y_ma_kiem_baymau.js?v=1.0';
import { khoiTaoChonSizeKiemBayMau } from './chon_size_kiem_baymau.js?v=1.0';
import { openKiemTonHangLoat } from './kiem_baymau_kiem_ton_hang_loat.js?v=1.9.5';
import { supabase, startSessionKeeper } from './supabaseClient.js';
import { playSuccessBeep, playWaitSizeBeep, playAlertBeep, setupBeepUnlockOnce } from './soundBeep.js';
import {
  khoiTaoDangNhapDungChung,
  getCurrentUserInfo
} from './authModule.js';

if (typeof window !== 'undefined') window.supabase = supabase;
startSessionKeeper();

let hot = null;
let currentSessionId = null;
let currentSessionCode = '';
let currentCoSo = '';
let currentManv = '';
let currentTenNv = '';
let isAdmin = false;
let isDirty = true;
let tableMode = 'scan';
let checkSizeMode = false;
let quickMode = false;
let goiYMa = null;
let chonSize = null;
let modeLocked = false;
let mergedSession = false;
let pendingScan = null;
let scanBusy = false;
let savingSession = false;
let loadingSession = false;
let selectedRows = new Set();
let lastSavedRowsJson = '[]';
let sessionInventory = [];
let sessionSelection = new Set();
let sessionActionBusy = false;
let sessionMutationBusy = false;
let historySearch = null;
let currentAreaName = '';
let currentIsStandard = false;
let currentTaskId = null;
let currentTaskCode = '';
let currentTaskStatus = '';
let currentTaskType = '';
let currentTaskRows = [];
let currentResultRows = [];
let currentResultContext = null;
let currentMultiResultRows = [];
let currentMultiResultContext = null;
let taskRealtimeChannel = null;
let suppressTaskChange = false;
let currentDisplayCompareRows = [];
let currentDisplayCompareFilter = 'all';
let scanSearchQuery = '';
let scanSearchTimer = null;


// Autosave: mọi thay đổi của phiên quét được ghi xuống server ngay,
// để reload/thoát trang không làm mất phần dữ liệu đã kiểm.
let autoSaveTimer = null;
let autoSaveInFlight = false;
let autoSavePending = false;

const $ = (id) => document.getElementById(id);
const normalizeMasp = (v) => String(v || '').trim().toUpperCase();
const normalizeText = (v) => String(v || '').trim();

function validCheckSize(value) {
  return /^(?:3[89]|4[0-8])$/.test(normalizeText(value));
}

function timestamp(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toISOString() : null;
}
const timeFormatter = new Intl.DateTimeFormat('vi-VN', {
  timeZone:'Asia/Ho_Chi_Minh', hour:'2-digit', minute:'2-digit',
  day:'2-digit', month:'2-digit', year:'numeric', hourCycle:'h23'
});
function displayTimestamp(value) {
  const iso = timestamp(value);
  if (!iso) return '';
  const p = Object.fromEntries(timeFormatter.formatToParts(new Date(iso)).map(x => [x.type,x.value]));
  return `${p.hour}:${p.minute} ${p.day}/${p.month}/${p.year}`;
}
function hasUnfinishedScan() { return !!pendingScan && !pendingScan.continued; }
function canPickSize() {
  return quickMode && checkSizeMode && !!pendingScan && !scanBusy &&
    !savingSession && !autoSaveInFlight && !loadingSession && !mergedSession && tableMode === 'scan';
}
function focusSizeInput() {
  const code = $('scan-masp');
  if (quickMode) code.setSelectionRange(0, code.value.length);
  $('scan-size').focus();
  if (quickMode) chonSize?.mo();
}
function changeQuickMode() {
  if (!checkSizeMode || scanBusy || savingSession || autoSaveInFlight || loadingSession || mergedSession || tableMode !== 'scan') {
    syncSizeControls();
    return;
  }
  quickMode = $('check-quick').checked;
  if (!quickMode) {
    chonSize?.dong();
    if (pendingScan?.continued) { clearPendingScan(true); focusScan(); }
  } else if (pendingScan) focusSizeInput();
  else focusScan(true);
  syncSizeControls();
}
function syncSizeControls() {
  const toggle = $('check-size');
  toggle.checked = checkSizeMode;
  toggle.disabled = modeLocked || scanBusy || loadingSession || tableMode !== 'scan';
  toggle.title = modeLocked ? 'Chế độ đã khóa theo phiên. Tạo phiên mới để thay đổi.' : 'Chọn trước khi kiểm dòng đầu tiên.';
  $('scan-size').disabled = !checkSizeMode || !pendingScan || scanBusy || mergedSession || tableMode !== 'scan';
  $('scan-masp').disabled = scanBusy || loadingSession || mergedSession;
  if (!checkSizeMode) quickMode = false;
  const quick = $('check-quick');
  quick.checked = quickMode;
  quick.disabled = !checkSizeMode || scanBusy || savingSession || autoSaveInFlight || loadingSession || mergedSession || tableMode !== 'scan';
  if (!quickMode || !pendingScan || mergedSession || tableMode !== 'scan') chonSize?.dong();
  if ($('scan-masp').disabled) goiYMa?.dong();
  if (hot) updateScanSearchStatus();
}

function clearPendingScan(clearCode = false) {
  pendingScan = null;
  chonSize?.dong();
  $('scan-size').value = '';
  if (clearCode) $('scan-masp').value = '';
  syncSizeControls();
}

function changeSizeMode() {
  if (modeLocked || currentSessionId || scanBusy || loadingSession || tableMode !== 'scan' || currentRows().length) {
    syncSizeControls();
    setMessage('Chế độ kiểm size đã khóa. Hãy tạo phiên mới nếu muốn thay đổi.', 'warn');
    return;
  }
  checkSizeMode = $('check-size').checked;
  clearPendingScan();
  showScanTable([]);
  setMessage(checkSizeMode ? 'Kiểm size: quét mã có hậu tố size hợp lệ hoặc nhập size rồi Enter.' : 'Kiểm mã và vị trí như bình thường.', 'ok');
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function playTripleErrorBeep() {
  for (let i = 0; i < 3; i++) {
    try { playAlertBeep(); } catch (_) {}
    if (i < 2) await sleep(300);
  }
}

function setMessage(text, type = '') {
  const el = $('message');
  el.textContent = text;
  el.className = type;
}

function focusScan(selectAll = false) {
  const el = $('scan-masp');
  if (!el) return;
  el.focus();
  if (selectAll) el.select();
}

function setDirty(value) {
  isDirty = !!value;
  const state = $('save-state');
  if (!currentSessionId) {
    state.textContent = 'Chưa lưu';
    state.className = '';
  } else if (isDirty) {
    state.textContent = 'Có thay đổi';
    state.className = 'dirty';
  } else {
    state.textContent = 'Đã lưu';
    state.className = 'saved';
  }
  updateActionAvailability();
  syncSizeControls();
}

function setSavingState() {
  const state = $('save-state');
  if (!state) return;
  state.textContent = 'Đang lưu...';
  state.className = 'dirty';
}

function scheduleAutoSave(delay = 350) {
  if (tableMode !== 'scan' || !scanRowsForSave().length) return;
  if (autoSaveTimer) clearTimeout(autoSaveTimer);
  autoSaveTimer = setTimeout(() => {
    autoSaveTimer = null;
    void autoSaveSession();
  }, delay);
}

async function autoSaveSession() {
  if (tableMode !== 'scan' || !scanRowsForSave().length) return false;

  // Nếu đang có một lượt lưu chạy, chỉ đánh dấu để lưu lại ngay sau đó.
  // Tránh hai request ghi đè nhau khi nhân viên quét/sửa liên tục.
  if (autoSaveInFlight) {
    autoSavePending = true;
    return false;
  }

  autoSaveInFlight = true;
  let ok = false;
  try {
    ok = await saveSession({ automatic: true, focusAfter: false });
  } finally {
    autoSaveInFlight = false;
    syncSizeControls();
    if (autoSavePending) {
      autoSavePending = false;
      scheduleAutoSave(0);
    }
  }
  return ok;
}

function updateHeader() {
  const who = `${currentCoSo.toUpperCase()} · ${currentTenNv || currentManv || 'Người dùng'}`;
  const phien = currentSessionCode ? ` · ${currentSessionCode}` : ' · Phiên mới';
  const area = currentAreaName ? ` · ${currentAreaName}` : '';
  const standard = currentIsStandard ? ' · CHUẨN' : '';
  $('session-summary').textContent = who + phien + area + standard;
}

function updateActionAvailability() {
  const analysisIds = [
    'btn-load-stock-location',
    'btn-load-display-location',
    'btn-multi-location',
    'btn-toggle-check',
    'btn-save-baymau',
    'btn-compare',
    'btn-set-standard',
    'btn-assign-session-task'
  ];
  analysisIds.forEach((id) => {
    const el = $(id);
    if (el) el.disabled = !currentSessionId || isDirty;
  });
  $('btn-kiem-ton-hang-loat').disabled = !currentSessionId || isDirty || !checkSizeMode;
}

function currentRows() {
  if (!hot) return [];
  return hot.getSourceData()
    .filter(Boolean)
    .map((r) => ({
      id: r.id || null,
      masp: normalizeMasp(r.masp),
      size: normalizeText(r.size),
      vitri_baymau: normalizeText(r.vitri_baymau),
      vitri_kho: normalizeText(r.vitri_kho),
      thoi_gian_kiem: timestamp(r.thoi_gian_kiem)
    }))
    .filter((r) => r.masp || r.size || r.vitri_baymau || r.vitri_kho);
}

function scanRowsForSave() {
  // Các bảng phân tích/phiếu công việc không phải dữ liệu quét gốc.
  // Khôi phục đúng snapshot đã lưu, tránh làm mất size khi trở lại.
  if (tableMode !== 'scan') return JSON.parse(lastSavedRowsJson);
  return currentRows()
    .filter((r) => r.masp && r.vitri_baymau)
    .map((r) => ({ masp: r.masp, vitri_baymau: r.vitri_baymau, ...(checkSizeMode ? { size: r.size, thoi_gian_kiem: r.thoi_gian_kiem } : {}) }));
}

function scanGridValid() {
  if (!checkSizeMode || tableMode !== 'scan') return true;
  return currentRows().every(r => r.masp && r.vitri_baymau && validCheckSize(r.size));
}

// Bộ lọc Handsontable chỉ thay đổi cách hiển thị. getSourceData() vẫn gồm
// toàn bộ phiên để luồng lưu/kiểm tồn cũ không bị mất các dòng bị lọc.
function scanSearchMatches(row, query = scanSearchQuery) {
  const code = normalizeMasp(row?.masp);
  return !!code && (!query || code.includes(query));
}

function updateScanSearchStatus() {
  const active = tableMode === 'scan' && !!scanSearchQuery;
  $('kbm-search-status').hidden = !active;
  $('kbm-search-clear').disabled = !$('kbm-search-input').value && !active;
  $('kbm-search-delete').disabled = !active || mergedSession || !selectedRows.size ||
    scanBusy || savingSession || autoSaveInFlight || loadingSession;
  if (!active || !hot) return;
  const all = hot.getSourceData().filter(r => normalizeMasp(r?.masp));
  const found = all.filter(r => scanSearchMatches(r));
  const unique = new Set(found.map(r => normalizeMasp(r.masp)));
  $('kbm-search-count').textContent = `${found.length}/${all.length} dòng · ${unique.size} mã · ${mergedSession ? "Phiên ghép chỉ xem" : "Nhấp đúp ô để sửa; chọn dòng để xóa"}`;
}

function clearScanSearch(hide = false) {
  if (scanSearchTimer) { clearTimeout(scanSearchTimer); scanSearchTimer = null; }
  const wasActive = !!scanSearchQuery;
  scanSearchQuery = '';
  $('kbm-search-input').value = '';
  $('kbm-search-panel').hidden = hide;
  if (hot && wasActive) {
    const filters = hot.getPlugin('filters');
    if (filters?.isEnabled()) { filters.clearConditions(); filters.filter(); }
    const sorting = hot.getPlugin('columnSorting');
    if (sorting?.isEnabled()) sorting.clearSort();
    hot.deselectCell();
    selectedRows.clear();
    hot.render();
  }
  updateScanSearchStatus();
}

function applyScanSearch() {
  if (scanSearchTimer) { clearTimeout(scanSearchTimer); scanSearchTimer = null; }
  if (!hot || tableMode !== 'scan') return;
  const input = $('kbm-search-input');
  const q = normalizeMasp(input.value);
  const keepFocus = document.activeElement === input;
  if (!q) { clearScanSearch(); return; }
  const filters = hot.getPlugin('filters');
  const sorting = hot.getPlugin('columnSorting');
  if (!filters?.isEnabled() || !sorting?.isEnabled()) {
    setMessage('Bộ lọc bảng chưa sẵn sàng. Hãy tải lại trang.', 'warn');
    return;
  }
  scanSearchQuery = q;
  hot.deselectCell();
  selectedRows.clear();
  filters.clearConditions();
  const maCol = checkSizeMode ? 1 : 0;
  filters.addCondition(maCol, 'contains', [q]);
  filters.filter();
  // Sắp xếp hiển thị theo mã, không thay đổi thứ tự vật lý của dữ liệu quét.
  sorting.sort({ column: maCol, sortOrder: 'asc' });
  hot.deselectCell();
  selectedRows.clear();
  hot.render();
  if (hot.countRows() > 0) hot.scrollViewportTo(0, 0);
  if (keepFocus && document.activeElement !== input) input.focus({ preventScroll: true });
  updateScanSearchStatus();
}

function queueScanSearch() {
  if (scanSearchTimer) clearTimeout(scanSearchTimer);
  scanSearchTimer = setTimeout(() => { scanSearchTimer = null; applyScanSearch(); }, 120);
}

function buildCellsRenderer(row, col) {
  const props = {};
  if (tableMode === 'scan' && row === 0) {
    props.renderer = function (...args) {
      Handsontable.renderers.TextRenderer.apply(this, args);
      args[1].style.background = '#fff5bf';
    };
  }
  if (tableMode === 'scan' && checkSizeMode && col === 3) {
    props.renderer = function (...args) {
      args[5] = displayTimestamp(args[5]);
      Handsontable.renderers.TextRenderer.apply(this, args);
      if (row === 0) args[1].style.background = '#fff5bf';
    };
  }
  if (tableMode === 'unshown' && col === 1) {
    props.renderer = function (...args) {
      Handsontable.renderers.NumericRenderer.apply(this, args);
      const value = Number(args[5] || 0);
      if (value < 0) {
        args[1].style.background = '#fee2e2';
        args[1].style.color = '#b91c1c';
        args[1].style.fontWeight = '700';
      }
    };
  }
  if (tableMode === 'display-location') {
    props.renderer = function (...args) {
      Handsontable.renderers.TextRenderer.apply(this, args);
      const rowData = args[0].getSourceDataAtRow(args[2]) || {};
      if (rowData.baymau_status === 'wrong') {
        args[1].style.background = '#fee2e2';
        args[1].style.color = '#991b1b';
      } else if (rowData.baymau_status === 'missing') {
        args[1].style.background = '#fff7cc';
        args[1].style.color = '#92400e';
      } else if (rowData.baymau_status === 'correct') {
        args[1].style.background = '#ecfdf3';
        args[1].style.color = '#166534';
      }
    };
  }
  if (tableMode === 'task') {
    props.renderer = function (...args) {
      const colIndex = args[3];
      if (colIndex === 0) Handsontable.renderers.CheckboxRenderer.apply(this, args);
      else Handsontable.renderers.TextRenderer.apply(this, args);
      const rowData = args[0].getSourceDataAtRow(args[2]) || {};
      if (rowData.da_baymau) args[1].style.background = '#dcfce7';
      if (currentTaskType === 'NHIEU_VI_TRI' && colIndex === 3 && !String(rowData.vitri_chuan || '').trim()) {
        args[1].style.background = '#fff7cc';
      }
      if (colIndex === 1 && rowData.da_baymau) {
        const who = rowData.baymau_tennv || rowData.baymau_manv || '';
        const when = rowData.baymau_at || '';
        args[1].title = `${who}${when ? ' - ' + when : ''}`;
      }
    };
  }
  return props;
}

function initTable() {
  const container = $('hot');
  hot = new Handsontable(container, {
    data: [{ id: null, masp: '', vitri_baymau: '' }],
    columns: [
      { data: 'masp', type: 'text', width: 170 },
      { data: 'vitri_baymau', type: 'text', width: 150 }
    ],
    colHeaders: ['Mã sản phẩm', 'Vị trí bày mẫu'],
    rowHeaders: true,
    minSpareRows: 1,
    width: '100%',
    height: Math.max(470, window.innerHeight - 250),
    stretchH: 'all',
    manualColumnResize: true,
    columnSorting: true,
    filters: true,
    dropdownMenu: true,
    hiddenRows: { rows: [], indicators: false },
    licenseKey: 'non-commercial-and-evaluation',
    cells: buildCellsRenderer,
    afterChange(changes, source) {
      if (!changes || source === 'loadData') return;
      if (tableMode === 'scan') {
        if (currentRows().length) modeLocked = true;
        setDirty(true);
        scheduleAutoSave();
        if (scanSearchQuery && changes.some(([, prop]) => prop === 'masp')) queueScanSearch();
        else updateScanSearchStatus();
        return;
      }
      if (tableMode === 'task' && !suppressTaskChange && source !== 'realtime' && source !== 'rpc' && source !== 'ui-checkbox') {
        for (const [row, prop, oldValue, newValue] of changes) {
          if (prop === 'da_baymau' && oldValue !== newValue) updateTaskItem(row, !!newValue);
          if (prop === 'vitri_chuan' && oldValue !== newValue) updateTaskStandardPosition(row, newValue, oldValue);
        }
      }
    },
    afterColumnSort() {
      if (tableMode === 'scan' && scanSearchQuery) {
        selectedRows.clear();
        updateScanSearchStatus();
      }
    },
    afterFilter() {
      if (tableMode === 'scan' && scanSearchQuery) {
        selectedRows.clear();
        updateScanSearchStatus();
      }
    },
    afterSelectionEnd(row, col, row2) {
      selectedRows = new Set();
      const a = Math.min(row, row2);
      const b = Math.max(row, row2);
      for (let i = a; i <= b; i++) if (i >= 0) selectedRows.add(i);
      updateScanSearchStatus();
    },
    beforeCopy(data, coords) {
      replaceCopyDataWithVisibleDisplayRows(data, coords);
    },
    afterOnCellMouseDown(event, coords) {
      if (!coords || coords.row < 0) return;
      if (tableMode === 'task') {
        const row = this.getSourceDataAtRow(coords.row) || {};

        // Xử lý checkbox chủ động để hoạt động ổn định trên cả iPhone và máy tính.
        // Không phụ thuộc vào cơ chế toggle mặc định của Handsontable.
        if (coords.col === 0) {
          event.preventDefault();
          event.stopPropagation();

          if (currentTaskStatus !== 'DANG_LAM') {
            setMessage('Phiếu đã hoàn tất, không thể thay đổi.', 'warn');
            return;
          }

          const nextValue = !Boolean(row.da_baymau);
          suppressTaskChange = true;
          this.setDataAtRowProp(coords.row, 'da_baymau', nextValue, 'ui-checkbox');
          suppressTaskChange = false;
          this.render();
          updateTaskItem(coords.row, nextValue);
          return;
        }

        // Chạm vào cột Mã SP trong phiếu bày mẫu -> mở StockQuickPopup.
        // Không liên quan tới thao tác checkbox và không làm thay đổi thứ tự dòng.
        if (coords.col === 1) {
          const masp = normalizeMasp(row.masp);
          if (masp && typeof window.stockQuickPopup === 'function') {
            window.stockQuickPopup(masp);
          } else if (masp) {
            setMessage('StockQuickPopup chưa sẵn sàng. Hãy tải lại trang.', 'warn');
          }
          return;
        }

        // Chạm các cột thông tin khác của dòng đã hoàn thành -> xem người và thời gian bày.
        if (row.da_baymau && coords.col > 1) {
          setMessage(`Đã bày bởi ${row.baymau_tennv || row.baymau_manv || 'nhân viên'}${row.baymau_at ? ' lúc ' + row.baymau_at : ''}.`, 'ok');
        }
        return;
      }
      // Trong kết quả tìm kiếm, ưu tiên sửa ô mã thay vì mở popup tồn.
      if (tableMode === 'scan' && scanSearchQuery) return;
      const maCol = tableMode === 'scan' && checkSizeMode ? 1 : 0;
      if (coords.col !== maCol) return;
      const masp = normalizeMasp(this.getDataAtCell(coords.row, maCol));
      if (masp && typeof window.stockQuickPopup === 'function') window.stockQuickPopup(masp);
    }
  });
}

function showScanTable(rows = []) {
  clearScanSearch(false);
  resetDisplayCompareView();
  tableMode = 'scan';
  const data = rows.length ? rows : [{ id: null, masp: '', size: '', vitri_baymau: '' }];
  hot.updateSettings({
    columns: [
      ...(checkSizeMode ? [{ data: 'size', type: 'text', width: 56, validator: (v, cb) => cb(validCheckSize(v) || normalizeText(v) === ''), allowInvalid: false }] : []),
      { data: 'masp', type: 'text', width: 170 },
      { data: 'vitri_baymau', type: 'text', width: 150 },
      ...(checkSizeMode ? [{ data: 'thoi_gian_kiem', type: 'text', width: 150, readOnly: true }] : [])
    ],
    colHeaders: checkSizeMode ? ['Size', 'Mã sản phẩm', 'Vị trí bày mẫu', 'Thời gian'] : ['Mã sản phẩm', 'Vị trí bày mẫu'],
    cells: buildCellsRenderer,
    columnSorting: true,
    filters: true,
    dropdownMenu: true,
    minSpareRows: mergedSession ? 0 : 1,
    readOnly: mergedSession
  });
  hot.loadData(data);
  selectedRows.clear();
  hot.render();
  syncSizeControls();
}

function showStockLocationTable(rows) {
  clearScanSearch(true);
  resetDisplayCompareView();
  tableMode = 'stock-location';
  clearPendingScan();
  hot.updateSettings({
    columns: [
      { data: 'masp', type: 'text', width: 150, readOnly: true },
      { data: 'vitri_baymau', type: 'text', width: 135, readOnly: true },
      { data: 'vitri_kho', type: 'text', width: 125, readOnly: true }
    ],
    colHeaders: ['Mã SP', 'Vị trí bày', 'Vị trí kho'],
    cells: buildCellsRenderer,
    readOnly: true
  });
  hot.loadData(rows);
  hot.render();
}

function normalizeDisplayPosition(value) {
  return String(value || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');
}

function isDisplayPositionMatched(checkedPosition, catalogPosition) {
  const checked = normalizeDisplayPosition(checkedPosition);
  if (!checked) return !normalizeDisplayPosition(catalogPosition);

  const allowed = String(catalogPosition || '')
    .split(/[,;\n]+/)
    .map(normalizeDisplayPosition)
    .filter(Boolean);

  return allowed.includes(checked);
}

function setDisplayCompareFilterVisible(visible) {
  const panel = $('display-compare-filter');
  if (!panel) return;
  panel.classList.toggle('show', !!visible);
}

function resetDisplayCompareView() {
  setDisplayCompareFilterVisible(false);
  currentDisplayCompareFilter = 'all';
  if (!hot) return;
  const hiddenRows = hot.getPlugin('hiddenRows');
  if (!hiddenRows) return;
  const rowCount = typeof hot.countSourceRows === 'function' ? hot.countSourceRows() : 0;
  if (rowCount > 0) hiddenRows.showRows(Array.from({ length: rowCount }, (_, index) => index));
}

function updateDisplayCompareFilterCounts(rows) {
  const allRows = Array.isArray(rows) ? rows : [];
  const counts = {
    all: allRows.length,
    correct: allRows.filter((r) => r.baymau_status === 'correct').length,
    wrong: allRows.filter((r) => r.baymau_status === 'wrong').length,
    missing: allRows.filter((r) => r.baymau_status === 'missing').length
  };
  const labels = {
    all: `Tất cả (${counts.all})`,
    correct: `✓ Đúng (${counts.correct})`,
    wrong: `⚠ Sai vị trí (${counts.wrong})`,
    missing: `? Chưa khai báo chuẩn (${counts.missing})`
  };
  Object.entries(labels).forEach(([key, label]) => {
    const el = $(`btn-filter-display-${key}`);
    if (el) el.textContent = label;
  });
  return counts;
}

function applyDisplayCompareFilter(filter = 'all', { updateMessage = true } = {}) {
  if (tableMode !== 'display-location' || !hot) return;
  const valid = ['all', 'correct', 'wrong', 'missing'];
  currentDisplayCompareFilter = valid.includes(filter) ? filter : 'all';

  document.querySelectorAll('.display-filter-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.filter === currentDisplayCompareFilter);
  });

  const hiddenRows = hot.getPlugin('hiddenRows');
  const allIndexes = currentDisplayCompareRows.map((_, index) => index);
  if (hiddenRows) {
    hiddenRows.showRows(allIndexes);
    if (currentDisplayCompareFilter !== 'all') {
      const rowsToHide = currentDisplayCompareRows
        .map((row, index) => row.baymau_status === currentDisplayCompareFilter ? null : index)
        .filter((index) => index !== null);
      hiddenRows.hideRows(rowsToHide);
    }
  }
  hot.render();

  if (updateMessage) {
    const visibleCount = currentDisplayCompareFilter === 'all'
      ? currentDisplayCompareRows.length
      : currentDisplayCompareRows.filter((r) => r.baymau_status === currentDisplayCompareFilter).length;
    const names = {
      all: 'tất cả sản phẩm',
      correct: 'sản phẩm đúng vị trí bày mẫu',
      wrong: 'sản phẩm sai vị trí bày mẫu',
      missing: 'sản phẩm chưa khai báo vị trí bày mẫu chuẩn'
    };
    setMessage(`Đang hiển thị ${visibleCount} ${names[currentDisplayCompareFilter]}. Bộ lọc chỉ ẩn/hiện dòng, không làm mất dữ liệu phiên.`, currentDisplayCompareFilter === 'wrong' || currentDisplayCompareFilter === 'missing' ? 'warn' : 'ok');
  }
}

function getVisibleDisplayCompareRows() {
  if (tableMode !== 'display-location') return [];
  if (currentDisplayCompareFilter === 'all') return currentDisplayCompareRows.slice();
  return currentDisplayCompareRows.filter((row) => row.baymau_status === currentDisplayCompareFilter);
}

async function writeTextToClipboard(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.left = '-9999px';
  document.body.appendChild(textarea);
  textarea.select();
  const ok = document.execCommand('copy');
  document.body.removeChild(textarea);
  if (!ok) throw new Error('Không thể ghi clipboard');
}

async function copyVisibleDisplayCompareTable() {
  if (tableMode !== 'display-location') {
    setMessage('Chức năng copy này chỉ dùng sau khi tải vị trí bày mẫu chuẩn.', 'warn');
    return;
  }
  const rows = getVisibleDisplayCompareRows();
  if (!rows.length) {
    setMessage('Không có dòng nào đang hiển thị để copy.', 'warn');
    return;
  }
  const lines = [
    ['Mã SP', 'Vị trí đang kiểm', 'Vị trí bày mẫu chuẩn'],
    ...rows.map((row) => [
      String(row.masp || ''),
      String(row.vitri_baymau || ''),
      String(row.vitri_baymau_dm || '')
    ])
  ];
  const text = lines.map((cols) => cols.map((value) => value.replace(/[\t\r\n]+/g, ' ')).join('\t')).join('\n');
  try {
    await writeTextToClipboard(text);
    const names = { all: 'tất cả', correct: 'đúng vị trí', wrong: 'sai vị trí', missing: 'chưa khai báo vị trí chuẩn' };
    setMessage(`Đã copy ${rows.length} dòng ${names[currentDisplayCompareFilter]} (kèm tiêu đề 3 cột). Có thể dán trực tiếp vào Google Sheets.`, 'ok');
  } catch (err) {
    console.error('Copy display compare failed:', err);
    setMessage('Không copy được vào clipboard. Hãy cho phép quyền Clipboard trên trình duyệt rồi thử lại.', 'warn');
  }
}

function replaceCopyDataWithVisibleDisplayRows(data, coords) {
  if (tableMode !== 'display-location' || !hot || !Array.isArray(data) || !Array.isArray(coords)) return;
  const hiddenRows = hot.getPlugin('hiddenRows');
  const replacement = [];
  for (const range of coords) {
    const startRow = Math.min(range.startRow, range.endRow);
    const endRow = Math.max(range.startRow, range.endRow);
    const startCol = Math.min(range.startCol, range.endCol);
    const endCol = Math.max(range.startCol, range.endCol);
    for (let visualRow = startRow; visualRow <= endRow; visualRow += 1) {
      if (visualRow < 0) continue;
      if (hiddenRows && hiddenRows.isHidden(visualRow)) continue;
      const rowValues = [];
      for (let visualCol = startCol; visualCol <= endCol; visualCol += 1) {
        rowValues.push(hot.getDataAtCell(visualRow, visualCol));
      }
      replacement.push(rowValues);
    }
  }
  data.splice(0, data.length, ...replacement);
}

function showDisplayLocationTable(rows) {
  clearScanSearch(true);
  tableMode = 'display-location';
  clearPendingScan();
  currentDisplayCompareRows = Array.isArray(rows) ? rows : [];
  currentDisplayCompareFilter = 'all';
  hot.updateSettings({
    columns: [
      { data: 'masp', type: 'text', width: 150, readOnly: true },
      { data: 'vitri_baymau', type: 'text', width: 140, readOnly: true },
      { data: 'vitri_baymau_dm', type: 'text', width: 150, readOnly: true }
    ],
    colHeaders: ['Mã SP', 'Vị trí đang kiểm', 'Vị trí bày mẫu chuẩn'],
    cells: buildCellsRenderer,
    readOnly: true,
    columnSorting: false,
    hiddenRows: { rows: [], indicators: false }
  });
  hot.loadData(currentDisplayCompareRows);
  updateDisplayCompareFilterCounts(currentDisplayCompareRows);
  setDisplayCompareFilterVisible(true);
  applyDisplayCompareFilter('all', { updateMessage: false });
}

function showMultiLocationTable(rows, context = null) {
  clearScanSearch(true);
  resetDisplayCompareView();
  tableMode = 'multi';
  clearPendingScan();
  currentMultiResultRows = Array.isArray(rows)
    ? rows.filter(x => x && x.masp && x.masp !== 'Không có mã bày nhiều vị trí')
    : [];
  currentMultiResultContext = context;
  hot.updateSettings({
    columns: [
      { data: 'masp', type: 'text', width: 145, readOnly: true },
      { data: 'vitri_hien_co', type: 'text', width: 210, readOnly: true },
      { data: 'vitri_chuan', type: 'text', width: 125, readOnly: true }
    ],
    colHeaders: ['Mã SP', 'Các vị trí hiện có', 'Vị trí chuẩn'],
    cells: buildCellsRenderer,
    readOnly: true,
    columnSorting: false,
    filters: false,
    dropdownMenu: false
  });
  hot.loadData(rows.length ? rows : [{ masp: 'Không có mã bày nhiều vị trí', vitri_hien_co: '', vitri_chuan: '' }]);
  hot.render();
}

function showUnshownTable(rows, context = null) {
  clearScanSearch(true);
  resetDisplayCompareView();
  tableMode = 'unshown';
  clearPendingScan();
  currentResultRows = Array.isArray(rows) ? rows.filter(x => x && x.masp && x.masp !== 'Không có kết quả') : [];
  currentResultContext = context;
  hot.updateSettings({
    columns: [
      { data: 'masp', type: 'text', width: 155, readOnly: true },
      { data: 'ton', type: 'numeric', width: 75, readOnly: true },
      { data: 'vitrikho', type: 'text', width: 130, readOnly: true }
    ],
    colHeaders: ['Mã SP', 'Tồn', 'Vị trí kho'],
    cells: buildCellsRenderer,
    readOnly: true
  });
  hot.loadData(rows.length ? rows : [{ masp: 'Không có kết quả', ton: '', vitrikho: '' }]);
  hot.render();
}

let cachedSizeSuffixes = null;

function normalizeSizeSuffix(value) {
  return String(value || '')
    .trim()
    .toUpperCase()
    .replace(/^SIZE\s*/i, '')
    .replace(/\s+/g, '');
}

async function getSizeSuffixSet() {
  if (cachedSizeSuffixes) return cachedSizeSuffixes;

  const set = new Set([
    '0', '38', '39', '40', '41', '42', '43', '44', '45', '46', '47', '48',
    'XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL', '6XL',
    '2X', '3X', '4X', '5X', '6X'
  ]);

  try {
    const { data, error } = await supabase
      .from('dm_size')
      .select('size')
      .limit(500);

    if (!error) {
      (data || []).forEach((row) => {
        const raw = normalizeSizeSuffix(row?.size);
        if (!raw) return;

        // Danh mục size đôi khi chứa nhãn mở rộng như "40/L/50/175".
        // Lưu cả chuỗi đầy đủ và từng thành phần để nhận mã vạch dạng _40, _L...
        set.add(raw);
        raw.split(/[,;\/|]+/).map(normalizeSizeSuffix).filter(Boolean).forEach((x) => set.add(x));
      });
    }
  } catch (err) {
    console.warn('[KBM] Không tải được dm_size, dùng danh sách size dự phòng:', err);
  }

  cachedSizeSuffixes = set;
  return set;
}

async function findExactCatalogMasp(masp) {
  const code = normalizeMasp(masp);
  if (!code) return null;

  const { data, error } = await supabase
    .from('dmhanghoa')
    .select('masp')
    .eq('masp', code)
    .maybeSingle();

  if (error) throw error;
  return data?.masp ? normalizeMasp(data.masp) : null;
}

/**
 * Chuẩn hóa mã quét có hậu tố size.
 * Ví dụ SC60403-9/DEN_40 -> SC60403-9/DEN.
 * An toàn theo 2 bước:
 * 1) Ưu tiên mã nguyên gốc nếu tồn tại trong dmhanghoa.
 * 2) Chỉ bỏ hậu tố sau dấu _ cuối khi hậu tố là size hợp lệ
 *    và mã phần trước thực sự tồn tại trong dmhanghoa.
 */
async function resolveScannedMasp(rawMasp) {
  const scanned = normalizeMasp(rawMasp);
  if (!scanned) return { ok: false, scanned, masp: '', size: '' };

  const exact = await findExactCatalogMasp(scanned);
  if (exact) return { ok: true, scanned, masp: exact, size: '', stripped: false };

  const underscoreAt = scanned.lastIndexOf('_');
  if (underscoreAt <= 0 || underscoreAt >= scanned.length - 1) {
    return { ok: false, scanned, masp: '', size: '' };
  }

  const baseMasp = normalizeMasp(scanned.slice(0, underscoreAt));
  const suffix = normalizeSizeSuffix(scanned.slice(underscoreAt + 1));
  if (!baseMasp || !suffix) return { ok: false, scanned, masp: '', size: suffix };

  const validSizes = await getSizeSuffixSet();
  if (!validSizes.has(suffix)) {
    return { ok: false, scanned, masp: '', size: suffix };
  }

  const baseExact = await findExactCatalogMasp(baseMasp);
  if (!baseExact) return { ok: false, scanned, masp: '', size: suffix };

  return {
    ok: true,
    scanned,
    masp: baseExact,
    size: suffix,
    stripped: true
  };
}

async function validateMasp(masp) {
  return !!(await findExactCatalogMasp(masp));
}

async function appendCheckedRow(masp, vitri, size = '') {
  if (!scanGridValid()) {
    setMessage('Bảng có dòng chưa đủ mã, vị trí hoặc size hợp lệ. Hãy sửa trước khi quét tiếp.', 'warn');
    return false;
  }
  const rows = scanRowsForSave();
  rows.unshift({ id: null, masp, vitri_baymau: vitri, ...(checkSizeMode ? { size, thoi_gian_kiem: new Date().toISOString() } : {}) });
  modeLocked = true;
  if (checkSizeMode && quickMode) {
    pendingScan = { masp, scannedMasp: masp, vitri, continued: true };
    $('scan-masp').value = masp;
    $('scan-size').value = '';
  } else clearPendingScan(true);
  showScanTable(rows);
  setDirty(true);
  const saved = await autoSaveSession();
  if (saved) {
    try { playSuccessBeep(); } catch (_) {}
    setMessage(`Đã thêm ${masp}${checkSizeMode ? ' · size ' + size : ''} tại ${vitri} và tự động lưu.`, 'ok');
  } else {
    // Dòng đang nằm trong bảng, không quét lại tạo trùng. Lưu ngay để thử lại.
    const detail = $('message').textContent;
    setMessage('Dòng vừa kiểm đã có trong bảng nhưng chưa lưu được. Bấm Lưu ngay để thử lại; không quét lại dòng này.' + (detail ? ' ' + detail : ''), 'err');
    playTripleErrorBeep();
  }
  hot.scrollViewportTo(0, 0);
  return true;
}

async function handleScan() {
  if (sessionMutationBusy || scanBusy || savingSession || autoSaveInFlight || loadingSession) return;
  if (tableMode === 'task' || mergedSession) {
    setMessage('Phiếu công việc hoặc phiên ghép không dùng để quét. Hãy trở lại phiên kiểm nguồn hoặc tạo phiên mới.', 'warn');
    return;
  }
  goiYMa?.dong();
  if (tableMode !== 'scan') showScanTable(scanRowsForSave());
  if (scanSearchQuery || $('kbm-search-input').value) clearScanSearch();
  const vitri = normalizeText($('current-location').value);
  const scannedMasp = normalizeMasp($('scan-masp').value);
  if (!vitri) {
    setMessage('Bạn phải nhập vị trí bày mẫu trước khi quét.', 'warn');
    playTripleErrorBeep();
    $('current-location').focus();
    return;
  }
  if (!scannedMasp) return;
  if (checkSizeMode && !scanGridValid()) {
    setMessage('Hãy sửa dòng chưa đủ mã, vị trí hoặc size trong bảng trước khi kiểm tiếp.', 'warn');
    return;
  }
  clearPendingScan();
  scanBusy = true;
  syncSizeControls();
  let focusSize = false;
  try {
    const resolved = await resolveScannedMasp(scannedMasp);
    if (!resolved.ok) {
      setMessage(`Mã ${scannedMasp} không tồn tại trong danh mục hàng hóa hoặc hậu tố size không hợp lệ.`, 'err');
      playTripleErrorBeep();
      $('scan-masp').value = '';
      return;
    }
    if (normalizeText($('current-location').value) !== vitri) {
      setMessage('Vị trí vừa thay đổi. Hãy xác nhận lại mã sản phẩm.', 'warn');
      return;
    }
    if (checkSizeMode && resolved.stripped && !validCheckSize(resolved.size)) {
      setMessage(`Size trên mã vạch (${resolved.size}) ngoài phạm vi 38–48. Quét mã gốc và nhập size đúng.`, 'warn');
      playTripleErrorBeep();
      $('scan-masp').value = resolved.masp;
      return;
    }
    if (checkSizeMode && !resolved.stripped) {
      pendingScan = { masp: resolved.masp, scannedMasp, vitri };
      setMessage(`Đã nhận ${resolved.masp}. Nhập size 38–48 và nhấn Enter.`, 'ok');
      focusSize = true;
      return;
    }
    await appendCheckedRow(resolved.masp, vitri, checkSizeMode ? resolved.size : '');
  } catch (err) {
    console.error(err);
    playTripleErrorBeep();
    setMessage(`Không kiểm tra được mã sản phẩm: ${err.message || err}`, 'err');
  } finally {
    scanBusy = false;
    syncSizeControls();
    if ((focusSize || quickMode) && pendingScan) {
      focusSizeInput();
      // Dùng đúng tiếng báo chờ nhập size của trang bán lẻ.
      // Chỉ phát khi mã mới đã xác thực và đang chờ size, không phát lại
      // sau mỗi size thành công hoặc với barcode đã chứa size.
      if (focusSize) {
        try { playWaitSizeBeep(); } catch (_) {}
      }
    } else focusScan(quickMode);
  }
}

async function handleSizeEnter() {
  if (sessionMutationBusy || !checkSizeMode || !pendingScan || scanBusy || savingSession || autoSaveInFlight || loadingSession || mergedSession || tableMode !== 'scan') return;
  const size = normalizeText($('scan-size').value);
  if (!validCheckSize(size)) {
    if (quickMode) {
      if (!size) { focusSizeInput(); return; }
      // Máy quét gửi mã mới vào ô size: chuyển sang cùng luồng xác thực mã hiện có.
      clearPendingScan();
      $('scan-masp').value = normalizeMasp(size);
      await handleScan();
      return;
    }
    setMessage('Size phải là số nguyên từ 38 đến 48. Nhập lại và nhấn Enter.', 'warn');
    playTripleErrorBeep();
    $('scan-size').focus();
    $('scan-size').select();
    return;
  }
  const row = pendingScan;
  if (normalizeMasp($('scan-masp').value) !== row.scannedMasp ||
      normalizeText($('current-location').value) !== row.vitri) {
    clearPendingScan();
    setMessage('Mã hoặc vị trí đã thay đổi. Hãy xác nhận lại mã sản phẩm.', 'warn');
    focusScan();
    return;
  }
  scanBusy = true;
  syncSizeControls();
  try {
    await appendCheckedRow(row.masp, row.vitri, size);
  } catch (err) {
    setMessage(`Không ghi nhận được dòng: ${err.message || err}`, 'err');
  } finally {
    scanBusy = false;
    syncSizeControls();
    if (pendingScan) focusSizeInput();
    else focusScan(quickMode);
  }
}

async function saveSession(options = {}) {
  const automatic = !!options.automatic;
  const focusAfter = options.focusAfter !== false;
  if (sessionMutationBusy || tableMode !== 'scan' || mergedSession || savingSession || loadingSession || (!automatic && (scanBusy || autoSaveInFlight))) {
    if (!automatic) setMessage('Hãy trở lại bảng quét phiên nguồn và chờ thao tác đang chạy hoàn tất.', 'warn');
    return false;
  }
  if (!scanGridValid()) {
    setMessage('Chưa lưu: mọi dòng trong phiên kiểm size phải có mã, vị trí và size từ 38–48.', 'warn');
    return false;
  }
  const rows = scanRowsForSave();
  if (!rows.length) {
    if (!automatic) setMessage('Chưa có dữ liệu mã sản phẩm và vị trí bày mẫu để lưu.', 'warn');
    return false;
  }

  savingSession = true;
  modeLocked = true;
  syncSizeControls();
  if (!automatic) $('btn-save').disabled = true;
  setSavingState();
  if (!automatic) setMessage(`Đang lưu ${rows.length} dòng dữ liệu...`);
  try {
    const { data, error } = await supabase.rpc('kbm_save_session', {
      p_phien_id: currentSessionId,
      p_coso: currentCoSo,
      p_manv: currentManv,
      p_tennv: currentTenNv,
      p_khu_vuc: normalizeText($('area-name').value),
      p_rows: rows
    });
    if (error) throw error;
    if (data?.kiem_size !== checkSizeMode) throw new Error('RPC chưa hỗ trợ kiểm size hoặc không khớp chế độ. Hãy cập nhật SQL trước.');
    
    currentSessionId = data?.id || data?.phien_id || currentSessionId;
    currentSessionCode = data?.maphien || currentSessionCode;
    if (checkSizeMode && data?.smart_quick_time_v1 !== true) {
      throw new Error('SQL thời gian kiểm chưa cập nhật; chạy tệp 01 trước khi tiếp tục.');
    }
    currentAreaName = data?.khu_vuc || normalizeText($('area-name').value);
    $('area-name').value = currentAreaName;
    lastSavedRowsJson = JSON.stringify(rows);
    // Nếu người dùng sửa bảng trong khi request đang chạy, đừng đánh dấu nhầm là đã lưu.
    const changed = JSON.stringify(scanRowsForSave()) !== lastSavedRowsJson;
    setDirty(changed);
    if (changed) scheduleAutoSave(0);
    updateHeader();
    if (!automatic) setMessage(`Đã lưu thành công ${rows.length} dòng vào ${currentSessionCode}.`, 'ok');
    return true;
  } catch (err) {
    console.error(err);
    setDirty(true);
    setMessage(`${automatic ? 'Tự động lưu' : 'Lưu dữ liệu'} thất bại: ${err.message || err}`, 'err');
    return false;
  } finally {
    savingSession = false;
    if (!automatic) $('btn-save').disabled = false;
    syncSizeControls();
    if (focusAfter) { if (quickMode && pendingScan) focusSizeInput(); else focusScan(quickMode); }
  }
}

async function listSessions() {
  const { data, error } = await supabase.rpc('kbm_list_sessions', { p_coso: currentCoSo });
  if (error) throw error;
  return data || [];
}

function sessionStatus(message) { $('session-status').textContent = message; }
function syncSessionTools() {
  $('session-admin-tools').hidden = !isAdmin;
  $('session-selected-count').textContent = `Đã chọn ${sessionSelection.size} phiên`;
  $('btn-confirm-merge').disabled = sessionActionBusy || !isAdmin || sessionSelection.size < 2;
  $('btn-confirm-delete-session').disabled = sessionActionBusy || !isAdmin || !sessionSelection.size;
  $('session-clear-selection').disabled = sessionActionBusy || !sessionSelection.size;
  $('session-filter').disabled = sessionActionBusy;
  $('session-modal-close').disabled = sessionActionBusy;
}
function renderSessionList() {
  const list = $('session-list');
  list.replaceChildren();
  const q = normalizeMasp($('session-filter').value);
  const sessions = sessionInventory.filter(s => normalizeMasp([s.maphien,s.khu_vuc,s.tennv_tao,s.manv_tao].join(' ')).includes(q));
  if (!sessions.length) list.textContent = 'Không có phiên phù hợp.';
  for (const s of sessions) {
    const row = document.createElement('div');
    row.className = 'session-row';
    const check = document.createElement(isAdmin ? 'input' : 'span');
    if (isAdmin) {
      check.type = 'checkbox';
      check.className = 'session-action-check';
      check.checked = sessionSelection.has(s.id);
      check.disabled = sessionActionBusy;
      check.setAttribute('aria-label', 'Chọn ' + s.maphien);
      check.addEventListener('change', () => {
        if (check.checked) sessionSelection.add(s.id); else sessionSelection.delete(s.id);
        syncSessionTools();
      });
    } else check.textContent = '›';
    const main = document.createElement('button');
    main.type = 'button';
    main.className = 'session-main';
    main.disabled = sessionActionBusy;
    const title = document.createElement('div');
    title.className = 'session-title';
    title.textContent = s.maphien + (s.is_phien_ghep ? ' · Phiên ghép' : '') + (s.is_standard ? ' · CHUẨN' : '');
    const meta = document.createElement('div');
    meta.className = 'session-meta';
    meta.textContent = [s.ngay_tao,s.tennv_tao || s.manv_tao,Number(s.so_dong || 0)+' dòng',s.khu_vuc].filter(Boolean).join(' · ');
    main.append(title,meta);
    main.addEventListener('click', async () => {
      if (sessionActionBusy || loadingSession) return;
      if (!(await loadSession(s.id))) sessionStatus($('message').textContent || 'Chưa chuyển phiên.');
    });
    row.append(check,main); list.append(row);
  }
  syncSessionTools();
}
function closeModal() {
  if (!sessionActionBusy) $('session-modal').classList.remove('show');
}
async function refreshSessionList() {
  sessionInventory = await listSessions();
  sessionSelection = new Set([...sessionSelection].filter(id => sessionInventory.some(s => s.id === id)));
  renderSessionList();
}
async function showLoadSessions() {
  if (sessionActionBusy || loadingSession) return;
  goiYMa?.dong(); chonSize?.dong();
  sessionSelection.clear(); sessionInventory = [];
  $('session-filter').value = '';
  $('session-modal-title').textContent = 'Quản lý phiên kiểm · ' + currentCoSo.toUpperCase();
  $('session-modal').classList.add('show');
  sessionActionBusy = true; renderSessionList();
  sessionStatus('Đang tải danh sách phiên kiểm...');
  try {
    await refreshSessionList();
    sessionStatus(isAdmin ? 'Bấm tên phiên để tải; tích ô để ghép hoặc xóa.' : 'Bấm tên phiên để tải.');
  } catch (err) {
    sessionStatus('Không tải được danh sách: ' + (err.message || err));
  } finally {
    sessionActionBusy = false; renderSessionList(); $('session-filter').focus();
  }
}

async function loadSession(id) {
  if (sessionActionBusy || scanBusy || savingSession || autoSaveInFlight || loadingSession) return false;
  if ((hasUnfinishedScan() || (isDirty && (currentSessionId || currentRows().length))) && !confirm('Phiên có dữ liệu chưa lưu hoặc đang chờ size. Chuyển phiên?')) return false;
  loadingSession = true;
  syncSizeControls();
  try {
    const { data, error } = await supabase.rpc('kbm_load_session', { p_phien_id: id });
    if (error) throw error;
    const payload = Array.isArray(data) ? data[0] : data;
    if (!payload) throw new Error('Không tìm thấy phiên kiểm');
    if (String(payload.coso).toLowerCase() !== currentCoSo) throw new Error('Phiên không thuộc cơ sở đang đăng nhập');

    if (typeof payload.kiem_size !== 'boolean') throw new Error('Cần cập nhật SQL kiểm size trước khi tải phiên.');
    if (payload.kiem_size && payload.smart_quick_time_v1 !== true) throw new Error('Chạy SQL 01 bổ sung thời gian trước khi tải phiên kiểm size.');
    const rows = (payload.rows || []).map((r) => ({
      id: r.id || null,
      masp: normalizeMasp(r.masp),
      size: normalizeText(r.size),
      vitri_baymau: normalizeText(r.vitri_baymau),
      thoi_gian_kiem: timestamp(r.thoi_gian_kiem)
    }));
    if (rows.some(r => payload.kiem_size ? !validCheckSize(r.size) : r.size !== '')) throw new Error('Phiên kiểm size có dòng size không hợp lệ. Không sửa dữ liệu.');
    if (autoSaveTimer) { clearTimeout(autoSaveTimer); autoSaveTimer = null; }
    unsubscribeTaskRealtime();
    checkSizeMode = payload.kiem_size;
    quickMode = false;
    modeLocked = true;
    mergedSession = !!payload.is_phien_ghep;
    clearPendingScan(true);
    currentSessionId = payload.id;
    currentSessionCode = payload.maphien;
    currentAreaName = normalizeText(payload.khu_vuc);
    currentIsStandard = !!payload.is_standard;
    $('area-name').value = currentAreaName;
    showScanTable(rows);
    lastSavedRowsJson = JSON.stringify(scanRowsForSave());
    setDirty(false);
    updateHeader();
    closeModal();
    setMessage(`Đã tải ${currentSessionCode}, gồm ${rows.length} dòng.`, 'ok');
    focusScan();
    return true;
  } catch (err) {
    setMessage(`Không tải được phiên: ${err.message || err}`, 'err');
    return false;
  } finally {
    loadingSession = false;
    syncSizeControls();
    if (!mergedSession) focusScan();
  }
}

function requireSaved() {
  if (scanBusy || savingSession || autoSaveInFlight || loadingSession || hasUnfinishedScan()) {
    setMessage('Hãy hoàn tất thao tác kiểm đang chờ trước.', 'warn');
    return false;
  }
  if (!currentSessionId) {
    setMessage('Bạn phải lưu dữ liệu phiên kiểm trước khi thực hiện chức năng này.', 'warn');
    return false;
  }
  if (isDirty) {
    setMessage('Dữ liệu đã thay đổi. Hãy bấm Lưu dữ liệu trước.', 'warn');
    return false;
  }
  return true;
}

async function loadStockLocations() {
  if (!requireSaved()) return;
  const rows = scanRowsForSave();
  const unique = Array.from(new Set(rows.map((r) => r.masp)));
  const field = currentCoSo === 'cs2' ? 'vitrikho2' : 'vitrikho1';
  const map = new Map();
  try {
    for (let i = 0; i < unique.length; i += 400) {
      const chunk = unique.slice(i, i + 400);
      const { data, error } = await supabase.from('dmhanghoa').select(`masp,${field}`).in('masp', chunk);
      if (error) throw error;
      (data || []).forEach((r) => map.set(normalizeMasp(r.masp), normalizeText(r[field])));
    }
    showStockLocationTable(rows.map((r) => ({ ...r, vitri_kho: map.get(r.masp) || '' })));
    setMessage(`Đã tải vị trí kho ${currentCoSo.toUpperCase()} cho ${rows.length} dòng.`, 'ok');
  } catch (err) {
    setMessage(`Không tải được vị trí kho: ${err.message || err}`, 'err');
  }
}

async function loadDisplayLocations() {
  if (!requireSaved()) return;
  const rows = scanRowsForSave();
  const unique = Array.from(new Set(rows.map((r) => r.masp)));
  const field = currentCoSo === 'cs2' ? 'treomaucs2' : 'treomaucs1';
  const map = new Map();

  try {
    for (let i = 0; i < unique.length; i += 400) {
      const chunk = unique.slice(i, i + 400);
      const { data, error } = await supabase
        .from('dmhanghoa')
        .select(`masp,${field}`)
        .in('masp', chunk);
      if (error) throw error;
      (data || []).forEach((r) => {
        map.set(normalizeMasp(r.masp), normalizeText(r[field]));
      });
    }

    const comparedRows = rows.map((r) => {
      const catalogPosition = map.get(r.masp) || '';
      const hasStandardPosition = !!normalizeDisplayPosition(catalogPosition);
      const matched = hasStandardPosition && isDisplayPositionMatched(r.vitri_baymau, catalogPosition);
      const status = !hasStandardPosition ? 'missing' : (matched ? 'correct' : 'wrong');
      return {
        ...r,
        vitri_baymau_dm: catalogPosition,
        baymau_status: status,
        baymau_mismatch: status === 'wrong'
      };
    });

    const correctCount = comparedRows.filter((r) => r.baymau_status === 'correct').length;
    const wrongCount = comparedRows.filter((r) => r.baymau_status === 'wrong').length;
    const missingCount = comparedRows.filter((r) => r.baymau_status === 'missing').length;
    showDisplayLocationTable(comparedRows);
    setMessage(`Đã đối chiếu ${rows.length} dòng: ${correctCount} đúng, ${wrongCount} sai vị trí, ${missingCount} chưa khai báo chuẩn.`, wrongCount > 0 || missingCount > 0 ? 'warn' : 'ok');
  } catch (err) {
    setMessage(`Không tải được vị trí bày mẫu: ${err.message || err}`, 'err');
  }
}

async function showMultiLocations() {
  if (!requireSaved()) return;
  const grouped = new Map();
  scanRowsForSave().forEach((r) => {
    if (!grouped.has(r.masp)) grouped.set(r.masp, new Set());
    grouped.get(r.masp).add(r.vitri_baymau);
  });
  let results = Array.from(grouped.entries())
    .map(([masp, set]) => ({
      masp,
      positions: Array.from(set),
      vitri_hien_co: Array.from(set).join(', '),
      vitri_chuan: '',
      count: set.size
    }))
    .filter((r) => r.count > 1)
    .sort((a, b) => b.count - a.count || a.masp.localeCompare(b.masp, 'vi'));

  try {
    if (results.length) {
      const field = currentCoSo === 'cs2' ? 'treomaucs2' : 'treomaucs1';
      const map = new Map();
      const masps = results.map(x => x.masp);
      for (let i = 0; i < masps.length; i += 400) {
        const { data, error } = await supabase.from('dmhanghoa').select(`masp,${field}`).in('masp', masps.slice(i, i + 400));
        if (error) throw error;
        (data || []).forEach(r => map.set(normalizeMasp(r.masp), normalizeText(r[field])));
      }
      results = results.map(r => {
        const catalogRaw = map.get(r.masp) || '';
        const catalogPositions = catalogRaw.split(',').map(normalizeText).filter(Boolean);
        const auto = catalogPositions.length === 1 && r.positions.some(p => p.toLowerCase() === catalogPositions[0].toLowerCase())
          ? r.positions.find(p => p.toLowerCase() === catalogPositions[0].toLowerCase())
          : '';
        return { ...r, vitri_chuan: auto || '' };
      });
    }
  } catch (err) {
    console.warn('Không lấy được vị trí mẫu hiện tại để gợi ý:', err);
  }

  showMultiLocationTable(results, { source: 'NHIEU_VI_TRI', phien_id: currentSessionId });
  setMessage(`Có ${results.length} mã đang bày tại nhiều vị trí. Có thể lưu thành phiếu để nhân viên chọn vị trí chuẩn và xử lý.`, results.length ? 'warn' : 'ok');
}

let categoryLoadError = '';

async function loadFilterOptions() {
  try {
    const [{ data: cats, error: catError }, { data: groups, error: groupError }] = await Promise.all([
      supabase.from('dmchungloai').select('machungloai,tenchungloai').order('machungloai'),
      supabase.from('dmnhomhang').select('manhom,tennhom,diadiem').order('manhom')
    ]);
    categoryLoadError = catError ? 'Không tải được danh sách chủng loại: ' + (catError.message || catError) : !(cats || []).length ? 'Danh sách chủng loại đang trống.' : '';
    if (catError) console.warn(categoryLoadError);
    if (groupError) console.warn('Không tải được nhóm hàng:', groupError);
    $('category-select').innerHTML = '<option value="">-- Chọn chủng loại --</option>' +
      (cats || []).map((x) => `<option value="${x.machungloai}">${x.machungloai}${x.tenchungloai ? ' - ' + x.tenchungloai : ''}</option>`).join('');
    const options = $('group-options');
    options.replaceChildren();
    const seen = new Set();
    (groups || []).filter((x) => !x.diadiem || x.diadiem === 'ALL' || String(x.diadiem).toLowerCase() === currentCoSo)
      .forEach((x) => {
        const code = normalizeMasp(x.manhom);
        if (!code || seen.has(code)) return;
        seen.add(code);
        const label = document.createElement('label');
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.value = code;
        label.append(checkbox, document.createTextNode(`${x.manhom}${x.tennhom ? ' - ' + x.tennhom : ''}`));
        options.append(label);
      });
    syncGroupSelection();
  } catch (err) {
    categoryLoadError = 'Không tải được danh sách chủng loại: ' + (err.message || err);
    console.warn('Không tải được nhóm/chủng loại:', err);
  }
}

function normalizeGroupList(raw) {
  const seen = new Set();
  return String(raw || '')
    .split(',')
    .map((x) => normalizeMasp(x))
    .filter((x) => {
      if (!x || seen.has(x)) return false;
      seen.add(x);
      return true;
    })
    .join(', ');
}

function syncGroupSelection() {
  const groups = normalizeGroupList($('group-select').value).split(', ').filter(Boolean);
  const selected = new Set(groups);
  $('group-options').querySelectorAll('input[type="checkbox"]').forEach(cb => { cb.checked = selected.has(cb.value); });
  $('group-picker').textContent = (groups.length ? `Đã chọn ${groups.length} nhóm hàng` : 'Chọn nhóm hàng') + ($('group-options').hidden ? ' ▼' : ' ▲');
}

function setGroupPickerOpen(open) {
  $('group-options').hidden = !open;
  $('group-picker').setAttribute('aria-expanded', String(open));
  syncGroupSelection();
}

function closeCheckPanel() {
  setGroupPickerOpen(false);
  $('check-panel').classList.remove('show');
  $('btn-toggle-check').focus();
}

function showCheckError(message) {
  $('check-error').textContent = message;
  $('check-error').hidden = !message;
}

function chunkArray(items, size = 40) {
  const result = [];
  for (let i = 0; i < items.length; i += size) result.push(items.slice(i, i + size));
  return result;
}

async function fetchStockAfterCheckInChunks(masps, coso, progressLabel = 'Đang tính tồn') {
  const uniqueMasps = Array.from(new Set((masps || []).map(normalizeMasp).filter(Boolean)));
  const chunks = chunkArray(uniqueMasps, 40);
  const stockMap = new Map();

  for (let i = 0; i < chunks.length; i++) {
    setMessage(`${progressLabel}: lô ${i + 1}/${chunks.length} (${Math.min((i + 1) * 40, uniqueMasps.length)}/${uniqueMasps.length} mã)...`);
    const { data, error } = await supabase.rpc('kbm_stock_after_check', {
      p_masps: chunks[i],
      p_coso: coso
    });
    if (error) throw error;
    (data || []).forEach((row) => {
      stockMap.set(normalizeMasp(row.masp), Number(row.ton_sau_kiem || 0));
    });
  }
  return stockMap;
}

function mergeCandidatesWithStock(candidates, stockMap) {
  return (candidates || [])
    .map((x) => ({
      masp: normalizeMasp(x.masp),
      ton: Number(stockMap.get(normalizeMasp(x.masp)) || 0),
      vitrikho: x.vitrikho || ''
    }))
    .filter((x) => x.ton !== 0)
    .sort((a, b) => {
      const ga = a.ton > 0 ? 0 : 1;
      const gb = b.ton > 0 ? 0 : 1;
      if (ga !== gb) return ga - gb;
      if (a.ton !== b.ton) return b.ton - a.ton;
      return a.masp.localeCompare(b.masp, 'vi');
    });
}

async function runUnshown() {
  showCheckError('');
  if (!requireSaved()) { showCheckError($('message').textContent); return; }
  const from = $('date-from').value;
  const to = $('date-to').value;
  const nhom = normalizeGroupList($('group-select').value);
  $('group-select').value = nhom;
  const chungloai = $('category-select').value;
  const invalid = !from ? ['date-from', 'Bạn chưa chọn từ ngày.']
    : !to ? ['date-to', 'Bạn chưa chọn đến ngày.']
    : from > to ? ['date-to', 'Đến ngày phải lớn hơn hoặc bằng từ ngày.']
    : !chungloai ? ['category-select', categoryLoadError || 'Bạn đã chọn đủ ngày. Vui lòng chọn chủng loại.']
    : null;
  if (invalid) {
    setGroupPickerOpen(false);
    showCheckError(invalid[1]);
    setMessage(invalid[1], 'warn');
    $(invalid[0]).focus();
    return;
  }

  syncGroupSelection();
  closeCheckPanel();
  $('btn-run-unshown').disabled = true;
  setMessage('Đang lấy danh sách hàng đã bán/nhập nhưng chưa thấy bày mẫu...');
  try {
    const { data: candidates, error } = await supabase.rpc('kbm_hang_chua_bay_candidates', {
      p_phien_id: currentSessionId,
      p_tu_ngay: from,
      p_den_ngay: to,
      p_nhomhang: nhom,
      p_chungloai: chungloai
    });
    if (error) throw error;

    const rows = candidates || [];
    if (!rows.length) {
      showUnshownTable([]);
      setMessage('Không có mã nào cần đối chiếu.', 'ok');
      return;
    }

    const stockMap = await fetchStockAfterCheckInChunks(
      rows.map((x) => x.masp),
      rows[0]?.coso || currentCoSo,
      'Đang tính tồn sau kiểm'
    );
    const result = mergeCandidatesWithStock(rows, stockMap);
    showUnshownTable(result, { source: 'HANG_CHUA_BAY', from, to, chungloai, nhomhang: nhom, phien_id: currentSessionId });
    setMessage(`Tìm thấy ${result.length} mã cần xem xét bày mẫu. Đã xử lý ${rows.length} mã theo từng lô; tồn bằng 0 đã bỏ qua.`, 'ok');
  } catch (err) {
    setMessage(`Kiểm tra hàng chưa bày mẫu thất bại: ${err.message || err}`, 'err');
  } finally {
    $('btn-run-unshown').disabled = false;
  }
}

async function deleteSelectedRows() {
  if (scanBusy || savingSession || autoSaveInFlight || mergedSession || tableMode !== 'scan') {
    setMessage('Hãy trở lại bảng quét phiên nguồn trước khi xóa dòng.', 'warn');
    return;
  }
  if (scanSearchTimer || normalizeMasp($('kbm-search-input').value) !== scanSearchQuery) {
    applyScanSearch();
    setMessage('Từ khóa vừa thay đổi. Hãy chọn lại dòng cần xóa.', 'warn');
    return;
  }
  if (!selectedRows.size) {
    setMessage('Bạn chưa chọn dòng cần xóa.', 'warn');
    return;
  }
  const query = scanSearchQuery;
  const source = hot.getSourceData();
  const physical = new Set();
  for (const visual of selectedRows) {
    const idx = hot.toPhysicalRow(visual);
    if (!Number.isInteger(idx) || idx < 0 || idx >= source.length) continue;
    const r = source[idx];
    if (!r || !(normalizeMasp(r.masp) || normalizeText(r.vitri_baymau) || normalizeText(r.size))) continue;
    if (query && !scanSearchMatches(r, query)) continue;
    physical.add(idx);
  }
  if (!physical.size) {
    setMessage('Không có dòng dữ liệu phù hợp được chọn.', 'warn');
    return;
  }
  const rows = source.filter((r, idx) => r && !physical.has(idx) &&
    (normalizeMasp(r.masp) || normalizeText(r.vitri_baymau) || normalizeText(r.size)))
    .map(r => ({ masp: normalizeMasp(r.masp), vitri_baymau: normalizeText(r.vitri_baymau), ...(checkSizeMode ? { size: normalizeText(r.size), thoi_gian_kiem: timestamp(r.thoi_gian_kiem) } : {}) }));
  if (query) {
    // RPC lưu phiên hiện không nhận mảng rỗng. Không tạo cảm giác đã xóa trên server.
    if (!rows.length) {
      setMessage('Không thể xóa hết dữ liệu phiên bằng bộ lọc. Quản lý có thể dùng chức năng Xóa phiên.', 'warn');
      return;
    }
    if (!confirm(`Xóa ${physical.size} dòng được chọn trong kết quả tìm mã "${query}"? Các dòng khác được giữ nguyên.`)) return;
  }
  showScanTable(rows);
  selectedRows = new Set();
  if (query) {
    $('kbm-search-input').value = query;
    applyScanSearch();
  }
  setDirty(true);

  if (rows.length) {
    const saved = await autoSaveSession();
    if (saved) setMessage('Đã xóa các dòng được chọn và tự động lưu.', 'ok');
  } else {
    // RPC hiện tại yêu cầu có dữ liệu nên không gửi mảng rỗng.
    // Nếu muốn bỏ toàn bộ phiên, dùng chức năng Xóa phiên.
    setMessage('Đã xóa hết dòng trên màn hình. Phiên cũ trên server chưa bị xóa; hãy xóa phiên nếu không còn dùng.', 'warn');
  }
}

function newSession() {
  if (sessionMutationBusy || scanBusy || savingSession || autoSaveInFlight || loadingSession) return;
  if ((hasUnfinishedScan() || (isDirty && currentRows().length)) && !confirm('Dữ liệu hiện tại chưa lưu hoặc đang chờ size. Bạn có chắc muốn tạo phiên mới?')) return;
  if (autoSaveTimer) { clearTimeout(autoSaveTimer); autoSaveTimer = null; }
  autoSavePending = false;
  currentSessionId = null;
  currentSessionCode = '';
  currentAreaName = '';
  currentIsStandard = false;
  checkSizeMode = false;
  quickMode = false;
  modeLocked = false;
  mergedSession = false;
  unsubscribeTaskRealtime();
  currentTaskId = null;
  $('btn-task-complete').style.display = 'none';
  clearPendingScan(true);
  $('area-name').value = '';
  lastSavedRowsJson = '[]';
  showScanTable([]);
  setDirty(true);
  updateHeader();
  setMessage('Đã tạo phiên mới trên màn hình. Quét mã hợp lệ đầu tiên sẽ tự tạo và lưu phiên.', 'ok');
  focusScan();
}

async function runSessionAction(kind) {
  if (!isAdmin || sessionActionBusy || loadingSession) return;
  if (scanBusy || savingSession || autoSaveInFlight || hasUnfinishedScan() ||
      (isDirty && (currentSessionId || currentRows().length))) {
    sessionStatus('Hãy hoàn tất và lưu dữ liệu đang kiểm trước khi ghép hoặc xóa phiên.');
    return;
  }
  const ids = [...sessionSelection];
  const merge = kind === 'merge';
  if (ids.length < (merge ? 2 : 1)) return;
  sessionActionBusy = true; sessionMutationBusy = true; renderSessionList();
  let completed = false;
  try {
    const fresh = await listSessions();
    const selected = fresh.filter(s => ids.includes(s.id));
    if (selected.length !== ids.length) throw new Error('Danh sách phiên đã thay đổi. Vui lòng chọn lại.');
    const names = selected.map(s => s.maphien).join(', ');
    const total = selected.reduce((sum,s) => sum+Number(s.so_dong||0),0);
    const prompt = merge ? `Ghép ${ids.length} phiên:\n${names}\n\nTiếp tục?` :
      `Xóa ${ids.length} phiên (khoảng ${total} dòng hiển thị):\n${names}\n\nKhông thể hoàn tác. Tiếp tục?`;
    if (!confirm(prompt)) return;
    const {data,error} = merge
      ? await supabase.rpc('kbm_merge_sessions',{p_phien_ids:ids,p_coso:currentCoSo,p_manv:currentManv,p_tennv:currentTenNv})
      : await supabase.rpc('kbm_admin_delete_sessions',{p_phien_ids:ids,p_coso:currentCoSo});
    if (error) throw error;
    completed = true;
    if (!merge && ids.includes(currentSessionId)) {
      sessionMutationBusy = false; newSession(); sessionMutationBusy = true;
    }
    sessionSelection.clear();
    sessionStatus(merge ? 'Đã ghép phiên ' + (data?.maphien || '') + '. Đang cập nhật danh sách...' :
      'Đã xóa ' + (data?.deleted_count ?? ids.length) + ' phiên. Đang cập nhật danh sách...');
    await refreshSessionList();
    sessionStatus(merge ? 'Đã ghép phiên ' + (data?.maphien || '') + '. Bấm tên phiên mới để tải.' :
      'Đã xóa ' + (data?.deleted_count ?? ids.length) + ' phiên.');
  } catch (err) {
    sessionStatus((completed ? 'Thao tác đã thành công, nhưng chưa tải lại được danh sách. Hãy đóng và mở lại. ' : 'Chưa xác nhận thành công. Hãy kiểm tra danh sách trước khi thực hiện lại. ') + (err.message || err));
    if (completed) {sessionInventory = []; sessionSelection.clear();}
  } finally { sessionMutationBusy = false; sessionActionBusy = false; renderSessionList(); $('session-filter').focus(); }
}
function confirmMerge() { return runSessionAction('merge'); }
function confirmDeleteSessions() { return runSessionAction('delete'); }

async function setCurrentAsStandard() {
  if (!isAdmin || !requireSaved()) return;
  const area = normalizeText($('area-name').value);
  if (!area) {
    setMessage('Hãy nhập tên khu vực kiểm trước khi đặt làm phiên chuẩn.', 'warn');
    $('area-name').focus();
    return;
  }
  const name = prompt('Tên phiên chuẩn:', currentSessionCode + ' - ' + area);
  if (name === null) return;
  try {
    const { data, error } = await supabase.rpc('kbm_admin_set_standard', {
      p_phien_id: currentSessionId,
      p_standard_name: normalizeText(name) || currentSessionCode,
      p_khu_vuc: area
    });
    if (error) throw error;
    currentIsStandard = true;
    currentAreaName = area;
    updateHeader();
    setMessage(`Đã đặt ${currentSessionCode} làm phiên chuẩn cho khu vực ${area}.`, 'ok');
  } catch (err) {
    setMessage(`Không đặt được phiên chuẩn: ${err.message || err}`, 'err');
  }
}

async function showCompareModal() {
  if (!requireSaved()) return;
  try {
    const sessions = await listSessions();
    const optionHtml = (s) => `<option value="${s.id}">${s.maphien}${s.is_standard ? ' · CHUẨN' : ''}${s.khu_vuc ? ' · ' + s.khu_vuc : ''}</option>`;
    const standards = sessions.filter(s => s.is_standard);
    $('compare-standard').innerHTML = (standards.length ? standards : sessions).map(optionHtml).join('');
    $('compare-current').innerHTML = sessions.map(optionHtml).join('');
    if (currentSessionId) $('compare-current').value = currentSessionId;
    $('compare-modal').classList.add('show');
  } catch (err) {
    setMessage(`Không tải được danh sách phiên để so sánh: ${err.message || err}`, 'err');
  }
}

function closeCompareModal() { $('compare-modal').classList.remove('show'); }

async function runCompareSessions() {
  const standardId = $('compare-standard').value;
  const currentId = $('compare-current').value;
  if (!standardId || !currentId) {
    setMessage('Hãy chọn đủ phiên chuẩn và phiên hiện tại.', 'warn');
    return;
  }
  if (standardId === currentId) {
    setMessage('Phiên chuẩn và phiên hiện tại phải khác nhau.', 'warn');
    return;
  }
  $('btn-run-compare').disabled = true;
  setMessage('Đang lấy danh sách chênh lệch giữa hai phiên...');
  try {
    const { data, error } = await supabase.rpc('kbm_compare_sessions_candidates', {
      p_phien_chuan_id: standardId,
      p_phien_hientai_id: currentId
    });
    if (error) throw error;

    const candidates = data?.missing_candidates || [];
    const multi = data?.multi_locations || [];
    let missing = [];
    if (candidates.length) {
      const stockMap = await fetchStockAfterCheckInChunks(
        candidates.map((x) => x.masp),
        data?.coso || currentCoSo,
        'Đang tính tồn các mã thiếu'
      );
      missing = mergeCandidatesWithStock(candidates, stockMap);
    }

    closeCompareModal();
    showUnshownTable(missing, { source: 'SO_SANH_PHIEN', phien_id: currentId, phien_chuan_id: standardId });
    if (multi.length) {
      const text = multi.slice(0, 20).map(x => `${x.masp}: ${(x.positions || []).join(', ')}`).join(' | ');
      setMessage(`Thiếu ${missing.length} mã so với phiên chuẩn. Phiên hiện tại có ${multi.length} mã bày nhiều vị trí. ${text}`, 'warn');
    } else {
      setMessage(`Thiếu ${missing.length} mã so với phiên chuẩn. Phiên hiện tại không có mã bày nhiều vị trí.`, missing.length ? 'warn' : 'ok');
    }
  } catch (err) {
    setMessage(`So sánh phiên thất bại: ${err.message || err}`, 'err');
  } finally {
    $('btn-run-compare').disabled = false;
  }
}


function unsubscribeTaskRealtime() {
  if (taskRealtimeChannel) {
    try { supabase.removeChannel(taskRealtimeChannel); } catch (_) {}
    taskRealtimeChannel = null;
  }
}

function taskProgressText() {
  const total = currentTaskRows.length;
  const done = currentTaskRows.filter(r => r.da_baymau).length;
  return `${done}/${total}`;
}

function taskPositionOptions(rowData) {
  return String(rowData?.vitri_hien_co || '')
    .split(',')
    .map(normalizeText)
    .filter(Boolean);
}

function showTaskTable(task, rows) {
  clearScanSearch(true);
  tableMode = 'task';
  clearPendingScan();
  currentTaskId = task.id;
  currentTaskCode = task.macongviec || '';
  currentTaskStatus = task.trangthai || 'DANG_LAM';
  currentTaskType = String(task.nguon || '').toUpperCase();
  currentTaskRows = Array.isArray(rows) ? rows.slice().sort((a,b) => Number(a.thu_tu)-Number(b.thu_tu)) : [];

  const isMulti = currentTaskType === 'NHIEU_VI_TRI';
  const isSessionTask = currentTaskType === 'PHIEN_KIEM';
  const columns = isMulti ? [
    { data: 'da_baymau', type: 'checkbox', checkedTemplate: true, uncheckedTemplate: false, width: 52, readOnly: currentTaskStatus !== 'DANG_LAM' },
    { data: 'masp', type: 'text', width: 135, readOnly: true },
    { data: 'vitri_hien_co', type: 'text', width: 190, readOnly: true },
    { data: 'vitri_chuan', type: 'dropdown', width: 120, readOnly: currentTaskStatus !== 'DANG_LAM' }
  ] : isSessionTask ? [
    { data: 'da_baymau', type: 'checkbox', checkedTemplate: true, uncheckedTemplate: false, width: 52, readOnly: currentTaskStatus !== 'DANG_LAM' },
    { data: 'masp', type: 'text', width: 180, readOnly: true },
    { data: 'vitrikho', type: 'text', width: 170, readOnly: true }
  ] : [
    { data: 'da_baymau', type: 'checkbox', checkedTemplate: true, uncheckedTemplate: false, width: 48, readOnly: currentTaskStatus !== 'DANG_LAM' },
    { data: 'masp', type: 'text', width: 145, readOnly: true },
    { data: 'ton', type: 'numeric', width: 58, readOnly: true },
    { data: 'vitrikho', type: 'text', width: 105, readOnly: true }
  ];

  hot.updateSettings({
    columns,
    colHeaders: isMulti
      ? ['Đã xử lý', 'Mã SP', 'Vị trí hiện có', 'Vị trí chuẩn']
      : isSessionTask
        ? ['Đã bày', 'Mã SP', 'Vị trí trong phiên kiểm']
        : ['Đã bày', 'Mã SP', 'Tồn', 'Vị trí kho'],
    cells(row, col) {
      const props = buildCellsRenderer(row, col);
      if (isMulti && col === 3) {
        props.type = 'dropdown';
        props.source = taskPositionOptions(currentTaskRows[row]);
        props.strict = true;
        props.allowInvalid = false;
        props.readOnly = currentTaskStatus !== 'DANG_LAM';
      }
      return props;
    },
    readOnly: false,
    columnSorting: false,
    filters: false,
    dropdownMenu: false
  });
  suppressTaskChange = true;
  hot.loadData(currentTaskRows);
  suppressTaskChange = false;
  hot.render();
  $('btn-task-complete').style.display = isAdmin ? '' : 'none';
  $('btn-task-complete').textContent = currentTaskStatus === 'HOAN_TAT' ? 'Mở lại phiếu' : 'Hoàn tất phiếu';
  const label = isMulti ? 'xử lý nhiều vị trí' : isSessionTask ? 'bày mẫu từ toàn phiên kiểm' : 'bày mẫu';
  setMessage(`Phiếu ${task.ten_congviec || task.macongviec} (${label}): ${taskProgressText()}. Thứ tự dòng được giữ nguyên trên mọi máy.`, currentTaskStatus === 'HOAN_TAT' ? 'ok' : '');
  subscribeTaskRealtime();
}

async function assignCurrentSessionAsTask() {
  if (!isAdmin) return;

  if (!currentSessionId) {
    setMessage('Hãy lưu phiên kiểm trước khi giao bày mẫu.', 'warn');
    return;
  }
  if (isDirty) {
    setMessage('Phiên đang có thay đổi chưa lưu. Hãy lưu xong rồi giao việc.', 'warn');
    return;
  }

  let rows = [];
  try {
    const { data, error } = await supabase.rpc('kbm_load_session', {
      p_phien_id: currentSessionId
    });
    if (error) throw error;
    const payload = Array.isArray(data) ? data[0] : data;
    if (!payload) throw new Error('Không tìm thấy phiên kiểm');
    if (String(payload.coso || '').toLowerCase() !== currentCoSo) {
      throw new Error('Phiên không thuộc cơ sở đang đăng nhập');
    }
    const sourceRows = Array.isArray(payload.rows) ? payload.rows : [];
    rows = sourceRows
      .map((x) => ({
        masp: normalizeMasp(x.masp),
        ton: 0,
        vitrikho: normalizeText(x.vitri_baymau),
        vitri_hien_co: '',
        vitri_chuan: ''
      }))
      .filter((x) => x.masp);
  } catch (err) {
    setMessage(`Không đọc được toàn bộ phiên để giao việc: ${err.message || err}`, 'err');
    return;
  }

  if (!rows.length) {
    setMessage('Phiên này không có sản phẩm để giao bày mẫu.', 'warn');
    return;
  }

  const suggested = `Bày mẫu toàn phiên ${currentSessionCode || ''}${currentAreaName ? ' - ' + currentAreaName : ''}`.trim();
  const name = prompt('Tên phiếu giao việc:', suggested);
  if (name === null) return;

  if (!confirm(`Giao toàn bộ ${rows.length} dòng của phiên ${currentSessionCode || ''} thành một phiếu bày mẫu?\n\nKhông so sánh vị trí chuẩn và không loại bỏ dòng nào.`)) return;

  try {
    const { data, error } = await supabase.rpc('kbm_admin_create_task', {
      p_coso: currentCoSo,
      p_ten_congviec: normalizeText(name) || suggested || 'Bày mẫu toàn phiên',
      p_nguon: 'HANG_CHUA_BAY',
      p_phien_nguon_id: currentSessionId,
      p_tu_ngay: null,
      p_den_ngay: null,
      p_chungloai: null,
      p_nhomhang: null,
      p_rows: rows
    });
    if (error) throw error;
    setMessage(`Đã giao toàn bộ phiên thành phiếu ${data.macongviec}, gồm ${data.so_dong} mã. Nhân viên có thể mở trong Danh sách công việc bày mẫu.`, 'ok');
  } catch (err) {
    setMessage(`Không tạo được phiếu bày mẫu toàn phiên: ${err.message || err}`, 'err');
  }
}

async function saveCurrentResultAsTask() {
  if (!isAdmin) return;

  const isMulti = tableMode === 'multi' && currentMultiResultRows.length;
  const isUnshown = tableMode === 'unshown' && currentResultRows.length;
  if (!isMulti && !isUnshown) {
    setMessage('Hãy mở kết quả hàng chưa bày mẫu, so sánh phiên hoặc bày nhiều vị trí trước khi lưu giao việc.', 'warn');
    return;
  }

  const ctx = isMulti ? (currentMultiResultContext || {}) : (currentResultContext || {});
  const suggested = isMulti
    ? `Xử lý nhiều vị trí ${currentSessionCode || ''}`
    : currentResultContext?.source === 'SO_SANH_PHIEN'
      ? `Bày mẫu so sánh ${currentSessionCode || ''}`
      : `Bày mẫu ${$('category-select').value || ''} ${$('group-select').value || ''}`.trim();
  const name = prompt('Tên phiếu giao việc:', suggested);
  if (name === null) return;

  const rows = isMulti
    ? currentMultiResultRows.map(x => ({
        masp: x.masp,
        ton: 0,
        vitrikho: '',
        vitri_hien_co: x.vitri_hien_co || '',
        vitri_chuan: x.vitri_chuan || ''
      }))
    : currentResultRows.map(x => ({
        masp:x.masp,
        ton:Number(x.ton||0),
        vitrikho:x.vitrikho||'',
        vitri_hien_co:'',
        vitri_chuan:''
      }));

  try {
    const { data, error } = await supabase.rpc('kbm_admin_create_task', {
      p_coso: currentCoSo,
      p_ten_congviec: normalizeText(name) || suggested || 'Phiếu công việc bày mẫu',
      p_nguon: isMulti ? 'NHIEU_VI_TRI' : (ctx.source || 'HANG_CHUA_BAY'),
      p_phien_nguon_id: ctx.phien_id || currentSessionId,
      p_tu_ngay: ctx.from || null,
      p_den_ngay: ctx.to || null,
      p_chungloai: ctx.chungloai || null,
      p_nhomhang: ctx.nhomhang || null,
      p_rows: rows
    });
    if (error) throw error;
    setMessage(`Đã tạo phiếu ${data.macongviec} gồm ${data.so_dong} mã.`, 'ok');
  } catch (err) {
    setMessage(`Không lưu được phiếu giao việc: ${err.message || err}`, 'err');
  }
}

async function showTaskList() {
  try {
    const { data, error } = await supabase.rpc('kbm_list_tasks', { p_coso: currentCoSo });
    if (error) throw error;
    const rows = data || [];
    $('task-list').innerHTML = rows.length ? rows.map(t => `
      <div class="session-row task-list-row" data-id="${t.id}">
        <div></div><div class="session-main">
          <div class="session-title">${t.nguon === 'NHIEU_VI_TRI' ? '[Nhiều vị trí] ' : t.nguon === 'PHIEN_KIEM' ? '[Từ phiên kiểm] ' : '[Chưa bày] '}${t.ten_congviec} · ${t.da_bay}/${t.tong_dong}${t.trangthai==='HOAN_TAT' ? ' · HOÀN TẤT' : ''}</div>
          <div class="session-meta">${t.macongviec} · ${t.ngay_tao} · ${t.tennv_tao || ''}</div>
        </div>
      </div>`).join('') : '<div>Chưa có phiếu công việc bày mẫu.</div>';
    $('task-list').querySelectorAll('.task-list-row').forEach(el => el.addEventListener('click', () => loadTask(el.dataset.id)));
    $('task-modal').classList.add('show');
  } catch (err) { setMessage(`Không tải được danh sách công việc: ${err.message || err}`, 'err'); }
}

function closeTaskModal() { $('task-modal').classList.remove('show'); }

async function loadTask(id) {
  if (scanBusy || savingSession || autoSaveInFlight || loadingSession) return;
  if (isDirty && scanRowsForSave().length) {
    setMessage('Hãy lưu phiên kiểm trước khi mở phiếu công việc.', 'warn');
    return;
  }
  try {
    const { data, error } = await supabase.rpc('kbm_load_task', { p_congviec_id:id, p_coso:currentCoSo });
    if (error) throw error;
    closeTaskModal();
    showTaskTable(data, data.rows || []);
  } catch (err) { setMessage(`Không mở được phiếu: ${err.message || err}`, 'err'); }
}

async function updateTaskStandardPosition(rowIndex, newValue, oldValue) {
  if (currentTaskType !== 'NHIEU_VI_TRI') return;
  const row = hot.getSourceDataAtRow(rowIndex);
  if (!row?.id || !currentTaskId) return;
  try {
    const { data, error } = await supabase.rpc('kbm_set_task_item_standard_position', {
      p_chitiet_id: row.id,
      p_congviec_id: currentTaskId,
      p_coso: currentCoSo,
      p_vitri_chuan: normalizeText(newValue)
    });
    if (error) throw error;
    Object.assign(row, data);
    currentTaskRows[rowIndex] = row;
    suppressTaskChange = true;
    hot.setDataAtRowProp(rowIndex, 'vitri_chuan', data.vitri_chuan || '', 'rpc');
    suppressTaskChange = false;
    hot.render();
    setMessage(`${data.masp}: vị trí chuẩn ${data.vitri_chuan || 'chưa chọn'}.`, 'ok');
  } catch (err) {
    suppressTaskChange = true;
    hot.setDataAtRowProp(rowIndex, 'vitri_chuan', oldValue || '', 'rpc');
    suppressTaskChange = false;
    setMessage(`Không lưu được vị trí chuẩn: ${err.message || err}`, 'err');
  }
}

async function updateTaskItem(rowIndex, done) {
  const row = hot.getSourceDataAtRow(rowIndex);
  if (!row?.id || !currentTaskId) return;
  try {
    const { data, error } = await supabase.rpc('kbm_set_task_item_done', {
      p_chitiet_id: row.id,
      p_congviec_id: currentTaskId,
      p_coso: currentCoSo,
      p_da_baymau: done
    });
    if (error) throw error;
    Object.assign(row, data);
    currentTaskRows[rowIndex] = row;
    suppressTaskChange = true;
    hot.setDataAtRowProp(rowIndex, 'da_baymau', data.da_baymau, 'rpc');
    suppressTaskChange = false;
    hot.render();
    const actionText = currentTaskType === 'NHIEU_VI_TRI' ? 'đã xử lý' : 'đã bày';
    setMessage(`${data.masp}: ${data.da_baymau ? actionText + ' bởi ' + (data.baymau_tennv || data.baymau_manv || '') + ' lúc ' + (data.baymau_at || '') : 'đã bỏ đánh dấu'}. Tiến độ ${taskProgressText()}.`, 'ok');
  } catch (err) {
    suppressTaskChange = true;
    hot.setDataAtRowProp(rowIndex, 'da_baymau', !done, 'rpc');
    suppressTaskChange = false;
    setMessage(`Không lưu được đánh dấu: ${err.message || err}`, 'err');
  }
}

function subscribeTaskRealtime() {
  unsubscribeTaskRealtime();
  if (!currentTaskId) return;
  taskRealtimeChannel = supabase.channel(`kbm-task-${currentTaskId}-${Date.now()}`)
    .on('postgres_changes', {
      event:'UPDATE', schema:'public', table:'kiem_baymau_congviec_chitiet',
      filter:`congviec_id=eq.${currentTaskId}`
    }, payload => {
      const n = payload.new || {};
      const idx = currentTaskRows.findIndex(r => r.id === n.id);
      if (idx < 0) return;
      currentTaskRows[idx] = { ...currentTaskRows[idx], ...n,
        ton: currentTaskRows[idx].ton,
        vitrikho: currentTaskRows[idx].vitrikho,
        vitri_hien_co: n.vitri_hien_co ?? currentTaskRows[idx].vitri_hien_co,
        vitri_chuan: n.vitri_chuan ?? currentTaskRows[idx].vitri_chuan,
        baymau_at: n.baymau_at ? new Date(n.baymau_at).toLocaleString('vi-VN') : null
      };
      suppressTaskChange = true;
      hot.setDataAtRowProp(idx, 'da_baymau', !!n.da_baymau, 'realtime');
      if (currentTaskType === 'NHIEU_VI_TRI') {
        hot.setDataAtRowProp(idx, 'vitri_chuan', currentTaskRows[idx].vitri_chuan || '', 'realtime');
      }
      suppressTaskChange = false;
      hot.render();
      setMessage(`Tiến độ phiếu ${currentTaskCode}: ${taskProgressText()}.`, 'ok');
    }).subscribe();
}

async function toggleTaskComplete() {
  if (!isAdmin || !currentTaskId) return;
  const next = currentTaskStatus === 'HOAN_TAT' ? 'DANG_LAM' : 'HOAN_TAT';
  const total = currentTaskRows.length;
  const done = currentTaskRows.filter(r => r.da_baymau).length;
  if (next === 'HOAN_TAT' && done < total && !confirm(`Phiếu còn ${total-done} mã chưa ${currentTaskType === 'NHIEU_VI_TRI' ? 'xử lý' : 'bày'}. Vẫn hoàn tất?`)) return;
  try {
    const { data, error } = await supabase.rpc('kbm_admin_set_task_status', { p_congviec_id:currentTaskId, p_coso:currentCoSo, p_trangthai:next });
    if (error) throw error;
    currentTaskStatus = data.trangthai;
    showTaskTable({ id:currentTaskId, macongviec:currentTaskCode, ten_congviec:currentTaskCode, trangthai:currentTaskStatus }, currentTaskRows);
  } catch (err) { setMessage(`Không đổi được trạng thái phiếu: ${err.message || err}`, 'err'); }
}

async function saveBayMauToCatalog() {
  if (!isAdmin || !requireSaved()) return;
  if (!confirm('Hệ thống chỉ lưu các mã có đúng một vị trí bày mẫu. Các mã nhiều vị trí sẽ không được lưu. Tiếp tục?')) return;
  try {
    const { data, error } = await supabase.rpc('kbm_admin_save_baymau', { p_phien_id: currentSessionId });
    if (error) throw error;
    const conflicts = data?.conflicts || [];
    if (conflicts.length) {
      showMultiLocationTable(conflicts.map((x) => ({ masp: x.masp, vitri_hien_co: (x.positions || []).join(', '), vitri_chuan: '' })), { source: 'NHIEU_VI_TRI', phien_id: currentSessionId });
      setMessage(`Đã lưu ${data.updated_count || 0} mã có một vị trí. Còn ${conflicts.length} mã nhiều vị trí chưa được lưu.`, 'warn');
    } else {
      setMessage(`Đã lưu vị trí bày mẫu vào danh mục cho ${data.updated_count || 0} mã.`, 'ok');
    }
  } catch (err) {
    setMessage(`Không lưu được vị trí bày mẫu: ${err.message || err}`, 'err');
  }
}

function attachEvents() {
  $('kbm-search-input').addEventListener('input', () => {
    updateScanSearchStatus();
    if (!normalizeMasp($('kbm-search-input').value)) clearScanSearch();
    else queueScanSearch();
  });
  $('kbm-search-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); applyScanSearch(); }
    if (e.key === 'Escape') { e.preventDefault(); clearScanSearch(); }
  });
  $('kbm-search-button').addEventListener('click', () => {
    if (normalizeMasp($('kbm-search-input').value)) applyScanSearch();
    else $('kbm-search-input').focus();
  });
  $('kbm-search-clear').addEventListener('click', () => clearScanSearch());
  $('kbm-search-delete').addEventListener('click', deleteSelectedRows);

  $('btn-kiem-ton-hang-loat').addEventListener('click', async () => {
    if (!requireSaved()) return;
    if (!checkSizeMode || tableMode !== 'scan') {
      setMessage('Hãy mở bảng quét của phiên kiểm size đã lưu.', 'warn');
      return;
    }
    try {
      await openKiemTonHangLoat({
        supabase, phienId: currentSessionId, coso: currentCoSo, manv: currentManv,
        kind: localStorage.getItem('auth_kind') || (isAdmin ? 'admin' : 'employee'),
        onSaved: (msg) => setMessage(msg, 'ok')
      });
    } catch (err) { setMessage('Không mở được kiểm tồn: ' + err.message, 'err'); }
  });
  $('check-size').addEventListener('change', changeSizeMode);
  $('check-quick').addEventListener('change', changeQuickMode);
  for (const eventName of ['focus','click']) {
    $('scan-masp').addEventListener(eventName, () => { if (quickMode) $('scan-masp').select(); });
  }
  goiYMa = khoiTaoGoiYMaKiemBayMau({
    supabase, input:$('scan-masp'), popup:$('kbm-masp-options'),
    coTheTim:() => !!currentCoSo && !scanBusy && !savingSession && !autoSaveInFlight && !loadingSession && !mergedSession && tableMode !== 'task'
  });
  chonSize = khoiTaoChonSizeKiemBayMau({
    input:$('scan-size'), popup:$('kbm-size-options'), coTheChon:canPickSize, onPick:handleSizeEnter
  });
  $('scan-masp').addEventListener('input', (e) => {
    e.target.value = e.target.value.toUpperCase();
    if (pendingScan && normalizeMasp(e.target.value) !== pendingScan.scannedMasp) clearPendingScan();
  });
  $('scan-size').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); if (!e.repeat) void handleSizeEnter(); }
  });
  $('current-location').addEventListener('input', () => {
    if (pendingScan && normalizeText($('current-location').value) !== pendingScan.vitri) clearPendingScan();
  });
  $('scan-masp').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) {
      e.preventDefault();
      if (e.repeat) return;
      if (goiYMa?.chonBangEnter()) return;
      goiYMa?.dong();
      void handleScan();
    }
  });
  $('current-location').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); focusScan(); }
  });

  $('btn-save').addEventListener('click', saveSession);
  $('btn-load-session').addEventListener('click', showLoadSessions);
  $('btn-load-stock-location').addEventListener('click', loadStockLocations);
  $('btn-load-display-location').addEventListener('click', loadDisplayLocations);
  ['all', 'correct', 'wrong', 'missing'].forEach((filter) => {
    const btn = $(`btn-filter-display-${filter}`);
    if (btn) btn.addEventListener('click', () => applyDisplayCompareFilter(filter));
  });
  const btnCopyDisplayFilter = $('btn-copy-display-filter');
  if (btnCopyDisplayFilter) btnCopyDisplayFilter.addEventListener('click', copyVisibleDisplayCompareTable);
  $('btn-multi-location').addEventListener('click', showMultiLocations);
  $('btn-run-unshown').addEventListener('click', runUnshown);
  ['date-from', 'date-to', 'category-select'].forEach(id => {
    $(id).addEventListener('change', () => showCheckError(''));
  });
  $('group-picker').addEventListener('click', () => setGroupPickerOpen($('group-options').hidden));
  $('group-options').addEventListener('change', (e) => {
    const cb = e.target;
    if (!cb.matches('input[type="checkbox"]')) return;
    const selected = new Set(normalizeGroupList($('group-select').value).split(', ').filter(Boolean));
    if (cb.checked) selected.add(cb.value); else selected.delete(cb.value);
    $('group-select').value = Array.from(selected).join(', ');
    syncGroupSelection();
  });
  $('group-select').addEventListener('input', syncGroupSelection);
  $('group-select').addEventListener('blur', (e) => { e.target.value = normalizeGroupList(e.target.value); syncGroupSelection(); });
  document.addEventListener('click', (e) => {
    if (!$('group-options').hidden && !$('group-multi-wrap').contains(e.target)) setGroupPickerOpen(false);
  });
  $('check-modal-close').addEventListener('click', closeCheckPanel);
  $('check-panel').addEventListener('click', (e) => {
    if (e.target === $('check-panel')) {
      if (!$('group-options').hidden) setGroupPickerOpen(false); else closeCheckPanel();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !$('check-panel').classList.contains('show')) return;
    e.preventDefault();
    if (!$('group-options').hidden) { setGroupPickerOpen(false); $('group-picker').focus(); }
    else closeCheckPanel();
  });
  $('btn-delete-rows').addEventListener('click', deleteSelectedRows);
  $('btn-new-session').addEventListener('click', newSession);
  $('btn-back-main').addEventListener('click', () => {
    if (scanBusy || savingSession || autoSaveInFlight || loadingSession) return;
    unsubscribeTaskRealtime();
    currentTaskId = null;
    currentTaskType = '';
    $('btn-task-complete').style.display = 'none';
    showScanTable(scanRowsForSave());
    setMessage('Đã trở lại bảng quét.', 'ok');
  });
  $('btn-confirm-merge').addEventListener('click', confirmMerge);
  $('btn-save-baymau').addEventListener('click', saveBayMauToCatalog);
  $('btn-assign-session-task').addEventListener('click', assignCurrentSessionAsTask);
  $('btn-save-task').addEventListener('click', saveCurrentResultAsTask);
  $('btn-open-tasks').addEventListener('click', showTaskList);
  $('btn-task-complete').addEventListener('click', toggleTaskComplete);
  $('btn-confirm-delete-session').addEventListener('click', confirmDeleteSessions);
  $('btn-set-standard').addEventListener('click', setCurrentAsStandard);
  $('btn-compare').addEventListener('click', showCompareModal);
  $('btn-run-compare').addEventListener('click', runCompareSessions);
  $('compare-modal-close').addEventListener('click', closeCompareModal);
  $('task-modal-close').addEventListener('click', closeTaskModal);
  $('task-modal').addEventListener('click', (e) => { if (e.target === $('task-modal')) closeTaskModal(); });
  $('compare-modal').addEventListener('click', (e) => { if (e.target === $('compare-modal')) closeCompareModal(); });
  $('area-name').addEventListener('input', () => {
    currentAreaName = normalizeText($('area-name').value);
    setDirty(true);
    updateHeader();
    scheduleAutoSave(500);
  });

  const menu = $('command-panel');
  const triggers = [...menu.querySelectorAll('.kbm-menu-trigger')];
  const closeMenus = () => triggers.forEach(t => {
    t.setAttribute('aria-expanded','false'); $(t.getAttribute('aria-controls')).hidden = true;
  });
  triggers.forEach(t => t.addEventListener('click', () => {
    const wasOpen = t.getAttribute('aria-expanded') === 'true';
    closeMenus();
    if (!wasOpen) {
      goiYMa?.dong(); chonSize?.dong();
      t.setAttribute('aria-expanded','true'); $(t.getAttribute('aria-controls')).hidden = false;
    }
  }));
  menu.addEventListener('click', e => { if (e.target.closest('.kbm-menu-items button')) closeMenus(); });
  document.addEventListener('pointerdown', e => { if (!menu.contains(e.target)) closeMenus(); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      closeMenus();
      if ($('session-modal').classList.contains('show')) closeModal();
    }
  });
  $('session-filter').addEventListener('input',renderSessionList);
  $('session-clear-selection').addEventListener('click',() => {sessionSelection.clear();renderSessionList();});
  historySearch = khoiTaoLichSuKiemBayMau({
    supabase,
    getContext: () => ({coso:currentCoSo,isAdmin}),
    onOpenSession: async (row) => {
      if (currentCoSo !== row.coso) return false;
      if (!(await loadSession(row.id_phien))) return false;
      $('kbm-search-input').value = row.filterMasp || row.masp;
      applyScanSearch();
      return true;
    },
    onStock: masp => { if (typeof window.stockQuickPopup === 'function') window.stockQuickPopup(masp); }
  });
  $('kbm-search-history').addEventListener('click',() => {
    goiYMa?.dong(); chonSize?.dong();
    historySearch.open($('kbm-search-input').value);
  });
  $('btn-toggle-check').addEventListener('click', () => {
    showCheckError('');
    setGroupPickerOpen(false);
    $('check-panel').classList.add('show');
    $('check-modal-close').focus();
  });
  $('session-modal-close').addEventListener('click', closeModal);
  $('session-modal').addEventListener('click', (e) => { if (e.target === $('session-modal')) closeModal(); });

  window.addEventListener('beforeunload', (e) => {
    unsubscribeTaskRealtime();
    if (!hasUnfinishedScan() && (!isDirty || !currentRows().length)) return;
    e.preventDefault();
    e.returnValue = '';
  });
}

(function initPage() {
  try { setupBeepUnlockOnce(document); } catch (_) {}
  initTable();
  attachEvents();
  syncSizeControls();
  const today = new Date().toISOString().slice(0, 10);
  $('date-to').value = today;

  // ============================================================
  // Kiểm bày mẫu: BẮT BUỘC ĐĂNG NHẬP LẠI + TỰ CHỌN CƠ SỞ
  // Không sửa authModule.js và không signOut session dùng chung.
  //
  // AuthModule bình thường sẽ tự vào app nếu Supabase đã có session
  // từ một trang khác. Riêng trang này, ta tạm che getSession()
  // trong đúng thời điểm AuthModule chạy kiểm tra auto-session.
  // Sau khi khởi tạo xong, getSession() được trả lại nguyên trạng.
  // ============================================================

  try { localStorage.removeItem('diadiem'); } catch (_) {}
  try { sessionStorage.removeItem('diadiem'); } catch (_) {}
  try { window.diadiem = ''; } catch (_) {}

  const authClient = window.supabase?.auth;
  const originalGetSession =
    authClient && typeof authClient.getSession === 'function'
      ? authClient.getSession.bind(authClient)
      : null;

  if (authClient && originalGetSession) {
    authClient.getSession = async () => ({ data: { session: null }, error: null });
  }

  khoiTaoDangNhapDungChung({
    appContainerId: 'app-container',
    macDinhDiaDiem: '',
    tuDongKhoaCoSo: false,
    loginApiPath: (cs) => `/api/login-${cs}`,
    onLoginSuccess: async (nhanvien, context) => {
      const info = getCurrentUserInfo();
      currentCoSo = String(context?.diadiem || info.diadiem || '').trim().toLowerCase();
      if (!currentCoSo) {
        throw new Error('Chưa chọn cơ sở. Hãy đăng nhập lại và chọn đúng cơ sở.');
      }
      currentManv = normalizeMasp(nhanvien?.manv || info.manv);
      currentTenNv = normalizeText(nhanvien?.tennv || info.tennv || currentManv);
      isAdmin = !!(nhanvien?.is_admin || info.is_admin);
      $('kbm-admin-menu').hidden = !isAdmin;
      $('btn-save-baymau').style.display = isAdmin ? '' : 'none';
      $('btn-set-standard').style.display = isAdmin ? '' : 'none';
      $('btn-assign-session-task').style.display = isAdmin ? '' : 'none';
      $('btn-save-task').style.display = isAdmin ? '' : 'none';
      updateHeader();
      setDirty(true);
      await loadFilterOptions();
      setTimeout(() => $('current-location').focus(), 80);
    }
  });

  // AuthModule đã thực hiện lượt kiểm tra auto-session bằng getSession tạm.
  // Trả Supabase auth về nguyên trạng để toàn bộ chức năng khác hoạt động bình thường.
  if (authClient && originalGetSession) {
    authClient.getSession = originalGetSession;
  }

  // Ép ô Cơ sở về trạng thái trống sau khi AuthModule dựng form.
  // Chỉ giữ trống cho đến khi CHÍNH người dùng thay đổi dropdown.
  (() => {
    const csSelect = document.getElementById('login-cs');
    const errorEl = document.getElementById('login-error');
    const passkeyBtn = document.getElementById('btn-login-passkey');
    if (!csSelect) return;

    let userSelectedBranch = false;
    csSelect.value = '';

    csSelect.addEventListener('change', () => {
      userSelectedBranch = !!String(csSelect.value || '').trim();
    });

    const keepBlankUntilUserChooses = () => {
      if (!userSelectedBranch && csSelect.value) csSelect.value = '';
    };

    // AuthModule còn một số thao tác async sau khi dựng form.
    // Giữ dropdown trống trong giai đoạn khởi tạo.
    [0, 30, 80, 150, 300, 600, 1200].forEach((ms) => {
      setTimeout(keepBlankUntilUserChooses, ms);
    });

    // Passkey của AuthModule có fallback về CS1 khi cơ sở trống.
    // Chặn riêng trên hai trang này nếu người dùng chưa chọn cơ sở.
    if (passkeyBtn) {
      passkeyBtn.addEventListener('click', (event) => {
        if (String(csSelect.value || '').trim()) return;

        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();

        if (errorEl) {
          errorEl.style.color = 'red';
          errorEl.textContent = 'Vui lòng chọn cơ sở trước khi đăng nhập!';
        }
        csSelect.focus();
      }, true);
    }
  })();
})();
