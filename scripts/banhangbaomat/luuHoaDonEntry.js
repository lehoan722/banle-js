// scripts/banhangbaomat/luuHoaDonEntry.js

import { taoDuLieuLuuBaoMat } from "./taoDuLieuLuu.js?v=20261231_bm231";
import { guiDuLieuLuuBaoMat } from "./dichVuLuuHoaDon.js?v=20261224_recovery_v3";
import { laTrangThuNghiem, layMaXacNhan } from "./xac_nhan_sua_hoa_don.js";
import { xuLyKetQuaLuuBaoMat } from "./xuLyKetQuaLuu.js";
import { inHoaDonBaoMat } from "./inHoaDonBaoMat.js";
import { guiHoaDonViettel } from "../viettelInvoice.js";
import { getBangKetQua } from "../hoadon.js";
import { capNhatThongTinTong } from "../utils.js";
import { getLoaiFromSoHDInput } from "../luuhoadon/builders.js";
import { calcTongThanhTienFromBangKetQua } from "../luuhoadon/pricing.js";
import { validateKhachHangBatBuoc } from "../services/validateKhachHangTichDiem.js";
import { emitInventoryChangedByBangKetQua } from "../services/inventoryEvents.js";

import { resolvePending } from "./khoiPhucYeuCauV3.js?v=20261224";

let dangLuuBaoMat = false;

function getInput(id) {
  return document.getElementById(id);
}

function getText(id) {
  return getInput(id)?.value?.trim?.() || "";
}

function getIntValue(id) {
  return parseInt((getInput(id)?.value || "").replace(/[^\d-]/g, "") || "0", 10) || 0;
}

function chuanHoaKhongDau(value) {
  return String(value || "")
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase();
}

function laKhachLeHienTai() {
  const maKh = chuanHoaKhongDau(
    getText("makh") || getText("ma_khach_hang") || getText("makhInput")
  );
  const tenKh = chuanHoaKhongDau(
    getText("khachhang") || getText("tenkh") || getText("tenkhachhang")
  );

  return !maKh || maKh === "KL" || tenKh === "KHACH LE";
}

function xoaDuLieuDiemNeuLaKhachLe() {
  if (!laKhachLeHienTai()) return false;

  // KL không được cộng điểm, trừ điểm hoặc đổi điểm dưới bất kỳ hình thức nào.
  ["diem_tru", "tien_doi_diem"].forEach((id) => {
    const el = getInput(id);
    if (el) el.value = "0";
  });

  return true;
}

function apDungGiamDiemVaoThanhToan() {
  const tongHang = calcTongThanhTienFromBangKetQua(getBangKetQua());
  const chietKhau = getIntValue("chietkhau");
  const tienDoiDiem = getIntValue("tien_doi_diem");
  const phaiTra = Math.max(0, tongHang - chietKhau - tienDoiDiem);

  if (getInput("phaithanhtoan")) getInput("phaithanhtoan").value = phaiTra.toLocaleString("vi-VN");
  if (getInput("khachtra")) getInput("khachtra").value = phaiTra.toLocaleString("vi-VN");
  if (getInput("conlai")) getInput("conlai").value = "0";

  return phaiTra;
}

