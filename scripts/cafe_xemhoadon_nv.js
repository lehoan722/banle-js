import { supabase } from "../../scripts/supabaseClient.js";

const SCHEMA = "cafe";
const PAGE_SIZE = 1000;
const FETCH_SIZE = 500;
const EXCEL_MAX_DATA_ROWS = 1048575; // 1 dòng tiêu đề trên mỗi sheet
const HEADERS = ["STT", "Số HĐ", "Giờ vào", "Giờ thanh toán", "Khu vực", "Bàn", "Loại đơn",
  "Trạng thái", "NV", "Tổng SL", "Tổng tiền", "Ghi chú"];
const el = Object.fromEntries([
  "tuNgay", "denNgay", "locSoHD", "locNV", "locBan", "locKhuVuc", "locMon",
  "locTrangThai", "locLoaiDon", "btnLoc", "btnCopyTable", "btnExcel", "btnCopyChiTiet",
  "btnClosePopup", "dsHoaDon", "dsChiTiet", "tongHoaDon", "tongSoLuong", "tongTien",
  "popupChiTiet", "popupHeader", "popupSoHD", "reportStatus", "pageFirst", "pagePrev",
  "pageNumber", "pageCount", "pageNext", "pageLast", "pageInfo"
].map(id => [id, document.getElementById(id)]));
const filterIds = ["tuNgay", "denNgay", "locSoHD", "locNV", "locBan", "locKhuVuc", "locMon", "locTrangThai", "locLoaiDon"];

let hoaDonCache = [];
let totals = { count: 0, qty: 0, money: 0 };
let currentPage = 1;
let loadedFilters = null;
let loading = false;
let exporting = false;
let reportValid = false;
let invoiceById = new Map();

const moneyFormatter = new Intl.NumberFormat("vi-VN");
const dateFormatter = new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric" });
const timeFormatter = new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const text = v => String(v ?? "");
const lower = v => text(v).trim().toLowerCase();
const number = v => Number.isFinite(Number(v)) ? Number(v) : 0;
const formatMoney = v => moneyFormatter.format(number(v));
const escapeHTML = v => text(v).replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[c]);
const VIETNAM_OFFSET_MS = 7 * 60 * 60 * 1000;

function formatDateTime(value) {
  if (!value) return "";
  const d = new Date(value);
  if (!Number.isFinite(d.getTime())) return "";
  return `${dateFormatter.format(d)} ${timeFormatter.format(d).replace(":", "h")}`;
}
function getToday() {
  return new Date(Date.now() + VIETNAM_OFFSET_MS).toISOString().slice(0, 10);
}
function getStartDate(dateValue) {
  return dateValue ? new Date(`${dateValue}T00:00:00+07:00`).toISOString() : null;
}
function getEndDatePlusOne(dateValue) {
  return dateValue ? new Date(Date.parse(`${dateValue}T00:00:00+07:00`) + 86400000).toISOString() : null;
}
function trangThaiText(value) {
  return ({ dang_mo: "Đang mở", da_thanh_toan: "Đã thanh toán", da_huy: "Đã hủy", binh_thuong: "Bình thường" })[value] || text(value);
}
function loaiDonText(value) {
  return ({ tai_ban: "Tại bàn", mang_ve: "Mang về" })[value] || text(value);
}
function statusClass(value) {
  return ["dang_mo", "da_thanh_toan", "da_huy"].includes(value) ? `status-${value}` : "";
}
function getFilters() {
  return Object.freeze(Object.fromEntries(filterIds.map(id => [id, el[id].value.trim()])));
}

function setStatus(message, kind = "") {
  el.reportStatus.textContent = message;
  el.reportStatus.dataset.kind = kind;
}

function filterChanged() {
  if (!loadedFilters || !reportValid || loading) return;
  const f = getFilters();
  if (filterIds.some(id => f[id] !== loadedFilters[id])) {
    setStatus("Bộ lọc đã thay đổi. Bấm Lọc hóa đơn để cập nhật; Excel vẫn chỉ xuất bộ dữ liệu đã tải trước đó.");
  } else {
    setStatus(loadedStatusText());
  }
}

function totalPages() {
  return Math.ceil(hoaDonCache.length / PAGE_SIZE);
}
function loadedStatusText() {
  if (!loadedFilters) return "";
  const from = loadedFilters.tuNgay || "không giới hạn";
  const to = loadedFilters.denNgay || "không giới hạn";
  return `Đã tải đầy đủ kết quả: ${formatMoney(hoaDonCache.length)} hóa đơn · ${from} → ${to}. Tổng và Excel tính toàn bộ các trang.`;
}

