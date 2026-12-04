// scripts/services/dmkhachhang.js

let TY_LE_TOI_DA_DUNG_DIEM = 0.05;
let TIEN_MOI_DIEM_KHACHHANG = 1000;
export function mountKhachHangSuggest(options = {}) {
  const {
    inputId = "makh",
    tenInputId = "khachhang",
    suggestBoxId = "khSuggestList",
    btnSearchId = "btnPopupKH",
    diemInputId = "diem_hientai",
    hangInputId = "hang_khach",
    diemTruInputId = "diem_tru",
    tienDoiDiemInputId = "tien_doi_diem",
    nhapKhachUrl = "/nhapdmkhachhang.html",
    tknCustomerBridge = false,
  } = options;

  const makhInput = document.getElementById(inputId);
  const suggestBox = document.getElementById(suggestBoxId);
  const btnPopup = document.getElementById(btnSearchId);

  if (!makhInput || !suggestBox) {
    console.warn("⚠️ Không tìm thấy input hoặc suggestBox khách hàng.");
    return;
  }

  let dsSuggest = [];
  let suggestIndex = -1;
  let searchTimer = null;

  // Trạng thái tạo nhanh khách mới ngay trên trang bán nhân viên
  let dangTaoKhachMoi = false;
  let makhMoiTam = "";

  let lastCopiedMakh = "";

  // Ép ô mã khách chỉ nhập số + hiển thị bàn phím số trên điện thoại
  makhInput.setAttribute("type", "tel");
  makhInput.setAttribute("inputmode", "text");
  makhInput.setAttribute("pattern", "[0-9KkLl]*");
  makhInput.setAttribute("maxlength", "10");
  makhInput.setAttribute("autocomplete", "tel");

  function chuanHoaMakhNhap(value) {
    const raw = String(value || "").trim().toUpperCase();

    // Cho phép gõ từng bước: K -> KL
    if (raw === "K") return "K";
    if (raw === "KL") return "KL";

    // Nếu bắt đầu bằng K nhưng không phải KL thì chỉ giữ K để người dùng sửa tiếp
    if (raw.startsWith("K")) return raw.slice(0, 2);

    // Các trường hợp còn lại vẫn chỉ lấy số điện thoại 10 số
    return raw.replace(/\D/g, "").slice(0, 10);
  }

  // Giữ tên cũ để không ảnh hưởng các chỗ gọi cũ
  function chiLaySo(value) {
    return chuanHoaMakhNhap(value);
  }

  async function copyMakhNeuDu10So() {
    const makh = chuanHoaMakhNhap(makhInput.value);

    if (makh === "KL") {
      makhInput.value = "KL";
      khoaDiemKhachLe();
      suggestBox.style.display = "none";
      return;
    }

    if (makh.length !== 10) return;
    if (makh === lastCopiedMakh) return;

    lastCopiedMakh = makh;

    try {
      await navigator.clipboard.writeText(makh);
      console.log("✅ Đã copy mã khách:", makh);
    } catch (e) {
      console.warn("⚠️ Không copy được clipboard:", e);
    }
  }

  function getEl(id) {
    return document.getElementById(id);
  }

  function getBangKetQuaAnToan() {
    const bang =
      window.bangKetQua &&
        typeof window.bangKetQua === "object"
        ? window.bangKetQua
        : {};

    return bang;
  }

  async function taiCauHinhDiemKhachHang() {
    try {
      const { data, error } = await window.supabase
        .from("cauhinh_diem_khachhang")
        .select("tien_moi_diem, ty_le_toi_da_dung_diem")
        .eq("id", 1)
        .eq("active", true)
        .maybeSingle();

      if (error) {
        console.warn("⚠️ Không đọc được cấu hình điểm:", error);
        return;
      }

      if (data) {
        TY_LE_TOI_DA_DUNG_DIEM = Number(data.ty_le_toi_da_dung_diem || 0.05);
        TIEN_MOI_DIEM_KHACHHANG = Number(data.tien_moi_diem || 1000);
        window.TIEN_MOI_DIEM_KHACHHANG = TIEN_MOI_DIEM_KHACHHANG;
      }
    } catch (e) {
      console.warn("⚠️ Lỗi tải cấu hình điểm:", e);
    }
  }

  function setVal(id, val) {
    const el = getEl(id);
    if (el) el.value = val ?? "";
  }

  function setZaloJoinedUI(checked, readonly = false) {
    const cb = getEl("zalo_da_vao_nhom");
    const text = getEl("zalo_joined_text");

    if (cb) {
      cb.checked = !!checked;
      cb.disabled = !!readonly;
    }

    if (text) {
      text.textContent = checked ? "đã vào" : "chưa vào";
      text.style.color = checked ? "#16a34a" : "#666";
      text.style.fontWeight = checked ? "bold" : "normal";
    }

    capNhatTrangThaiDiemTheoKhach();
  }

  function setZaloInvitedUI(checked, readonly = false) {

    const cb = getEl("zalo_da_moi");

    if (cb) {
      cb.checked = !!checked;
      cb.disabled = !!readonly;
    }
  }

  function resetZaloJoinedUI() {

    setZaloJoinedUI(false, true);

    setZaloInvitedUI(false, true);
  }

  async function capNhatZaloTheoMakhHienTai() {
    const makh = chuanHoaMakhNhap(makhInput.value);

    if (!makh || makh === "KL") {
      resetZaloJoinedUI();
      return false;
    }

    return await napTrangThaiZaloKhach(makh);
  }

  async function napTrangThaiZaloKhach(makh) {
    makh = String(makh || "").trim();

    if (!makh || makh.toUpperCase() === "KL") {
      setZaloJoinedUI(false, true);
      return false;
    }

    const { data, error } = await window.supabase
      .from("zalo_customer_status")
      .select(`
  makh,
  da_tham_gia_congdong,
  da_gui_loi_moi
`)
      .eq("makh", makh)
      .maybeSingle();

    if (error) {
      console.warn("Không đọc được trạng thái Zalo:", error);
      setZaloJoinedUI(false, false);
      return false;
    }

    const joined = !!data?.da_tham_gia_congdong;
    const invited = !!data?.da_gui_loi_moi;
    setZaloJoinedUI(joined, false);

    setZaloInvitedUI(invited, false);
    return joined;
  }

  async function luuTrangThaiZaloDaVaoNhom(makh, checked) {
    makh = String(makh || "").trim();

    if (!makh || makh.toUpperCase() === "KL") {
      alert("Chưa có mã khách hợp lệ.");
      setZaloJoinedUI(false, true);
      return false;
    }

    const info = {
      manv: localStorage.getItem("manv") || "",
      tennv: localStorage.getItem("tennv") || ""
    };

    const tenkh = getEl(tenInputId)?.value || "";
    const payload = {
      makh,
      tenkh,
      dienthoai: makh,
      da_tham_gia_congdong: !!checked,
      updated_by_manv: info.manv,
      updated_by_tennv: info.tennv,
      updated_at: new Date().toISOString()
    };

    const { error } = await window.supabase
      .from("zalo_customer_status")
      .upsert(payload, { onConflict: "makh" });

    if (error) {
      console.error("Lỗi lưu trạng thái Zalo:", error);
      alert("Không lưu được trạng thái Zalo: " + error.message);
      await napTrangThaiZaloKhach(makh);
      return false;
    }

    setZaloJoinedUI(!!checked, false);
    return true;
  }

  function laKhachLe() {
    const makh = String(makhInput?.value || "").trim().toUpperCase();
    const tenkh = String(getEl(tenInputId)?.value || "").trim().toUpperCase();

    return makh === "KL" || tenkh === "KHACH LE" || tenkh === "KHÁCH LẺ";
  }

  function khoaDiemKhachLe() {
    const diemTruEl = getEl(diemTruInputId);
    const tienGiamEl = getEl(tienDoiDiemInputId);

    // Chuẩn hóa kl/Kl/kL thành KL nhưng KHÔNG khóa ô mã khách
    if (makhInput) {
      makhInput.value = "KL";
      makhInput.readOnly = false;
      makhInput.disabled = false;
    }

    setVal(tenInputId, "KHACH LE");
    setVal(diemInputId, "0");
    setVal(hangInputId, "KHACH LE");
    setVal(diemTruInputId, "0");
    setVal(tienDoiDiemInputId, "0");
    setVal("km_diem_hienthi", "0");

    if (diemTruEl) {
      diemTruEl.value = "0";
      diemTruEl.readOnly = true;
      diemTruEl.disabled = false;
      diemTruEl.style.background = "#e5e5e5";
      diemTruEl.title = "Khách lẻ không được sử dụng điểm khuyến mại";
    }

    if (tienGiamEl) {
      tienGiamEl.value = "0";
      tienGiamEl.readOnly = true;
      tienGiamEl.disabled = false;
      tienGiamEl.style.background = "#e5e5e5";
      tienGiamEl.title = "Khách lẻ không được sử dụng điểm khuyến mại";
    }

    suggestBox.style.display = "none";
  }

  function daVaoNhomZalo() {
    return !!getEl("zalo_da_vao_nhom")?.checked;
  }

  function khoaDiemChuaVaoNhomZalo() {
    const diemTruEl = getEl(diemTruInputId);
    const tienGiamEl = getEl(tienDoiDiemInputId);

    setVal(diemTruInputId, "0");
    setVal(tienDoiDiemInputId, "0");
    setVal("km_diem_hienthi", "0");

    if (diemTruEl) {
      diemTruEl.value = "0";
      diemTruEl.readOnly = true;
      diemTruEl.disabled = false;
      diemTruEl.style.background = "#e5e5e5";
      diemTruEl.title = "Khách chưa vào nhóm khuyến mãi Zalo nên chưa được sử dụng điểm";
    }

    if (tienGiamEl) {
      tienGiamEl.value = "0";
      tienGiamEl.readOnly = true;
      tienGiamEl.disabled = false;
      tienGiamEl.style.background = "#e5e5e5";
      tienGiamEl.title = "Khách chưa vào nhóm khuyến mãi Zalo nên chưa được sử dụng điểm";
    }
  }

  function moKhoaDiemKhachThuong() {
    const diemTruEl = getEl(diemTruInputId);
    const tienGiamEl = getEl(tienDoiDiemInputId);

    if (makhInput) {
      makhInput.readOnly = false;
      makhInput.disabled = false;
    }

    if (diemTruEl) {
      diemTruEl.readOnly = false;
      diemTruEl.disabled = false;
      diemTruEl.style.background = "#fffbe6";
      diemTruEl.title = "";
    }

    if (tienGiamEl) {
      tienGiamEl.readOnly = true;
      tienGiamEl.disabled = false;
      tienGiamEl.style.background = "";
      tienGiamEl.title = "";
    }
  }

  function capNhatTrangThaiDiemTheoKhach() {
    if (laKhachLe()) {
      khoaDiemKhachLe();
      return;
    }

    if (!daVaoNhomZalo()) {
      khoaDiemChuaVaoNhomZalo();
      return;
    }

    moKhoaDiemKhachThuong();
  }

  function parseMoneyValue(val) {
    return Number(String(val || "0").replace(/\D/g, "")) || 0;
  }

  function parseMoneyInput(id) {
    return parseMoneyValue(getEl(id)?.value);
  }

  function coHangTrongBangKetQua() {
    const tbody = document.querySelector("#bangketqua tbody");
    return !!tbody && tbody.querySelectorAll("tr").length > 0;
  }

  function dangChiXemHoaDonCu() {
    const hdState = String(
      getEl("hd_state")?.value || ""
    ).trim().toLowerCase();

    const dangEdit =
      window.HD_CTX?.mode === "EDIT" ||
      window.choPhepSua === true ||
      window.__xacNhanSuaBaoMat_OK === true;

    return hdState === "xem" && !dangEdit;
  }

  function khoiPhucTongGocTruocKhiDoiKhach() {

    /*
     * Khi chỉ đang XEM hóa đơn cũ:
     * không được gọi tính lại từ window.bangKetQua,
     * vì state này có thể chưa đồng bộ với bảng đang hiển thị.
     */
    if (dangChiXemHoaDonCu()) {
      const tongDangHienThi =
        parseMoneyInput("phaithanhtoan");

      const tienDoiDiemDangCo =
        parseMoneyInput(tienDoiDiemInputId);

      const tongGoc =
        tongDangHienThi + tienDoiDiemDangCo;

      window.__tongPhaiTraGoc = tongGoc;

      // Không đụng tới tổng tiền đang hiển thị
      return tongGoc;
    }

    // Chỉ xóa thông tin điểm khi đang ở hóa đơn mới hoặc đã vào chế độ sửa
    setVal(diemTruInputId, "0");
    setVal(tienDoiDiemInputId, "0");
    setVal("km_diem_hienthi", "0");

    if (!coHangTrongBangKetQua()) {
      window.__tongPhaiTraGoc = 0;

      /*
       * Không cần gọi tính tổng với bảng rỗng.
       * Hóa đơn không có hàng thì trả về 0 là đủ.
       */
      return 0;
    }

    const bang =
      getBangKetQuaAnToan();

    if (
      typeof window.capNhatThongTinTong ===
      "function" &&
      Object.keys(bang).length > 0
    ) {
      window.capNhatThongTinTong(bang);
    }

    return Number(
      window.__tongPhaiTraGoc || 0
    );
  }

  function clearThongTinKhachHang() {
    setVal(tenInputId, "");
    setVal(diemInputId, "");
    setVal(hangInputId, "");
    setVal(diemTruInputId, "0");
    setVal(tienDoiDiemInputId, "0");

    const tenEl = getEl(tenInputId);
    if (tenEl) tenEl.readOnly = true;

    dangTaoKhachMoi = false;
    resetZaloJoinedUI();
    makhMoiTam = "";
  }

  async function napThongTinDiemKhach(makh) {
    if (!makh) return null;

    const { data, error } = await window.supabase
      .from("dmkhachhang")
      .select("makh, tenkh, diem_hientai, hang_khach, tong_chi_tieu, so_lan_mua, created_by_manv")
      .eq("makh", makh)
      .maybeSingle();

    if (error || !data) {
      alert("Không đọc được thông tin điểm khách hàng.");
      return null;
    }

    setVal(diemInputId, data.diem_hientai || 0);
    const hangText = data.hang_khach || "THUONG";
    const nvTaoText = data.created_by_manv ? "/" + data.created_by_manv : "";

    setVal(hangInputId, hangText + nvTaoText);
    setVal(diemTruInputId, "0");
    setVal(tienDoiDiemInputId, "0");

    await napTrangThaiZaloKhach(makh);
    return data;
  }

  function renderSuggest(data) {
    dsSuggest = data || [];
    suggestIndex = -1;

    if (!dsSuggest.length) {
      suggestBox.innerHTML = `
        <div style="padding:8px;color:#777;">
          Không có khách phù hợp. Nhấn Enter để thêm mới.
        </div>
      `;
      suggestBox.style.display = "block";
      return;
    }

    suggestBox.innerHTML = dsSuggest.map((kh, i) => `
      <div class="kh-suggest-item"
        data-idx="${i}"
        style="padding:7px 8px; cursor:pointer; border-bottom:1px solid #eee; ${i === 0 ? "background:#eaf4ff;" : ""}">
        <b>${kh.makh || ""}</b> - ${kh.tenkh || ""}
        <div style="font-size:12px;color:#666;">
          Điểm: ${kh.diem_hientai || 0} | Hạng: ${kh.hang_khach || "THUONG"}
        </div>
      </div>
    `).join("");

    suggestBox.style.display = "block";

    suggestBox.querySelectorAll(".kh-suggest-item").forEach(item => {
      item.addEventListener("mousedown", async (e) => {
        e.preventDefault();
        const idx = Number(item.dataset.idx);
        await chonKhachHang(idx);
      });
    });
  }

  function updateActiveSuggest() {
    suggestBox.querySelectorAll(".kh-suggest-item").forEach((item, i) => {
      item.style.background = i === suggestIndex ? "#eaf4ff" : "#fff";
      if (i === suggestIndex) item.scrollIntoView({ block: "nearest" });
    });
  }

  async function timKhachHang(keyword) {
    const kw = String(keyword || "").trim();

    if (!kw) {
      suggestBox.style.display = "none";
      clearThongTinKhachHang();
      return;
    }

    const { data, error } = await window.supabase
      .from("dmkhachhang")
      .select("makh, tenkh, dienthoai, diem_hientai, hang_khach, created_by_manv")
      .or(`makh.ilike.%${kw}%,tenkh.ilike.%${kw}%,dienthoai.ilike.%${kw}%`)
      .order("makh", { ascending: true })
      .limit(20);

    if (error) {
      console.error("Lỗi tìm khách hàng:", error);
      suggestBox.innerHTML = `<div style="padding:8px;color:red;">Lỗi tìm khách hàng</div>`;
      suggestBox.style.display = "block";
      return;
    }

    renderSuggest(data || []);
  }

  async function chonKhachHang(idx) {
    const kh = dsSuggest[idx];
    if (!kh) return;

    // ✅ Trước khi đổi khách, khôi phục hóa đơn về tổng gốc
    khoiPhucTongGocTruocKhiDoiKhach();

    makhInput.value = chiLaySo(kh.makh || "");
    setVal(tenInputId, kh.tenkh || "");
    // copyMakhNeuDu10So();
    suggestBox.style.display = "none";

    dangTaoKhachMoi = false;
    makhMoiTam = "";

    const tenEl = getEl(tenInputId);
    if (tenEl) tenEl.readOnly = true;

    localStorage.setItem("pending_makh_banle", kh.makh || "");
    localStorage.setItem("pending_tenkh_banle", kh.tenkh || "");

    await napThongTinDiemKhach(kh.makh);
    capNhatTrangThaiDiemTheoKhach();

    setTimeout(() => {
      const diemTruEl = getEl(diemTruInputId);
      if (diemTruEl) {
        diemTruEl.focus();
        diemTruEl.select?.();
      }
    }, 50);
  }

  async function timKhachHangChinhXacTheoMakh(makh) {
    makh = chuanHoaMakhNhap(makh);

    if (!makh || makh.length !== 10) return null;

    const { data, error } = await window.supabase
      .from("dmkhachhang")
      .select("makh, tenkh, dienthoai, diem_hientai, hang_khach, created_by_manv")
      .eq("makh", makh)
      .maybeSingle();

    if (error) {
      console.error("Lỗi tìm chính xác khách hàng:", error);
      return null;
    }

    return data || null;
  }

  async function suDungKhachHangChoHoaDon(kh) {
    if (!kh) return;

    document.getElementById("popupKhachMoiBanLe").style.display = "none";

    makhInput.value = chiLaySo(kh.makh || "");
    setVal(tenInputId, kh.tenkh || "");

    await napThongTinDiemKhach(kh.makh);
    await napTrangThaiZaloKhach(kh.makh);
    capNhatTrangThaiDiemTheoKhach();

    localStorage.setItem("pending_makh_banle", kh.makh || "");
    localStorage.setItem("pending_tenkh_banle", kh.tenkh || "");

    dangTaoKhachMoi = false;
    makhMoiTam = "";

    setTimeout(() => {
      const diemTruEl = getEl(diemTruInputId);
      diemTruEl?.focus();
      diemTruEl?.select?.();
    }, 50);
  }

  function laSoDienThoaiHopLe(makh) {
    const digits = String(makh || "").replace(/[^\d]/g, "");
    return /^\d{10}$/.test(digits);
  }

  function chuanHoaThangNamSinh(raw) {
    const s = String(raw || "").trim();

    // Không bắt buộc nhập tuổi
    if (!s) {
      return {
        thangsinh: null,
        namsinh: null
      };
    }

    // Chỉ cho phép nhập số nguyên
    if (!/^\d+$/.test(s)) {
      alert("❌ Tuổi chỉ được nhập bằng số từ 16 đến 80.");
      return false;
    }

    const tuoi = Number(s);

    if (!Number.isInteger(tuoi) || tuoi < 16 || tuoi > 80) {
      alert("❌ Tuổi chỉ được nhập trong khoảng từ 16 đến 80.");
      return false;
    }

    const namHienTai = new Date().getFullYear();

    return {
      thangsinh: null,
      namsinh: namHienTai - tuoi
    };
  }

  function damBaoPopupKhachMoi() {
    if (document.getElementById("popupKhachMoiBanLe")) return;

    const div = document.createElement("div");
    div.id = "popupKhachMoiBanLe";
    div.style.cssText = `
    display:none; position:fixed; inset:0; z-index:99999;
    background:rgba(0,0,0,.45); align-items:center; justify-content:center;
  `;

    div.innerHTML = `
    <div style="width:420px;background:#fff;border-radius:14px;padding:22px;box-shadow:0 8px 30px #0005;">
      <div style="font-size:20px;font-weight:bold;color:#14346b;text-align:center;margin-bottom:18px;">
        THÊM NHANH KHÁCH HÀNG
      </div>

      <div style="margin-bottom:12px;">
        <label>Mã KH *</label>
        <input id="popup_makh" style="width:100%;padding:9px;font-size:16px;background:#fffbe6;" maxlength="10" inputmode="numeric" placeholder="Nhập SĐT 10 số">
<div id="popup_makh_suggest" style="display:none;max-height:160px;overflow:auto;border:1px solid #aaa;background:white;margin-top:4px;font-size:14px;box-shadow:0 3px 8px #999;"></div>
      </div>

      <div style="margin-bottom:12px;">
        <label>Tên KH *</label>
        <input id="popup_tenkh" style="width:100%;padding:9px;font-size:16px;" placeholder="Nhập tên khách hàng">
      </div>

      <div style="margin-bottom:12px;">
        <label>Số điện thoại *</label>
        <input id="popup_dienthoai" readonly style="width:100%;padding:9px;font-size:16px;background:#f3f4f6;">
      </div>

      <div style="margin-bottom:16px;">
        <label>Tuổi</label>
<input
  id="popup_thangsinh"
  type="text"
  inputmode="numeric"
  maxlength="2"
  autocomplete="off"
  style="width:100%;padding:9px;font-size:16px;"
  placeholder="Nhập tuổi từ 16 đến 80">
      </div>

      <div style="display:flex;gap:12px;justify-content:center;">
        <button id="btnLuuPopupKH" style="padding:9px 22px;border:none;border-radius:8px;background:#18804f;color:white;font-weight:bold;">
          Lưu dữ liệu
        </button>
        <button id="btnHuyPopupKH" style="padding:9px 22px;border:none;border-radius:8px;background:#ddd;">
          Hủy
        </button>
      </div>
    </div>
  `;

    document.body.appendChild(div);

    document.getElementById("btnHuyPopupKH").onclick = () => {
      div.style.display = "none";
      makhInput.focus();
    };

    document.getElementById("btnLuuPopupKH").onclick = async () => {
      await luuNhanhKhachMoiTaiBanLe();
    };

    const popupMakhEl = document.getElementById("popup_makh");
    const popupDienThoaiEl = document.getElementById("popup_dienthoai");

    const popupTuoiEl = document.getElementById("popup_thangsinh");

    popupTuoiEl?.addEventListener("input", () => {
      // Chỉ giữ lại chữ số và tối đa 2 số
      let tuoi = String(popupTuoiEl.value || "")
        .replace(/\D/g, "")
        .slice(0, 2);

      popupTuoiEl.value = tuoi;
    });

    popupTuoiEl?.addEventListener("blur", () => {
      const tuoiText = String(popupTuoiEl.value || "").trim();

      // Cho phép bỏ trống
      if (!tuoiText) return;

      const tuoi = Number(tuoiText);

      if (tuoi < 16 || tuoi > 80) {
        alert("❌ Tuổi chỉ được nhập trong khoảng từ 16 đến 80.");

        popupTuoiEl.value = "";

        setTimeout(() => {
          popupTuoiEl.focus();
        }, 50);
      }
    });

    async function timKhachHangTrongPopup(keyword) {
      const kw = String(keyword || "").trim();
      const box = document.getElementById("popup_makh_suggest");

      if (!box) return;

      if (!kw || kw.length < 3) {
        box.style.display = "none";
        box.innerHTML = "";
        return;
      }

      const { data, error } = await window.supabase
        .from("dmkhachhang")
        .select("makh, tenkh, dienthoai, diem_hientai, hang_khach, created_by_manv")
        .or(`makh.ilike.%${kw}%,tenkh.ilike.%${kw}%,dienthoai.ilike.%${kw}%`)
        .order("makh", { ascending: true })
        .limit(10);

      if (error) {
        box.innerHTML = `<div style="padding:7px;color:red;">Lỗi tìm khách hàng</div>`;
        box.style.display = "block";
        return;
      }

      if (!data || !data.length) {
        box.innerHTML = `<div style="padding:7px;color:#777;">Chưa có khách này. Nhập đủ 10 số rồi Enter để thêm mới.</div>`;
        box.style.display = "block";
        return;
      }

      box.innerHTML = data.map((kh, i) => `
    <div class="popup-kh-item" data-idx="${i}" style="padding:7px 8px;cursor:pointer;border-bottom:1px solid #eee;">
      <b>${kh.makh || ""}</b> - ${kh.tenkh || ""}
      <div style="font-size:12px;color:#666;">Điểm: ${kh.diem_hientai || 0} | Hạng: ${kh.hang_khach || "THUONG"}</div>
    </div>
  `).join("");

      box.style.display = "block";

      box.querySelectorAll(".popup-kh-item").forEach((item, idx) => {
        item.addEventListener("mousedown", async (e) => {
          e.preventDefault();
          await suDungKhachHangChoHoaDon(data[idx]);
        });
      });
    }

    popupMakhEl?.addEventListener("input", async () => {
      const ma = String(popupMakhEl.value || "").replace(/\D/g, "").slice(0, 10);
      popupMakhEl.value = ma;
      if (popupDienThoaiEl) popupDienThoaiEl.value = ma;
      makhMoiTam = ma;

      await timKhachHangTrongPopup(ma);

      if (ma.length === 10) {
        const kh = await timKhachHangChinhXacTheoMakh(ma);
        if (kh) {
          await suDungKhachHangChoHoaDon(kh);
        }
      }
    });

    popupMakhEl?.addEventListener("keydown", async (e) => {
      if (e.key !== "Enter") return;

      e.preventDefault();

      const ma = chuanHoaMakhNhap(popupMakhEl.value);

      if (ma.length !== 10) {
        alert("❌ Mã khách phải đủ 10 số.");
        popupMakhEl.focus();
        popupMakhEl.select?.();
        return;
      }

      const kh = await timKhachHangChinhXacTheoMakh(ma);

      if (kh) {
        await suDungKhachHangChoHoaDon(kh);
        return;
      }

      document.getElementById("popup_makh_suggest").style.display = "none";
      document.getElementById("popup_tenkh")?.focus();
    });

    ["popup_tenkh", "popup_thangsinh"].forEach(id => {
      document.getElementById(id)?.addEventListener("keydown", async (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          if (id === "popup_tenkh") {
            document.getElementById("popup_thangsinh")?.focus();
          } else {
            await luuNhanhKhachMoiTaiBanLe();
          }
        }
      });
    });
  }

  function batDauTaoKhachMoiTaiBanLe() {
    const makh = chuanHoaMakhNhap(makhInput.value);

    dangTaoKhachMoi = true;
    makhMoiTam = makh || "";

    suggestBox.style.display = "none";
    damBaoPopupKhachMoi();

    setVal(diemInputId, "0");
    setVal(hangInputId, "THUONG");
    setVal(diemTruInputId, "0");
    setVal(tienDoiDiemInputId, "0");

    const popupMakh = document.getElementById("popup_makh");
    const popupDienThoai = document.getElementById("popup_dienthoai");

    popupMakh.value = makh || "";
    popupDienThoai.value = makh || "";
    document.getElementById("popup_tenkh").value = "";
    document.getElementById("popup_thangsinh").value = "";

    const popup = document.getElementById("popupKhachMoiBanLe");
    popup.style.display = "flex";

    setTimeout(() => {
      popupMakh.focus();
      popupMakh.select?.();
    }, 80);
  }

  async function luuNhanhKhachMoiTaiBanLe() {
    const makh = chuanHoaMakhNhap(document.getElementById("popup_makh")?.value || makhMoiTam || makhInput.value);
    const tenkh = String(document.getElementById("popup_tenkh")?.value || "").trim();
    const thangsinhRaw = String(document.getElementById("popup_thangsinh")?.value || "").trim();

    if (!laSoDienThoaiHopLe(makh)) {
      alert("❌ Mã khách/SĐT không hợp lệ. Phải đủ 10 số.");
      makhInput.focus();
      makhInput.select?.();
      return;
    }

    const khTrung = await timKhachHangChinhXacTheoMakh(makh);
    if (khTrung) {
      await suDungKhachHangChoHoaDon(khTrung);
      return;
    }

    if (!tenkh) {
      alert("❌ Chưa nhập tên khách hàng.");
      document.getElementById("popup_tenkh")?.focus();
      return;
    }

    const sinh = chuanHoaThangNamSinh(thangsinhRaw);
    if (sinh === false) {
      document.getElementById("popup_thangsinh")?.focus();
      return;
    }

    const { thangsinh, namsinh } = sinh;

    const manvTao =
      String(getEl("manv")?.value || localStorage.getItem("manv") || "").trim();

    const tennvTao =
      String(getEl("tennv")?.value || localStorage.getItem("tennv") || "").trim();

    const diadiemTao =
      String(getEl("diadiem")?.value || localStorage.getItem("diadiem") || "").trim();

    const obj = {
      makh,
      tenkh,
      dienthoai: makh,
      thangsinh,
      namsinh,
      diem_hientai: 0,
      hang_khach: "THUONG",
      so_lan_mua: 0,
      tong_chi_tieu: 0,

      created_by_manv: manvTao || null,
      created_by_tennv: tennvTao || null,
      created_by_diadiem: diadiemTao || null
    };

    const { error } = await window.supabase
      .from("dmkhachhang")
      .insert(obj);

    if (error) {
      console.error("❌ Lỗi thêm nhanh khách hàng:", error);
      alert("❌ Không lưu được khách hàng mới: " + error.message);
      return;
    }

    document.getElementById("popupKhachMoiBanLe").style.display = "none";

    makhInput.value = chiLaySo(makh);
    setVal(tenInputId, tenkh);
    //copyMakhNeuDu10So();

    window.dispatchEvent(new CustomEvent("ht:khachhangmoi:saved", {
      detail: { makh, tenkh }
    }));
    setVal(diemInputId, "0");
    setVal(hangInputId, manvTao ? "THUONG/" + manvTao : "THUONG");
    setVal(diemTruInputId, "0");
    setVal(tienDoiDiemInputId, "0");

    const tenEl = getEl(tenInputId);
    if (tenEl) tenEl.readOnly = true;

    dangTaoKhachMoi = false;
    makhMoiTam = "";

    localStorage.setItem("pending_makh_banle", makh);
    localStorage.setItem("pending_tenkh_banle", tenkh);

    //alert("✅ Đã thêm khách hàng mới và sử dụng cho hóa đơn hiện tại.");

    setTimeout(() => {
      const maspEl = getEl("masp");
      if (maspEl) {
        maspEl.focus();
        maspEl.select?.();
      }
    }, 50);
  }

  // Giữ tên hàm cũ để không ảnh hưởng chỗ gọi cũ
  function moTrangNhapKhachMoi() {
    batDauTaoKhachMoiTaiBanLe();
  }

  function bindDiemTru() {
    const diemTruEl = getEl(diemTruInputId);
    if (!diemTruEl) return;

    const parseMoney = (id) => {
      const el = getEl(id);
      return Number(String(el?.value || "0").replace(/\D/g, "")) || 0;
    };

    function layTienMoiDiem() {
      return Number(window.TIEN_MOI_DIEM_KHACHHANG || TIEN_MOI_DIEM_KHACHHANG || 1000);
    }

    function layTongGocHoaDon() {
      return (
        Number(window.__tongPhaiTraGoc || 0) ||
        (parseMoney("phaithanhtoan") + parseMoney(tienDoiDiemInputId))
      );
    }

    function tinhDiemToiDaDuocDung() {
      const diemHienTai = Number(getEl(diemInputId)?.value || 0) || 0;
      const tongGoc = layTongGocHoaDon();
      const tienMoiDiem = layTienMoiDiem();

      if (!tienMoiDiem || tienMoiDiem <= 0) return 0;

      const tienToiDaDuocGiam = Math.floor(tongGoc * TY_LE_TOI_DA_DUNG_DIEM);
      const diemToiDaTheoHoaDon = Math.floor(tienToiDaDuocGiam / tienMoiDiem);

      return Math.max(0, Math.min(diemHienTai, diemToiDaTheoHoaDon));
    }

    function capNhatTongTheoDiem(diemTru) {
      const tienMoiDiem =
        layTienMoiDiem();

      const diemHopLe =
        Math.max(
          0,
          Math.floor(Number(diemTru) || 0)
        );

      const tienGiam =
        diemHopLe * tienMoiDiem;

      setVal(
        tienDoiDiemInputId,
        tienGiam.toLocaleString("vi-VN")
      );

      setVal(
        "km_diem_hienthi",
        tienGiam.toLocaleString("vi-VN")
      );

      const bang =
        getBangKetQuaAnToan();

      /*
       * Sau khi sửa hoadon.js, window.bangKetQua
       * và bangKetQua module luôn là cùng một object.
       */
      if (
        typeof window.capNhatThongTinTong ===
        "function" &&
        Object.keys(bang).length > 0
      ) {
        window.capNhatThongTinTong(bang);
        return;
      }

      /*
       * Dự phòng: không bao giờ đưa tổng hóa đơn cũ
       * về 0 chỉ vì state chưa có.
       */
      const tongGoc =
        Math.max(
          0,
          layTongGocHoaDon()
        );

      const phaiTraMoi =
        Math.max(
          0,
          tongGoc - tienGiam
        );

      setVal(
        "phaithanhtoan",
        phaiTraMoi.toLocaleString("vi-VN")
      );

      setVal(
        "khachtra",
        phaiTraMoi.toLocaleString("vi-VN")
      );

      setVal("conlai", "0");

      console.warn(
        "[ĐIỂM] Không có state hàng hóa, " +
        "đã tính từ tổng gốc hóa đơn.",
        {
          tongGoc,
          diemHopLe,
          tienGiam,
          phaiTraMoi
        }
      );
    }

    diemTruEl.addEventListener("input", () => {
      if (laKhachLe()) {
        khoaDiemKhachLe();
        return;
      }

      if (!daVaoNhomZalo()) {
        khoaDiemChuaVaoNhomZalo();
        return;
      }
      let raw = String(diemTruEl.value || "").trim();

      if (raw === "") {
        setVal(tienDoiDiemInputId, "0");
        setVal("km_diem_hienthi", "0");
        capNhatTongTheoDiem(0);
        return;
      }

      const diemToiDa = tinhDiemToiDaDuocDung();

      if (raw.toLowerCase() === "m") {
        diemTruEl.value = diemToiDa;
        capNhatTongTheoDiem(diemToiDa);
        return;
      }

      if (!/^\d+$/.test(raw)) {
        setVal(tienDoiDiemInputId, "0");
        setVal("km_diem_hienthi", "0");
        capNhatTongTheoDiem(0);
        return;
      }

      let diemTru = Number(raw) || 0;

      if (diemTru < 0) diemTru = 0;

      if (diemTru > diemToiDa) {
        alert(`Điểm dùng tối đa cho hóa đơn này là ${diemToiDa} điểm.`);
        diemTru = diemToiDa;
        diemTruEl.value = diemTru;
      }

      capNhatTongTheoDiem(diemTru);
    });
  }

  function bindEvents() {
    const zaloCb = getEl("zalo_da_vao_nhom");
    const zaloMoiCb = getEl("zalo_da_moi");

    zaloMoiCb?.addEventListener("change", async () => {

      const makh =
        chuanHoaMakhNhap(makhInput.value);

      if (!makh || makh === "KL") {
        alert("Chưa có mã khách.");
        return;
      }

      const payload = {

        makh,

        tenkh:
          getEl(tenInputId)?.value || "",

        dienthoai: makh,

        da_gui_loi_moi:
          zaloMoiCb.checked,

        updated_by_manv:
          localStorage.getItem("manv") || "",

        updated_by_tennv:
          localStorage.getItem("tennv") || "",

        updated_at:
          new Date().toISOString()
      };

      const { error } =
        await window.supabase
          .from("zalo_customer_status")
          .upsert(payload, {
            onConflict: "makh"
          });

      if (error) {

        console.error(error);

        alert(
          "Không lưu được trạng thái đã mời."
        );

        await napTrangThaiZaloKhach(makh);

        return;
      }

      setZaloInvitedUI(
        zaloMoiCb.checked,
        false
      );
    });

    zaloCb?.addEventListener("change", async () => {
      const makh = chuanHoaMakhNhap(makhInput.value);

      const ok = await luuTrangThaiZaloDaVaoNhom(
        makh,
        zaloCb.checked
      );

      if (ok) {
        capNhatTrangThaiDiemTheoKhach();
      }
    });
    makhInput.addEventListener("input", () => {
      const maMoi = chuanHoaMakhNhap(makhInput.value);

      if (makhInput.value !== maMoi) {
        makhInput.value = maMoi;
      }

      //copyMakhNeuDu10So();

      const kw = makhInput.value.trim();

      if (dangChiXemHoaDonCu()) {
        /*
         * Người dùng mới đang gõ để tìm khách khi xem hóa đơn.
         * Không xóa điểm và không tính lại tổng hóa đơn.
         */
        suggestBox.style.display = "none";
      } else {
        khoiPhucTongGocTruocKhiDoiKhach();
        clearThongTinKhachHang();
      }

      if (String(kw).trim().toUpperCase() === "KL") {
        setVal(tenInputId, "KHACH LE");
        capNhatTrangThaiDiemTheoKhach();
        suggestBox.style.display = "none";
        return;
      }
      // Khi người dùng xóa/sửa KL sang mã khác thì mở lại ô điểm dùng
      moKhoaDiemKhachThuong();

      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        timKhachHang(kw);
      }, 180);
    });

    makhInput.addEventListener("focus", () => {
      makhInput.select?.();

      setTimeout(() => {
        makhInput.select?.();
      }, 50);

      //copyMakhNeuDu10So();

      const kw = String(makhInput.value || "").trim();

      if (kw.toUpperCase() === "KL") {
        khoaDiemKhachLe();
        suggestBox.style.display = "none";
        return;
      }

      if (kw) timKhachHang(kw);
    });

    let dangXuLyMakhBlur = false;


    async function xuLyMakhNhuEnter() {
      if (dangXuLyMakhBlur) return;

      const makh = chuanHoaMakhNhap(makhInput.value);
      if (makh === "KL") return;

      // Ô mã khách trống: không làm gì, không mở popup
      if (!makh) {
        clearThongTinKhachHang();
        suggestBox.style.display = "none";
        return;
      }

      // Có nhập nhưng chưa đủ 10 số: mới mở popup thêm nhanh để sửa
      if (makh.length < 10) {
        clearThongTinKhachHang();
        suggestBox.style.display = "none";
        batDauTaoKhachMoiTaiBanLe();
        return;
      }

      dangXuLyMakhBlur = true;

      try {
        makhInput.value = makh;

        const kh = await timKhachHangChinhXacTheoMakh(makh);

        if (kh) {
          khoiPhucTongGocTruocKhiDoiKhach();

          makhInput.value = chiLaySo(kh.makh || "");
          setVal(tenInputId, kh.tenkh || "");
          // copyMakhNeuDu10So();

          suggestBox.style.display = "none";
          dangTaoKhachMoi = false;
          makhMoiTam = "";

          const tenEl = getEl(tenInputId);
          if (tenEl) tenEl.readOnly = true;

          localStorage.setItem("pending_makh_banle", kh.makh || "");
          localStorage.setItem("pending_tenkh_banle", kh.tenkh || "");

          await napThongTinDiemKhach(kh.makh);
          await napTrangThaiZaloKhach(kh.makh);
          capNhatTrangThaiDiemTheoKhach();

          if (typeof window.kiemTraCanhBaoMuaNhieuKhachHang === "function") {
            window.kiemTraCanhBaoMuaNhieuKhachHang();
          }

          return;
        }

        // Đủ 10 số nhưng chưa có khách thì mở popup thêm nhanh
        moTrangNhapKhachMoi();

      } finally {
        setTimeout(() => {
          dangXuLyMakhBlur = false;
        }, 500);
      }
    }

    makhInput.addEventListener("blur", () => {
      setTimeout(() => {
        const active = document.activeElement;

        // Nếu đang bấm chọn trong danh sách gợi ý hoặc popup tìm khách thì không xử lý blur
        if (suggestBox?.contains(active)) return;

        const popupKhachMoi = document.getElementById("popupKhachMoiBanLe");
        if (popupKhachMoi && popupKhachMoi.style.display !== "none") return;

        xuLyMakhNhuEnter();
      }, 180);
    });

    makhInput.addEventListener("keydown", async (e) => {
      const popupOpen = suggestBox.style.display !== "none";
      const kwNow = String(makhInput.value || "").trim().toUpperCase();

      if (kwNow === "KL") {
        suggestBox.style.display = "none";
        capNhatTrangThaiDiemTheoKhach();

        // Chỉ chặn phím Enter, còn Backspace/Delete/nhập mã khác vẫn cho sửa bình thường
        if (e.key === "Enter") {
          e.preventDefault();

          const maspEl = getEl("masp");
          setTimeout(() => {
            maspEl?.focus();
            maspEl?.select?.();
          }, 50);

          return;
        }
      }

      if (e.key === "ArrowDown" && popupOpen && dsSuggest.length) {
        e.preventDefault();
        suggestIndex = (suggestIndex + 1) % dsSuggest.length;
        updateActiveSuggest();
        return;
      }

      if (e.key === "ArrowUp" && popupOpen && dsSuggest.length) {
        e.preventDefault();
        suggestIndex = (suggestIndex - 1 + dsSuggest.length) % dsSuggest.length;
        updateActiveSuggest();
        return;
      }

      if (e.key === "Enter") {
        e.preventDefault();
        await xuLyMakhNhuEnter();
        return;
      }

      if (e.key === "Escape") {
        suggestBox.style.display = "none";
      }
    });

    btnPopup?.addEventListener("click", () => {
      const kw = makhInput.value.trim();

      if (kw && typeof window.moPopupThongTinKhachHangNhanh === "function") {
        window.moPopupThongTinKhachHangNhanh(kw);
        return;
      }

      timKhachHang(kw);
      makhInput.focus();
    });

    const tenKhachEl = getEl(tenInputId);
    tenKhachEl?.addEventListener("keydown", async (e) => {
      if (e.key !== "Enter") return;
      if (!dangTaoKhachMoi) return;

      e.preventDefault();
      await luuNhanhKhachMoiTaiBanLe();
    });

    document.addEventListener("mousedown", (e) => {
      const box = makhInput.closest("#khBox") || makhInput.parentElement;
      if (!box) return;
      if (!box.contains(e.target)) {
        suggestBox.style.display = "none";
      }
    });

    document.addEventListener("visibilitychange", async () => {
      if (document.visibilityState !== "visible") return;

      // Khi đang là hóa đơn mới / chưa có hàng thì tuyệt đối không tự kéo khách cũ về
      const coHang = coHangTrongBangKetQua();
      const sohd = String(getEl("sohd")?.value || "");

      if (!coHang && /^bancs[12]_\d+/i.test(sohd)) {
        localStorage.removeItem("pending_makh_banle");
        localStorage.removeItem("pending_tenkh_banle");
        clearThongTinKhachHang();
        makhInput.value = "";
        suggestBox.style.display = "none";
        return;
      }

      // Không tự nạp khách khi người dùng không đang chủ động chọn khách
    });

    bindDiemTru();
  }

  taiCauHinhDiemKhachHang().finally(() => {
    bindEvents();
  });

  // V2.7: chỉ bật ở hai trang bán nhân viên. Không phát input/blur/Enter,
  // tránh mở popup tạo khách hoặc nạp khách bất đồng bộ sau khi đã chuyển hàng.
  if (tknCustomerBridge) {
    window.HTTknNapKhachV27 = async function (payload) {
      const makh = String(payload?.makh || "").trim();
      const ctx = () => window.__HT_TKN_NV_READY === true &&
        String(getEl("manv")?.value || "").trim() === String(payload?.manv || "").trim() &&
        String(getEl("diadiem")?.value || window.diadiem || "").toLowerCase() === String(payload?.diadiem || "").toLowerCase();
      // Tab mới phải chưa có sản phẩm. Không thay khách của hóa đơn đang có hàng.
      if (!ctx() || coHangTrongBangKetQua()) return {ok:false,makh,error:"Trang bán không còn là hóa đơn mới/đúng nhân viên."};
      const clear = () => {makhInput.value="";clearThongTinKhachHang();khoiPhucTongGocTruocKhiDoiKhach();suggestBox.style.display="none";};
      clear();
      if (!makh) return {ok:true,makh:"",status:"none"};
      if (!/^\d{10}$/.test(makh)) return {ok:false,makh,error:"Mã khách không hợp lệ."};
      const ctrl = new AbortController();
      let timer;
      const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>{ctrl.abort();reject(Error("Quá thời gian đọc khách hàng."));},5000);});
      const read = q => Promise.race([q,deadline]);
      let kh, zalo, warning="";
      try {
        const q=await read(window.supabase.from("dmkhachhang")
          .select("makh,tenkh,diem_hientai,hang_khach,created_by_manv,active,la_ncc")
          .eq("makh",makh).abortSignal(ctrl.signal).maybeSingle());
        if(q.error)throw q.error;
        kh=q.data;
        if(!kh||kh.makh!==makh||!kh.tenkh||kh.active===false||kh.la_ncc===true)throw Error("Không tìm thấy khách hợp lệ.");
        if(String(payload.tenkh||"").trim()!==String(kh.tenkh).trim())throw Error("Tên khách đã thay đổi; vui lòng xác minh lại mã.");
        try {
          const z=await read(window.supabase.from("zalo_customer_status").select("makh,da_tham_gia_congdong,da_gui_loi_moi").eq("makh",makh).abortSignal(ctrl.signal).maybeSingle());
          if(z.error)throw z.error;zalo=z.data;
        } catch(e) {warning="Chưa đọc được trạng thái Zalo; nhập lại khách để kiểm tra quyền dùng điểm.";}
        if(!ctx()||coHangTrongBangKetQua()||makhInput.value!=="")throw Error("Hóa đơn đã thay đổi trong lúc nạp khách.");
        makhInput.value=kh.makh;setVal(tenInputId,kh.tenkh);setVal(diemInputId,kh.diem_hientai||0);
        setVal(hangInputId,(kh.hang_khach||"THUONG")+(kh.created_by_manv?"/"+kh.created_by_manv:""));
        setVal(diemTruInputId,"0");setVal(tienDoiDiemInputId,"0");
        const tenEl=getEl(tenInputId);if(tenEl)tenEl.readOnly=true;
        setZaloJoinedUI(!!zalo?.da_tham_gia_congdong,false);setZaloInvitedUI(!!zalo?.da_gui_loi_moi,false);capNhatTrangThaiDiemTheoKhach();
        return {ok:makhInput.value===makh&&getEl(tenInputId)?.value===kh.tenkh,makh,warning};
      } catch(e) {
        // Không chạm vào mã do người dùng tự nhập trong khi đang chờ mạng.
        if(ctx()&&!coHangTrongBangKetQua()&&(!makhInput.value||makhInput.value===makh))clear();
        return {ok:false,makh,error:String(e?.message||e)};
      } finally {clearTimeout(timer);}
    };
  }

  // Cho các file khác gọi lại nếu cần
  window.napThongTinDiemKhach = napThongTinDiemKhach;
  window.napTrangThaiZaloKhach = napTrangThaiZaloKhach;
  window.resetZaloJoinedUI = resetZaloJoinedUI;
  window.capNhatZaloTheoMakhHienTai = capNhatZaloTheoMakhHienTai;
  window.timKhachHangBanLe = timKhachHang;
}