async function validateBeforeSecureSave() {
  capNhatThongTinTong(getBangKetQua());

  // Phải xóa dữ liệu điểm trước khi tính lại thanh toán và trước khi tạo payload.
  xoaDuLieuDiemNeuLaKhachLe();
  apDungGiamDiemVaoThanhToan();

  const maspChuaNhap = getText("masp");
  if (maspChuaNhap && !/\(\d+\)\s*$/.test(maspChuaNhap)) {
    alert("❌ Bạn còn mã sản phẩm chưa thêm vào bảng! Hãy kiểm tra lại trước khi lưu hóa đơn.");
    getInput("masp")?.focus();
    return false;
  }

  if (!getText("sohd")) {
    alert("❌ Chưa có số hóa đơn.");
    return false;
  }

  if (!getText("tennv")) {
    alert("❌ Bạn chưa nhập tên nhân viên bán hàng.");
    return false;
  }

  const manvGuard = (getText("manv") || localStorage.getItem("manv") || "").trim();
  const isAdminLogin = localStorage.getItem("is_admin") === "true";

  if (!manvGuard) {
    alert("❌ Lỗi xác định nhân viên. Vui lòng đăng nhập lại.");
    return false;
  }

  if (manvGuard.toUpperCase() === "ADMIN" && !isAdminLogin) {
    alert("❌ Tài khoản ADMIN chưa xác thực đúng quyền.");
    return false;
  }

  const hdState = (getText("hd_state") || "moi").toLowerCase();
  const isEditReal = window.HD_CTX?.mode === "EDIT" || window.choPhepSua === true;

  if (hdState === "xem" && !isEditReal) {
    if (typeof window.moPopupXacThucSua === "function") {
      window.moPopupXacThucSua();
    } else {
      alert("❌ Bạn đang xem hóa đơn cũ. Vui lòng bấm SỬA để xác thực trước khi lưu.");
    }
    return false;
  }

  const loai = getLoaiFromSoHDInput() || getText("sohd").toLowerCase().split("_")[0] || "";
  const okKh = await validateKhachHangBatBuoc(loai);
  if (!okKh) return false;

  const bangKetQua = getBangKetQua();
  if (!bangKetQua || Object.keys(bangKetQua).length === 0) {
    alert("❌ Không có dữ liệu để lưu.");
    return false;
  }

  const hdState2 = (getText("hd_state") || "moi").toLowerCase();
  const isEditInvoice =
    hdState2 === "sua" ||
    window.HD_CTX?.mode === "EDIT" ||
    window.__xacNhanSuaBaoMat_OK === true;

  const isTmt = getText("hinhthuctt").toLowerCase() === "tmt";
  const isToDo = getInput("sohd")?.getAttribute("data-mod3") === "yes";

  if (!isEditInvoice && (isTmt || isToDo)) {
    const ok = confirm("Bạn có chắc chắn muốn lưu hóa đơn này?\n.");
    if (!ok) return false;
  }
  return true;
}

function layLoaiHoaDonSauLuu(ketQuaDaXuLy, payload) {
  const sohd = String(
    ketQuaDaXuLy?.sohd ||
    payload?.sohd ||
    ""
  ).trim().toLowerCase();

  return sohd.split("_")[0] || "";
}

function layDiaDiemSauLuu(loai, payload) {
  return (
    payload?.diadiem ||
    (String(loai).includes("cs2") ? "cs2" : "cs1")
  );
}

function layChiTietSauLuu(payload) {
  if (Array.isArray(payload?.chitiet)) {
    return payload.chitiet;
  }

  if (Array.isArray(payload?.chi_tiet)) {
    return payload.chi_tiet;
  }

  if (Array.isArray(payload?.details)) {
    return payload.details;
  }

  return [];
}

function laTrangNhapXuatKiem(loai, sohd) {
  const path = String(window.location.pathname || "").toLowerCase();
  const l = String(loai || "").toLowerCase();
  const s = String(sohd || "").toLowerCase();

  return (
    path.includes("nhapkiemcs1") ||
    path.includes("nhapkiemcs2") ||
    path.includes("xuatkiemcs1") ||
    path.includes("xuatkiemcs2") ||

    l.startsWith("nhapkiemcs1") ||
    l.startsWith("nhapkiemcs2") ||
    l.startsWith("xuatkiemcs1") ||
    l.startsWith("xuatkiemcs2") ||

    s.startsWith("nhapkiemcs1_") ||
    s.startsWith("nhapkiemcs2_") ||
    s.startsWith("xuatkiemcs1_") ||
    s.startsWith("xuatkiemcs2_")
  );
}