function setControls() {
  filterIds.forEach(id => { el[id].disabled = loading; });
  el.btnLoc.disabled = loading || exporting;
  el.btnCopyTable.disabled = loading || exporting || !reportValid || !hoaDonCache.length;
  el.btnExcel.disabled = loading || exporting || !reportValid || !hoaDonCache.length;
  const pages = totalPages();
  const paging = !loading && !exporting && reportValid && pages > 0;
  el.pageNumber.disabled = !paging;
  el.pageNumber.max = String(Math.max(1, pages));
  el.pageNumber.value = String(currentPage);
  el.pageCount.textContent = `/ ${formatMoney(pages)}`;
  el.pageFirst.disabled = el.pagePrev.disabled = !paging || currentPage <= 1;
  el.pageNext.disabled = el.pageLast.disabled = !paging || currentPage >= pages;
  const first = pages ? (currentPage - 1) * PAGE_SIZE + 1 : 0;
  const last = pages ? Math.min(currentPage * PAGE_SIZE, hoaDonCache.length) : 0;
  el.pageInfo.textContent = `${formatMoney(first)}–${formatMoney(last)} / ${formatMoney(hoaDonCache.length)} hóa đơn · 1.000 dòng/trang`;
}

function buildQuery(f, cursor = null) {
  // Keyset theo khóa id duy nhất, không dùng OFFSET. ID mới phát sinh lớn hơn
  // không đẩy các hóa đơn cũ sang trang khác trong lúc duyệt.
  let q = supabase.schema(SCHEMA).from("cafe_hoadon").select(`
    id, so_hoadon, ban_id, khuvuc_id, loai_don, trang_thai, gio_vao, gio_thanh_toan,
    tong_tien, giam_gia, thanh_toan, ghi_chu, manv, tennv,
    cafe_ban:ban_id (ten_ban),
    cafe_khuvuc:khuvuc_id (ten_khuvuc),
    cafe_hoadon_ct!inner (id, ma_hang, ten_hang, so_luong, don_gia, thanh_tien, ghi_chu, trang_thai)
  `).eq("cafe_hoadon_ct.trang_thai", "binh_thuong")
    .order("id", { ascending: false }).limit(FETCH_SIZE);
  if (f.tuNgay) q = q.gte("gio_vao", getStartDate(f.tuNgay));
  if (f.denNgay) q = q.lt("gio_vao", getEndDatePlusOne(f.denNgay));
  if (f.locSoHD) q = q.ilike("so_hoadon", `%${f.locSoHD}%`);
  if (f.locTrangThai) q = q.eq("trang_thai", f.locTrangThai);
  if (f.locLoaiDon) q = q.eq("loai_don", f.locLoaiDon);
  if (cursor !== null) q = q.lt("id", cursor);
  return q;
}

function matchesLocal(hd, f) {
  // Lọc xuyên mọi lô, giữ nguyên nghĩa tìm chứa và tổng toàn hóa đơn.
  const nv = lower(f.locNV), ban = lower(f.locBan), khu = lower(f.locKhuVuc), mon = lower(f.locMon);
  if (nv && !lower(hd.manv).includes(nv) && !lower(hd.tennv).includes(nv)) return false;
  if (ban && !lower(hd.cafe_ban?.ten_ban).includes(ban)) return false;
  if (khu && !lower(hd.cafe_khuvuc?.ten_khuvuc).includes(khu)) return false;
  if (mon && !(hd.cafe_hoadon_ct || []).some(ct => lower(ct.ten_hang).includes(mon) || lower(ct.ma_hang).includes(mon))) return false;
  return true;
}
function invoiceTotals(hd) {
  let qty = 0, money = 0;
  for (const ct of hd.cafe_hoadon_ct || []) {
    if (ct.trang_thai !== "binh_thuong") continue;
    qty += number(ct.so_luong);
    money += number(ct.thanh_tien);
  }
  return { qty, money };
}

