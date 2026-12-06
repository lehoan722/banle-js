// STOCK QUICK V4.17 - HIEN MA VA TEN NHOM HANG (20261204)
// STOCK QUICK - NHOM HANG AUTO SAVE V2 (20261130)
// HOAN TUYET - STOCK QUICK PHAT SINH 90 NGAY / TOAN BO V2
// HOAN TUYET - STOCK QUICK ADMIN DISCOUNT OVERRIDE 0-LOCK V1
// HOAN TUYET - STOCK QUICK BUSINESS DATE FIX V2
// HOAN TUYET - STOCK QUICK CANONICAL SIZE FIX V1
// stockQuickPopup.js
// Module dùng chung: popup bán/tồn theo mã SP – lấy dữ liệu từ xntnhanh
// LƯU Ý: supabase phải được tạo global ở nơi khác (authModule.js / supabaseClient.js)

(function () {
  // ===== HÀM LẤY SUPABASE GLOBAL AN TOÀN =====

  // ===== TỰ ĐỘNG LOAD MODULE PHỤ BÀY MẪU =====
  let stockQuickBayMauLoadPromise = null;

  function loadStockQuickBayMauModule() {
    if (window.StockQuickBayMau) return Promise.resolve(true);
    if (stockQuickBayMauLoadPromise) return stockQuickBayMauLoadPromise;

    stockQuickBayMauLoadPromise = new Promise((resolve) => {
      const existed = document.querySelector('script[data-stockquick-baymau="1"]');
      if (existed) {
        setTimeout(() => resolve(!!window.StockQuickBayMau), 500);
        return;
      }

      const s = document.createElement("script");
      s.src = "/scripts/stockQuickPopupbaymau.js?v=1";
      s.dataset.stockquickBaymau = "1";
      s.onload = () => resolve(true);
      s.onerror = () => {
        console.warn("[StockQuickPopup] Không tải được stockQuickPopupbaymau.js");
        resolve(false);
      };
      document.head.appendChild(s);
    });

    return stockQuickBayMauLoadPromise;
  }

  async function attachStockQuickBayMau(popup) {
    try {
      await loadStockQuickBayMauModule();
      if (window.StockQuickBayMau?.attach) {
        window.StockQuickBayMau.attach(popup);
      }
    } catch (err) {
      console.warn("[StockQuickPopup] Lỗi gọi StockQuickBayMau:", err);
    }
  }

  // ===== TỰ ĐỘNG LOAD MODULE ĐẶT HÀNG CHUYỂN KHO KHẨN =====
  // Mục tiêu: trang nào chỉ cần nạp stockQuickPopup.js thì tự có luôn module đặt khẩn.
  // Không cần từng trang phải import/init datHangChuyenKhoKhan.js riêng nữa.
  let stockQuickDhkhanLoadPromise = null;

  async function loadDatHangChuyenKhoKhanModule() {
    if (window.DatHangChuyenKhoKhan?.openFromStockQuick) return true;
    if (stockQuickDhkhanLoadPromise) return stockQuickDhkhanLoadPromise;

    stockQuickDhkhanLoadPromise = (async () => {
      try {
        // datHangChuyenKhoKhan.js là ES module nên dùng dynamic import từ file StockQuick dạng script thường.
        const mod = await import("/scripts/datHangChuyenKhoKhan.js?v=415");

        // Có thể một trang cũ đã init module trong lúc dynamic import đang chạy.
        if (window.DatHangChuyenKhoKhan?.openFromStockQuick) return true;

        const client = await waitForSupabaseReady(5000);
        if (!client) {
          throw new Error("Supabase chưa sẵn sàng để khởi tạo đặt hàng khẩn");
        }

        if (typeof mod.initDatHangChuyenKhoKhan !== "function") {
          throw new Error("Không tìm thấy initDatHangChuyenKhoKhan() trong module đặt hàng khẩn");
        }

        // Chỉ truyền Supabase. Cơ sở/NV được module đọc động từ localStorage/global,
        // nhờ vậy vẫn đúng cả khi StockQuick được load trước khi người dùng đăng nhập xong.
        mod.initDatHangChuyenKhoKhan({ supabase: client });
        return !!window.DatHangChuyenKhoKhan?.openFromStockQuick;
      } catch (err) {
        console.warn("[StockQuickPopup] Không tự tải được datHangChuyenKhoKhan.js:", err);
        // Cho phép lần bấm sau thử nạp lại nếu lỗi mạng/cache tạm thời.
        stockQuickDhkhanLoadPromise = null;
        return false;
      }
    })();

    return stockQuickDhkhanLoadPromise;
  }

  function getSupabaseClient() {
    if (typeof window === "undefined") return null;
    const client = window.supabase;
    if (
      !client ||
      !client.auth || // client hợp lệ của supabase-js v2 đều có .auth
      typeof client.from !== "function"
    ) {
      console.warn(
        "[StockQuickPopup] supabase global chưa sẵn sàng. Hãy đảm bảo đã load authModule.js hoặc supabaseClient.js trước."
      );
      return null;
    }
    return client;
  }

  async function waitForSupabaseReady(maxWaitMs = 1000) {
    const start = Date.now();

    while (Date.now() - start < maxWaitMs) {
      const client = getSupabaseClient();

      if (
        client &&
        client.auth &&
        typeof client.auth.getSession === "function" &&
        typeof client.rpc === "function"
      ) {
        try {
          await client.auth.getSession();
          return client;
        } catch (e) { }
      }

      await new Promise(r => setTimeout(r, 150));
    }

    return getSupabaseClient();
  }

  function getIsAdminLocal() {
    try {
      return (sessionStorage.getItem("is_admin") || localStorage.getItem("is_admin")) === "true";
    } catch {
      return false;
    }
  }

  // ===== DANH MỤC NHÓM HÀNG ĐỒNG BỘ TỪ dmnhomhang.manhom =====
  let sqNhomHangCache = null;
  let sqNhomHangCacheAt = 0;
  let sqNhomHangLoadPromise = null;
  const SQ_NHOMHANG_CACHE_MS = 60 * 1000;

  function normalizeNhomHangCode(v) {
    return String(v || "").trim().toUpperCase();
  }

  function normalizeNhomHangSearch(v) {
    return normalizeNhomHangCode(v).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/Đ/g, "D");
  }

  function escapeHtmlAttr(v) {
    return String(v ?? "")
      .replace(/&/g, "&amp;")
      .replace(/"/g, "&quot;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  async function loadNhomHangOptions(force = false) {
    const now = Date.now();
    if (!force && Array.isArray(sqNhomHangCache) && now - sqNhomHangCacheAt < SQ_NHOMHANG_CACHE_MS) {
      return sqNhomHangCache;
    }
    if (!force && sqNhomHangLoadPromise) return sqNhomHangLoadPromise;

    sqNhomHangLoadPromise = (async () => {
      const client = await waitForSupabaseReady(2000);
      if (!client) throw new Error("Supabase chưa sẵn sàng");

      const { data, error } = await client
        .from("dmnhomhang")
        .select("manhom,tennhom")
        .order("manhom", { ascending: true });

      if (error) throw new Error(error.message || "Không đọc được danh mục nhóm hàng");

      const list = Array.from(new Map(
        (Array.isArray(data) ? data : [])
          .map(r => ({ code: normalizeNhomHangCode(r?.manhom), name: String(r?.tennhom ?? "").trim() }))
          .filter(r => r.code)
          .map(r => [r.code, r])
      ).values());
      sqNhomHangCache = list;
      sqNhomHangCacheAt = Date.now();
      return list;
    })();

    try { return await sqNhomHangLoadPromise; }
    finally { sqNhomHangLoadPromise = null; }
  }

  function buildNhomHangInputHtml(value = "", coso = "cs1") {
    return `
      <div class="sq-group-combo">
        <input
          type="text"
          class="sq-vitri-input sq-group-input"
          data-coso="${escapeHtmlAttr(coso)}"
          data-loai="nhomhang"
          value="${escapeHtmlAttr(normalizeNhomHangCode(value))}"
          placeholder="Tìm mã hoặc tên nhóm"
          autocomplete="off"
          spellcheck="false"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded="false"
        />
        <div class="sq-group-dropdown" role="listbox"></div>
      </div>
    `;
  }

  // ===== CSS cho popup =====
  const css = `
  .card {
    /* không cần gì đặc biệt nữa, chỉ đánh dấu dòng có popup */
  }

  .sq-stock-popup {
    position: fixed;
    min-width: 260px;
    max-width: 900px;              /* PC: đủ chỗ cho bảng + ảnh */
    height: calc(100vh - 16px);
    max-height: calc(100vh - 16px);
    background: rgba(255,255,255,0.98);
    border-radius: 8px;
    box-shadow: 0 8px 20px rgba(0,0,0,0.3);
    border: 1px solid #e5e7eb;
    padding: 8px 10px;
    font-size: 20px;
    line-height: 1.35;
    z-index: 9999;
    display: none;
    overflow-y: auto;
    overflow-x: hidden;
    top: 8px;
    right: 8px;
    left: auto;
    transform: none;
  }

  .sq-stock-popup td.sq-cdv3-open {cursor:pointer;color:#a40000;font-weight:bold;text-decoration:underline;}
  .sq-red { color:#dc2626; font-weight:700; }
.sq-blue { color:#2563eb; font-weight:700; }
.sq-stock-popup .sq-tra-ncc { color:#b91c1c; font-size:0.85em; margin-left:4px; font-weight:600; }


.sq-title-text {
  font-weight: 600;
  cursor: default;
}

.sq-img-wrapper img {
  cursor: zoom-in;
}

.sq-image-fullscreen {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.82);
  z-index: 100000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  overflow: hidden;
  user-select: none;
}

.sq-image-fullscreen img {
  max-width: 96vw;
  max-height: 96vh;
  object-fit: contain;
  cursor: zoom-in;
  transform-origin: center center;
  will-change: transform;
  -webkit-user-drag: none;
  user-select: none;
}

.sq-image-fullscreen.sq-zoomed img {
  cursor: grab;
}

.sq-image-fullscreen.sq-dragging img {
  cursor: grabbing;
}

.sq-image-fullscreen-close {
  position: fixed;
  top: 12px;
  right: 18px;
  color: #fff;
  font-size: 34px;
  font-weight: 700;
  cursor: pointer;
  z-index: 2;
}

.sq-image-zoom-tools {
  position: fixed;
  top: 14px;
  left: 14px;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 8px;
  border-radius: 10px;
  background: rgba(17,17,17,.72);
  color: #fff;
  font-size: 14px;
}

.sq-image-zoom-tools button {
  min-width: 34px;
  height: 32px;
  padding: 0 8px;
  border: 1px solid rgba(255,255,255,.35);
  border-radius: 7px;
  background: rgba(255,255,255,.12);
  color: #fff;
  font-size: 18px;
  font-weight: 700;
  cursor: pointer;
}

.sq-image-zoom-tools button:hover {
  background: rgba(255,255,255,.24);
}

.sq-image-zoom-value {
  min-width: 48px;
  text-align: center;
  font-variant-numeric: tabular-nums;
}

.sq-image-zoom-hint {
  opacity: .82;
  margin-left: 4px;
  white-space: nowrap;
}

@media (max-width: 800px) {
  .sq-image-zoom-tools {
    display: none;
  }
}

.sq-mc {
  color: #dc2626;
  font-weight:900;
  margin-right:2px;
}

.sq-dc {
  color: #2563eb;
  font-weight:900;
  margin-right:2px;
}

.sq-title-price {
  color: #dc2626;
  font-weight: 700;
}

.sq-title-nhacc {
  color: #2563eb;
  font-weight: 700;
}

.sq-color-link {
  color: #2563eb;
  font-weight: 700;
  cursor: pointer !important;
  text-decoration: underline;
  user-select: none;
  position: relative;
  z-index: 3;
}

.sq-color-link:hover {
  color: #dc2626;
}

  .sq-stock-popup.show {
    display: block;
  }

  /* layout PC: bảng bên trái, ảnh bên phải */
  .sq-stock-layout {
    display: flex;
    align-items: flex-start;
    gap: 8px;
  }

  .sq-stock-table-wrapper{
  overflow: auto;                 /* bật cuộn dọc + ngang */
  -webkit-overflow-scrolling: touch; /* iOS cuộn mượt */
  max-height: 70vh;               /* giới hạn chiều cao để cuộn dọc xuất hiện */
  touch-action: pan-x pan-y;      /* giúp kéo ngang/dọc dễ hơn trên mobile */
}

  .sq-stock-popup table {
    width: 100%;
    border-collapse: collapse;
    table-layout: auto;
   
  }

  .sq-stock-popup th,
  .sq-stock-popup td {
    padding: 4px 6px;
    text-align: center;
    border-bottom: 1px solid #e5e7eb;
    white-space: nowrap;
  }
  /* Auto-fit support: allow specific columns to wrap if needed */
  .sq-stock-popup th.col-sai,
  .sq-stock-popup td.col-sai { 
    white-space: pre-line; 
    text-align: left;
  }
  .sq-stock-popup th.col-size,
  .sq-stock-popup td.col-size {
    white-space: nowrap;
    text-align: left;
  }


  .sq-stock-popup th {
    background: #f3f4f6;
    font-weight: 600;
  }

  .sq-stock-popup th.sq-ktk-open {
  cursor: pointer;
  text-decoration: underline;
  color: #0b57d0;
}

.sq-stock-popup th.sq-ktk-open:hover {
  background: #dbeafe !important;
}

    /* Màu nền phân biệt tồn/bán theo từng cơ sở */
  .sq-stock-popup th.sq-col-k1,
  .sq-stock-popup td.sq-col-k1,
  .sq-stock-popup th.sq-col-b1,
  .sq-stock-popup td.sq-col-b1 {
    background: #fff7cc;   /* vàng nhạt */
  }

  .sq-stock-popup th.sq-col-k2,
  .sq-stock-popup td.sq-col-k2,
  .sq-stock-popup th.sq-col-b2,
  .sq-stock-popup td.sq-col-b2 {
    background: #eaf4ff;   /* xanh nhạt */
  }

  .sq-stock-popup td.num {
    text-align: left;
  }

  .sq-lech {
    color: #dc2626;
    font-weight: 700;
  }
    
  .sq-ton-result {
  color: #15803d;
  font-weight: 400;
  margin-left: 0;
}

    .sq-stock-popup tr.sum-row td {
  font-weight: 700;
  border-top: 1px solid #d1d5db;
  background: #f9fafb;
  color: #2563eb;         /* xanh */
  text-decoration: underline;  /* gạch chân */
}

  .sq-stock-popup tr.sq-hide-row td {
    cursor: pointer;
  }

  .sq-stock-popup tr.sq-hide-row:hover td {
    background: #eef2f7;
  }

  /* V20261101: Chỉ ô SIZE bấm để chuyển mã + size sang Tìm kiếm nhanh.
     Các cột tồn/nhập/bán cùng dòng không còn là vùng click. */
  .sq-stock-popup tr.sq-open-similar-row td:first-child {
    cursor: pointer;
    transition: background-color .12s ease;
    -webkit-tap-highlight-color: rgba(37,99,235,0.18);
    user-select: none;
    touch-action: manipulation;
  }

  .sq-stock-popup tr.sq-open-similar-row td:first-child:hover {
    background: #eef2f7;
  }

  .sq-stock-popup tr.sq-open-similar-row.sq-row-press td:first-child {
    background: #dbeafe;
  }

  .sq-size-cell-inner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    min-width: 0;
  }

  .sq-size-label-text {
    min-width: 0;
  }

  .sq-discount-size-count {
    display: none;
    flex: 0 0 auto;
    color: #dc2626;
    font-size: 0.82em;
    font-weight: 700;
    line-height: 1;
    cursor: pointer;
    text-decoration: underline;
    white-space: nowrap;
    padding: 2px 3px;
    border-radius: 4px;
  }

  .sq-discount-size-count:hover {
    background: #fee2e2;
  }

  .sq-discount-size-count.loading {
    display: inline-block;
    color: #9ca3af;
    text-decoration: none;
    cursor: default;
  }

  /* Gợi ý chuyển từ CS1 sang CS2: nền xanh nhạt */
.sq-stock-popup tr.sq-dhck-suggest-1v2 td {
  background: #d9fbe6 !important;
}

/* Gợi ý chuyển từ CS2 sang CS1: nền tím nhạt */
.sq-stock-popup tr.sq-dhck-suggest-2v1 td {
  background: #eee5ff !important;
}

  .sq-stock-popup tr.sq-hide-row td:first-child {
    color: #111827;
    font-weight: 700;
  }

    .sq-stock-popup-header {
    font-weight: 600;
    margin-bottom: 4px;
    text-align: left;
    cursor: default;
    user-select: none;

    /* NEW: cho tiêu đề + nút nằm chung 1 hàng */
    display: flex;
    align-items: center;
    gap: 8px;
  }

  /* NEW: nút chụp ảnh */
  .sq-photo-btn {
    margin-left: auto;            /* đẩy nút về cuối dòng */
    font-size: 14px;
    padding: 4px 10px;
    border-radius: 8px;
    border: 1px solid #d1d5db;
    background: #fff;
    cursor: pointer;
    line-height: 1.2;
    user-select: none;
  }
  .sq-photo-btn:active {
    transform: translateY(1px);
  }

  .sq-photo-btn .ok {
    font-size: 12px;
    margin-left: 6px;
    opacity: 0.8;
  }


  .sq-vitri-row td {
    font-weight: 500;
    font-size: 16px;
    text-align: left;
    color: #b91c1c;
    border-bottom: none;
  }

    .sq-vitri-actions-wrap {
    margin-top: 8px;
    border-top: 1px solid #e5e7eb;
    padding-top: 6px;
  }

  .sq-vitri-action-row {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
    margin: 4px 0;
    font-size: 15px;
    color: #111827;
  }

  .sq-vitri-save-btn {
    font-weight: 700;
    color: #1d4ed8;
    cursor: pointer;
    user-select: none;
    border: 1px solid #93c5fd;
    background: #eff6ff;
    border-radius: 6px;
    padding: 3px 8px;
    line-height: 1.2;
  }

  .sq-vitri-save-btn[data-coso="cs2"] {
  color: #b91c1c;
  border-color: #fca5a5;
  background: #fef2f2;
}

  .sq-vitri-save-btn:hover {
    background: #dbeafe;
  }

  .sq-vitri-save-btn:disabled {
    cursor: not-allowed;
    opacity: 0.6;
    background: #f3f4f6;
    color: #6b7280;
    border-color: #d1d5db;
  }

  .sq-vitri-label {
    font-weight: 700;
    color: #1d4ed8;
  }

  .sq-vitri-coso {
    font-weight: 700;
    color: #b91c1c;
  }

  .sq-vitri-input {
    min-width: 150px;
    max-width: 220px;
    padding: 3px 7px;
    font-size: 15px;
    border: 1px solid #d1d5db;
    border-radius: 6px;
    outline: none;
  }

  .sq-vitri-input:focus {
    border-color: #2563eb;
    box-shadow: 0 0 0 2px rgba(37,99,235,0.12);
  }

  .sq-vitri-value-readonly {
    font-weight: 700;
    color: #111827;
    background: #f3f4f6;
    border: 1px solid #e5e7eb;
    border-radius: 6px;
    padding: 4px 8px;
    display: inline-block;
  }

  .sq-vitri-msg {
    font-size: 14px;
    margin-left: 4px;
  }

  .sq-vitri-msg.ok {
    color: #15803d;
    font-weight: 700;
  }

  .sq-vitri-msg.err {
    color: #dc2626;
    font-weight: 700;
  }

  .sq-close {
    position: absolute;
    top: 2px;
    right: 4px;
    font-size: 20px;
    cursor: pointer;
    opacity: .6;
  }
  .sq-close:hover { opacity: 1; }

  .sq-img-wrapper {
    flex: 0 0 260px;
    max-width: 320px;
  }

  .sq-img-wrapper img {
    width: 100%;
    height: auto;
    max-height: 460px;
    object-fit: contain;
    display: block;
  }

  .sq-baymau-info-row {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: -3px 0 2px 42px;
  font-size: 15px;
  color: #111827;
  line-height: 1.15;
}

.sq-baymau-check {
  width: 18px;
  height: 18px;
}

.sq-baymau-msg {
  font-size: 13px;
  color: #15803d;
  font-weight: 700;
}

.sq-title-masp {
  cursor: pointer;
  color: #111827;
  font-weight: 800;
  text-decoration: underline;
}

.sq-title-masp:hover {
  color: #dc2626;
}


  /* ===== Quản lý giảm giá ===== */
  .sq-discount-wrap {
    margin-top: 8px;
    padding: 7px 8px;
    border: 1px solid #fecaca;
    background: #fff7f7;
    border-radius: 8px;
  }

  .sq-discount-row {
    display: flex;
    align-items: center;
    gap: 7px;
    flex-wrap: wrap;
    font-size: 15px;
  }

  .sq-discount-label {
    font-weight: 700;
    color: #b91c1c;
  }

  .sq-discount-input {
    width: 86px;
    padding: 4px 7px;
    border: 1px solid #fca5a5;
    border-radius: 6px;
    font-size: 15px;
    background: #fff;
  }

  .sq-discount-input:disabled {
    background: #f3f4f6;
    color: #6b7280;
  }

  .sq-discount-msg {
    font-size: 13px;
    font-weight: 700;
  }

  .sq-discount-msg.ok { color: #15803d; }
  .sq-discount-msg.err { color: #dc2626; }

  .sq-discount-size-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(0,0,0,.45);
    z-index: 100001;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 14px;
  }

  .sq-discount-size-card {
    width: min(360px, 94vw);
    background: #fff;
    border-radius: 12px;
    padding: 14px;
    box-shadow: 0 12px 35px rgba(0,0,0,.28);
  }

  .sq-discount-size-title {
    font-weight: 800;
    color: #b91c1c;
    margin-bottom: 10px;
    text-align: center;
  }

  .sq-discount-size-grid {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 7px;
  }

  .sq-discount-size-btn,
  .sq-discount-cancel-btn {
    padding: 8px 6px;
    border: 1px solid #d1d5db;
    border-radius: 8px;
    background: #fff;
    cursor: pointer;
    font-weight: 700;
  }

  .sq-discount-size-btn:hover {
    background: #fee2e2;
    border-color: #fca5a5;
  }

  .sq-discount-cancel-btn {
    width: 100%;
    margin-top: 10px;
    background: #f3f4f6;
  }

  /* ===== Dropdown tìm nhanh NHÓM HÀNG lấy từ dmnhomhang ===== */
  .sq-group-combo { position:relative; display:inline-block; min-width:180px; max-width:260px; flex:0 1 260px; }
  .sq-group-combo .sq-group-input { width:100%; min-width:180px; max-width:260px; padding-right:28px; }
  .sq-group-combo::after { content:"▾"; position:absolute; right:8px; top:50%; transform:translateY(-50%); color:#64748b; pointer-events:none; font-size:13px !important; }
  .sq-group-dropdown { display:none; position:absolute; left:0; right:0; top:calc(100% + 3px); z-index:100050; max-height:250px; overflow-y:auto; background:#fff; border:1px solid #93c5fd; border-radius:7px; box-shadow:0 8px 24px rgba(15,23,42,.18); }
  .sq-group-dropdown.show { display:block; }
  .sq-group-option { padding:6px 10px; cursor:pointer; border-bottom:1px solid #eef2f7; background:#fff; color:#1d4ed8; font-weight:800; user-select:none; }
  .sq-group-option { display:flex; align-items:baseline; gap:8px; }
  .sq-group-code { flex:0 0 54px; overflow-wrap:anywhere; }
  .sq-group-name { flex:1; min-width:0; color:#334155; font-weight:500; overflow-wrap:anywhere; }
  .sq-group-option:last-child { border-bottom:none; }
  .sq-group-option:hover, .sq-group-option.active { background:#dbeafe; }
  .sq-group-status { padding:7px 10px; color:#64748b; background:#fff; font-size:13px !important; }
  .sq-group-status.err { color:#b91c1c; background:#fff7f7; }

  /* ===== Layout cho ĐIỆN THOẠI DỌC ===== */
   @media (max-width: 800px) and (orientation: portrait) {
    .sq-stock-popup {
      width: 68vw;
      max-width: 68vw;

      /* iPhone/Safari: dùng top + bottom thay cho 100vh để luôn nằm trong
         vùng nhìn thấy thật, kể cả khi thanh địa chỉ/thanh công cụ đang hiện. */
      top: 4px;
      right: 6px;
      bottom: calc(4px + env(safe-area-inset-bottom, 0px));
      left: auto;

      height: auto !important;
      max-height: none !important;

      overflow-y: auto !important;
      overflow-x: hidden;
      -webkit-overflow-scrolling: touch;
      overscroll-behavior-y: contain;
      touch-action: pan-y;

      /* Chừa vùng cuộn cuối để Lưu nhóm / Lưu form / Giảm giá có thể
         kéo hẳn lên phía trên các nút nổi CK KHẨN / BM. */
      padding: 6px 8px calc(130px + env(safe-area-inset-bottom, 0px)) 8px;
      scroll-padding-bottom: calc(130px + env(safe-area-inset-bottom, 0px));

      font-size: 16px;
      line-height: 1.2;
    }

    .sq-stock-popup-header {
      margin-bottom: 4px;
      gap: 6px;
      font-size: 15px;
      line-height: 1.15;
    }

    .sq-title-text {
  font-size: 17px;
  line-height: 1.38;
  font-weight: 400;
}

.sq-title-masp {
  font-size: 18px;
  font-weight: 400;
}

    .sq-photo-btn {
      font-size: 12px;
      padding: 3px 8px;
      border-radius: 6px;
    }

    .sq-stock-popup.show {
  display: flex;
  flex-direction: column;
}

.sq-stock-layout {
  display: contents;
}

.sq-stock-table-wrapper {
  order: 1;
}

.sq-img-wrapper {
  order: 2;
}

.sq-vitri-actions-wrap {
  order: 3;
}

    .sq-stock-table-wrapper {
  order: 1;
  flex: 0 0 auto;
  height: auto !important;
  max-height: none !important;
  overflow-x: auto;
  overflow-y: hidden;
  -webkit-overflow-scrolling: touch;
}

    .sq-stock-popup th,
.sq-stock-popup td {
  padding: 4px 5px;
  font-size: 15px;
  line-height: 1.32;
  font-weight: 400;
}

.sq-stock-popup th {
  font-weight: 500;
}

.sq-stock-popup tr.sum-row td {
  padding-top: 5px;
  padding-bottom: 5px;
  line-height: 1.32;
}

    .sq-stock-popup th {
      font-weight: 700;
    }

    .sq-stock-popup tr.sum-row td {
      padding-top: 3px;
      padding-bottom: 3px;
    }

    .sq-img-wrapper {
  flex: 0 0 auto;
  width: 100%;
  max-width: 100%;
  margin-top: 4px;
  text-align: left;
  order: 2;
}

.sq-img-wrapper img {
  width: auto;
  max-width: 70%;
  max-height: 20vh;
  object-fit: contain;
  display: block;
  margin-left: 0;
}

   .sq-vitri-actions-wrap {
  margin-top: 6px;
  padding-top: 4px;
  padding-bottom: 24px;
  order: 3;
  flex: 0 0 auto;
}

/* Cho các dòng cuối luôn có thể cuộn hoàn toàn vào vùng nhìn thấy */
.sq-vitri-action-row:last-child,
.sq-discount-wrap:last-child {
  scroll-margin-bottom: 140px;
}

    .sq-vitri-action-row {
      gap: 6px;
      margin: 4px 0;
      font-size: 14px;
      line-height: 1.1;
    }

    .sq-vitri-save-btn {
      font-size: 13px;
      padding: 2px 6px;
      border-radius: 6px;
    }

    .sq-vitri-input {
      min-width: 110px;
      max-width: 150px;
      padding: 3px 6px;
      font-size: 14px;
    }

    .sq-vitri-value-readonly {
      padding: 3px 6px;
      font-size: 14px;
    }

    .sq-vitri-msg {
      font-size: 12px;
      line-height: 1.1;
    }

    .sq-close {
      top: 0;
      right: 2px;
      font-size: 18px;
    }
  }

  /* ===== Đồng bộ toàn bộ cỡ chữ StockQuickPopup ===== */
  .sq-stock-popup,
  .sq-stock-popup * {
    font-size: 16px !important;
  }

  `;

  const s = document.createElement("style");
  s.textContent = css;
  document.head.appendChild(s);

  const IMG_BASE =
    "https://rddjrmbyftlcvrgzlyby.supabase.co/storage/v1/object/public/anhsanpham/";

  // ===== Helpers =====

  const SQ_COLOR_CACHE = {};

  function getMaspBaseAndColor(maspRaw) {
    const masp = String(maspRaw || "").trim().toUpperCase();
    const idx = masp.lastIndexOf(".");

    if (idx <= 0 || idx >= masp.length - 1) {
      return {
        base: masp,
        color: ""
      };
    }

    return {
      base: masp.slice(0, idx),
      color: masp.slice(idx + 1)
    };
  }

  function normalizeColorName(colorRaw) {
    return String(colorRaw || "")
      .trim()
      .toLowerCase();
  }

  function formatShortPrice(v) {
    const n = Number(v || 0);

    if (!n) return "";

    if (n % 1000 === 0) {
      return String(Math.round(n / 1000)) + ".";
    }

    return n.toLocaleString("vi-VN");
  }

  // Giá nhập hiển thị kín: bỏ đơn vị nghìn ở cuối.
  // Ví dụ: 65.000 -> 65; 650.000 -> 650; 1 -> 1.
  function formatGiaNhapAn(v) {
    if (v === null || v === undefined || v === "") return "";
    const n = Number(v);
    if (!Number.isFinite(n)) return "";
    if (Math.abs(n) >= 1000) {
      return String(n / 1000).replace(/\.0+$/, "").replace(/(\.\d*?)0+$/, "$1");
    }
    return String(n);
  }

  function buildOtherColorLinksHtml(currentMasp, mauKhacText) {
    const { base } = getMaspBaseAndColor(currentMasp);

    const colors = String(mauKhacText || "")
      .split(",")
      .map(s => s.trim())
      .filter(Boolean);

    if (!base || !colors.length) return "";

    return colors.map(color => {
      const targetMasp = `${base}.${color}`.toUpperCase();

      return `
<span
class="sq-color-link"
data-color-masp="${targetMasp}"
>${color}</span>
`;
    }).join(", ");
  }

  function normalizeSize(v) {
    const s = String(v ?? "").trim().toLowerCase();
    if (!s) return "";
    if (/^\d+$/.test(s)) return "size " + s;
    if (s.startsWith("size ")) return s;
    return "size " + s.replace(/^size\s*/, "").trim();
  }

  function displaySizeLabel(size) {
    // Hiển thị giống ảnh bạn gửi:
    // - Size "0" giữ nguyên là "0"
    // - Size 38..45 hiển thị dạng: "38,S,46,240,165" ...
    // - Nếu dữ liệu đã là chuỗi có dấu phẩy (vd: "39,M,48,245,170") thì giữ nguyên
    // - Nếu dữ liệu có dạng "size 39" thì bỏ tiền tố "size "
    const raw = String(size ?? "").trim();
    if (!raw) return "";
    const noPrefix = raw.replace(/^size\s+/i, "").trim();

    // Nếu đã là dạng đầy đủ (có dấu phẩy) thì trả thẳng
    if (noPrefix.includes(",")) return noPrefix;

    // Map size 38..45 -> mô tả đầy đủ
    const SIZE_FULL_MAP = {
      "38": "38,2,S,46,240,165",
      "39": "39,3,M,48,245,170",
      "40": "40,4,L,50,250,175",
      "41": "41,5,XL,52,255,180",
      "42": "42,6,2XL,54,260,185",
      "43": "43,7,3X,56,265,190",
      "44": "44,8,4X,58,270,195",
      "45": "45,9,5X,60,275,200",
      "46": "46,10,6X,62,280,205",
    };

    // Rút số size nếu chuỗi có lẫn chữ (vd: "39", "39.0", "Size 39", "39 ")
    const m = noPrefix.match(/(\d{1,2})/);
    const num = m ? m[1] : noPrefix;

    if (num === "0") return "0";

    return SIZE_FULL_MAP[num] || num;
  }

  function isTouchDevice() {
    return "ontouchstart" in window || navigator.maxTouchPoints > 0;
  }

  async function copyTextToClipboard(text) {
    const t = String(text || "").trim();
    if (!t) return false;

    // ưu tiên Clipboard API (cần HTTPS)
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(t);
        return true;
      } catch (e) {
        // fallback xuống dưới
      }
    }

    // fallback iOS/Safari cũ
    try {
      const ta = document.createElement("textarea");
      ta.value = t;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      ta.style.top = "0";
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, ta.value.length);

      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return !!ok;
    } catch (e) {
      return false;
    }
  }

  let phatSinh90NgayLoadPromise = null;

  async function openPhatSinh90NgayFromTitleMasp(maspRaw) {
    const masp = String(maspRaw || "").trim().toUpperCase();
    if (!masp) return;

    try {
      if (!window.PhatSinh90NgayPopup?.open) {
        if (!phatSinh90NgayLoadPromise) {
          phatSinh90NgayLoadPromise = import("/scripts/phatSinh90NgayPopup.js?v=20261206_ban1")
            .catch((err) => {
              phatSinh90NgayLoadPromise = null;
              throw err;
            });
        }
        await phatSinh90NgayLoadPromise;
      }

      if (window.PhatSinh90NgayPopup?.open) {
        await window.PhatSinh90NgayPopup.open(masp);
        return;
      }

      throw new Error("Module Phát sinh 90 ngày chưa sẵn sàng");
    } catch (err) {
      console.warn("[StockQuickPopup] Không mở được Phát sinh 90 ngày:", err);

      // Fallback an toàn: nếu module mới lỗi thì vẫn giữ đường cũ tới Sổ chi tiết tồn kho.
      const url =
        "https://app.hoantuyet.vn/sochitiettonkho.html?masp=" +
        encodeURIComponent(masp);

      const child = window.open(url, "_blank");
      if (!child) {
        alert("Không mở được Phát sinh 90 ngày. Trình duyệt cũng đang chặn mở tab mới.");
        return;
      }

      try { child.focus(); } catch (_) { }
    }
  }


  function getDenNgay() {
    // STOCKQUICK luôn phải xem TỒN HIỆN TẠI của cửa hàng.
    // Không dùng XNT14_FILTERS vì bộ lọc báo cáo lịch sử không được phép
    // làm thay đổi ngày tồn của popup bán hàng.
    //
    // QUAN TRỌNG:
    // Không dùng new Date().toISOString().slice(0,10) vì toISOString() là UTC.
    // Ví dụ 29/09/2026 01:00 tại Việt Nam vẫn là 28/09 theo UTC,
    // làm xntnhanh bỏ toàn bộ chứng từ ngày 29/09.
    //
    // Luôn lấy ngày kinh doanh theo múi giờ Việt Nam.
    try {
      const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Ho_Chi_Minh",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
      }).formatToParts(new Date());

      const get = (type) => parts.find(p => p.type === type)?.value || "";
      const y = get("year");
      const m = get("month");
      const d = get("day");

      if (y && m && d) return `${y}-${m}-${d}`;
    } catch (e) {
      console.warn("[StockQuickPopup] Không lấy được ngày Asia/Ho_Chi_Minh:", e);
    }

    // Fallback cuối cùng: ngày local của trình duyệt, tuyệt đối không dùng UTC ISO.
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  // ===== Gọi RPC xntnhanh + lấy vị trí kho =====

  async function saveVitriNhanh(maspRaw, cosoRaw, vitriRaw, loaiRaw = "kho") {
    const masp = String(maspRaw || "").trim().toUpperCase();
    const coso = String(cosoRaw || "").trim().toLowerCase();
    const vitri = String(vitriRaw || "").trim();
    const loai = String(loaiRaw || "kho").trim().toLowerCase();

    if (!masp) {
      return { ok: false, message: "Mã sản phẩm trống" };
    }
    if (!["cs1", "cs2"].includes(coso)) {
      return { ok: false, message: "Cơ sở không hợp lệ" };
    }
    if (!["kho", "baymau", "nhomhang"].includes(loai)) {
      return { ok: false, message: "Loại dữ liệu không hợp lệ" };
    }
    const isAdminNow = getIsAdminLocal();

    if (!vitri && !isAdminNow) {
      return {
        ok: false,
        message:
          loai === "baymau"
            ? "Vị trí bày mẫu trống"
            : loai === "nhomhang"
              ? "Nhóm hàng trống"
              : "Vị trí kho trống"
      };
    }

    const client = getSupabaseClient();
    if (!client) {
      return { ok: false, message: "Supabase chưa sẵn sàng" };
    }

    try {
      const { data, error } = await client.rpc("rpc_save_vitrikho_nhanh", {
        p_masp: masp,
        p_coso: coso,
        p_vitri: vitri,
        p_loai: loai,
      });

      if (error) {
        console.warn("[StockQuickPopup] rpc_save_vitrikho_nhanh error:", error);
        return { ok: false, message: error.message || "Lỗi gọi RPC" };
      }

      return data || { ok: false, message: "Không nhận được phản hồi từ RPC" };
    } catch (e) {
      console.warn("[StockQuickPopup] saveVitriNhanh exception:", e);
      return { ok: false, message: e.message || "Có lỗi xảy ra khi lưu dữ liệu" };
    }
  }


  async function saveFormNhanh(maspRaw, formRaw) {
    const masp = String(maspRaw || "").trim().toUpperCase();
    const form = String(formRaw || "").trim().toUpperCase();

    if (!getIsAdminLocal()) {
      return { ok: false, message: "Chỉ admin được phép sửa form" };
    }
    if (!masp) return { ok: false, message: "Mã sản phẩm trống" };
    if (form && !["RONG", "VUA", "BO"].includes(form)) {
      return { ok: false, message: "Form chỉ được phép là RONG, VUA hoặc BO" };
    }

    const client = getSupabaseClient();
    if (!client) return { ok: false, message: "Supabase chưa sẵn sàng" };

    try {
      const { data, error } = await client
        .from("dmhanghoa")
        .update({ form: form || null })
        .eq("masp", masp)
        .select("masp, form")
        .maybeSingle();

      if (error) {
        console.warn("[StockQuickPopup] saveFormNhanh error:", error);
        return { ok: false, message: error.message || "Lỗi lưu form" };
      }
      if (!data) return { ok: false, message: "Không tìm thấy mã sản phẩm để cập nhật" };

      return {
        ok: true,
        form_moi: String(data.form || "").trim().toUpperCase(),
        message: form ? "Đã lưu form" : "Đã xóa form"
      };
    } catch (e) {
      console.warn("[StockQuickPopup] saveFormNhanh exception:", e);
      return { ok: false, message: e?.message || "Có lỗi khi lưu form" };
    }
  }


  async function saveDiscountNhanh(maspRaw, pctRaw) {
    const masp = String(maspRaw || "").trim().toUpperCase();
    const raw = String(pctRaw ?? "").trim();
    const pct = raw === "" ? null : Number(raw);

    if (!masp) {
      return { ok: false, message: "Mã sản phẩm trống" };
    }

    // ADMIN override:
    //   null = không can thiệp, sản phẩm tiếp tục theo luật xả tự động
    //   0    = khóa luật xả, sản phẩm không giảm giá
    //   >0   = dùng đúng mức Admin đặt
    if (pct !== null && ![0, 10, 20, 30, 50].includes(pct)) {
      return { ok: false, message: "Chỉ cho phép 0, 10, 20, 30 hoặc 50. Để trống = theo luật xả tự động." };
    }

    const client = getSupabaseClient();
    if (!client) {
      return { ok: false, message: "Supabase chưa sẵn sàng" };
    }

    try {
      const { data, error } = await client.rpc("rpc_save_giam_gia_sanpham", {
        p_masp: masp,
        p_giam_gia_pct: pct
      });

      if (error) {
        console.warn("[StockQuickPopup] rpc_save_giam_gia_sanpham error:", error);
        return { ok: false, message: error.message || "Lỗi gọi RPC" };
      }

      return data || { ok: false, message: "Không nhận được phản hồi từ RPC" };
    } catch (e) {
      console.warn("[StockQuickPopup] saveDiscountNhanh exception:", e);
      return { ok: false, message: e.message || "Có lỗi khi lưu giảm giá" };
    }
  }

  async function fetchTonBanByMasp(maspRaw) {
    const masp = String(maspRaw || "").trim().toUpperCase();
    if (!masp) {
      return { masp: "", rows: [], vitri_cs1: "", vitri_cs2: "", nhap_dau_ma: "", nhap_cuoi_ma: "" };
    }

    // ===== Helpers nội bộ (tự chứa, không cần thêm nơi khác) =====
    function toYYYYMMDD(v) {
      if (!v) return "";
      const s = String(v).trim();
      if (!s) return "";
      if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
      const d = new Date(s);
      if (isNaN(d.getTime())) return s;
      return d.toISOString().slice(0, 10);
    }
    function yyyymmddToDDMMYY(s) {
      if (!s) return "";
      const m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})$/);
      if (!m) return String(s).trim();
      const yy = m[1].slice(2);
      return `${m[3]}${m[2]}${yy}`; // ddmmyy
    }
    function normalizeND(v) {
      // nhận mọi kiểu input -> ddmmyy (giống RPC)
      const ymd = toYYYYMMDD(v);
      return yyyymmddToDDMMYY(ymd);
    }

    const denNgay = getDenNgay();
    console.log("[StockQuickPopup] Gọi xntnhanh_v2", { masp, denNgay });

    let rows = [];
    let vitri_cs1 = "";
    let vitri_cs2 = "";
    let kiemton = {
      cs1: {},
      cs2: {}
    };
    let baymau_cs1 = "";
    let baymau_cs2 = "";
    let nhap_dau_ma = "";
    let nhap_cuoi_ma = "";
    let giale = "";
    let gianhap = "";
    let nhomhang = "";
    let nhacc = "";
    let form = "";
    let giam_gia_pct = null;
    let mau_khac = "";
    let manocanh = {
      cs1: {},
      cs2: {}
    };

    let dangchuyen = {
      cs1: {},
      cs2: {}
    };

    const client = await waitForSupabaseReady(1000);
    if (!client) {
      return { masp, rows, vitri_cs1, vitri_cs2, nhap_dau_ma, nhap_cuoi_ma };
    }

    try {
      // 1) Gọi RPC xntnhanh_v2 + 2) Đọc dmhanghoa (thêm nhapdau)
      const colorInfo = getMaspBaseAndColor(masp);

      let colorResPromise = Promise.resolve({
        data: [],
        error: null
      });

      if (colorInfo.base && colorInfo.color) {

        if (SQ_COLOR_CACHE[colorInfo.base]) {

          colorResPromise = Promise.resolve({
            data: SQ_COLOR_CACHE[colorInfo.base].map(m => ({
              masp: m
            })),
            error: null
          });

        } else {

          colorResPromise = client
            .from("dmhanghoa")
            .select("masp")
            .ilike("masp", colorInfo.base + ".%");
        }
      }

      let [snapRes, hhRes, kiemRes, colorRes, manocanhRes, dangChuyenRes] = await Promise.all([
        client.rpc("xntnhanh_v2", {
          p_masps: [masp],
          p_den_ngay: denNgay,
          p_tonghop_size: false,
        }),

        client
          .from("dmhanghoa")
          .select("vitrikho1, vitrikho2, treomaucs1, treomaucs2, nhapdau, gianhap, giale, nhomhang, nhacc, form, giam_gia_pct")
          .eq("masp", masp)
          .maybeSingle(),

        client.rpc("rpc_stockquick_kiemton", {
          p_masp: masp
        }),

        colorResPromise,

        client
          .from("manocanh")
          .select("masp, size, coso")
          .eq("masp", masp),

        client
          .from("dat_hang_chuyen_kho")
          .select("size, tu_coso, soluong")
          .eq("masp", masp)
          .eq("chon_chuyen", true)
          .eq("trang_thai", "dang_chuyen")
      ]);

      const firstRows = Array.isArray(snapRes?.data) ? snapRes.data : [];

      if (!firstRows.length && !snapRes?.error) {
        await new Promise(r => setTimeout(r, 400));

        snapRes = await client.rpc("xntnhanh_v2", {
          p_masps: [masp],
          p_den_ngay: denNgay,
          p_tonghop_size: false,
        });

        console.log("[StockQuickPopup] Gọi lại xntnhanh_v2 sau 400ms", {
          masp,
          denNgay,
          rows: Array.isArray(snapRes?.data) ? snapRes.data.length : 0
        });
      }

      // --- nhận dữ liệu kiểm tồn trước khi map rows ---
      const { data: kiemData, error: kiemErr } = kiemRes || {};
      if (kiemErr) {
        console.warn("[StockQuickPopup] rpc_stockquick_kiemton error:", kiemErr);
      }
      if (kiemData) {
        kiemton = kiemData;
      }

      const { data: mcData, error: mcErr } = manocanhRes || {};

      if (mcErr) {
        console.warn("[StockQuickPopup] Lỗi đọc manocanh:", mcErr);
      }

      if (Array.isArray(mcData)) {
        mcData.forEach((x) => {
          const coso = String(x.coso || "").trim().toLowerCase();
          const sizeKey = String(x.size || "").replace(/^size\s+/i, "").trim();

          if (!["cs1", "cs2"].includes(coso) || !sizeKey) return;

          manocanh[coso][sizeKey] = true;
        });
      }

      const { data: dcData, error: dcErr } = dangChuyenRes || {};

      if (dcErr) {
        console.warn("[StockQuickPopup] Lỗi đọc đặt hàng đang chuyển:", dcErr);
      }

      if (Array.isArray(dcData)) {
        dcData.forEach((x) => {
          const coso = String(x.tu_coso || "").trim().toLowerCase();
          const sizeKey = String(x.size || "").replace(/^size\s+/i, "").trim();
          const sl = Number(x.soluong || 1);

          if (!["cs1", "cs2"].includes(coso) || !sizeKey) return;

          dangchuyen[coso][sizeKey] = Number(dangchuyen[coso][sizeKey] || 0) + sl;
        });
      }

      // --- A) dữ liệu từ RPC ---
      const { data, error } = snapRes || {};
      if (!error && data && data.length) {
        // RPC trả ddmmyy sẵn
        nhap_dau_ma = String(data[0].nhap_dau_ma || "").trim();
        nhap_cuoi_ma = String(data[0].nhap_cuoi_ma || "").trim();

        rows = data.map((r) => {
          const ban1 = Number(r.ban_cs1 || 0);
          const ban2 = Number(r.ban_cs2 || 0);

          return {
            masp: String(r.masp || "").toUpperCase(),
            size: normalizeSize(r.size),
            ton_cs1: Number(r.ton_cs1 || 0),
            ton_cs2: Number(r.ton_cs2 || 0),

            lech_cs1: (() => {
              const sizeKey = String(r.size || "").replace(/^size\s+/i, "").trim();
              const v = kiemton?.cs1?.lech?.[sizeKey];
              return v === undefined || v === null || Number(v) === 0 ? null : Number(v);
            })(),

            lech_cs2: (() => {
              const sizeKey = String(r.size || "").replace(/^size\s+/i, "").trim();
              const v = kiemton?.cs2?.lech?.[sizeKey];
              return v === undefined || v === null || Number(v) === 0 ? null : Number(v);
            })(),
            ban_cs1: ban1,
            ban_cs2: ban2,
            tong_ban: ban1 + ban2,
            tong_nhap: Number(r.tong_nhap || 0),
            tong_tra_ncc: Number(r.tong_tra_ncc || 0),
            tong_ton: Number(r.tong_ton || 0),
          };
        });
      } else if (error) {
        console.warn("xntnhanh_v2 error:", error);
      }

      // --- B) dữ liệu từ dmhanghoa: vị trí + ưu tiên ND từ nhapdau ---
      const { data: hh, error: hhErr } = hhRes || {};

      if (hhErr) {
        console.warn("[StockQuickPopup] Lỗi đọc dmhanghoa:", hhErr);
      } else if (hh) {
        vitri_cs1 = hh.vitrikho1 || "";
        vitri_cs2 = hh.vitrikho2 || "";
        baymau_cs1 = hh.treomaucs1 || "";
        baymau_cs2 = hh.treomaucs2 || "";
        giale = hh.giale || "";
        gianhap = hh.gianhap ?? "";
        nhomhang = hh.nhomhang || "";
        nhacc = hh.nhacc || "";
        form = String(hh.form || "").trim().toUpperCase();
        giam_gia_pct = hh.giam_gia_pct == null ? null : Number(hh.giam_gia_pct);

        // ✅ Ưu tiên ND từ dmhanghoa.nhapdau (nếu có)
        const ndRaw = hh.nhapdau ? String(hh.nhapdau).trim() : "";
        if (ndRaw && !nhap_dau_ma) {
          nhap_dau_ma = normalizeND(ndRaw);
        }
      }

      // 3) Fallback ND/NC theo hóa đơn nếu còn thiếu (giống trang tìm kiếm 333)
      // - Chỉ chạy khi thiếu ND hoặc thiếu NC   

      // 4) Chuẩn hoá lại lần cuối (phòng khi RPC trả rỗng hoặc dữ liệu lạ)
      if (nhap_dau_ma) nhap_dau_ma = String(nhap_dau_ma).trim();
      if (nhap_cuoi_ma) nhap_cuoi_ma = String(nhap_cuoi_ma).trim();

      if (colorRes && !colorRes.error && Array.isArray(colorRes.data)) {
        const allMasps = colorRes.data
          .map(r => String(r.masp || "").trim().toUpperCase())
          .filter(Boolean);

        if (colorInfo.base && allMasps.length) {
          SQ_COLOR_CACHE[colorInfo.base] = allMasps;
        }

        const currentColor = normalizeColorName(colorInfo.color);

        const otherColors = allMasps
          .map(code => getMaspBaseAndColor(code).color)
          .map(normalizeColorName)
          .filter(c => c && c !== currentColor);

        mau_khac = Array.from(new Set(otherColors)).join(", ");
      }
    } catch (e) {
      console.warn("[StockQuickPopup] Exception trong fetchTonBanByMasp:", e);
    }

    // cache lại dữ liệu để dùng cho filter JS
    window.__SQ_DATA = window.__SQ_DATA || {};
    window.__SQ_DATA[masp] = {
      rows,
      nhomhang,
      nhacc,
      form,
      giale,
      gianhap,
      mau_khac,
      giam_gia_pct
    };

    return {
      masp,
      rows,
      kiemton,
      vitri_cs1,
      vitri_cs2,
      baymau_cs1,
      baymau_cs2,
      nhap_dau_ma,
      nhap_cuoi_ma,
      giale,
      gianhap,
      nhomhang,
      nhacc,
      form,
      mau_khac,
      giam_gia_pct,
      manocanh,
      dangchuyen
    };

  }



  // ===== HTML popup =====
  function buildTableHtml(masp, payload) {
    const upper = String(masp || "").toUpperCase();
    const rows = payload && Array.isArray(payload.rows)
      ? payload.rows
      : Array.isArray(payload)
        ? payload
        : [];
    const vitri_cs1 = payload && payload.vitri_cs1 ? payload.vitri_cs1 : "";
    const vitri_cs2 = payload && payload.vitri_cs2 ? payload.vitri_cs2 : "";
    const baymau_cs1 = payload && payload.baymau_cs1 ? payload.baymau_cs1 : "";
    const baymau_cs2 = payload && payload.baymau_cs2 ? payload.baymau_cs2 : "";

    const nhap_dau_ma = payload && payload.nhap_dau_ma ? String(payload.nhap_dau_ma).trim() : "";
    const nhap_cuoi_ma = payload && payload.nhap_cuoi_ma ? String(payload.nhap_cuoi_ma).trim() : "";
    const giale = payload && payload.giale ? payload.giale : "";
    const gianhap = payload && payload.gianhap !== undefined && payload.gianhap !== null ? payload.gianhap : "";
    const nhomhang = payload && payload.nhomhang ? payload.nhomhang : "";
    const nhacc = payload && payload.nhacc ? String(payload.nhacc).trim() : "";
    const form = payload && payload.form ? String(payload.form).trim().toUpperCase() : "";
    const mau_khac = payload && payload.mau_khac ? payload.mau_khac : "";
    const giam_gia_pct = payload && payload.giam_gia_pct != null ? Number(payload.giam_gia_pct) : null;
    const kiemton = payload && payload.kiemton
      ? payload.kiemton
      : {};

    const kiemParts = [];

    if (kiemton?.cs1?.nguoi_kiem) {
      kiemParts.push(`CS1 ${kiemton.cs1.nguoi_kiem} - ${kiemton.cs1.ngay_kiem || ""}`);
    }

    if (kiemton?.cs2?.nguoi_kiem) {
      kiemParts.push(`CS2 ${kiemton.cs2.nguoi_kiem} - ${kiemton.cs2.ngay_kiem || ""}`);
    }

    const thongTinKiem = kiemParts.length ? kiemParts.join(" / ") : "";
    function getLechTheoSize(coso, sizeNum) {
      const v = kiemton?.[coso]?.lech?.[String(sizeNum)];
      return v === undefined || v === null || Number(v) === 0 ? null : Number(v);
    }
    const isAdmin = getIsAdminLocal();

    const manocanh = payload && payload.manocanh
      ? payload.manocanh
      : { cs1: {}, cs2: {} };

    const dangchuyen = payload && payload.dangchuyen
      ? payload.dangchuyen
      : { cs1: {}, cs2: {} };

    function getDangChuyenQty(coso, sizeNum) {
      return Number(dangchuyen?.[coso]?.[String(sizeNum)] || 0);
    }

    function hasManocanh(coso, sizeNum) {
      return !!manocanh?.[coso]?.[String(sizeNum)];
    }

    const nhomhangRow = nhomhang
      ? (
        isAdmin
          ? `
    <div class="sq-vitri-action-row" data-coso="cs1" data-loai="nhomhang">
      <button type="button" class="sq-vitri-save-btn" data-coso="cs1" data-loai="nhomhang">Lưu nhóm</button>
      <span class="sq-vitri-label"></span>
      ${buildNhomHangInputHtml(nhomhang, "cs1")}
      <span class="sq-vitri-msg"></span>
    </div>
  `
          : `
    <div class="sq-vitri-action-row" data-coso="cs1" data-loai="nhomhang">
      <button type="button" class="sq-vitri-save-btn" disabled>Lưu nhóm</button>
      <span class="sq-vitri-label">Nhóm hàng:</span>
      <span class="sq-vitri-value-readonly">${nhomhang}</span>
      <span class="sq-vitri-msg"></span>
    </div>
  `
      )
      : `
    <div class="sq-vitri-action-row" data-coso="cs1" data-loai="nhomhang">
      <button type="button" class="sq-vitri-save-btn" data-coso="cs1" data-loai="nhomhang">Lưu nhóm</button>
      <span class="sq-vitri-label">Nhóm hàng:</span>
      ${buildNhomHangInputHtml("", "cs1")}
      <span class="sq-vitri-msg"></span>
    </div>
  `;

    const formRow = isAdmin
      ? `
    <div class="sq-vitri-action-row" data-loai="form">
      <button type="button" class="sq-vitri-save-btn sq-form-save-btn" data-loai="form">Lưu form</button>
      <span class="sq-vitri-label">Form:</span>
      <select class="sq-vitri-input sq-form-input" data-loai="form" style="min-width:120px;max-width:150px;">
        <option value="" ${!form ? "selected" : ""}>-- Chưa có --</option>
        <option value="RONG" ${form === "RONG" ? "selected" : ""}>RỘNG</option>
        <option value="VUA" ${form === "VUA" ? "selected" : ""}>VỪA</option>
        <option value="BO" ${form === "BO" ? "selected" : ""}>BÓ</option>
      </select>
      <span class="sq-vitri-msg"></span>
    </div>
  `
      : `
    <div class="sq-vitri-action-row" data-loai="form">
      <button type="button" class="sq-vitri-save-btn" disabled>Lưu form</button>
      <span class="sq-vitri-label">Form:</span>
      <span class="sq-vitri-value-readonly">${form || "--"}</span>
      <span class="sq-vitri-msg"></span>
    </div>
  `;

    function formatPrice(v) {
      if (!v) return "";
      return Number(v).toLocaleString("vi-VN");
    }

    function renderTonLech(tonRaw, lechRaw, coManocanh = false, dangChuyenQty = 0) {
      const ton = Number(tonRaw || 0);
      const lech = lechRaw === null || lechRaw === undefined
        ? null
        : Number(lechRaw);

      const dc = Number(dangChuyenQty || 0);

      if (
        (ton === 0 || !ton) &&
        (lech === null || lech === 0) &&
        !coManocanh &&
        !dc
      ) {
        return "";
      }

      const tonText = ton !== 0 ? String(ton) : "0";
      const cText = coManocanh
        ? `<span class="sq-mc">C</span>`
        : "";

      const dText = dc > 0
        ? `<span class="sq-dc" title="Đang chuyển: ${dc}">D</span>`
        : "";

      // Không có chênh lệch kiểm tồn thì giữ nguyên cách hiển thị cũ
      if (lech === null || lech === 0) {
        return ton !== 0 || coManocanh || dc
          ? `${cText}${dText}${tonText}`
          : "";
      }

      const sign = lech > 0 ? "+" : "";

      // Kết quả sau kiểm tồn
      const tonSauKiem = ton + lech;

      return `${cText}${dText}${tonText}<span class="sq-lech">${sign}${lech}</span><span class="sq-ton-result">=${tonSauKiem}</span>`;
    }

    // Chỉ hiển thị trả NCC; không tính lại tồn kho.
    function renderNhapTra(nhapRaw, traRaw) {
      const nhap = Number(nhapRaw || 0);
      const tra = Number(traRaw || 0);
      const nhapText = nhap ? String(nhap) : "";
      if (!tra || !Number.isFinite(tra)) return nhapText;
      const traText = tra > 0 ? `-${tra}` : `+${Math.abs(tra)}`;
      return `${nhapText}<span class="sq-tra-ncc"${nhapText ? "" : ' style="margin-left:0"'} title="Trả lại nhà cung cấp (số lượng ròng)">${traText}</span>`;
    }

    function renderSumTonLech(tonRaw, lechRaw) {
      const ton = Number(tonRaw || 0);
      const lech = Number(lechRaw || 0);

      if (!ton && !lech) return "";

      const tonText = ton ? String(ton) : "0";

      if (!lech) {
        return tonText;
      }

      const sign = lech > 0 ? "+" : "";
      const tonSauKiem = ton + lech;

      return `${tonText}<span class="sq-lech">${sign}${lech}</span><span class="sq-ton-result">=${tonSauKiem}</span>`;
    }

    if (!rows.length && !vitri_cs1 && !vitri_cs2) {
      return `
        <div class="sq-stock-popup" data-masp="${upper}">
          <span class="sq-close">✕</span>
          <div class="sq-stock-popup-header">Mã: ${upper}</div>
          <div>Không có dữ liệu tồn kho.</div>
        </div>`;
    }

    let sum1 = 0,
      sum2 = 0,
      sumLech1 = 0,
      sumLech2 = 0,
      sumBan1 = 0,
      sumBan2 = 0,
      sumNhap = 0,
      sumTraNcc = 0,
      sumTongBan = 0,     // ✅ THÊM
      sumTongTon = 0;

    // ===== Luôn hiển thị đủ các dòng size: 0, 38..46 (kể cả không có dữ liệu) =====
    const SIZE_ORDER = ["0", "38", "39", "40", "41", "42", "43", "44", "45", "46"];

    // Chỉ nhận SIZE CHUẨN tuyệt đối.
    //
    // Trước đây code dùng regex lấy "số đầu tiên", nên dữ liệu lịch sử lỗi như:
    //   "39/1", "39/1/1", "40/1/1/1"...
    // đều bị quy về size 39/40 rồi ghi đè lên dòng size chuẩn.
    //
    // Hậu quả:
    //   size 39 chuẩn có ton_cs2 = 3
    //   nhưng dòng rác "39/1/1..." có ton_cs2 = 0 chạy sau
    //   -> bySizeNum.set("39", rowRac)
    //   -> StockQuick hiển thị trắng/0 dù DB tồn đúng.
    //
    // Bản này chỉ chấp nhận:
    //   0, 38, 39, 40, ... 46
    // hoặc dạng normalize "size 39".
    const CANONICAL_SIZE_RE = /^(?:0|3[8-9]|4[0-6])$/;

    const bySizeNum = new Map();

    (rows || []).forEach((r) => {
      const raw = String(r.size ?? "").trim();
      const noPrefix = raw.replace(/^size\s+/i, "").trim();

      // Loại hoàn toàn size rác có '/', ',', text ghép...
      if (!CANONICAL_SIZE_RE.test(noPrefix)) return;

      // Nếu có trùng size chuẩn, ưu tiên dòng có dữ liệu tồn/nhập lớn hơn.
      const current = bySizeNum.get(noPrefix);

      if (!current) {
        bySizeNum.set(noPrefix, r);
        return;
      }

      const score = (x) =>
        Math.abs(Number(x?.ton_cs1 || 0)) +
        Math.abs(Number(x?.ton_cs2 || 0)) +
        Math.abs(Number(x?.tong_nhap || 0)) +
        Math.abs(Number(x?.tong_ban || 0));

      if (score(r) > score(current)) {
        bySizeNum.set(noPrefix, r);
      }
    });

    const body = SIZE_ORDER
      .map((sizeNum) => {
        const r = bySizeNum.get(sizeNum) || {
          size: "size " + sizeNum,
          ton_cs1: 0,
          ton_cs2: 0,
          lech_cs1: getLechTheoSize("cs1", sizeNum),
          lech_cs2: getLechTheoSize("cs2", sizeNum),
          ban_cs1: 0,
          ban_cs2: 0,
          tong_ban: 0,        // ✅ THÊM
          tong_nhap: 0,
          tong_tra_ncc: 0,
          tong_ton: 0,
        };

        if (r.lech_cs1 === undefined || r.lech_cs1 === null) {
          r.lech_cs1 = getLechTheoSize("cs1", sizeNum);
        }
        if (r.lech_cs2 === undefined || r.lech_cs2 === null) {
          r.lech_cs2 = getLechTheoSize("cs2", sizeNum);
        }

        const sizeLabel = displaySizeLabel(r.size);

        // cộng tổng (dòng thiếu dữ liệu sẽ là 0)
        sum1 += Number(r.ton_cs1 || 0);
        sum2 += Number(r.ton_cs2 || 0);
        sumLech1 += Number(r.lech_cs1 || 0);
        sumLech2 += Number(r.lech_cs2 || 0);
        sumBan1 += Number(r.ban_cs1 || 0);
        sumBan2 += Number(r.ban_cs2 || 0);
        sumNhap += Number(r.tong_nhap || 0);
        sumTraNcc += Number(r.tong_tra_ncc || 0);
        sumTongBan += Number(r.tong_ban || 0);   // ✅ THÊM

        const tonTong = Number(r.ton_cs1 || 0) + Number(r.ton_cs2 || 0);
        sumTongTon += tonTong;

        function getTonSauKiemLocal(tonRaw, lechRaw) {
          return Math.max(0, Number(tonRaw || 0) + Number(lechRaw || 0));
        }

        const ACCEPTED_STOCK_RULES_LOCAL = {
          1: [{ cs1: 0, cs2: 1 }],
          2: [{ cs1: 1, cs2: 1 }],
          3: [{ cs1: 1, cs2: 2 }],
          4: [
            { cs1: 1, cs2: 3 },
            { cs1: 2, cs2: 2 }
          ],
          5: [
            { cs1: 1, cs2: 4 },
            { cs1: 2, cs2: 3 },
            { cs1: 3, cs2: 2 }
          ],
          6: [
            { cs1: 2, cs2: 4 },
            { cs1: 3, cs2: 3 },
            { cs1: 4, cs2: 2 }
          ],
          7: [
            { cs1: 2, cs2: 5 },
            { cs1: 3, cs2: 4 },
            { cs1: 4, cs2: 3 },
            { cs1: 5, cs2: 2 }
          ]
        };

        function isAcceptedStockLocal(total, ton1, ton2) {
          const t = Number(total || 0);

          if (ACCEPTED_STOCK_RULES_LOCAL[t]) {
            return ACCEPTED_STOCK_RULES_LOCAL[t].some(r =>
              Number(r.cs1) === Number(ton1) &&
              Number(r.cs2) === Number(ton2)
            );
          }

          if (t <= 0) return true;

          const cs1 = Math.floor(t / 3);
          const cs2 = t - cs1;

          return Number(ton1) === cs1 && Number(ton2) === cs2;
        }

        const tonSauKiem1 = getTonSauKiemLocal(r.ton_cs1, r.lech_cs1);
        const tonSauKiem2 = getTonSauKiemLocal(r.ton_cs2, r.lech_cs2);
        const totalSauKiem = tonSauKiem1 + tonSauKiem2;
        function normSizeForDhck(v) {
          const s = String(v || "").replace(/^size\s+/i, "").trim();
          const m = s.match(/\d{1,2}/);
          return m ? m[0] : s;
        }

        const dhckSuggestions = (() => {
          try {
            if (window.DatHangChuyenKho?.calcSuggestionsFromPayloadForView) {
              return window.DatHangChuyenKho.calcSuggestionsFromPayloadForView(upper, payload) || [];
            }
          } catch (e) {
            console.warn("[StockQuickPopup] Không tính được gợi ý tô xanh:", e);
          }
          return [];
        })();

        const dhckSuggestKeySet = new Set(
          dhckSuggestions.map(x =>
            `${String(x.masp || upper).toUpperCase()}|${normSizeForDhck(x.size)}|${x.huong_chuyen}`
          )
        );

        const rowKey1v2 = `${upper}|${normSizeForDhck(sizeNum)}|1v2`;
        const rowKey2v1 = `${upper}|${normSizeForDhck(sizeNum)}|2v1`;

        const goiY1v2 =
          sizeNum !== "0" &&
          dhckSuggestKeySet.has(rowKey1v2);

        const goiY2v1 =
          sizeNum !== "0" &&
          dhckSuggestKeySet.has(rowKey2v1);

        let suggestClass = "";
        let suggestTitle = "Bấm để xem mã cùng nhóm cùng size";

        if (goiY1v2) {
          suggestClass = " sq-dhck-suggest-1v2";
          suggestTitle = "Gợi ý chuyển từ CS1 sang CS2";
        } else if (goiY2v1) {
          suggestClass = " sq-dhck-suggest-2v1";
          suggestTitle = "Gợi ý chuyển từ CS2 sang CS1";
        }

        return `
        <tr class="sq-open-similar-row${suggestClass}" data-size="${sizeNum}" title="${suggestTitle}">
          <td>
            <div class="sq-size-cell-inner">
              <span class="sq-size-label-text">${sizeLabel}</span>
              <span
                class="sq-discount-size-count loading"
                data-discount-size="${sizeNum}"
                title="Đang tải số mã giảm giá cùng nhóm..."
              >GG…</span>
            </div>
          </td>
          <td class="num sq-col-k1${isAdmin && Number(r.ton_cs1 || 0) < 0 ? " sq-cdv3-open" : ""}" ${isAdmin && Number(r.ton_cs1 || 0) < 0 ? 'data-cdv3-coso="cs1" tabindex="0" role="button" title="Bấm để cân đối trực tiếp"' : ""}>
  ${renderTonLech(r.ton_cs1, r.lech_cs1, hasManocanh("cs1", sizeNum), getDangChuyenQty("cs1", sizeNum))}
</td>
          <td class="num sq-col-k2${isAdmin && Number(r.ton_cs2 || 0) < 0 ? " sq-cdv3-open" : ""}" ${isAdmin && Number(r.ton_cs2 || 0) < 0 ? 'data-cdv3-coso="cs2" tabindex="0" role="button" title="Bấm để cân đối trực tiếp"' : ""}>
  ${renderTonLech(r.ton_cs2, r.lech_cs2, hasManocanh("cs2", sizeNum), getDangChuyenQty("cs2", sizeNum))}
</td>
          <td class="num sq-col-b1">${r.ban_cs1 ? r.ban_cs1 : ""}</td>
          <td class="num sq-col-b2">${r.ban_cs2 ? r.ban_cs2 : ""}</td>
          <td class="num sq-blue">${renderNhapTra(r.tong_nhap, r.tong_tra_ncc)}</td>
          <td class="num">${r.tong_ban ? r.tong_ban : ""}</td>
          <td class="num sq-red">${tonTong ? tonTong : ""}</td>
        </tr>`;
      })
      .join("");



    const sumRow = rows.length
      ? `
        <tr class="sum-row sq-hide-row" title="Bấm để đóng popup">
    <td>Tổng / Ẩn</td>
    <td class="num sq-col-k1">${renderSumTonLech(sum1, sumLech1)}</td>
<td class="num sq-col-k2">${renderSumTonLech(sum2, sumLech2)}</td>
    <td class="num sq-col-b1">${sumBan1 || ""}</td>
    <td class="num sq-col-b2">${sumBan2 || ""}</td>
    <td class="num sq-blue">${renderNhapTra(sumNhap, sumTraNcc)}</td>
    <td class="num">${sumTongBan || ""}</td>
    <td class="num sq-red"><button type="button" class="sq-ncc-open" title="Đặt hàng nhà cung cấp" style="color:inherit;font:inherit;background:none;border:0;padding:0;text-decoration:underline;cursor:pointer">${sumTongTon || "0"}</button></td>
  </tr>`
      : "";

    const vitriRowCs1 = vitri_cs1
      ? (
        isAdmin
          ? `
        <div class="sq-vitri-action-row" data-coso="cs1" data-loai="kho">
          <button type="button" class="sq-vitri-save-btn" data-coso="cs1" data-loai="kho">Kho CS1</button>
          <input
            type="text"
            class="sq-vitri-input"
            data-coso="cs1"
            data-loai="kho"
            value="${vitri_cs1}"
            placeholder="Nhập vị trí CS1"
            autocomplete="off"
          />
          <span class="sq-vitri-msg"></span>
        </div>
      `
          : `
        <div class="sq-vitri-action-row" data-coso="cs1" data-loai="kho">
          <button type="button" class="sq-vitri-save-btn" disabled>Kho CS1</button>
          <span class="sq-vitri-value-readonly">${vitri_cs1}</span>
          <span class="sq-vitri-msg"></span>
        </div>
      `
      )
      : `
        <div class="sq-vitri-action-row" data-coso="cs1" data-loai="kho">
          <button type="button" class="sq-vitri-save-btn" data-coso="cs1" data-loai="kho">Kho CS1</button>
          <input
            type="text"
            class="sq-vitri-input"
            data-coso="cs1"
            data-loai="kho"
            placeholder="Nhập vị trí CS1"
            autocomplete="off"
          />
          <span class="sq-vitri-msg"></span>
        </div>
      `;

    const vitriRowCs2 = vitri_cs2
      ? (
        isAdmin
          ? `
        <div class="sq-vitri-action-row" data-coso="cs2" data-loai="kho">
          <button type="button" class="sq-vitri-save-btn" data-coso="cs2" data-loai="kho">Kho CS2</button>
          <input
            type="text"
            class="sq-vitri-input"
            data-coso="cs2"
            data-loai="kho"
            value="${vitri_cs2}"
            placeholder="Nhập vị trí CS2"
            autocomplete="off"
          />
          <span class="sq-vitri-msg"></span>
        </div>
      `
          : `
        <div class="sq-vitri-action-row" data-coso="cs2" data-loai="kho">
          <button type="button" class="sq-vitri-save-btn" disabled>Kho CS2</button>
          <span class="sq-vitri-value-readonly">${vitri_cs2}</span>
          <span class="sq-vitri-msg"></span>
        </div>
      `
      )
      : `
        <div class="sq-vitri-action-row" data-coso="cs2" data-loai="kho">
          <button type="button" class="sq-vitri-save-btn" data-coso="cs2" data-loai="kho">Kho CS2</button>
          <input
            type="text"
            class="sq-vitri-input"
            data-coso="cs2"
            data-loai="kho"
            placeholder="Nhập vị trí CS2"
            autocomplete="off"
          />
          <span class="sq-vitri-msg"></span>
        </div>
      `;

    const baymauRowCs1 = baymau_cs1
      ? (
        isAdmin
          ? `
        <div class="sq-vitri-action-row" data-coso="cs1" data-loai="baymau">
          <button type="button" class="sq-vitri-save-btn" data-coso="cs1" data-loai="baymau">Mẫu CS1</button>
          <input
            type="text"
            class="sq-vitri-input"
            data-coso="cs1"
            data-loai="baymau"
            value="${baymau_cs1}"
            placeholder="Nhập vị trí bày mẫu CS1"
            autocomplete="off"
          />
          <span class="sq-vitri-msg"></span>
        </div>
      `
          : `
        <div class="sq-vitri-action-row" data-coso="cs1" data-loai="baymau">
          <button type="button" class="sq-vitri-save-btn" disabled>Mẫu CS1</button>
          <span class="sq-vitri-value-readonly">${baymau_cs1}</span>
          <span class="sq-vitri-msg"></span>
        </div>
      `
      )
      : `
        <div class="sq-vitri-action-row" data-coso="cs1" data-loai="baymau">
          <button type="button" class="sq-vitri-save-btn" data-coso="cs1" data-loai="baymau">Mẫu CS1</button>
          <input
            type="text"
            class="sq-vitri-input"
            data-coso="cs1"
            data-loai="baymau"
            placeholder="Nhập vị trí bày mẫu CS1"
            autocomplete="off"
          />
          <span class="sq-vitri-msg"></span>
        </div>
      `;

    const baymauRowCs2 = baymau_cs2
      ? (
        isAdmin
          ? `
        <div class="sq-vitri-action-row" data-coso="cs2" data-loai="baymau">
          <button type="button" class="sq-vitri-save-btn" data-coso="cs2" data-loai="baymau">Mẫu CS2</button>
          <input
            type="text"
            class="sq-vitri-input"
            data-coso="cs2"
            data-loai="baymau"
            value="${baymau_cs2}"
            placeholder="Nhập vị trí bày mẫu CS2"
            autocomplete="off"
          />
          <span class="sq-vitri-msg"></span>
        </div>
      `
          : `
        <div class="sq-vitri-action-row" data-coso="cs2" data-loai="baymau">
          <button type="button" class="sq-vitri-save-btn" disabled>Mẫu CS2</button>
          <span class="sq-vitri-value-readonly">${baymau_cs2}</span>
          <span class="sq-vitri-msg"></span>
        </div>
      `
      )
      : `
        <div class="sq-vitri-action-row" data-coso="cs2" data-loai="baymau">
          <button type="button" class="sq-vitri-save-btn" data-coso="cs2" data-loai="baymau">Mẫu CS2</button>
          <input
            type="text"
            class="sq-vitri-input"
            data-coso="cs2"
            data-loai="baymau"
            placeholder="Nhập vị trí bày mẫu CS2"
            autocomplete="off"
          />
          <span class="sq-vitri-msg"></span>
        </div>
      `;


    const discountEditorBlock = isAdmin
      ? `
        <div class="sq-discount-wrap">
          <div class="sq-discount-row">
            <span class="sq-discount-label">Giảm giá (%):</span>
            <input
              class="sq-discount-input"
              type="number"
              min="0"
              max="50"
              step="10"
              list="sq-discount-options"
              value="${giam_gia_pct == null ? "" : giam_gia_pct}"
              placeholder="Trống = theo luật"
              inputmode="numeric"
              autocomplete="off"
            />
            <datalist id="sq-discount-options">
              <option value="0" label="0 = khóa luật xả"></option>
              <option value="10"></option>
              <option value="20"></option>
              <option value="30"></option>
              <option value="50"></option>
            </datalist>
            <span class="sq-discount-msg"></span>
          </div>
        </div>
      `
      : `
        <div class="sq-discount-wrap">
          <div class="sq-discount-row">
            <span class="sq-discount-label">Giảm giá:</span>
            <span class="sq-vitri-value-readonly">${
              giam_gia_pct == null
                ? "Theo luật xả"
                : giam_gia_pct === 0
                  ? "0% · Khóa luật xả"
                  : `${giam_gia_pct}% · Admin`
            }</span>
          </div>
        </div>
      `;

    const vitriEditorBlock = `
  <div class="sq-vitri-actions-wrap">
    ${vitriRowCs1}
    ${baymauRowCs1}
    ${vitriRowCs2}
    ${baymauRowCs2}
    ${nhomhangRow}
    ${formRow}
    ${discountEditorBlock}
  </div>
`;

    const imgUrl = IMG_BASE + upper + ".JPG";
    const imgBlock = `
      <div class="sq-img-wrapper" data-masp="${upper}">
        <img src="${imgUrl}"
             alt="${upper}"
             onerror="this.parentElement.style.display='none';" />
      </div>`;

    return `
      <div class="sq-stock-popup" data-masp="${upper}">
        <span class="sq-close">✕</span>
        <div class="sq-stock-popup-header">
  <span class="sq-title-text">
  <span class="sq-title-masp" data-masp="${upper}" title="Bấm để xem Phát sinh 90 ngày">${upper}</span>
${mau_khac ? ` / ${buildOtherColorLinksHtml(upper, mau_khac)}` : ""}
${nhomhang ? ` / ${nhomhang}` : ""}
${giale ? ` / <span class="sq-title-price">${formatShortPrice(giale)}</span>` : ""}${nhacc ? ` / <span class="sq-title-nhacc">${nhacc}</span>` : ""} - ${nhap_dau_ma || "--"} - ${nhap_cuoi_ma || "--"}${formatGiaNhapAn(gianhap) ? `-${formatGiaNhapAn(gianhap)}` : ""}
${thongTinKiem ? ` / Kiểm: ${thongTinKiem}` : ""}
</span>
  <button class="sq-photo-btn" type="button" title="Copy mã & mở trang up ảnh nhanh">📷 Chụp ảnh/copy</button>
</div>

        <div class="sq-stock-layout">
          <div class="sq-stock-table-wrapper">
            <table>
                            <thead>
                <tr>
                  <th class="sq-dhck-open" title="Bấm để tạo đặt hàng chuyển kho khẩn cấp">Size / Đặt khẩn</th>
                  <th class="sq-col-k1 sq-ktk-open" data-ktk-coso="cs1" title="Bấm để kiểm tồn nhanh CS1">tk1</th>
<th class="sq-col-k2 sq-ktk-open" data-ktk-coso="cs2" title="Bấm để kiểm tồn nhanh CS2">tk2</th>
                  <th class="sq-col-b1"><button type="button" class="sq-ccn-open" data-ccn-coso="cs1" title="Tạo phiếu chuyển CS1 → CS2" aria-label="Tạo phiếu chuyển CS1 sang CS2" style="color:inherit;font:inherit;background:none;border:0;padding:0;text-decoration:underline;cursor:pointer">B1</button></th>
                  <th class="sq-col-b2"><button type="button" class="sq-ccn-open" data-ccn-coso="cs2" title="Tạo phiếu chuyển CS2 → CS1" aria-label="Tạo phiếu chuyển CS2 sang CS1" style="color:inherit;font:inherit;background:none;border:0;padding:0;text-decoration:underline;cursor:pointer">B2</button></th>
                  <th class="sq-blue">Tnhập</th>
                  <th>Tban</th>
                  <th class="sq-red"><button type="button" class="sq-ncc-open" title="Đặt hàng nhà cung cấp" style="color:inherit;font:inherit;background:none;border:0;padding:0;text-decoration:underline;cursor:pointer">Ttồn</button></th>
                </tr>
              </thead>
              <tbody>
                ${body}
                ${sumRow}
              </tbody>
            </table>
          </div>
          ${imgBlock}
        </div>
        ${vitriEditorBlock}
      </div>`;
  }

  function openFullSizeImage(imgSrc, altText = "") {
    if (!imgSrc) return;

    document.querySelectorAll(".sq-image-fullscreen").forEach(el => el.remove());

    const overlay = document.createElement("div");
    overlay.className = "sq-image-fullscreen";
    overlay.innerHTML = `
      <div class="sq-image-zoom-tools" title="Cuộn con lăn để zoom, giữ chuột trái để kéo ảnh">
        <button type="button" class="sq-image-zoom-out" aria-label="Thu nhỏ">−</button>
        <span class="sq-image-zoom-value">100%</span>
        <button type="button" class="sq-image-zoom-in" aria-label="Phóng to">+</button>
        <button type="button" class="sq-image-zoom-reset" aria-label="Đặt lại ảnh">↺</button>
        <span class="sq-image-zoom-hint">Lăn chuột để zoom · kéo để xem</span>
      </div>
      <span class="sq-image-fullscreen-close">×</span>
      <img src="${imgSrc}" alt="${altText}" draggable="false">
    `;

    const img = overlay.querySelector("img");
    const zoomValue = overlay.querySelector(".sq-image-zoom-value");
    const btnZoomIn = overlay.querySelector(".sq-image-zoom-in");
    const btnZoomOut = overlay.querySelector(".sq-image-zoom-out");
    const btnReset = overlay.querySelector(".sq-image-zoom-reset");

    const isTouch = isTouchDevice();
    const MIN_SCALE = 1;
    const MAX_SCALE = 6;
    const STEP = 0.25;

    let scale = 1;
    let translateX = 0;
    let translateY = 0;
    let dragging = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let dragBaseX = 0;
    let dragBaseY = 0;

    function clampScale(v) {
      return Math.min(MAX_SCALE, Math.max(MIN_SCALE, v));
    }

    function applyTransform() {
      if (scale <= 1) {
        scale = 1;
        translateX = 0;
        translateY = 0;
        overlay.classList.remove("sq-zoomed");
      } else {
        overlay.classList.add("sq-zoomed");
      }

      img.style.transform =
        `translate3d(${translateX}px, ${translateY}px, 0) scale(${scale})`;

      if (zoomValue) {
        zoomValue.textContent = `${Math.round(scale * 100)}%`;
      }
    }

    function setScale(nextScale) {
      const oldScale = scale;
      scale = clampScale(nextScale);

      // Khi zoom từ mức 100% thì luôn bắt đầu ở tâm ảnh.
      // Khi thu nhỏ dần, giảm cả độ lệch để ảnh không bị "trôi" khỏi màn hình.
      if (scale < oldScale && oldScale > 1) {
        const ratio = (scale - 1) / (oldScale - 1);
        translateX *= Math.max(0, ratio);
        translateY *= Math.max(0, ratio);
      }

      applyTransform();
    }

    function resetZoom() {
      scale = 1;
      translateX = 0;
      translateY = 0;
      applyTransform();
    }

    // PC: lăn con lăn chuột để zoom.
    overlay.addEventListener("wheel", (e) => {
      if (isTouch) return;

      e.preventDefault();
      e.stopPropagation();

      const factor = e.deltaY < 0 ? 1.15 : (1 / 1.15);
      setScale(scale * factor);
    }, { passive: false });

    // PC: double click ảnh = 100% <-> 250%.
    img.addEventListener("dblclick", (e) => {
      if (isTouch) return;

      e.preventDefault();
      e.stopPropagation();

      if (scale > 1) {
        resetZoom();
      } else {
        setScale(2.5);
      }
    });

    // PC: giữ chuột trái để kéo ảnh sau khi zoom.
    img.addEventListener("mousedown", (e) => {
      if (isTouch || e.button !== 0 || scale <= 1) return;

      e.preventDefault();
      e.stopPropagation();

      dragging = true;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      dragBaseX = translateX;
      dragBaseY = translateY;
      overlay.classList.add("sq-dragging");
    });

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);

    function onMouseMove(e) {
      if (!dragging) return;

      e.preventDefault();
      translateX = dragBaseX + (e.clientX - dragStartX);
      translateY = dragBaseY + (e.clientY - dragStartY);
      applyTransform();
    }

    function onMouseUp() {
      if (!dragging) return;
      dragging = false;
      overlay.classList.remove("sq-dragging");
    }

    function cleanupAndClose() {
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
      overlay.remove();

      // chống click đóng ảnh làm đóng luôn popup tồn kho
      lastStockQuickOpenAt = Date.now();
    }

    btnZoomIn?.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      setScale(scale + STEP);
    });

    btnZoomOut?.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      setScale(scale - STEP);
    });

    btnReset?.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      resetZoom();
    });

    // Bấm nền tối hoặc nút X để đóng.
    // Trên điện thoại giữ hành vi cũ: bấm vào chính ảnh cũng đóng.
    overlay.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();

      const clickBackdrop = e.target.classList.contains("sq-image-fullscreen");
      const clickClose = e.target.classList.contains("sq-image-fullscreen-close");
      const clickImageOnTouch = isTouch && e.target.tagName === "IMG";

      if (clickBackdrop || clickClose || clickImageOnTouch) {
        cleanupAndClose();
      }
    }, true);

    // ESC đóng trình xem ảnh trên PC.
    function onKeyDown(e) {
      if (e.key === "Escape") {
        document.removeEventListener("keydown", onKeyDown);
        cleanupAndClose();
      }
    }
    document.addEventListener("keydown", onKeyDown);

    document.body.appendChild(overlay);
    applyTransform();
  }

  function hideAllPopups() {
    document.querySelectorAll(".sq-stock-popup.show").forEach((p) => {
      p.classList.remove("show");
    });
  }

  function openKiemTonNhanhFromPopup(maspRaw, cosoRaw) {
    const masp = String(maspRaw || "").trim().toUpperCase();
    const coso = String(cosoRaw || "").trim().toLowerCase();

    if (!masp) return;

    const page =
      coso === "cs2"
        ? "kiem_tonkho_cs2.html"
        : "kiem_tonkho_cs1.html";

    const url =
      "https://app.hoantuyet.vn/" +
      page +
      "?masp=" +
      encodeURIComponent(masp);

    window.open(url, "_blank");
  }

  // SQ V4.16: B1/B2 chỉ mở phiếu mới; không ghi kho, không gửi size/SL.
  function bindChuyenChiNhanhHeaderActions(popup) {
    popup.querySelectorAll("thead .sq-ccn-open[data-ccn-coso]").forEach(btn => {
      btn.addEventListener("click", e => {
        e.preventDefault();
        e.stopPropagation();
        const masp = String(popup.dataset.masp || "").trim().toUpperCase();
        const coso = btn.dataset.ccnCoso;
        const page = { cs1: "ccn1v2cs1.html", cs2: "ccn2v1cs2.html" }[coso];
        if (!masp || !page) return;
        const url = new URL("/" + page, window.location.origin);
        url.searchParams.set("tu_stockquick", "1");
        url.searchParams.set("masp", masp);
        url.searchParams.set("diadiem", coso);
        window.open(url.href, "_blank", "noopener");
      });
    });
  }

  function bindKiemTonHeaderActions(popup) {
    if (!popup) return;

    popup.querySelectorAll(".sq-ktk-open[data-ktk-coso]").forEach((th) => {
      th.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();

        const masp = String(popup.dataset.masp || "").trim().toUpperCase();
        const coso = String(th.dataset.ktkCoso || "").trim().toLowerCase();

        openKiemTonNhanhFromPopup(masp, coso);
      });
    });
  }

  function bindColorLinks(popup) {

    if (!popup) return;

    popup.querySelectorAll(".sq-color-link[data-color-masp]")
      .forEach(link => {

        link.addEventListener("click", async (e) => {

          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();

          const targetMasp = String(
            link.dataset.colorMasp || ""
          ).trim().toUpperCase();

          if (!targetMasp) return;

          await ensurePopup(document.body, targetMasp);
        });
      });
  }


  function pickDiscountSize() {
    return new Promise((resolve) => {
      document.querySelectorAll(".sq-discount-size-backdrop").forEach(el => el.remove());

      const overlay = document.createElement("div");
      overlay.className = "sq-discount-size-backdrop";

      const sizes = ["0", "38", "39", "40", "41", "42", "43", "44", "45", "46"];

      overlay.innerHTML = `
        <div class="sq-discount-size-card">
          <div class="sq-discount-size-title">Chọn size cần tìm hàng giảm giá</div>
          <div class="sq-discount-size-grid">
            ${sizes.map(s => `<button type="button" class="sq-discount-size-btn" data-size="${s}">${s}</button>`).join("")}
          </div>
          <button type="button" class="sq-discount-cancel-btn">Hủy</button>
        </div>
      `;

      overlay.addEventListener("click", (e) => {
        if (e.target === overlay) {
          overlay.remove();
          resolve(null);
        }
      });

      overlay.querySelectorAll(".sq-discount-size-btn").forEach(btn => {
        btn.addEventListener("click", () => {
          const size = String(btn.dataset.size || "").trim();
          overlay.remove();
          resolve(size || null);
        });
      });

      overlay.querySelector(".sq-discount-cancel-btn")?.addEventListener("click", () => {
        overlay.remove();
        resolve(null);
      });

      document.body.appendChild(overlay);
    });
  }

  async function ensureStockQuickSimilarReady(maxWaitMs = 2500) {
    if (window.StockQuickSimilar) return true;

    let script = document.querySelector('script[data-stockquick-similar="1"]');

    if (!script) {
      script = document.createElement("script");
      script.src = "/scripts/stockQuickSimilar.js?v=20260912-rule-v31";
      script.dataset.stockquickSimilar = "1";
      document.head.appendChild(script);
    }

    const start = Date.now();
    while (Date.now() - start < maxWaitMs) {
      if (window.StockQuickSimilar) return true;
      await new Promise(r => setTimeout(r, 100));
    }

    return !!window.StockQuickSimilar;
  }


  function detectStockQuickBranch() {
    const path = String(window.location.pathname || "").toLowerCase();

    if (path.includes("cs1")) return "cs1";
    if (path.includes("cs2")) return "cs2";

    const candidates = [
      sessionStorage.getItem("diadiem"),
      localStorage.getItem("diadiem"),
      window.diadiem,
      document.getElementById("diadiem")?.value
    ];

    for (const value of candidates) {
      const v = String(value || "").trim().toLowerCase();

      if (v === "cs1" || v === "cs2") return v;
    }

    return "";
  }

  async function loadDiscountSizeSummaryInBackground(popup, payload) {
    if (!popup || !payload?.nhomhang) return;

    const badges = popup.querySelectorAll(
      ".sq-discount-size-count[data-discount-size]"
    );

    if (!badges.length) return;

    const branch = detectStockQuickBranch();

    if (!branch) {
      badges.forEach(el => el.remove());
      return;
    }

    const ready = await ensureStockQuickSimilarReady();

    if (
      !ready ||
      typeof window.StockQuickSimilar?.getDiscountSizeSummary !== "function"
    ) {
      badges.forEach(el => el.remove());
      return;
    }

    try {
      const result = await window.StockQuickSimilar.getDiscountSizeSummary({
        masp: String(popup.dataset.masp || "").trim().toUpperCase(),
        nhomhang: String(payload.nhomhang || "").trim(),
        denNgay: getDenNgay(),
        branch
      });

      const summary = result?.summary || {};

      badges.forEach(el => {
        const size = String(el.dataset.discountSize || "").trim();
        const count = Number(summary[size] || 0);

        el.classList.remove("loading");

        if (count <= 0) {
          el.style.display = "none";
          el.textContent = "";
          return;
        }

        el.style.display = "inline-block";
        el.textContent = `GG${count}`;
        el.title =
          `${count} mã giảm giá cùng nhóm còn size ${size} tại ${branch.toUpperCase()}`;
      });
    } catch (err) {
      console.warn(
        "[StockQuickPopup] Không tải được tổng hợp hàng giảm giá theo size:",
        err
      );
      badges.forEach(el => el.remove());
    }
  }

  function bindDiscountSizeCountActions(popup, payload) {
    if (!popup) return;

    popup.querySelectorAll(
      ".sq-discount-size-count[data-discount-size]"
    ).forEach(el => {
      if (el.dataset.discountCountBound === "1") return;
      el.dataset.discountCountBound = "1";

      el.addEventListener("click", async e => {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();

        if (String(el.textContent || "").trim() === "GG…") return;

        const size = String(el.dataset.discountSize || "").trim();
        if (!size) return;

        const ready = await ensureStockQuickSimilarReady();

        if (
          !ready ||
          typeof window.StockQuickSimilar?.openDiscountFromPopup !== "function"
        ) {
          alert("Module xem hàng giảm giá chưa sẵn sàng. Vui lòng tải lại trang.");
          return;
        }

        await window.StockQuickSimilar.openDiscountFromPopup({
          masp: String(popup.dataset.masp || "").trim().toUpperCase(),
          size,
          nhomhang: String(
            payload?.nhomhang ||
            popup.dataset.nhomhang ||
            ""
          ).trim(),
          form: String(payload?.form || popup.dataset.form || "").trim().toUpperCase(),
          denNgay: getDenNgay()
        });
      });
    });
  }

  function bindDiscountActions(popup, payload) {
    if (!popup) return;

    const input = popup.querySelector(".sq-discount-input");
    const msgEl = popup.querySelector(".sq-discount-msg");

    if (input && input.dataset.discountBound !== "1") {
      input.dataset.discountBound = "1";
      let lastSaved = String(payload?.giam_gia_pct == null ? "" : payload.giam_gia_pct);

      const runSave = async () => {
        if (!getIsAdminLocal()) {
          alert("Chỉ quản lý mới được thay đổi giảm giá.");
          input.value = lastSaved;
          return;
        }

        const raw = String(input.value || "").trim();
        const pct = raw === "" ? null : Number(raw);

        if (pct !== null && ![0, 10, 20, 30, 50].includes(pct)) {
          alert(
            "Chỉ được nhập 0, 10, 20, 30 hoặc 50.\n" +
            "0 = KHÓA luật xả, sản phẩm không giảm giá.\n" +
            "Để trống = bỏ can thiệp Admin và tiếp tục theo luật xả tự động."
          );
          input.value = lastSaved;
          input.focus();
          input.select();
          return;
        }

        if (raw === lastSaved) return;

        const masp = String(popup.dataset.masp || "").trim().toUpperCase();
        const actionText =
          pct === null
            ? `bỏ can thiệp Admin cho sản phẩm ${masp} và cho sản phẩm tiếp tục theo luật xả tự động`
            : pct === 0
              ? `đặt 0% cho sản phẩm ${masp} để KHÓA luật xả tự động`
              : `lưu mức giảm Admin ${pct}% cho sản phẩm ${masp}`;

        const ok = window.confirm(`Bạn có muốn ${actionText} không?`);
        if (!ok) {
          input.value = lastSaved;
          return;
        }

        input.disabled = true;
        if (msgEl) {
          msgEl.textContent = "Đang lưu...";
          msgEl.className = "sq-discount-msg";
        }

        const rs = await saveDiscountNhanh(masp, pct);

        input.disabled = false;

        if (rs?.ok) {
          lastSaved = pct === null ? "" : String(pct);
          input.value = lastSaved;
          payload.giam_gia_pct = pct;

          try {
            window.StockQuickSimilar?.clearDiscountSizeSummaryCache?.();
          } catch (_) { }

          if (msgEl) {
            msgEl.textContent =
              rs.message ||
              (pct === null
                ? "Đã chuyển về theo luật xả"
                : pct === 0
                  ? "Đã khóa luật xả (0%)"
                  : `Đã lưu Admin ${pct}%`);
            msgEl.className = "sq-discount-msg ok";
          }
          return;
        }

        input.value = lastSaved;
        if (msgEl) {
          msgEl.textContent = rs?.message || "Lưu giảm giá thất bại";
          msgEl.className = "sq-discount-msg err";
        }
      };

      input.addEventListener("change", runSave);
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          e.stopPropagation();
          input.blur();
        }
      });
      input.addEventListener("click", e => e.stopPropagation());
    }

  }

  function bindFormAction(popup) {
    if (!popup) return;
    const row = popup.querySelector('.sq-vitri-action-row[data-loai="form"]');
    if (!row) return;
    const btn = row.querySelector('.sq-form-save-btn');
    const input = row.querySelector('.sq-form-input');
    const msgEl = row.querySelector('.sq-vitri-msg');
    if (!btn || !input) return;

    const runSave = async () => {
      if (!getIsAdminLocal()) {
        if (msgEl) {
          msgEl.textContent = "Chỉ admin được phép sửa form";
          msgEl.className = "sq-vitri-msg err";
        }
        return;
      }

      const masp = String(popup.dataset.masp || "").trim().toUpperCase();
      const formValue = String(input.value || "").trim().toUpperCase();
      btn.disabled = true;
      const oldText = btn.textContent;
      btn.textContent = "Đang lưu...";
      if (msgEl) { msgEl.textContent = ""; msgEl.className = "sq-vitri-msg"; }

      const rs = await saveFormNhanh(masp, formValue);
      btn.disabled = false;
      btn.textContent = oldText;

      if (rs?.ok) {
        const formMoi = String(rs.form_moi || "").trim().toUpperCase();
        input.value = formMoi;
        popup.dataset.form = formMoi;
        if (msgEl) {
          msgEl.textContent = rs.message || "Đã lưu form";
          msgEl.className = "sq-vitri-msg ok";
        }
        return;
      }

      if (msgEl) {
        msgEl.textContent = rs?.message || "Lưu form thất bại";
        msgEl.className = "sq-vitri-msg err";
      }
      input.focus();
    };

    btn.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); runSave(); });
    input.addEventListener("click", (e) => e.stopPropagation());
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); runSave(); }
    });
  }


  const sqGroupSaveHandlers = new WeakMap();

  function bindNhomHangDropdown(popup) {
    if (!popup) return;
    popup.querySelectorAll('.sq-vitri-action-row[data-loai="nhomhang"]').forEach(row => {
      const input = row.querySelector(".sq-group-input");
      const dropdown = row.querySelector(".sq-group-dropdown");
      if (!input || !dropdown || input.dataset.groupBound === "1") return;

      input.dataset.groupBound = "1";
      let options = [];
      let filtered = [];
      let activeIndex = -1;
      let loaded = false;
      let closeTimer = null;

      const showStatus = (text, err = false) => {
        dropdown.innerHTML = `<div class="sq-group-status${err ? " err" : ""}">${escapeHtmlAttr(text)}</div>`;
        dropdown.classList.add("show");
        input.setAttribute("aria-expanded", "true");
      };

      const render = () => {
        if (!loaded) return;
        const q = normalizeNhomHangSearch(input.value);
        filtered = options.filter(r => !q || normalizeNhomHangSearch(r.code).includes(q) || normalizeNhomHangSearch(r.name).includes(q));
        if (q) filtered.sort((a,b) => {
          const rank = r => normalizeNhomHangSearch(r.code) === q ? 0 : normalizeNhomHangSearch(r.code).startsWith(q) ? 1 : normalizeNhomHangSearch(r.name).startsWith(q) ? 2 : 3;
          return rank(a) - rank(b);
        });
        if (!filtered.length) {
          activeIndex = -1;
          showStatus("Không có mã hoặc tên nhóm phù hợp", true);
          return;
        }
        if (activeIndex < 0 || activeIndex >= filtered.length) activeIndex = 0;
        dropdown.innerHTML = filtered.map((r, idx) => `
          <div class="sq-group-option${idx === activeIndex ? " active" : ""}" role="option" data-group="${escapeHtmlAttr(r.code)}"><span class="sq-group-code">${escapeHtmlAttr(r.code)}</span>${r.name ? `<span class="sq-group-name">${escapeHtmlAttr(r.name)}</span>` : ""}</div>
        `).join("");
        dropdown.classList.add("show");
        input.setAttribute("aria-expanded", "true");
      };

      const ensureLoaded = async () => {
        showStatus("Đang tải danh mục nhóm hàng...");
        try {
          options = await loadNhomHangOptions(false);
          loaded = true;
          render();
        } catch (err) {
          loaded = false;
          showStatus("Lỗi tải dmnhomhang: " + (err?.message || err), true);
        }
      };

      const close = () => {
        dropdown.classList.remove("show");
        input.setAttribute("aria-expanded", "false");
        activeIndex = -1;
      };

      const selectCode = code => {
        const selected = normalizeNhomHangCode(code);
        if (!options.some(r => r.code === selected) || !input.isConnected) return;
        if (closeTimer) clearTimeout(closeTimer);
        input.value = selected;
        close();
        // Dùng chính handler của nút Lưu nhóm, không giả lập click DOM.
        if (getIsAdminLocal()) {
          const save = sqGroupSaveHandlers.get(input);
          if (save) void save();
        } else {
          input.focus();
        }
      };

      const refreshActive = () => {
        dropdown.querySelectorAll(".sq-group-option").forEach((el, idx) => {
          el.classList.toggle("active", idx === activeIndex);
          if (idx === activeIndex) el.scrollIntoView({block:"nearest"});
        });
      };

      input.addEventListener("focus", () => { if (closeTimer) clearTimeout(closeTimer); loaded ? render() : ensureLoaded(); });
      input.addEventListener("click", e => { e.stopPropagation(); loaded ? render() : ensureLoaded(); });
      input.addEventListener("input", () => { activeIndex = 0; loaded ? render() : ensureLoaded(); });

      input.addEventListener("keydown", e => {
        const open = dropdown.classList.contains("show");
        if (e.key === "ArrowDown") {
          e.preventDefault(); e.stopPropagation();
          if (!open) { loaded ? render() : ensureLoaded(); return; }
          if (filtered.length) { activeIndex = (activeIndex + 1 + filtered.length) % filtered.length; refreshActive(); }
          return;
        }
        if (e.key === "ArrowUp") {
          e.preventDefault(); e.stopPropagation();
          if (!open) { loaded ? render() : ensureLoaded(); return; }
          if (filtered.length) { activeIndex = (activeIndex - 1 + filtered.length) % filtered.length; refreshActive(); }
          return;
        }
        if (e.key === "Enter" && open && filtered.length) {
          e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
          selectCode(filtered[Math.max(0, activeIndex)].code);
          return;
        }
        if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); }
      }, true);

      // Giữ focus khi dùng chuột; không chọn khi bắt đầu cuộn trên màn hình cảm ứng.
      dropdown.addEventListener("mousedown", e => {
        if (e.target.closest(".sq-group-option[data-group]")) e.preventDefault();
      });
      const chooseOption = e => {
        const opt = e.target.closest(".sq-group-option[data-group]");
        if (!opt || !dropdown.classList.contains("show")) return;
        e.preventDefault();
        e.stopPropagation();
        selectCode(opt.dataset.group);
      };
      // Chuột: chọn ngay khi pointerdown; click là đường dự phòng và hỗ trợ chạm.
      dropdown.addEventListener("pointerdown", e => {
        if (e.pointerType === "mouse" && e.button === 0) chooseOption(e);
      }, true);
      dropdown.addEventListener("click", chooseOption, true);
      input.addEventListener("blur", () => { closeTimer = setTimeout(close, 250); });
    });
  }

  function bindVitriActions(popup) {
    if (!popup) return;

    const actionRows = popup.querySelectorAll(".sq-vitri-action-row");

    actionRows.forEach((row) => {
      const btn = row.querySelector(".sq-vitri-save-btn[data-coso]");
      const input = row.querySelector(".sq-vitri-input[data-coso]");
      const msgEl = row.querySelector(".sq-vitri-msg");
      const coso = row.dataset.coso || (btn ? btn.dataset.coso : "");
      const loai = row.dataset.loai || (btn ? btn.dataset.loai : "kho") || "kho";

      if (!btn || !input || !coso) return;
      // Sau khi lưu, bindVitriActions được gọi lại. Không bind trùng nút nhóm.
      if (loai === "nhomhang") {
        if (btn.dataset.sqGroupSaveBound === "1") return;
        btn.dataset.sqGroupSaveBound = "1";
      }
      let groupSaving = false;

      const performSave = async () => {
        const masp = String(popup.dataset.masp || "").trim().toUpperCase();
        let vitri = String(input.value || "").trim();

        if (loai === "nhomhang") {
          vitri = normalizeNhomHangCode(vitri);
          input.value = vitri;
          if (vitri) {
            let nhomList;
            try {
              nhomList = await loadNhomHangOptions(false);
            } catch (err) {
              if (msgEl) { msgEl.textContent = "Không đọc được danh mục dmnhomhang"; msgEl.className = "sq-vitri-msg err"; }
              input.focus();
              return;
            }
            if (!nhomList.some(r => r.code === vitri)) {
              if (msgEl) { msgEl.textContent = "Mã nhóm không có trong dmnhomhang"; msgEl.className = "sq-vitri-msg err"; }
              input.focus(); input.select();
              input.dispatchEvent(new Event("input", { bubbles:true }));
              return;
            }
          }
        }

        const nhan =
          loai === "baymau"
            ? "vị trí bày mẫu"
            : loai === "nhomhang"
              ? "nhóm hàng"
              : "vị trí";

        const isAdminNow = getIsAdminLocal();

        if (!vitri && !isAdminNow) {
          if (msgEl) {
            msgEl.textContent = `Chưa nhập ${nhan}`;
            msgEl.className = "sq-vitri-msg err";
          }
          input.focus();
          input.select();
          return;
        }

        btn.disabled = true;
        const oldBtnText = btn.textContent;
        btn.textContent = "Đang lưu...";

        if (msgEl) {
          msgEl.textContent = "";
          msgEl.className = "sq-vitri-msg";
        }

        const rs = await saveVitriNhanh(masp, coso, vitri, loai);

        if (rs && rs.ok) {
          const vitriMoi = String(
            Object.prototype.hasOwnProperty.call(rs, "vitri_moi") ? rs.vitri_moi : vitri
          ).trim();

          if (loai === "nhomhang") popup.dataset.nhomhang = vitriMoi;
          const isAdminNow = getIsAdminLocal();
          const btnLabel =
            loai === "baymau"
              ? `Mẫu ${coso.toUpperCase()}`
              : loai === "nhomhang"
                ? "Lưu nhóm"
                : `Kho ${coso.toUpperCase()}`;

          if (isAdminNow) {
            row.innerHTML = `
      <button type="button" class="sq-vitri-save-btn" data-coso="${coso}" data-loai="${loai}">${btnLabel}</button>
      ${loai === "nhomhang"
        ? buildNhomHangInputHtml(vitriMoi, coso)
        : `
          <input
            type="text"
            class="sq-vitri-input"
            data-coso="${coso}"
            data-loai="${loai}"
            value="${escapeHtmlAttr(vitriMoi)}"
            autocomplete="off"
          />
        `
      }
      <span class="sq-vitri-msg ok">${rs.message || "Đã lưu"}</span>
    `;
            bindVitriActions(popup);
            bindNhomHangDropdown(popup);
            bindColorLinks(popup);
            return;
          }

          const readonlyHtml = `
    <button type="button" class="sq-vitri-save-btn" disabled>${btnLabel}</button>
    <span class="sq-vitri-coso">${coso.toUpperCase()}:</span>
    <span class="sq-vitri-value-readonly">${vitriMoi || ""}</span>
    <span class="sq-vitri-msg ok">${rs.message || "Đã lưu"}</span>
  `;

          row.innerHTML = readonlyHtml;
          return;
        }

        btn.disabled = false;
        btn.textContent = oldBtnText;

        if (msgEl) {
          msgEl.textContent =
            (rs && rs.message)
              ? rs.message
              : (loai === "baymau"
                ? "Lưu kho bày mẫu thất bại"
                : loai === "nhomhang"
                  ? "Lưu nhóm thất bại"
                  : "Lưu kho thất bại");
          msgEl.className = "sq-vitri-msg err";
        }

        input.focus();
        input.select();
      };

      const runSave = async () => {
        if (loai !== "nhomhang") return performSave();
        if (groupSaving || btn.disabled) return;
        groupSaving = true;
        try { await performSave(); }
        finally { groupSaving = false; }
      };

      if (loai === "nhomhang") sqGroupSaveHandlers.set(input, runSave);

      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        runSave();
      });

      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          if (loai === "nhomhang" && row.querySelector(".sq-group-dropdown.show")) return;
          e.preventDefault();
          e.stopPropagation();
          runSave();
        }
      });
    });
  }

  let lastStockQuickOpenAt = 0;


  // ===== Auto-fit độ rộng cột theo nội dung (giống Excel) =====
  function autoFitTableColumns(table, opts = {}) {
    const {
      minPx = 70,
      maxPx = 420,
      paddingPx = 28,
      // cột cho phép xuống dòng: giới hạn nhỏ hơn để không "ăn" hết popup
      wrapColumns = new Set(["Sai"]),
      wrapMaxPx = 260,
    } = opts;

    if (!table) return;

    // Canvas để đo độ rộng chữ theo font thật
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");

    const getFont = (el) => {
      const s = window.getComputedStyle(el);
      return `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
    };

    const rows = Array.from(table.rows);
    if (!rows.length) return;

    const headerCells = Array.from(rows[0].cells || []);
    const colCount = headerCells.length;
    if (!colCount) return;

    const headers = headerCells.map((th) => (th.textContent || "").trim());

    // Tạo colgroup để set width
    let colgroup = table.querySelector("colgroup");
    if (!colgroup) {
      colgroup = document.createElement("colgroup");
      table.insertBefore(colgroup, table.firstChild);
    }
    while (colgroup.children.length < colCount) colgroup.appendChild(document.createElement("col"));

    for (let c = 0; c < colCount; c++) {
      const headerName = headers[c] || "";
      const isWrap = wrapColumns.has(headerName);

      let maxW = 0;

      for (let r = 0; r < rows.length; r++) {
        const cell = rows[r].cells[c];
        if (!cell) continue;

        ctx.font = getFont(cell);

        const raw = (cell.textContent || "").trim();
        // nếu cell có nhiều dòng (vd: cột Sai), đo dòng dài nhất
        const parts = raw.split("\n").map((s) => s.trim()).filter(Boolean);
        const list = parts.length ? parts : [raw];

        for (const t of list) {
          const w = ctx.measureText(t).width + paddingPx;
          if (w > maxW) maxW = w;
        }
      }

      let finalW = Math.max(minPx, Math.min(maxW, isWrap ? wrapMaxPx : maxPx));
      colgroup.children[c].style.width = `${Math.round(finalW)}px`;
    }
  }

  function applyAutoFitInPopup(popupEl) {
    if (!popupEl) return;

    const table = popupEl.querySelector("table");
    if (!table) return;

    // gắn class để CSS xử lý wrap đúng cột
    const ths = table.querySelectorAll("thead th");
    ths.forEach((th, idx) => {
      const t = (th.textContent || "").trim();
      if (t === "Size") th.classList.add("col-size");
      if (t === "Sai") th.classList.add("col-sai");
    });

    const headerTexts = Array.from(ths).map(th => (th.textContent || "").trim());
    const idxSize = headerTexts.indexOf("Size");
    const idxSai = headerTexts.indexOf("Sai");

    const trs = table.querySelectorAll("tbody tr");
    trs.forEach((tr) => {
      const tds = tr.querySelectorAll("td");
      if (idxSize >= 0 && tds[idxSize]) tds[idxSize].classList.add("col-size");
      if (idxSai >= 0 && tds[idxSai]) tds[idxSai].classList.add("col-sai");
    });

    // chạy auto-fit sau khi DOM đã gắn xong
    requestAnimationFrame(() => {
      autoFitTableColumns(table, { minPx: 70, maxPx: 420, paddingPx: 28, wrapColumns: new Set(["Sai"]), wrapMaxPx: 260 });
    });

    // nếu ảnh bên phải load xong làm layout đổi -> fit lại lần nữa
    const img = popupEl.querySelector(".sq-stock-img img");
    if (img) {
      img.addEventListener("load", () => {
        autoFitTableColumns(table, { minPx: 70, maxPx: 420, paddingPx: 28, wrapColumns: new Set(["Sai"]), wrapMaxPx: 260 });
      }, { once: true });
    }
  }


  function bindDatHangChuyenKhoKhanHeader(popup, payload) {
    if (!popup) return;

    const dhckHead = popup.querySelector(".sq-dhck-open");
    if (!dhckHead || dhckHead.dataset.dhckBound === "1") return;

    dhckHead.dataset.dhckBound = "1";
    dhckHead.style.cursor = "pointer";
    dhckHead.style.color = "#d00000";
    dhckHead.style.fontWeight = "700";

    dhckHead.addEventListener("click", async (e) => {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();

      if (!window.DatHangChuyenKhoKhan?.openFromStockQuick) {
        await loadDatHangChuyenKhoKhanModule();
      }

      if (window.DatHangChuyenKhoKhan?.openFromStockQuick) {
        window.DatHangChuyenKhoKhan.openFromStockQuick(popup, payload);
      } else {
        alert("Không tải được module đặt hàng KHẨN. Hãy kiểm tra file /scripts/datHangChuyenKhoKhan.js rồi bấm lại.");
      }
    });
  }

  function bindGlobalCloseHandlers() {
    if (globalCloseBound) return;
    globalCloseBound = true;

    // ESC để đóng popup
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" || e.key === "Esc") {
        hideAllPopups();
      }
    });

    // Click ra ngoài popup để đóng
    document.addEventListener("click", (e) => {
      const popup = document.querySelector(".sq-stock-popup.show");
      if (!popup) return;

      // Chống lỗi popup vừa mở xong bị click kế tiếp đóng ngay
      if (Date.now() - lastStockQuickOpenAt < 350) {
        return;
      }

      if (e.target.closest(".sq-stock-popup")) return;

      // ✅ Không đóng tồn kho nhanh khi đang thao tác popup đặt hàng chuyển kho
      if (e.target.closest("#dhck-confirm")) return;
      if (e.target.closest("#dhck-panel")) return;

      hideAllPopups();
    });
  }

  // ===== Drag để kéo popup =====
  function makeDraggable(popup, handle) {
    if (!popup || !handle) return;

    let dragging = false;
    let startX = 0,
      startY = 0;
    let startLeft = 0,
      startTop = 0;

    const getPoint = (e) =>
      e.touches && e.touches[0] ? e.touches[0] : e;

    const onDown = (e) => {

      if (e.target.closest(".sq-color-link")) return;
      if (e.target.closest(".sq-photo-btn")) return;
      if (e.target.closest(".sq-close")) return;
      const p = getPoint(e);
      dragging = true;
      startX = p.clientX;
      startY = p.clientY;

      const rect = popup.getBoundingClientRect();
      startLeft = rect.left;
      startTop = rect.top;

      document.addEventListener("mousemove", onMove);
      document.addEventListener("mouseup", onUp);
      document.addEventListener("touchmove", onMove, { passive: false });
      document.addEventListener("touchend", onUp);
    };

    const onMove = (e) => {
      if (!dragging) return;
      if (e.cancelable) e.preventDefault();

      const p = getPoint(e);
      const dx = p.clientX - startX;
      const dy = p.clientY - startY;

      let left = startLeft + dx;
      let top = startTop + dy;

      const vw =
        window.innerWidth || document.documentElement.clientWidth;
      const vh =
        window.innerHeight || document.documentElement.clientHeight;
      const rect = popup.getBoundingClientRect();
      const w = rect.width;
      const h = rect.height;

      if (left < 0) left = 0;
      if (top < 0) top = 0;
      if (left + w > vw) left = vw - w;
      if (top + h > vh) top = vh - h;

      popup.style.left = left + "px";
      popup.style.top = top + "px";
      popup.style.transform = "none";
    };

    const onUp = () => {
      dragging = false;
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseup", onUp);
      document.removeEventListener("touchmove", onMove);
      document.removeEventListener("touchend", onUp);
    };

    handle.addEventListener("mousedown", onDown);
    handle.addEventListener("touchstart", onDown, { passive: false });
  }

  let globalHost = null;
  let globalCloseBound = false;

  function bindOpenSimilarRows(popup) {
    if (!popup) return;

    const tbody = popup.querySelector("tbody");
    if (!tbody) return;
    if (tbody.dataset.similarBound === "1") return;
    tbody.dataset.similarBound = "1";

    let opening = false;
    let lastOpenAt = 0;

    function findClickableRow(target) {
      if (!target) return null;

      // V20261101: chỉ click trong cột SIZE mới được mở Tìm kiếm nhanh.
      // GGx nằm trong cùng ô size nhưng có hành động riêng, không được kích hoạt luồng này.
      if (target.closest?.(".sq-discount-size-count")) return null;

      const td = target.closest?.("td");
      if (!td || !tbody.contains(td)) return null;

      const tr = td.closest("tr.sq-open-similar-row");
      if (!tr || !tbody.contains(tr)) return null;

      // Cột size luôn là ô đầu tiên của dòng StockQuick.
      if (td !== tr.cells?.[0]) return null;
      return tr;
    }

    async function runOpen(tr) {
      if (!tr) return;
      if (tr.classList.contains("sq-hide-row")) return;

      const now = Date.now();
      if (opening) return;
      if (now - lastOpenAt < 450) return;

      // V20260909: Bấm dòng size sẽ chuyển MÃ SẢN PHẨM + SIZE sang Tìm kiếm nhanh.
      // Tìm kiếm nhanh vẫn nạp thông tin/tồn kho của mã như cũ, sau đó tự chọn đúng size và tìm luôn.
      const masp = String(popup.dataset.masp || "").trim().toUpperCase();
      const size = String(tr.dataset.size || "")
        .replace(/^size\s+/i, "")
        .trim();
      if (!masp) return;

      opening = true;
      lastOpenAt = now;

      tr.classList.add("sq-row-press");

      try {
        // Truyền cơ sở hiện tại sang Tìm kiếm nhanh để tab mới không rơi về CS1 mặc định.
        // Ưu tiên sessionStorage (theo tab), sau đó localStorage/global để tương thích các trang cũ.
        const coso = String(
          sessionStorage.getItem("diadiem") ||
          localStorage.getItem("diadiem") ||
          window.diadiem ||
          ""
        ).trim().toLowerCase();

        const params = new URLSearchParams();
        params.set("masp", masp);
        if (size) {
          params.set("size", size);
        }
        if (["cs1", "cs2"].includes(coso)) {
          params.set("cs", coso);
        }

        // Nếu StockQuick đang mở ngay trên Tìm kiếm nhanh (ưu tiên V2) thì dùng chính trang hiện tại,
        // không sinh thêm tab. Từ các trang khác luôn mở Tìm kiếm nhanh V2 mới.
        const pathNow = String(window.location.pathname || "").toLowerCase();
        const isCurrentTimKiemNhanhV2 = /\/timkiemnhanh_v2\.html$/.test(pathNow);
        const isCurrentTimKiemNhanhCu = /\/timkiemnhanh\.html$/.test(pathNow);
        const canReuseCurrentQuickSearch =
          (isCurrentTimKiemNhanhV2 || isCurrentTimKiemNhanhCu) &&
          typeof window.TimKiemNhanh?.openFromStockQuick === "function";

        if (canReuseCurrentQuickSearch) {
          hideAllPopups();
          await window.TimKiemNhanh.openFromStockQuick(masp, size);
        } else {
          const url = `${window.location.origin}/timkiemnhanh_v2.html?${params.toString()}`;
          const child = window.open(url, "_blank");
          if (!child) {
            console.warn("[StockQuickPopup] Trình duyệt chặn mở Tìm kiếm nhanh");
            alert("Trình duyệt đang chặn mở trang Tìm kiếm nhanh. Hãy cho phép mở tab mới rồi thử lại.");
          } else {
            try { child.focus(); } catch (_) { }
          }
        }
      } catch (err) {
        console.warn("[StockQuickPopup] Lỗi mở Tìm kiếm nhanh:", err);
      } finally {
        setTimeout(() => {
          tr.classList.remove("sq-row-press");
        }, 180);

        setTimeout(() => {
          opening = false;
        }, 250);
      }
    }

    // CLICK: chạy tốt trên PC / đa số mobile
    tbody.addEventListener("click", (e) => {
      const tr = findClickableRow(e.target);
      if (!tr) return;

      e.preventDefault();
      e.stopPropagation();
      runOpen(tr);
    });

    // POINTERUP: tăng độ ổn định cho iPhone / máy cảm ứng / Safari
    tbody.addEventListener("pointerup", (e) => {
      if (e.pointerType === "mouse") return; // chuột đã có click xử lý
      const tr = findClickableRow(e.target);
      if (!tr) return;

      e.preventDefault();
      e.stopPropagation();
      runOpen(tr);
    });

    // Hiệu ứng nhấn
    tbody.addEventListener("pointerdown", (e) => {
      const tr = findClickableRow(e.target);
      if (!tr) return;
      tr.classList.add("sq-row-press");
    });

    tbody.addEventListener("pointercancel", (e) => {
      const tr = findClickableRow(e.target);
      if (!tr) return;
      tr.classList.remove("sq-row-press");
    });

    tbody.addEventListener("pointerleave", (e) => {
      const tr = findClickableRow(e.target);
      if (!tr) return;
      tr.classList.remove("sq-row-press");
    });

    // fallback cho iPhone cũ
    tbody.addEventListener("touchstart", (e) => {
      const tr = findClickableRow(e.target);
      if (!tr) return;
      tr.classList.add("sq-row-press");
    }, { passive: true });

    tbody.addEventListener("touchend", (e) => {
      const tr = findClickableRow(e.target);
      if (!tr) return;
      setTimeout(() => tr.classList.remove("sq-row-press"), 180);
    }, { passive: true });
  }

  async function ensurePopup(card, masp) {
    if (!card) return;

    if (!globalHost) {
      globalHost = document.createElement("div");
      globalHost.id = "sq-stock-host";
      document.body.appendChild(globalHost);
    }

    const payload = await fetchTonBanByMasp(masp);
    globalHost.innerHTML = buildTableHtml(masp, payload);

    const popup = globalHost.querySelector(".sq-stock-popup");
    if (!popup) return;

    // đảm bảo có data-masp (để toggle theo mã)
    popup.dataset.masp = String(masp || "").trim().toUpperCase();
    popup.dataset.nhomhang = payload.nhomhang || "";
    popup.dataset.form = String(payload.form || "").trim().toUpperCase();

    // X/N: nạp độc lập sau khi popup hiển thị; không chặn tốc độ hiển thị tồn.
    void import("/scripts/stockQuickkiemnhap.js?v=20261126-xn3-info-doubletap")
      .then(() => window.StockQuickKiemNhap?.attach?.(popup, masp))
      .catch(err => console.warn("[StockQuickPopup] Module kiểm nhập X/N không tải được:", err));

    // auto-fit độ rộng cột theo nội dung
    applyAutoFitInPopup(popup);

    // bind Lưu kho / bày mẫu / nhóm hàng
    bindVitriActions(popup);
    bindNhomHangDropdown(popup);
    bindFormAction(popup);

    // bind lưu/xóa giảm giá và mở hàng giảm giá cùng nhóm
    bindDiscountActions(popup, payload);

    // bind click màu khác để mở lại toàn bộ popup theo mã màu đó
    bindColorLinks(popup);
    bindKiemTonHeaderActions(popup);
    bindChuyenChiNhanhHeaderActions(popup);

    // tự động gọi module phụ bày mẫu
    attachStockQuickBayMau(popup);

    // Cân đối trực tiếp: chỉ admin, chỉ ô tồn âm, nạp theo nhu cầu.
    const cdv3Cell = e => e.target.closest?.('[data-cdv3-coso]');
    const cdv3Stop = e => { if (cdv3Cell(e)) e.stopPropagation(); };
    popup.addEventListener('pointerup', cdv3Stop, true);
    popup.addEventListener('pointerdown', cdv3Stop, true);
    let cdv3Loading = false;
    const cdv3Open = async e => {
      const td = cdv3Cell(e);
      if (!td || !getIsAdminLocal() || (e.type === 'keydown' && !['Enter',' '].includes(e.key))) return;
      e.preventDefault(); e.stopPropagation();
      if (cdv3Loading) return;
      cdv3Loading = true;
      try {
        await import('/scripts/can_doi_ton_kho_stockquick_v41.js?v=20261202_412');
        if (popup.isConnected) await window.CanDoiStockQuickV41.mo(popup, masp, td.dataset.cdv3Coso, td.closest('tr')?.dataset.size || '');
      } catch (err) { alert('Không mở được cân đối: ' + err.message); }
      finally { cdv3Loading = false; }
    };
    popup.addEventListener('click', cdv3Open, true);
    popup.addEventListener('keydown', cdv3Open, true);

    // Dat NCC: mo tu tieu de Tton hoac tong ton cuoi bang.
    popup.querySelectorAll(".sq-ncc-open").forEach(btn=>btn.addEventListener("click",async e=>{
      e.preventDefault();e.stopPropagation();
      try {const mod=await import("/scripts/dat_hang_ncc_stockquick.js?v=415");if(popup.isConnected&&popup.classList.contains("show"))mod.moDatHangNcc(popup,payload,copyTextToClipboard);}
      catch(err){alert("Không mở được đặt hàng NCC: "+err.message);}
    }));

    // bind click dòng size mở sản phẩm cùng nhóm
    bindOpenSimilarRows(popup);

    // Bấm trực tiếp GGx để mở hàng giảm giá đúng size.
    bindDiscountSizeCountActions(popup, payload);

    // Tải nền số mã giảm giá theo size, không chặn popup hiển thị.
    setTimeout(() => {
      loadDiscountSizeSummaryInBackground(popup, payload);
    }, 0);

    popup.querySelectorAll(".sq-vitri-input, .sq-vitri-save-btn").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.stopPropagation();
      });
    });

    // NEW: nút chụp ảnh -> copy MASP + mở trang up ảnh nhanh
    const btnPhoto = popup.querySelector(".sq-photo-btn");
    if (btnPhoto) {
      btnPhoto.onclick = async (e) => {
        e.preventDefault();
        e.stopPropagation();

        const maspPopup = String(popup.dataset.masp || "").trim().toUpperCase();
        const ok = await copyTextToClipboard(maspPopup);

        // feedback nhỏ cho user (không bắt buộc)
        const old = btnPhoto.innerHTML;
        btnPhoto.innerHTML = ok ? "📷 Chụp ảnh <span class='ok'>(đã copy)</span>" : "📷 Chụp ảnh <span class='ok'>(copy lỗi)</span>";
        setTimeout(() => (btnPhoto.innerHTML = old), 900);

        // mở trang up ảnh nhanh (tab mới)
        const url = "https://app.hoantuyet.vn/upanhnhanh.html?masp=" + encodeURIComponent(maspPopup);
        window.open(url, "_blank");

      };

    }

    const titleMaspEl = popup.querySelector(".sq-title-masp[data-masp]");
    if (titleMaspEl) {
      titleMaspEl.addEventListener("click", async (e) => {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();

        const masp = titleMaspEl.dataset.masp || popup.dataset.masp || "";
        openPhatSinh90NgayFromTitleMasp(masp);
      });
    }

    const productImg = popup.querySelector(".sq-img-wrapper img");
    if (productImg) {
      productImg.addEventListener("click", function (e) {
        e.preventDefault();
        e.stopPropagation();

        openFullSizeImage(productImg.src, productImg.alt || popup.dataset.masp || "");
      });
    }

    const closeBtn = popup.querySelector(".sq-close");
    if (closeBtn) {
      closeBtn.onclick = (e) => {
        e.stopPropagation();
        popup.classList.remove("show");
      };
    }

    const hideRow = popup.querySelector(".sq-hide-row");
    if (hideRow) {
      hideRow.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        popup.classList.remove("show");
      });
    }

    const headerEl = popup.querySelector(".sq-stock-popup-header");
    if (headerEl && !headerEl.dataset.dragBound) {
      makeDraggable(popup, headerEl);
      headerEl.dataset.dragBound = "1";
    }

    // Luôn cố định popup ở góc trên bên phải
    popup.style.position = "fixed";
    popup.style.top = "8px";
    popup.style.right = "8px";
    popup.style.left = "auto";
    popup.style.transform = "none";

    try {
      bindDatHangChuyenKhoKhanHeader(popup, payload);
    } catch (e) {
      console.warn("[StockQuickPopup] lỗi gắn nút đặt hàng khẩn:", e);
    }

    bindGlobalCloseHandlers();
    hideAllPopups();

    lastStockQuickOpenAt = Date.now();

    popup.classList.add("show");
  }

  // ===== attach: luôn dùng CLICK để bật/tắt popup =====
  function attach(card, masp) {
    if (!card || !masp) return;

    card.addEventListener("click", async (e) => {
      // không cho click lan ra ngoài (để global click không đóng ngay)
      e.stopPropagation();

      const targetMasp = String(masp).trim().toUpperCase();
      const current = document.querySelector(".sq-stock-popup.show");

      // Nếu popup đang mở cho đúng mã này → đóng
      if (current && current.dataset.masp === targetMasp) {
        hideAllPopups();
        return;
      }

      // Nếu popup đang mở cho mã khác → mở lại cho mã mới
      await ensurePopup(card, masp);
    });
  }

  window.StockQuick = {
    groupAutoSaveVersion: "20261130-v2",
    datHangNccVersion: "20261203-v415",
    attach,
    showFor(card, masp) {
      return ensurePopup(card || document.body, masp);
    },

    attachInput(inputOrSelector) {
      const input =
        typeof inputOrSelector === "string"
          ? document.querySelector(inputOrSelector)
          : inputOrSelector;

      if (!input || input.dataset.stockQuickInputBound === "1") return;
      input.dataset.stockQuickInputBound = "1";

      async function openFromInput(e) {
        const masp = String(input.value || "").trim().toUpperCase();
        if (!masp) return;

        e?.preventDefault?.();
        e?.stopPropagation?.();

        await ensurePopup(input, masp);
      }

      input.addEventListener("click", openFromInput);
    }
  };

  if (typeof window !== "undefined") {
    window.stockQuickPopup = function (masp) {
      return window.StockQuick.showFor(document.body, masp);
    };

    // Nạp song song ngay từ khi stockQuickPopup.js được gọi. Nếu Supabase/auth chưa xong,
    // hàm loader sẽ chờ tối đa vài giây; khi bấm Đặt khẩn cũng có cơ chế thử lại.
    setTimeout(() => { loadDatHangChuyenKhoKhanModule(); }, 0);

    // BỎ tự động mở stockQuickPopup khi click vào ô nhập #masp
    // document.addEventListener("DOMContentLoaded", () => {
    //   window.StockQuick.attachInput("#masp");
    // });
  }

})();