async function markKiemTonLoiThoiSauNhapXuat(
  sohd,
  loai,
  diadiem,
  bangKetQua
) {
  try {
    if (!laTrangNhapXuatKiem(loai, sohd)) return;

    const dsMasp = Array.from(
      new Set(
        Object.values(bangKetQua || {})
          .map(x => String(x.masp || "").trim().toUpperCase())
          .filter(Boolean)
      )
    );

    if (!dsMasp.length) return;

    const { data, error } = await window.supabase.rpc(
      "rpc_mark_ct_kiem_ton_loi_thoi_by_masp",
      {
        p_diadiem: diadiem,
        p_ds_masp: dsMasp,
        p_nguon: sohd
      }
    );

    if (error) {
      console.error("[BAO MAT] mark kiểm tồn lỗi:", error);
    } else {
      console.log("[BAO MAT] Đã đánh dấu kiểm tồn lỗi thời:", data);
    }
  } catch (e) {
    console.error("[BAO MAT] lỗi mark kiểm tồn:", e);
  }
}

async function xuLyNghiepVuSauLuuBaoMat(
  ketQuaDaXuLy,
  payload
) {
  const sohd = ketQuaDaXuLy?.sohd;

  if (!sohd) {
    console.warn("[BAO MAT] Không có sohd để chạy nghiệp vụ sau lưu.");
    return;
  }

  const loai = layLoaiHoaDonSauLuu(
    ketQuaDaXuLy,
    payload
  );

  const diadiem = layDiaDiemSauLuu(
    loai,
    payload
  );

  const bangKetQua = getBangKetQua();

  const chitiet = layChiTietSauLuu(payload);

  console.log("[BAO MAT] BẮT ĐẦU NGHIỆP VỤ SAU LƯU", {
    sohd,
    loai,
    diadiem,
    soDongChiTiet: chitiet.length
  });

  // V2: rpc_save_invoice_secure tự claim đúng tu_van_ct_id trong CÙNG transaction.
  // Không gọi cơ chế cũ capNhatUsedTuVanSauKhiLuuCT vì cơ chế cũ có thể đánh dấu
  // nhiều dòng tư vấn cùng mã là used_for_mt=true.

  await markKiemTonLoiThoiSauNhapXuat(
    sohd,
    loai,
    diadiem,
    bangKetQua
  );

  try {
    emitInventoryChangedByBangKetQua(
      bangKetQua,
      {
        source: "hoadon_secure_save",
        sohd,
        loai,
        diadiem,
        manv:
          payload?.manv ||
          document.getElementById("manv")?.value ||
          ""
      }
    );
  } catch (e) {
    console.error(
      "[BAO MAT] emit tồn kho lỗi:",
      e
    );
  }

  console.log(
    "[BAO MAT] HOÀN TẤT NGHIỆP VỤ SAU LƯU"
  );
}