async function loadAllInvoices(f, onProgress = () => {}) {
  const result = [];
  let cursor = null;
  let fetched = 0;
  const seen = new Set();
  while (true) {
    const { data, error } = await buildQuery(f, cursor);
    if (error) throw error;
    if (!Array.isArray(data)) throw new Error("Phản hồi dữ liệu hóa đơn không hợp lệ.");
    if (data.length === 0) break;
    for (const hd of data) {
      if (hd.id == null) throw new Error("Hóa đơn không có ID; không thể kiểm tra phân trang.");
      const key = String(hd.id);
      if (seen.has(key)) throw new Error("Dữ liệu phân trang bị trùng ID. Hãy lọc lại.");
      seen.add(key);
      fetched++;
      if (matchesLocal(hd, f)) {
        const t = invoiceTotals(hd);
        result.push({ ...hd, reportQty: t.qty, reportMoney: t.money });
      }
    }
    const nextCursor = data[data.length - 1].id;
    if (cursor !== null && String(nextCursor) === String(cursor)) throw new Error("Không thể tiếp tục tải hóa đơn.");
    cursor = nextCursor;
    onProgress(fetched, result.length);
    // Luôn đọc đến lô rỗng: Max Rows của máy chủ có thể thấp hơn FETCH_SIZE.
  }
  // Sắp theo giờ vào như giao diện cũ; stable sort giữ thứ tự ID giảm dần khi trùng giờ.
  result.sort((a, b) => (Date.parse(b.gio_vao) || 0) - (Date.parse(a.gio_vao) || 0));
  return result;
}

async function taiHoaDonCafe() {
  if (loading || exporting) return;
  const f = getFilters();
  if (f.tuNgay && f.denNgay && f.tuNgay > f.denNgay) {
    setStatus("Từ ngày không được sau Đến ngày. Hãy kiểm tra lại.", "error");
    return;
  }
  loading = true;
  reportValid = false;
  loadedFilters = null;
  hoaDonCache = [];
  invoiceById = new Map();
  totals = { count: 0, qty: 0, money: 0 };
  currentPage = 1;
  dongPopup();
  el.dsHoaDon.innerHTML = '<tr><td colspan="12">Đang tải toàn bộ dữ liệu...</td></tr>';
  renderSummary();
  setControls();
  setStatus("Đang tải hóa đơn, vui lòng chờ...");
  try {
    const rows = await loadAllInvoices(f, (fetched, matched) => {
      setStatus(`Đã đọc ${formatMoney(fetched)} hóa đơn · phù hợp ${formatMoney(matched)} · đang tải tiếp...`);
    });
    hoaDonCache = rows;
    invoiceById = new Map(rows.map(hd => [String(hd.id), hd]));
    totals = rows.reduce((sum, hd) => ({ count: sum.count + 1, qty: sum.qty + hd.reportQty, money: sum.money + hd.reportMoney }), { count: 0, qty: 0, money: 0 });
    loadedFilters = f;
    reportValid = true;
    renderSummary();
    renderHoaDon();
    setStatus(loadedStatusText());
  } catch (err) {
    console.error("Lỗi tải hóa đơn cafe:", err);
    hoaDonCache = [];
    invoiceById.clear();
    totals = { count: 0, qty: 0, money: 0 };
    loadedFilters = null;
    reportValid = false;
    renderSummary();
    el.dsHoaDon.innerHTML = '<tr><td colspan="12">Không tải xong báo cáo. Hãy bấm Lọc hóa đơn để thử lại.</td></tr>';
    setStatus(`Tải báo cáo thất bại: ${err?.message || err}. Không xuất dữ liệu dang dở.`, "error");
  } finally {
    loading = false;
    setControls();
  }
}

function rowValues(hd, index) {
  return [
    index + 1, text(hd.so_hoadon), formatDateTime(hd.gio_vao), formatDateTime(hd.gio_thanh_toan),
    text(hd.cafe_khuvuc?.ten_khuvuc),
    hd.loai_don === "mang_ve" ? "Mang về" : text(hd.cafe_ban?.ten_ban),
    loaiDonText(hd.loai_don), trangThaiText(hd.trang_thai), text(hd.tennv || hd.manv),
    hd.reportQty, hd.reportMoney, text(hd.ghi_chu)
  ];
}

function renderHoaDon() {
  const offset = (currentPage - 1) * PAGE_SIZE;
  const rows = hoaDonCache.slice(offset, offset + PAGE_SIZE);
  el.dsHoaDon.innerHTML = rows.length ? rows.map((hd, i) => {
    const values = rowValues(hd, offset + i);
    return `<tr data-id="${escapeHTML(hd.id)}">${values.map((v, col) => {
      const cls = col === 7 ? statusClass(hd.trang_thai) : (col === 9 || col === 10 ? "text-right" : "");
      const displayed = col === 9 || col === 10 ? formatMoney(v) : v;
      return `<td class="${cls}">${escapeHTML(displayed)}</td>`;
    }).join("")}</tr>`;
  }).join("") : '<tr><td colspan="12">Không có hóa đơn phù hợp.</td></tr>';
  const tableWrap = el.dsHoaDon.closest(".table-wrap");
  if (tableWrap) tableWrap.scrollTop = 0;
}

