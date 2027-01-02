
/**
 * MenuComponent v1.0
 * - Đọc Google Sheet CSV (gviz) -> render menu ngang + dropdown
 * - Lọc theo cơ sở (cs1/cs2/all) và roles (nếu có)
 * - Cache localStorage 30 phút, có nút "🔄" làm mới
 * - Fallback menu tối thiểu khi lỗi mạng/CSV
 *
 * Yêu cầu cột trên Sheet: group,label,url,target,cs,order,roles,visible,icon,hotkey (tùy chọn)
 */

(function (global) {
  const SIZE_ROWS = [
      ['38', '2/S', '46/ 240/ 165'],
      ['39', '3/M', '48/ 245/  170'],
      ['40', '4/L', '50/ 250/ 175'],
      ['41', '5/XL', '52/ 255/ 180'],
      ['42', '6/2X', '54/ 260/ 185'],
      ['43', '7/3X', '56/ 265/ 190'],
      ['44', '8/4X', '58/ 270/ 195'],
      ['45', '9/5X', '60/ 275/ 200'],
      ['46', '10/6X', '62/ 280/ 205'],
      ['47', '11/7X', '64/ 285/ 210'],
      ['48', '12/8X', '66/ 290/ 215']
    ];
  const DEFAULT_CACHE_TTL_MIN = 30;
  const CACHE_KEY_DATA = "MENU_CONFIG_CACHE_V1";
  const CACHE_KEY_TS = "MENU_CONFIG_CACHE_TS_V1";

  function isNhapSizeLienTiep() {
    const cb = document.querySelector('#nhapsize');
    return !!(cb && cb.checked);
  }

  function isDesktopWide() {
    // Ngưỡng màn hình rộng cho PC (bạn có thể chỉnh 1200 → 1024 tùy ý)
    return window.innerWidth >= 1200;
  }

  function buildCsvUrl(sheetId, sheetName) {
    const base = "https://docs.google.com/spreadsheets/d/";
    // gviz CSV export
    return `${base}${encodeURIComponent(sheetId)}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(sheetName)}`;
  }

  function now() { return Date.now(); }
  function minutes(ms) { return Math.floor(ms / 60000); }

  function getCache(ttlMin = DEFAULT_CACHE_TTL_MIN) {
    try {
      const ts = localStorage.getItem(CACHE_KEY_TS);
      const raw = localStorage.getItem(CACHE_KEY_DATA);
      if (!ts || !raw) return null;
      const ageMin = minutes(now() - Number(ts));
      if (ageMin > ttlMin) return null;
      return JSON.parse(raw);
    } catch { return null; }
  }

  function setCache(data) {
    try {
      localStorage.setItem(CACHE_KEY_DATA, JSON.stringify(data));
      localStorage.setItem(CACHE_KEY_TS, String(now()));
    } catch { }
  }

  function clearCache() {
    try {
      localStorage.removeItem(CACHE_KEY_DATA);
      localStorage.removeItem(CACHE_KEY_TS);
    } catch { }
  }

  // CSV parser đơn giản (hỗ trợ dấu phẩy trong "...")
  function parseCSV(text) {
    const rows = [];
    let i = 0, field = "", row = [], inQuotes = false;

    while (i < text.length) {
      const c = text[i];

      if (inQuotes) {
        if (c === '"') {
          if (text[i + 1] === '"') { field += '"'; i += 2; continue; }
          inQuotes = false; i++; continue;
        }
        field += c; i++; continue;
      } else {
        if (c === '"') { inQuotes = true; i++; continue; }
        if (c === ',') { row.push(field); field = ""; i++; continue; }
        if (c === '\r') { i++; continue; }
        if (c === '\n') { row.push(field); rows.push(row); field = ""; row = []; i++; continue; }
        field += c; i++; continue;
      }
    }
    // push last cell
    row.push(field);
    rows.push(row);
    return rows;
  }

  function toObjects(rows) {
    if (!rows || !rows.length) return [];
    const headers = rows[0].map(h => (h || "").trim().toLowerCase());
    return rows.slice(1).map(r => {
      const obj = {};
      headers.forEach((h, idx) => { obj[h] = (r[idx] ?? "").trim(); });
      return obj;
    });
  }

  function normalizeCs(cs) {
    const v = (cs || "").toLowerCase();
    if (v === "cs1" || v === "cs2" || v === "all") return v;
    if (v === "" || v === "true" || v === "x") return "all";
    return v; // cho phép giá trị mở rộng khác
  }

  function matchCs(itemCs, currentCs) {
    const a = normalizeCs(itemCs);
    if (!currentCs) return a !== "none";
    if (a === "all") return true;
    if (a === "none") return false;
    return a === currentCs.toLowerCase();
  }

  function matchRoles(itemRoles, currentManvOrRole) {
    const raw = (itemRoles || "").trim();
    if (!raw) return true; // không cấu hình = ai cũng thấy
    if (!currentManvOrRole) return false;
    const tokens = raw.split(/[,\s]+/).map(s => s.toLowerCase()).filter(Boolean);
    return tokens.includes(String(currentManvOrRole).toLowerCase());
  }

  function sortByOrder(arr) {
    return arr.slice().sort((a, b) => {
      const ao = Number(a.order || 0), bo = Number(b.order || 0);
      return ao - bo || String(a.label).localeCompare(String(b.label));
    });
  }

  function groupBy(arr, key) {
    const map = {};
    arr.forEach(x => {
      const k = (x[key] || "").trim();
      if (!map[k]) map[k] = [];
      map[k].push(x);
    });
    return map;
  }

  function el(tag, attrs = {}, children = []) {
    const e = document.createElement(tag);
    for (const k in attrs) {
      if (k === "class") e.className = attrs[k];
      else if (k === "html") e.innerHTML = attrs[k];
      else e.setAttribute(k, attrs[k]);
    }
    (Array.isArray(children) ? children : [children]).forEach(ch => {
      if (ch == null) return;
      if (typeof ch === "string") e.appendChild(document.createTextNode(ch));
      else e.appendChild(ch);
    });
    return e;
  }

  function applyBasicStyles(host) {
    // CSS rất nhẹ, không phá style cũ. Có thể bỏ nếu bạn đã có CSS riêng.
    const css = `
      .mc-wrap { display:flex; align-items:center; gap:10px; flex-wrap:nowrap; width:100%; min-width:0; }
      .mc-left { display:flex; gap:10px; flex-wrap:nowrap; align-items:center; white-space:nowrap; min-width:0; }
      .mc-group { position:relative; flex:0 0 auto; }
      .mc-btn { cursor:pointer; padding:6px 9px; border:1px solid #ddd; border-radius:6px; background:#fff; white-space:nowrap; }
      .mc-btn:hover { background:#f5f5f5; }
      .mc-dd { position:absolute; top:100%; left:0; min-width:240px; z-index:1000; border:1px solid #ddd; background:#fff; border-radius:6px; padding:6px; display:none; box-shadow:0 6px 20px rgba(0,0,0,.08); }
      .mc-group:hover .mc-dd { display:block; }
      .mc-item { display:flex; align-items:center; justify-content:space-between; gap:6px; padding:6px 8px; border-radius:4px; }
      .mc-item:hover { background:#f2f2f2; }
      .mc-right { margin-left:auto; display:flex; gap:8px; align-items:center; flex:0 0 auto; }
      .mc-search { padding:6px 10px; border:1px solid #ddd; border-radius:6px; min-width:220px; }
      .mc-badge { font-size:11px; opacity:.7; }
      .mc-refresh { cursor:pointer; }
      .mc-error { color:#b00020; font-size:12px; }
    `;
    const style = el("style", { html: css });
    host.appendChild(style);
  }

  async function fetchSheet(csvUrl, forceReload) {
    if (!forceReload) {
      const cached = getCache();
      if (cached && Array.isArray(cached)) return cached;
    }
    const res = await fetch(csvUrl, { cache: "no-store" });
    if (!res.ok) throw new Error(`Fetch menu CSV failed: ${res.status}`);
    const text = await res.text();
    const rows = parseCSV(text);
    const data = toObjects(rows);
    setCache(data);
    return data;
  }

  function filterAndShape(data, ctx) {
    const { cs, manvOrRole } = ctx;
    return data
      .filter(x => (x.visible ?? "").toLowerCase() !== "false")  // visible=false => ẩn
      .filter(x => matchCs(x.cs, cs))
      .filter(x => matchRoles(x.roles, manvOrRole))
      .map(x => ({
        group: x.group || "KHÁC",
        label: x.label || "",
        url: x.url || "#",
        target: x.target || "_blank",
        cs: normalizeCs(x.cs || "all"),
        order: x.order || "",
        roles: x.roles || "",
        icon: x.icon || "",
        hotkey: x.hotkey || ""
      }));
  }

  function render(hostEl, items, ctx) {
    hostEl.innerHTML = "";
    applyBasicStyles(hostEl);

    const wrap = el("div", { class: "mc-wrap" });
    const left = el("div", { class: "mc-left" });
    const right = el("div", { class: "mc-right" });

    // Nhóm theo group
    const groups = groupBy(sortByOrder(items), "group");
    Object.keys(groups).forEach(gname => {
      const gItems = sortByOrder(groups[gname]);
      const g = el("div", { class: "mc-group" });
      const btn = el("div", { class: "mc-btn" }, [gname, el("span", { class: "mc-badge" }, `(${gItems.length})`)]);
      const dd = el("div", { class: "mc-dd" });

      gItems.forEach(it => {
        const a = el("a", { href: it.url, target: it.target, class: "mc-item" }, [
          it.label,
          el("span", { class: "mc-badge" }, [
            it.cs !== "all" ? `[${it.cs}]` : "",
            it.hotkey ? ` ${it.hotkey}` : ""
          ].join(""))
        ]);
        dd.appendChild(a);
      });

      g.appendChild(btn);
      g.appendChild(dd);
      left.appendChild(g);
    });


    // ===== Size Dropdown (3 cột) – áp dụng toàn hệ thống thông qua MenuComponent =====
    let __sizeDDInited = false;
    let __sizeDD;     // instance dropdown
    let __sizeInput;  // tham chiếu ô #size

    // Dữ liệu hiển thị (3 cột): [vòng cổ -> giá trị ghi vào #size, size chữ, cột 3] 


    // Tự tạo QR theo size, áp dụng cho 38 -> 48 và cả size mới sau này
    function getSizeQrSrc(neck) {
      const value = String(neck || "").trim();
      return `https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=12&data=${encodeURIComponent(value)}`;
    }

    // Guard chống chồng chéo Enter / scanner
    const ENTER_DELAY_MS = 180;
    const ENTER_WINDOW_MS = 180;
    let __lastTrustedEnterAt = 0;

    class SizeDropdown {
      constructor() {

        this.root = document.createElement('div');
        this.root.id = 'sizeDropdown';
        Object.assign(this.root.style, {
          position: 'fixed',
          zIndex: 10001,
          display: 'none',
          background: '#fff',
          border: '1px solid #d1d5db',
          boxShadow: '0 8px 24px rgba(0,0,0,.14)',
          borderRadius: '10px',
          padding: '10px',
          minWidth: '260px',
          maxHeight: '620px',
          overflow: 'auto',
          fontSize: '16px',
          lineHeight: 1.35
        });

        // header
        const head = document.createElement('div');
        head.textContent = ''; // head.textContent = 'Bảng quy đổi vòng cổ → size chữ';
        head.style.fontWeight = '600';
        head.style.padding = '4px 6px 6px';
        this.root.appendChild(head);

        // list
        this.list = document.createElement('div');
        this.list.setAttribute('role', 'listbox');
        this.list.style.display = 'grid';
        this.list.style.gridTemplateColumns = 'auto 1fr 1fr 1fr';
        this.list.style.columnGap = '24px';
        this.list.style.rowGap = '18px';
        this.list.style.alignItems = 'center';
        this.root.appendChild(this.list);

        // --- WRAP dạng "thẻ" 3 cột cho Desktop rộng ---
        this.cardsWrap = document.createElement('div');
        // Mặc định ẩn (chỉ bật khi ở Desktop)
        this.cardsWrap.style.display = 'none';
        this.cardsWrap.style.padding = '4px';
        // Grid 3 cột (mỗi thẻ là 1 “hàng lớn” có QR + text)
        this.cardsWrap.style.gridTemplateColumns = '1fr 1fr 1fr';
        this.cardsWrap.style.columnGap = '16px';   // giảm ngang
        this.cardsWrap.style.rowGap = '20px';      // giảm nhẹ dọc
        this.root.appendChild(this.cardsWrap);

        // ép fill theo cột: 2 cột đầu nhiều hàng (38..43), cột cuối (44..45)
        this.cardsWrap.style.gridAutoFlow = 'column';   // đổ theo cột

        // === 2 vùng: top (38..41) và bottom (42..45) ===
        this.topGrid = document.createElement('div');
        Object.assign(this.topGrid.style, {
          display: 'grid',
          gridTemplateColumns: '1fr 1fr 1fr 1fr', // 4 cột cho 38–41
          columnGap: '24px',
          rowGap: '24px',
        });

        this.bottomRow = document.createElement('div');
        Object.assign(this.bottomRow.style, {
          display: 'grid',
          gridTemplateColumns: '1fr 1fr 1fr 1fr', // 1 hàng 4 thẻ: 42–45
          columnGap: '24px',
          rowGap: '24px',
          marginTop: '180px',    // tạo khoảng cách lớn với tầng trên để tránh quét nhầm
        });

        // cardsWrap chứa 2 tầng
        this.cardsWrap.appendChild(this.topGrid);
        this.cardsWrap.appendChild(this.bottomRow);


        // header row
        const mkHeadCell = (txt) => {
          const c = document.createElement('div');
          c.textContent = txt;
          c.style.fontWeight = '600';
          c.style.borderBottom = '1px solid #e5e7eb';
          c.style.padding = '6px 8px';
          c.style.textAlign = 'center';
          return c;
        };
        //this.list.appendChild(mkHeadCell('QR'));
        //this.list.appendChild(mkHeadCell('Vòng cổ'));
        //this.list.appendChild(mkHeadCell('Size'));
        //this.list.appendChild(mkHeadCell('48/50/52/54'));

        // data rows
        this.rows = [];
        for (const [neck, alpha, c3] of SIZE_ROWS) {
          const makeCell = (txt) => {
            const c = document.createElement('div');
            c.textContent = txt;
            c.style.padding = '10px 8px'; // tăng padding cho hàng thoáng hơn
            c.style.textAlign = 'center';
            c.style.cursor = 'pointer';
            c.addEventListener('mousedown', (e) => e.preventDefault()); // giữ focus input
            return c;
          };

          // QR cell (đứng trước cột Vòng cổ) – tối ưu cho máy quét
          const qrWrap = document.createElement('div');
          Object.assign(qrWrap.style, {
            textAlign: 'center',
            cursor: 'pointer',
            background: '#FFFFFF',          // nền trắng tuyệt đối
            padding: '6px',                 // tạo quiet zone thêm
            borderRadius: '8px',
            boxShadow: '0 0 0 1px #d1d5db inset',
            boxSizing: 'border-box'
          });

          const qrImg = document.createElement('img');
          qrImg.src = getSizeQrSrc(neck);
          qrImg.alt = `QR ${neck}`;

          // Tăng kích thước QR: ~2.4cm, giới hạn tối đa ~120px
          qrImg.style.width = '2.4cm';
          qrImg.style.height = '2.4cm';
          qrImg.style.maxWidth = '120px';
          qrImg.style.maxHeight = '120px';

          qrImg.style.display = 'block';
          qrImg.style.margin = '2px auto';
          qrImg.style.imageRendering = 'pixelated';

          qrWrap.appendChild(qrImg);


          const rIdx = this.rows.length;
          const c1 = makeCell(neck);
          const c2 = makeCell(alpha);
          const c3el = makeCell(c3 || '');

          // click chọn dòng -> onPick('mouse')
          [qrWrap, c1, c2, c3el].forEach(c => {
            c.addEventListener('click', () => this.pick(rIdx, 'mouse'));
          });

          // hiệu ứng tô sáng khi hover
          const rowEls = [qrWrap, c1, c2, c3el];
          rowEls.forEach(cell => cell.style.transition = 'background 0.15s');

          rowEls.forEach(el => {
            el.addEventListener('mouseenter', () => {
              rowEls.forEach(cell => cell.style.background = '#ebeb64ff');
            });
            el.addEventListener('mouseleave', () => {
              rowEls.forEach(cell => cell.style.background = '');
            });
          });


          // append theo thứ tự: QR | Vòng cổ | Size | 48/50/52/54
          this.list.appendChild(qrWrap);
          this.list.appendChild(c1);
          this.list.appendChild(c2);
          this.list.appendChild(c3el);

          this.rows.push({ neck, alpha, c3, cells: [qrWrap, c1, c2, c3el] });
          //moi
          // ==== CARD cho Desktop: 1 "hàng lớn" chứa QR + 3 ô text ====
          const card = document.createElement('div');
          card.className = 'sz-card';
          // NGĂN blur khi bấm nhanh: giữ focus ở #size
          card.addEventListener('mousedown', (e) => e.preventDefault());
          Object.assign(card.style, {
            display: 'grid',
            gridTemplateColumns: 'auto 1fr 1fr 1fr',
            alignItems: 'center',
            gap: '12px',        // giảm khoảng cách trong card
            padding: '10px 12px', // giảm padding ngang
            margin: '4px',
            borderRadius: '10px',
            background: '#fffbe6',
            boxShadow: '0 0 0 1px #e5e7eb inset',
            cursor: 'pointer',
            // Giữ khoảng cách rộng, hạn chế quét nhầm
          });

          // Tạo lại QR img riêng cho card (không lấy khỏi list) – tối ưu cho quét màn hình
          const qrImg2 = document.createElement('img');
          qrImg2.src = getSizeQrSrc(neck);
          qrImg2.alt = `QR ${neck}`;

          // Kích thước lớn hơn cho card (in, quét trực tiếp từ màn hình)
          qrImg2.style.width = '2cm';
          qrImg2.style.height = '2cm';
          qrImg2.style.maxWidth = '100px';
          qrImg2.style.maxHeight = '100px';

          qrImg2.style.display = 'block';
          qrImg2.style.margin = '2px auto';
          qrImg2.style.imageRendering = 'pixelated';

          const qr2Wrap = document.createElement('div');
          Object.assign(qr2Wrap.style, {
            textAlign: 'center',
            background: '#FFFFFF',         // nền trắng riêng cho QR
            padding: '10px',
            borderRadius: '8px',
            boxShadow: '0 0 0 1px #d1d5db inset',
            boxSizing: 'border-box'
          });
          qr2Wrap.appendChild(qrImg2);

          // 3 ô text (clone style “makeCell” nhưng độc lập)
          const mk = (txt) => {
            const c = document.createElement('div');
            c.textContent = txt;
            c.style.padding = '2px 2px';
            c.style.textAlign = 'center';
            return c;
          };
          const c1c = mk(neck), c2c = mk(alpha), c3c = mk(c3 || '');

          // Hover highlight đồng bộ
          const parts = [qr2Wrap, c1c, c2c, c3c];
          parts.forEach(el => el.addEventListener('mousedown', (e) => e.preventDefault()));

          parts.forEach(el => el.style.transition = 'background 0.15s');
          parts.forEach(el => {
            el.addEventListener('mouseenter', () => parts.forEach(p => p.style.background = '#ebeb64ff'));
            el.addEventListener('mouseleave', () => parts.forEach(p => p.style.background = ''));
          });

          // Click card = pick
          card.addEventListener('click', () => this.pick(rIdx, 'mouse'));

          card.append(qr2Wrap, c1c, c2c, c3c);

          // Thay vì: this.cardsWrap.appendChild(card);
          const neckNum = Number(neck);
          if (neckNum <= 41) {
            this.topGrid.appendChild(card);    // 38..41 -> tầng trên
          } else {
            this.bottomRow.appendChild(card);  // 42..45 -> hàng đáy
          }

          //moi
        }

        document.body.appendChild(this.root);
        this.onPick = null;

        // click ngoài để đóng
        // pointerdown ngoài để đóng (ổn định hơn click/mousedown)
        document.addEventListener('pointerdown', (e) => {
          if (this.root.style.display === 'none') return;
          const path = (typeof e.composedPath === 'function') ? e.composedPath() : [];
          const inside = this.root.contains(e.target) || path.includes(this.root);
          if (!inside && e.target !== __sizeInput) this.close();
        }, true);

        // Ngăn nổi bọt khi bấm bên trong popup
        this.root.addEventListener('pointerdown', (e) => {
          e.stopPropagation();
        }, true);

      }

      //moi
      openFor(inputEl) {
        const r = inputEl.getBoundingClientRect();
        const top = r.bottom + 8;
        const left = r.left;

        if (isDesktopWide()) {
          // HOANTUYET: trên 4 trang bán có cột ảnh bên phải,
          // popup size neo sát mép trái và DỪNG TRƯỚC cột ảnh.
          // Chỉ sửa cách định vị; không đụng mã/size, QR, giá hay thao tác chọn.
          const pad = 8;
          const panelAnh = document.querySelector('.banle-right')
            || document.querySelector('.main > .sidebar');
          const panelRect = panelAnh?.getBoundingClientRect();
          const coCotAnhBenPhai = !!panelRect
            && panelRect.width > 0
            && panelRect.left > 500
            && panelRect.left < window.innerWidth - 40;

          // Các trang khác giữ cách đặt popup cũ, tránh thay đổi ngoài ý muốn.
          const leftPopup = coCotAnhBenPhai ? pad : left;
          const widthToImage = coCotAnhBenPhai ? panelRect.left - pad - leftPopup : 0;
          const w = coCotAnhBenPhai
            ? Math.max(260, Math.min(widthToImage, window.innerWidth - 2 * pad))
            : Math.max(420, window.innerWidth - left - 12 - 20);
          const h = Math.max(260, window.innerHeight - top - 12);

          Object.assign(this.root.style, {
            top: `${top}px`,
            left: `${leftPopup}px`,
            width: `${w}px`,
            height: `${h}px`,
            boxSizing: 'border-box', // không để padding/border tràn qua vùng ảnh
            maxWidth: 'none',
            maxHeight: 'none',
            overflow: 'auto',
            display: 'block'
          });

          this.root.style.zIndex = '999999';
          this.root.style.pointerEvents = 'auto';

          // Trường hợp màn hình máy tính hẹp hơn: vẫn nhìn đủ thẻ size
          // bằng cách tự đổi số cột, không ép popup lấn vào khu vực ảnh.
          if (coCotAnhBenPhai) {
            const soCot = w >= 1050 ? 4 : (w >= 740 ? 3 : 2);
            this.topGrid.style.gridTemplateColumns = `repeat(${soCot}, minmax(0, 1fr))`;
            this.bottomRow.style.gridTemplateColumns = `repeat(${soCot}, minmax(0, 1fr))`;
          } else {
            this.topGrid.style.gridTemplateColumns = 'repeat(4, minmax(0, 1fr))';
            this.bottomRow.style.gridTemplateColumns = 'repeat(4, minmax(0, 1fr))';
          }

          // Giữ popup trong màn hình, kể cả khi zoom hoặc bảng đổi chiều rộng.
          const maxRight = coCotAnhBenPhai ? panelRect.left - pad : window.innerWidth - pad;
          if (leftPopup + w > maxRight) {
            this.root.style.width = `${Math.max(260, maxRight - leftPopup)}px`;
          }

          // Desktop: hiện lại QR trong list nếu trước đó đã bị ẩn ở mobile
          this.rows.forEach(r => {
            if (r.cells && r.cells[0]) r.cells[0].style.display = '';
            if (r.cells && r.cells[1]) r.cells[1].style.display = '';
            if (r.cells && r.cells[2]) r.cells[2].style.display = '';
            if (r.cells && r.cells[3]) r.cells[3].style.display = '';
          });

          // Bật layout 3 cột rộng
          this.list.style.display = 'none';
          this.cardsWrap.style.display = 'grid';
          this.cardsWrap.style.gridTemplateColumns = '1fr 1fr 1fr';
          this.cardsWrap.style.columnGap = '24px';
          this.cardsWrap.style.rowGap = '24px';
          this.list.style.display = 'none';
          this.cardsWrap.style.display = 'block'; // hoặc 'grid' đều ok vì bên trong đã là grid


        } // Mobile: layout cũ (list dọc), ép sát mép phải + giảm khoảng cách thực sự
        else {
          const pad = 8; // đệm sát mép phải
          const desiredWidth = Math.max(260, r.width);
          const leftPos = Math.max(pad, window.innerWidth - desiredWidth - pad);

          Object.assign(this.root.style, {
            top: `${top}px`,
            left: `${leftPos}px`,
            minWidth: `${desiredWidth}px`,
            maxWidth: 'none',
            width: '',
            height: '',
            // CHÌA KHÓA: rút ngắn popup còn ~2/3 màn hình + cuộn
            maxHeight: '78vh',
            overflowY: 'auto',
            overflowX: 'hidden',
            display: 'block',
            // siết tổng padding khung nếu đang có
            padding: '6px'
          });

          // Grid 4 cột, gap nhỏ
          // Mobile: bỏ cột QR, chỉ còn 3 cột
          this.list.style.display = 'grid';
          this.list.style.gridTemplateColumns = '1fr 1fr 1.4fr';
          this.list.style.columnGap = '12px';
          this.list.style.rowGap = '12px';

          // Tắt layout thẻ 3 cột desktop
          this.cardsWrap.style.display = 'none';

          // Mobile: ẩn toàn bộ cột QR (mỗi dòng phần tử thứ 1 trong nhóm 4 phần tử)
          this.rows.forEach(r => {
            if (r.cells && r.cells[0]) r.cells[0].style.display = 'none'; // QR
            if (r.cells && r.cells[1]) r.cells[1].style.display = '';     // size số
            if (r.cells && r.cells[2]) r.cells[2].style.display = '';     // size chữ
            if (r.cells && r.cells[3]) r.cells[3].style.display = '';     // thông số
          });

          // === SIẾT Ô/CELL để hàng sát hơn thực sự ===
          // 1) Xóa margin/padding “thừa” của từng dòng/ô
          Array.from(this.list.children).forEach(row => {
            row.style.margin = '0';
            row.style.padding = '0';
            row.style.gap = '6px'; // nếu row là grid/flex
            // nếu row có border, có thể mỏng lại:
            row.style.borderWidth = '0';
          });

          // 2) Giảm padding + line-height + font-size trong mọi ô
          // (giảm mạnh để thấy khác biệt rõ rệt; có thể chỉnh 5–6px tùy ý)
          const tightenCells = el => {
            el.style.padding = '4px 4px';
            el.style.lineHeight = '1.5';   // siết chiều cao dòng
            el.style.fontSize = '30px';    // chữ nhỏ lại một chút
            el.style.minHeight = '0';      // tránh min-height đẩy cao ô
          };
          // áp cho mọi phần tử con trong list (an toàn khi không biết class cụ thể)
          Array.from(this.list.querySelectorAll('*')).forEach(tightenCells);

          // 3) Nếu có ảnh/QR trong ô → thu nhỏ để khỏi đội chiều cao
          Array.from(this.list.querySelectorAll('img, canvas')).forEach(img => {
            img.style.display = 'block';
            img.style.width = '30px';
            img.style.height = '30px';
            img.style.margin = '2px auto';
          });

          // 4) Nếu có nút/checkbox… thì ép chiều cao thấp
          Array.from(this.list.querySelectorAll('button, input[type="checkbox"], input[type="radio"]')).forEach(ctrl => {
            ctrl.style.margin = '0';
            ctrl.style.padding = '0';
            ctrl.style.height = '22px';
            ctrl.style.minHeight = '22px';
          });
        }


      }
      //moi

      close() { this.root.style.display = 'none'; }
      isOpen() { return this.root.style.display !== 'none'; }

      // Không dùng highlight/move chủ động nữa
      highlight() { /* noop */ }
      move() { /* noop */ }

      pick(idx, source = 'mouse') {
        if (idx == null || idx < 0 || idx >= this.rows.length) return;
        const value = this.rows[idx].neck; // ghi cột 1 vào #size
        if (typeof this.onPick === 'function') this.onPick(value, this.rows[idx], source);

        // ⬇️ Chỉ đóng khi KHÔNG bật nhập size liên tiếp
        if (!isNhapSizeLienTiep()) this.close();
      }


      findIndexByValue(v) {
        const i = this.rows.findIndex(r => r.neck === v);
        return i >= 0 ? i : null;
      }
    }

    // Thêm cuối constructor SizeDropdown:
    window.addEventListener('resize', () => {
      if (__sizeDD && __sizeDD.isOpen() && __sizeInput) {
        __sizeDD.openFor(__sizeInput);
      }
    });

    global.openMenuSizeDropdownFor = function (inputEl, onPick) {
      if (!inputEl) return;

      if (!inputEl.__menuSizeDropdown) {
        const dd = new SizeDropdown();

        dd.root.style.zIndex = "999999";

        dd.onPick = (val, row, source) => {
          inputEl.value = String(val);
          inputEl.dispatchEvent(new Event("change", { bubbles: true }));

          if (typeof onPick === "function") {
            onPick(val, row, source);
          }
        };

        inputEl.addEventListener("focus", () => {
          dd.openFor(inputEl);
        });

        inputEl.addEventListener("click", () => {
          dd.openFor(inputEl);
        });

        inputEl.__menuSizeDropdown = dd;
      }

      inputEl.__menuSizeDropdown.openFor(inputEl);
      return inputEl.__menuSizeDropdown;
    };

    function initGlobalSizeDropdown() {
      if (__sizeDDInited) return;
      __sizeDDInited = true;

      const boot = () => {
        const masp = document.getElementById('masp');
        __sizeInput = document.getElementById('size');
        if (!__sizeInput) return;

        __sizeDD = new SizeDropdown();

        // Ghi nhận Enter "thật" để tránh chồng chéo
        __sizeInput.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' && e.isTrusted) { __lastTrustedEnterAt = Date.now(); }
        }, true);

        // Chọn bằng chuột trong dropdown -> ghi size + GIẢ LẬP Enter (delay, có guard)
        __sizeDD.onPick = (val, row, source) => {
          __sizeInput.value = String(val);
          __sizeInput.dispatchEvent(new Event('input', { bubbles: true }));
          __sizeInput.dispatchEvent(new Event('change', { bubbles: true }));

          // Giữ lại hành vi ổn định như file cũ trên desktop
          if (isDesktopWide()) {
            __sizeInput.focus();
            __sizeInput.select();
          }

          if (source === 'mouse') {
            const plannedValue = __sizeInput.value;
            setTimeout(() => {
              if (Date.now() - __lastTrustedEnterAt <= ENTER_WINDOW_MS) return;

              // chỉ bắn Enter giả khi ô size vẫn còn là ô active
              if (document.activeElement !== __sizeInput) return;

              if (!__sizeInput.value || __sizeInput.value.trim() === '') return;
              if (__sizeInput.value !== plannedValue) return;

              const kd = new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true });
              const ku = new KeyboardEvent('keyup', { key: 'Enter', code: 'Enter', bubbles: true });
              __sizeInput.dispatchEvent(kd);
              __sizeInput.dispatchEvent(ku);
            }, ENTER_DELAY_MS);
          }
        };

        // Từ #masp nhấn Enter -> focus #size + mở dropdown
        if (masp) {
          masp.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
              e.preventDefault();

              // Desktop: giữ cơ chế cũ để blur đóng popup ổn định
              if (isDesktopWide()) {
                __sizeInput.focus();
                __sizeInput.select();
              }

              __sizeDD.openFor(__sizeInput);
            }
          });
        }

        // Focus/Click vào #size -> mở dropdown
        __sizeInput.addEventListener('focus', () => {
          if (isNhapSizeLienTiep()) __sizeDD.openFor(__sizeInput);
        });
        __sizeInput.addEventListener('click', () => {
          if (isNhapSizeLienTiep()) __sizeDD.openFor(__sizeInput);
        });


        // Khi gõ phím trong #size: KHÔNG pick bằng Enter nữa
        __sizeInput.addEventListener('keydown', (e) => {
          if (!__sizeDD.isOpen() && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
            __sizeDD.openFor(__sizeInput);
            e.preventDefault();
            return;
          }
          switch (e.key) {
            case 'ArrowDown': /* không di chuyển dòng */ e.preventDefault(); break;
            case 'ArrowUp':   /* không di chuyển dòng */ e.preventDefault(); break;
            case 'Enter':
              // Giữ popup mở khi bật nhập size liên tiếp để tránh chớp nháy
              if (__sizeDD.isOpen() && !isNhapSizeLienTiep()) __sizeDD.close();
              // KHÔNG preventDefault: để handler Enter của bạn chạy bình thường (đẩy vào bảng)
              break;
            case 'Escape':
              __sizeDD.close();
              break;
            default:
              // Không highlight chủ động nữa
              break;
          }
        });

        // Blur input -> đóng dropdown (chờ 120ms để nhận click vào dropdown)
        __sizeInput.addEventListener('blur', () => {
          if (!isNhapSizeLienTiep()) {
            setTimeout(() => __sizeDD.close(), 120);
          }
        });

      };

      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot, { once: true });
      } else {
        boot();
      }

    }
    // Nút refresh
    const refresh = el("button", { class: "mc-btn mc-refresh", title: "Làm mới menu (bỏ qua cache)" }, "🔄");
    refresh.addEventListener("click", async () => {
      try {
        refresh.disabled = true;
        clearCache();
        const fresh = await fetchSheet(ctx.csvUrl, true);
        const filtered = filterAndShape(fresh, ctx);
        render(hostEl, filtered, ctx);
      } catch (e) {
        showError(`Lỗi làm mới: ${e.message}`);
      } finally {
        refresh.disabled = false;
      }
    });

    right.appendChild(refresh);
    // Bật dropdown size cho tất cả trang đang dùng MenuComponent
    initGlobalSizeDropdown();


    wrap.appendChild(left);
    wrap.appendChild(right);

    hostEl.appendChild(wrap);

    // Thêm banner nhỏ hiển thị cơ sở hiện tại
    //if (ctx.cs) {
    //const banner = el("div", { class: "mc-badge" }, `Cơ sở: ${ctx.cs.toUpperCase()}`); 
    //banner.style.marginTop = "4px";
    //hostEl.appendChild(banner);
    // }
  }

  function showError(msg, host) {
    if (!host) return;
    const d = el("div", { class: "mc-error" }, msg);
    host.appendChild(d);
  }

  async function mount(opts) {
    const {
      el: selector,
      sheetId,
      sheetName,
      csvUrl, // tùy chọn: nếu đã tự build sẵn
      cs,     // ví dụ: localStorage.diadiem
      manv,   // ví dụ: localStorage.manv hoặc role
      cacheTtlMin = DEFAULT_CACHE_TTL_MIN
    } = opts;

    const host = (typeof selector === "string") ? document.querySelector(selector) : selector;
    if (!host) throw new Error("MenuComponent: không tìm thấy phần tử mount");

    const url = csvUrl || buildCsvUrl(sheetId, sheetName);
    const ctx = { csvUrl: url, cs, manvOrRole: manv, cacheTtlMin };

    try {
      const cached = getCache(cacheTtlMin);
      let data;
      if (cached) data = cached;
      else {
        data = await fetchSheet(url, false);
      }
      const items = filterAndShape(data, ctx);
      if (!items.length) {
        render(host, [], ctx);
        showError("Không có mục menu nào (kiểm tra Sheet hoặc bộ lọc cs/roles).", host);
        return;
      }
      render(host, items, ctx);
    } catch (e) {
      // Fallback tối thiểu
      const fallback = [
        { group: "GIAO DỊCH", label: "HÓA ĐƠN BÁN LẺ", url: "banlemtcs1.html", target: "_self", cs: "all", order: 10 },
        { group: "BÁO CÁO", label: "baocaoxnt16", url: "baocaoxnt16.html", target: "_blank", cs: "all", order: 20 }
      ];
      render(host, fallback, { csvUrl: url, cs, manvOrRole: manv });
      showError("Không tải được menu từ Google Sheet. Đang hiển thị menu dự phòng.", host);
      console.error(e);
    }
  }

  global.MenuComponent = { mount, buildCsvUrl, clearCache, getSizeRows: () => SIZE_ROWS.map(row => [...row]) };
})(window);