// HOANTUYET SECURE SAVE V2 - client state machine.
// Ban sao payload bat bien chi nam trong RAM (khong luu du lieu KH vao web storage).
const HT_PENDING_KEY = "ht_secure_save_v2_pending_" + location.pathname;
let htPendingPayload = null;
let htPendingTicket = null;
let htCommitted = null;
let htRecoveredCommit = false;
const HT_RECOVERY_V3 = /^\/banlemtcs[12]\.html$/i.test(location.pathname);
const htTimeout = ms => {
  if(typeof AbortSignal!=="undefined" && typeof AbortSignal.timeout==="function") return AbortSignal.timeout(ms);
  if(typeof AbortController==="undefined") return undefined;
  const c=new AbortController(); setTimeout(()=>c.abort(),ms); return c.signal;
};
const htReadId = () => { try { return sessionStorage.getItem(HT_PENDING_KEY); } catch { return null; } };
const htWriteId = id => { try { sessionStorage.setItem(HT_PENDING_KEY,id); return sessionStorage.getItem(HT_PENDING_KEY)===id; } catch {return false;} };
function htResetInvoiceRequest() {
  try { sessionStorage.removeItem(HT_PENDING_KEY); } catch {}
  htPendingPayload = null;
  htPendingTicket = null;
  htCommitted = null;
  htRecoveredCommit = false;
}
// CHI "Them moi" moi xoa phien; KHONG tu xoa sau khi luu.
window.__htSecureSaveV2NewInvoice = function () {
  if (dangLuuBaoMat) return false;
  const id = htReadId() || (HT_RECOVERY_V3 && htPendingPayload?.request_id);
  if (id && !htCommitted?.ok) return false;
  htResetInvoiceRequest();
  return true;
};
window.__htSecureSaveV2CanRecover = () => HT_RECOVERY_V3 && !!(htReadId() || htPendingPayload) && (!htCommitted?.ok || htRecoveredCommit);
function htError(e,id) {
  console.error("[HOANTUYET SAVE V2]",{request_id:id,
    code:e?.code||"SAVE_ERROR",message:e?.message||"",
    details:e?.details||"",hint:e?.hint||"",time:new Date().toISOString()});
}
async function htLookup(id) {
  const {supabase,layPhienAnToan} = await import("../supabaseClient.js");
  await layPhienAnToan();
  let q = supabase.rpc("rpc_secure_save_status_v2",{p_request_id:id});
  const signal=HT_RECOVERY_V3 ? htTimeout(8000) : undefined;
  if(signal) q=q.abortSignal(signal);
  const {data,error} = await q;
  if(error) { const e=new Error(error.message||"STATUS_LOOKUP_FAILED"); e.code=error.code; throw e; }
  return data;
}
function htUncertain(id,code="SAVE_UNCONFIRMED",message="Khong xac dinh duoc trang thai luu. Bao quan ly kiem tra, khong tao hoa don moi.") {
  return {ok:false,code,message,request_id:id};
}
function htMarkRecoveredCommit(result) {
  htCommitted={ok:true,mode:result.mode,sohd:result.sohd};
  htRecoveredCommit=true;
  htPendingTicket=null;
  window.__xacNhanSuaBaoMat_OK=false;
  return {ok:false,code:"PREVIOUS_SAVE_COMMITTED",recovery:true,
    message:"Hóa đơn "+result.sohd+" ĐÃ LƯU trên máy chủ. Không lưu lại hóa đơn này. Nếu cần in, mở lại hóa đơn để in. Bấm Thêm mới để tiếp tục; nếu màn hình đang có đơn khác, ghi lại hàng trước khi bấm Thêm mới."};
}
async function htRequestRecovery(id,huy) {
  const {layPhienAnToan}=await import("../supabaseClient.js");
  const session=await layPhienAnToan();
  if(!session?.access_token) throw new Error("NO_SESSION");
  const r=await fetch("/api/online/session",{
    method:"POST",cache:"no-store",credentials:"same-origin",
    headers:{"Content-Type":"application/json",Authorization:"Bearer "+session.access_token},
    body:JSON.stringify({action:"khoi_phuc_secure_save_v3",args:{request_id:id,cs:location.pathname.toLowerCase().includes("cs1")?"cs1":"cs2",huy}}),
    signal:htTimeout(12000)
  });
  if(r.status===401||r.status===403) return {state:"forbidden"};
  if(!r.ok) throw new Error("RECOVERY_UNAVAILABLE");
  return (await r.json()).data;
}
async function htRecoverPending(id) {
  const r=await resolvePending({id,request:htRequestRecovery,confirmCancel:()=>window.confirm(
    "Máy chủ chưa ghi nhận hóa đơn của yêu cầu lưu cũ.\nĐóng yêu cầu cũ an toàn để tiếp tục?\nOK: kiểm tra lại và đóng yêu cầu nếu chưa lưu. Sau đó kiểm tra hàng và bấm Lưu lại hoặc Thêm mới.\nCancel: giữ nguyên."
  )});
  if(r.state==="committed" && r.sohd && ["SAVE_REAL_V1","EDIT_REAL_V1"].includes(r.mode)) return htMarkRecoveredCommit(r);
  if(["rejected","cancelled"].includes(r.state)) {
    htResetInvoiceRequest();
    window.__xacNhanSuaBaoMat_OK=false;
    return {ok:false,recovery:true,code:"RECOVERY_READY",
      message:"Đã xử lý an toàn yêu cầu cũ: không có hóa đơn được lưu bởi yêu cầu này. Kiểm tra hàng, khách và số tiền, rồi bấm Lưu lại; hoặc bấm Thêm mới nếu không bán đơn này."};
  }
  const msg={
    busy:"Máy chủ đang xử lý yêu cầu cũ. Đợi vài giây rồi bấm Lưu hoặc Thêm mới để kiểm tra lại.",
    missing:"Bạn chưa đồng ý đóng yêu cầu cũ. Bấm Lưu hoặc Thêm mới để kiểm tra lại khi sẵn sàng.",
    rate:"Đã thực hiện nhiều lần khôi phục. Chờ một phút rồi thử lại.",
    forbidden:"Không xác minh được quyền của phiên này. Kiểm tra tài khoản đúng cơ sở hoặc đăng nhập lại. Không xóa dữ liệu yêu cầu cũ.",
    unavailable:"Chưa kết nối được dịch vụ kiểm tra hóa đơn. Khi mạng hoạt động lại, bấm Lưu hoặc Thêm mới để kiểm tra. Không tạo lại hóa đơn khi chưa rõ kết quả.",
    unknown:"Trạng thái nhật ký không nhất quán. Cần quản lý đối chiếu hóa đơn trước khi tiếp tục."
  };
  return {ok:false,recovery:true,code:"RECOVERY_"+String(r.state).toUpperCase(),message:msg[r.state]||msg.unknown};
}
async function htFinishCommitted(result,payload,fromRecovery=false) {
  htCommitted=result;
  htPendingTicket=null;
  const sohd=result?.sohd||"(chua co sohd)";
  if(fromRecovery || !payload) {
    // V2.1: Already committed; caller will safely reset the sale form.
    // Do not block the cashier with an alert.
    return result;
  }
  const warnings=[];
  try { await xuLyNghiepVuSauLuuBaoMat(result,payload); }
  catch(e) { console.error("[POST SAVE WORK]",e); warnings.push("dong bo sau luu"); }
  try {
    const pr=result?.point_result?.new_process||result?.point_result;
    if(pr?.ok) {
      const diemEl=document.getElementById("diem_hientai");
      const hangEl=document.getElementById("hang_khach");
      if(diemEl && pr.diem_sau!=null) diemEl.value=pr.diem_sau;
      if(hangEl && pr.hang_khach!=null) hangEl.value=pr.hang_khach;
    }
  } catch(e) { console.error("[POST SAVE POINT UI]",e); warnings.push("hien thi diem"); }
  try { inHoaDonBaoMat(result,payload); }
  catch(e) { console.error("[POST SAVE PRINT]",e); warnings.push("in hoa don"); }
  // Gui Viettel chi lan dau; replay KHONG gui tiep de tranh gui trung.
  if(result?.mode==="SAVE_REAL_V1" && result?.external_send===true && result?.sohdT && !result?.idempotent_replay) {
    try { const r=await guiHoaDonViettel(result.sohdT); if(!r?.ok) warnings.push("gui hoa don dien tu"); }
    catch(e) { console.error("[POST SAVE VIETTEL]",e); warnings.push("gui hoa don dien tu"); }
  }
  // V2.1: Success is silent. Only post-commit warnings need attention.
  // The invoice is committed regardless of print/UI failures.
  if(warnings.length) {
    console.warn("[FAST CHECKOUT] Hoa don da luu, tac vu sau luu loi", {sohd,warnings});
    try {
      if(typeof window.showToast === "function") {
        window.showToast("Da luu HD " + sohd + "; can kiem tra: " + warnings.join(", "));
      }
    } catch(e) { console.warn("[FAST CHECKOUT] Toast unavailable",e); }
  }
  return {...result, post_save_warnings:warnings};
}
export async function luuHoaDonBaoMat(opts={}) {
  if(dangLuuBaoMat) return {ok:false,code:"SAVE_IN_PROGRESS",silent:true};
  const ketNoi=window.HT_KET_NOI;
  const ketNoiState=ketNoi?.getState();
  if(ketNoiState==="changed" || ketNoiState==="expired") {
    // Giữ chốt chống trùng; kiểm tra phiên trước khi gửi bất kỳ lệnh lưu nào.
    // Không tự lưu lại: người dùng chủ động bấm Lưu lần nữa sau xác minh.
    dangLuuBaoMat=true;
    try {
      if(ketNoiState==="changed" && await ketNoi.reconnect() && ketNoi.getState()==="ok") {
        return {ok:false,code:"HT_SESSION_RECOVERED",message:"Đã xác minh đúng người dùng và phục hồi phiên. Hóa đơn vẫn giữ nguyên. Bấm Lưu lại để tiếp tục."};
      }
      return {ok:false,code:"HT_SESSION_CHANGED",message:"Chưa xác minh được cùng người dùng hoặc phiên đã kết thúc. Giữ nguyên hóa đơn. Kiểm tra đúng tài khoản, cơ sở và kết nối trước khi lưu lại."};
    } catch {
      return {ok:false,code:"HT_SESSION_CHANGED",message:"Chưa xác minh được phiên. Giữ nguyên hóa đơn và thử lại sau."};
    } finally { dangLuuBaoMat=false; }
  }
  if(htCommitted?.ok) {
    if(HT_RECOVERY_V3 && htRecoveredCommit) return htMarkRecoveredCommit(htCommitted);
    // Duplicate click while the previous invoice is already committed:
    // replay the same result, never create a new invoice.
    return {...htCommitted,idempotent_local:true};
  }
  dangLuuBaoMat=true;
  let id=htReadId() || (HT_RECOVERY_V3 ? htPendingPayload?.request_id : null), payload=htPendingPayload;
  try {
    // Kiểm tra phiên trước cả tra cứu/đóng yêu cầu cũ, không tạo ID mới nếu chưa xác minh.
    if(ketNoi?.getSessionForUse) {
      try { await ketNoi.getSessionForUse(); }
      catch { return {ok:false,code:"HT_SESSION_UNVERIFIED",message:"Chưa xác minh được phiên hiện tại. Giữ nguyên hóa đơn, kiểm tra kết nối và bấm Lưu lại."}; }
    }
    if(HT_RECOVERY_V3 && id) return await htRecoverPending(id);
    if(opts.recoveryOnly) return {ok:false,silent:true};
    if(id && !payload) {
      let st;
      try { st=await htLookup(id); } catch(e) { htError(e,id); return htUncertain(id); }
      if(st?.found && ["save_ok","edit_ok"].includes(st.status) && st.result?.ok) {
        return await htFinishCommitted(st.result,null,true);
      }
      if(st?.found && st.status === "validate_failed") {
        // The server has a terminal failure for this exact request.
        // Never save the currently displayed basket automatically on recovery.
        htResetInvoiceRequest();
        return {ok:false,code:"PREVIOUS_SAVE_REJECTED",
          message:"Yêu cầu lưu trước đã bị từ chối. Bạn có thể kiểm tra dữ liệu, bấm Lưu lại hoặc Thêm mới."};
      }
      // After reload, cannot safely reconstruct original immutable payload.
      // Even if no audit row, the previous network request may still be in-flight.
      return htUncertain(id,"UNRESOLVED_PREVIOUS_REQUEST");
    }
    if(!payload) {
      const valid=await validateBeforeSecureSave();
      if(!valid) return {ok:false,code:"VALIDATE_BEFORE_SAVE_FAILED",silent:true};
      payload=taoDuLieuLuuBaoMat();
      if (laTrangThuNghiem() && payload.action === 'EDIT') {
        htPendingTicket = layMaXacNhan(payload);
        if (!htPendingTicket) {
          window.__xacNhanSuaBaoMat_OK=false;
          window.moPopupXacThucSua?.();
          return {ok:false,code:'XN_CAN_XAC_NHAN',silent:true};
        }
      }
      id=payload.request_id;
      htPendingPayload=payload;
      const persisted=htWriteId(id); // before network request
      if(HT_RECOVERY_V3 && !persisted) {
        htResetInvoiceRequest();
        window.__xacNhanSuaBaoMat_OK=false;
        return {ok:false,code:"SAVE_STORAGE_UNAVAILABLE",message:"Trình duyệt không lưu được mã chống trùng. Chưa gửi hóa đơn. Cho phép lưu dữ liệu phiên hoặc chuyển sang trình duyệt bán hàng đã đăng nhập."};
      }
    }
    let result;
    try {
      result=xuLyKetQuaLuuBaoMat(await guiDuLieuLuuBaoMat(payload,htPendingTicket,HT_RECOVERY_V3 ? htTimeout(30000) : undefined));
    } catch(e) {
      htError(e,id);
      let st;
      try { st=await htLookup(id); } catch(checkError) { htError(checkError,id); }
      if(st?.found && ["save_ok","edit_ok"].includes(st.status) && st.result?.ok) {
        if(HT_RECOVERY_V3) return htMarkRecoveredCommit(st.result);
        result={...st.result,idempotent_replay:true};
      } else if(st?.found && st.status==="validate_failed") {
        // Core guarantees no invoice committed for a validation failure.
        // Caller can correct data and create a fresh request.
        htResetInvoiceRequest();
        window.__xacNhanSuaBaoMat_OK=false;
        return {ok:false,code:e?.code||"VALIDATION_FAILED",
          message:(e?.message||"Dữ liệu không hợp lệ") +
            "\nHóa đơn chưa được lưu bởi yêu cầu này. Có thể sửa và bấm Lưu lại hoặc Thêm mới."};
      } else if(!st?.found && e?.code==="40P01") {
        // PostgreSQL cancelled the transaction; same immutable payload may retry.
        return {ok:false,code:"40P01",request_id:id,
          message:HT_RECOVERY_V3?"Giao dịch bị xung đột. Bấm Lưu để kiểm tra và đóng yêu cầu cũ an toàn.":"Xung dot giao dich (deadlock). Bam Luu de thu lai CUNG yeu cau."};
      }
      if(!result) return HT_RECOVERY_V3
        ? {ok:false,code:"SAVE_UNCONFIRMED",message:"Chưa nhận được kết quả từ máy chủ. Khi có mạng, bấm Lưu hoặc Thêm mới để kiểm tra yêu cầu cũ; không nhập lại đơn khi chưa rõ kết quả."}
        : htUncertain(id,e?.code||"SAVE_UNCONFIRMED");
    }
    if(!result?.ok) {
      // Do NOT treat a business rejection as committed.
      return {ok:false,code:result?.code||"SAVE_REJECTED",
        message:result?.message||"Yeu cau bi tu choi",request_id:id};
    }
    if(!["SAVE_REAL_V1","EDIT_REAL_V1"].includes(result?.mode) || !result?.sohd) {
      return htUncertain(id,"UNEXPECTED_SAVE_RESULT","RPC tra ket qua khong ro; bao quan ly kiem tra.");
    }
    return await htFinishCommitted(result,payload);
  } catch(e) {
    htError(e,id);
    return htUncertain(id,e?.code||"SAVE_FAILED");
  } finally { dangLuuBaoMat=false; }
}

window.luuHoaDonBaoMat = luuHoaDonBaoMat;
window.testLuuHoaDonBaoMat = luuHoaDonBaoMat;
