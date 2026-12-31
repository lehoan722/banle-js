// HOAN TUYET - SECURE PAYLOAD V1 - GUI MANV_BAN + KM_PCT + TU_VAN
// scripts/banhangbaomat/taoDuLieuLuu.js

import { getBangKetQua } from "../hoadon.js";

function taoRequestId() {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }

  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(
    /[xy]/g,
    function (c) {
      const r = (Math.random() * 16) | 0;
      const v = c === "x" ? r : (r & 0x3) | 0x8;

      return v.toString(16);
    }
  );
}

function getInput(id) {
  return document.getElementById(id);
}

function getText(id) {
  return String(
    getInput(id)?.value ?? ""
  ).trim();
}

function getIntValue(id) {
  return (
    parseInt(
      String(getInput(id)?.value || "")
        .replace(/[^\d-]/g, "") || "0",
      10
    ) || 0
  );
}

function getMakhSafe() {
  return (
    getText("makh") ||
    getText("maKhach") ||
    getText("ma_khach") ||
    document
      .querySelector('input[placeholder="mã khách"]')
      ?.value
      ?.trim?.() ||
    ""
  );
}

function tinhTongThanhTien(bangKetQua) {
  let tong = 0;

  Object.values(bangKetQua || {}).forEach((item) => {
    const gia = Number(item.gia || 0);

    (item.sizes || []).forEach((size, index) => {
      const soluong = Number(
        item.soluongs?.[index] || 0
      );

      if (!soluong) return;

      const km = Number(
        item.kms?.[index] ?? item.km ?? 0
      );

      tong += (gia - km) * soluong;
    });
  });

  return tong;
}

function taoChiTiet(bangKetQua, isEdit) {
  const rows = [];

  Object.values(bangKetQua || {}).forEach((item) => {
    (item.sizes || []).forEach((size, index) => {
      const soluong = Number(
        item.soluongs?.[index] || 0
      );

      if (!soluong) return;

      const gia = Number(item.gia || 0);
      const km = Number(
        item.kms?.[index] ?? item.km ?? 0
      );

      const kmPct =
        item.km_pcts?.[index] ?? null;

      const kmMaxPct =
        item.km_max_pcts?.[index] ?? null;

      const kmSource =
        item.km_sources?.[index] ?? null;

      const manvBan =
        item.manv_bans?.[index] ?? null;

      const tennvBan =
        item.tennv_bans?.[index] ?? null;

      const tuVanCtId =
        item.tu_van_ct_ids?.[index] ?? null;

      const tuVanSohd =
        item.tu_van_sohds?.[index] ?? null;

      const lineKey = String(item.line_keys?.[index] || item.line_key || "");
      const match = /^DB_([1-9][0-9]*)$/.exec(lineKey);
      const idCtGoc = match ? Number(match[1]) : null;
      if (match && (!Number.isSafeInteger(idCtGoc) || idCtGoc > 2147483647)) {
        throw new Error("ID dòng hóa đơn không hợp lệ, vui lòng tải lại hóa đơn.");
      }

      const revenueIntent = isEdit && idCtGoc && window.HD_CTX?.bm23_sohd === getText("sohd")
        ? window.HD_CTX?.bm231_dt?.[lineKey] : null;
      const upper = v => String(v ?? "").trim().toUpperCase();
      const restoreCode = upper(revenueIntent?.khoi_phuc);
      const restore = restoreCode.endsWith("_HUY") && restoreCode.slice(0,-4) === upper(manvBan)
        && revenueIntent.masp === upper(item.masp) && revenueIntent.size === upper(size);
      rows.push({
        ...(isEdit ? { id_ct_goc: idCtGoc } : {}),
        ...(restore ? { khoi_phuc_doanh_thu_v231: restoreCode } : {}),
        masp: String(item.masp || "").trim(),
        tensp: String(item.tensp || "").trim(),

        size: String(size ?? "").trim(),

        soluong,

        gia,
        km,

        thanhtien: (gia - km) * soluong,

        dvt: String(item.dvt || "").trim(),

        km_pct:
          kmPct == null || kmPct === ""
            ? null
            : Number(kmPct),

        km_max_pct:
          kmMaxPct == null || kmMaxPct === ""
            ? null
            : Number(kmMaxPct),

        km_source:
          kmSource ? String(kmSource).trim() : null,

        manv_ban:
          manvBan ? String(manvBan).trim() : null,

        tennv_ban:
          tennvBan ? String(tennvBan).trim() : null,

        tu_van_ct_id:
          tuVanCtId == null || tuVanCtId === ""
            ? null
            : Number(tuVanCtId),

        tu_van_sohd:
          tuVanSohd ? String(tuVanSohd).trim() : null
      });
    });
  });

  return rows;
}