function goPage(page) {
  if (!reportValid || loading || exporting) return;
  const n = Number(page);
  if (!Number.isFinite(n)) { setControls(); return; }
  currentPage = Math.min(Math.max(1, Math.trunc(n)), Math.max(1, totalPages()));
  dongPopup();
  renderHoaDon();
  setControls();
}

function renderSummary() {
  el.tongHoaDon.textContent = formatMoney(totals.count);
  el.tongSoLuong.textContent = formatMoney(totals.qty);
  el.tongTien.textContent = formatMoney(totals.money);
}

function showChiTiet(hd) {
  el.popupChiTiet.style.display = "block";
  el.popupSoHD.textContent = hd.so_hoadon || "";
  el.dsChiTiet.innerHTML = (hd.cafe_hoadon_ct || []).map(ct => `
    <tr>
      <td>${escapeHTML(ct.ma_hang)}</td><td>${escapeHTML(ct.ten_hang)}</td>
      <td class="text-right">${formatMoney(ct.so_luong)}</td>
      <td class="text-right">${formatMoney(ct.don_gia)}</td>
      <td class="text-right">${formatMoney(ct.thanh_tien)}</td>
      <td>${escapeHTML(trangThaiText(ct.trang_thai))}</td>
      <td>${escapeHTML(ct.ghi_chu)}</td>
    </tr>`).join("");
}
function dongPopup() { el.popupChiTiet.style.display = "none"; }

const cleanTSV = v => text(v).replace(/[\t\r\n]+/g, " ");
async function copyTable() {
  if (!reportValid || loading || !hoaDonCache.length) return;
  try {
    const data = [HEADERS, ...hoaDonCache.map((hd, i) => rowValues(hd, i))];
    await navigator.clipboard.writeText(data.map(row => row.map(cleanTSV).join("\t")).join("\n"));
    setStatus(`Đã copy toàn bộ ${formatMoney(hoaDonCache.length)} hóa đơn.`);
  } catch (err) { setStatus(`Không copy được: ${err?.message || err}`, "error"); }
}
async function copyChiTiet() {
  const rows = Array.from(el.dsChiTiet.querySelectorAll("tr"));
  if (!rows.length) return;
  try {
    await navigator.clipboard.writeText(rows.map(tr => Array.from(tr.cells).map(td => cleanTSV(td.innerText)).join("\t")).join("\n"));
  } catch (err) { setStatus(`Không copy được chi tiết: ${err?.message || err}`, "error"); }
}