function xacDinhLoaiHoaDon(sohd) {
  return String(sohd || "")
    .trim()
    .toLowerCase()
    .split("_")[0] || "";
}

export function taoDuLieuLuuBaoMat(requestId = taoRequestId()) {

  const bangKetQua = getBangKetQua() || {};

  const sohd = getText("sohd");

  const hdState = (
    getText("hd_state") || "moi"
  ).toLowerCase();

  const hinhthuctt = getText("hinhthuctt");

  const sohdEl = getInput("sohd");

  const isEdit =
    hdState === "sua" ||
    hdState === "xem" ||
    window.HD_CTX?.mode === "EDIT";

  const isSpecialByTMT =
    hinhthuctt === "tmt";

  const isSpecialByMod3 =
    sohdEl?.getAttribute("data-mod3") === "yes";

  const save2Ban =
    !isEdit &&
    (
      isSpecialByTMT ||
      isSpecialByMod3
    );

  const tongThanhTien =
    tinhTongThanhTien(bangKetQua);

  const chietKhau =
    getIntValue("chietkhau");

  const tienDoiDiem =
    getIntValue("tien_doi_diem");

  const thanhToan = Math.max(
    0,
    tongThanhTien -
    chietKhau -
    tienDoiDiem
  );

  const details =
    taoChiTiet(bangKetQua, isEdit);

  return {
    request_id: requestId,

    source_page:
      window.location.pathname,

    client_mode:
  "SECURE_SAVE_REAL_V1",

    action:
      isEdit ? "EDIT" : "NEW",

    invoice: {
      sohd,

      ngay: getText("ngay"),

      diadiem: getText("diadiem"),

      manv: getText("manv"),

      tennv: getText("tennv"),

      khachhang:
        getText("khachhang"),

      makh:
        getMakhSafe() || null,

      tongsl:
        getIntValue("tongsl"),

      tongthanhtien:
        tongThanhTien,

      tongkm:
        getIntValue("tongkm"),

      chietkhau:
        chietKhau,

      diem_tru:
        Number(
          getInput("diem_tru")?.value || 0
        ) || 0,

      tien_doi_diem:
        tienDoiDiem,

      thanhtoan:
        thanhToan,

      hinhthuctt,

      ghichu:
        getText("ghichu"),

      loai:
        xacDinhLoaiHoaDon(sohd)
    },

    details,

    flags: {
      ...(isEdit ? {
        safe_edit_v23: window.__HT_BM_SAFE_EDIT_V23 === true
          && Array.isArray(window.HD_CTX?.bm23_loaded_ids)
          && window.HD_CTX?.bm23_sohd === sohd,
        bm23_hoa_don_updated_at: window.HD_CTX?.version ?? null,
        bm23_loaded_ids: window.HD_CTX?.bm23_loaded_ids ?? null
      } : {}),
      is_edit:
        isEdit,

      is_special_tmt:
        isSpecialByTMT,

      is_special_mod3:
        isSpecialByMod3,

      save_2_ban:
        save2Ban
    },

    test_info: {
      created_at_client:
        new Date().toISOString(),

      detail_count:
        details.length
    }
  };
}