function buildExcelWorkbook(XLSX, rows, filters, summary) {
  const wb = XLSX.utils.book_new();
  const widths = [8, 25, 21, 21, 17, 15, 16, 19, 18, 12, 17, 42];
  // Chia sheet chỉ khi vượt giới hạn kỹ thuật Excel, không bỏ bất kỳ dòng nào.
  for (let start = 0, part = 1; start < rows.length; start += EXCEL_MAX_DATA_ROWS, part++) {
    const chunk = rows.slice(start, start + EXCEL_MAX_DATA_ROWS);
    const values = [HEADERS, ...chunk.map((hd, i) => rowValues(hd, start + i))];
    const ws = XLSX.utils.aoa_to_sheet(values);
    ws["!cols"] = widths.map(wch => ({ wch }));
    ws["!autofilter"] = { ref: ws["!ref"] };
    for (let row = 2; row <= values.length; row++) {
      for (const col of ["J", "K"]) {
        const cell = ws[col + row];
        if (cell) cell.z = "#,##0.##";
      }
    }
    XLSX.utils.book_append_sheet(wb, ws, rows.length <= EXCEL_MAX_DATA_ROWS ? "Hoa don" : `Hoa don ${part}`);
  }
  const summaryRows = [
    ["Báo cáo hóa đơn Cafe", ""],
    ["Từ ngày (VN)", filters.tuNgay || "Không giới hạn"],
    ["Đến ngày (VN)", filters.denNgay || "Không giới hạn"],
    ["Số HĐ", filters.locSoHD], ["Nhân viên", filters.locNV], ["Bàn", filters.locBan],
    ["Khu vực", filters.locKhuVuc], ["Món", filters.locMon],
    ["Trạng thái", trangThaiText(filters.locTrangThai) || "Tất cả"],
    ["Loại đơn", loaiDonText(filters.locLoaiDon) || "Tất cả"],
    ["Tổng hóa đơn", summary.count], ["Tổng SL món", summary.qty], ["Tổng tiền", summary.money]
  ];
  const ws = XLSX.utils.aoa_to_sheet(summaryRows);
  ws["!cols"] = [{ wch: 30 }, { wch: 42 }];
  for (const addr of ["B11", "B12", "B13"]) if (ws[addr]) ws[addr].z = "#,##0.##";
  XLSX.utils.book_append_sheet(wb, ws, "Tong hop");
  return wb;
}
async function exportExcel() {
  if (loading || exporting || !reportValid || !hoaDonCache.length || !loadedFilters) return;
  const XLSX = window.XLSX;
  if (!XLSX?.utils || typeof XLSX.writeFile !== "function") {
    setStatus("Chưa tải được thư viện Excel. Kiểm tra kết nối CDN, tải lại trang rồi lọc báo cáo.", "error");
    return;
  }
  exporting = true;
  setControls();
  setStatus(`Đang tạo Excel cho ${formatMoney(hoaDonCache.length)} hóa đơn...`);
  try {
    // Cho trình duyệt hiển thị thông báo trước khi tạo workbook.
    await new Promise(resolve => setTimeout(resolve, 0));
    const wb = buildExcelWorkbook(XLSX, hoaDonCache, loadedFilters, totals);
    const from = loadedFilters.tuNgay || "tat-ca";
    const to = loadedFilters.denNgay || "tat-ca";
    XLSX.writeFile(wb, `BAO_CAO_CAFE_${from}_${to}.xlsx`, { compression: true });
    setStatus(`Đã tạo Excel toàn bộ ${formatMoney(hoaDonCache.length)} hóa đơn.`);
  } catch (err) {
    console.error(err);
    setStatus(`Không tạo được Excel: ${err?.message || err}`, "error");
  } finally { exporting = false; setControls(); }
}

function bindPopupDrag() {
  let isDragging = false, offsetX = 0, offsetY = 0;
  el.popupHeader.addEventListener("mousedown", e => {
    if (e.target.closest("button")) return;
    isDragging = true;
    const rect = el.popupChiTiet.getBoundingClientRect();
    offsetX = e.clientX - rect.left;
    offsetY = e.clientY - rect.top;
    document.onmousemove = ev => {
      if (!isDragging) return;
      el.popupChiTiet.style.left = `${ev.clientX - offsetX}px`;
      el.popupChiTiet.style.top = `${ev.clientY - offsetY}px`;
    };
    document.onmouseup = () => { isDragging = false; document.onmousemove = null; };
  });
}

el.btnLoc.addEventListener("click", taiHoaDonCafe);
el.btnCopyTable.addEventListener("click", copyTable);
el.btnExcel.addEventListener("click", exportExcel);
el.btnCopyChiTiet.addEventListener("click", copyChiTiet);
el.btnClosePopup.addEventListener("click", dongPopup);
el.pageFirst.addEventListener("click", () => goPage(1));
el.pagePrev.addEventListener("click", () => goPage(currentPage - 1));
el.pageNext.addEventListener("click", () => goPage(currentPage + 1));
el.pageLast.addEventListener("click", () => goPage(totalPages()));
el.pageNumber.addEventListener("change", () => goPage(el.pageNumber.value));
el.pageNumber.addEventListener("keydown", e => {
  if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); goPage(el.pageNumber.value); }
});
el.dsHoaDon.addEventListener("click", e => {
  const row = e.target.closest("tr[data-id]");
  if (row && invoiceById.has(row.dataset.id)) showChiTiet(invoiceById.get(row.dataset.id));
});
filterIds.forEach(id => el[id].addEventListener("input", filterChanged));

document.addEventListener("keydown", e => {
  if (e.key === "Escape") dongPopup();
  if (e.key === "Enter" && filterIds.includes(e.target.id)) { e.preventDefault(); taiHoaDonCafe(); }
});

el.tuNgay.value = el.denNgay.value = getToday();
bindPopupDrag();
taiHoaDonCafe();
