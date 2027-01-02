// scripts/banhangbaomat/dichVuLuuHoaDon.js

import { supabase, layPhienAnToan } from "../supabaseClient.js";

export async function guiDuLieuLuuBaoMat(payload,maXacNhan=null,signal=undefined) {
  if (!payload || typeof payload !== "object") {
    throw new Error("SECURE_PAYLOAD_INVALID");
  }

  await layPhienAnToan();
  let q = supabase.rpc(
    maXacNhan ? "rpc_sua_hoa_don_xac_nhan" : "rpc_save_invoice_secure",
    maXacNhan ? {p_payload:payload,p_ma_xac_nhan:maXacNhan} : {p_payload:payload}
  );
  if(signal) q=q.abortSignal(signal);
  const {data,error}=await q;

  if (error && maXacNhan) { const e=new Error("Không xác minh được kết quả lưu sửa hóa đơn"); e.code=error.code||"SUPABASE_ERROR"; throw e; }
  if (error) {
    console.error("[SECURE SAVE] Lỗi thật từ Supabase:", {
      message: error.message,
      details: error.details,
      hint: error.hint,
      code: error.code,
      error
    });

    const e = new Error(error.message || "SECURE_SAVE_FAILED");
    e.code = error.code || "SUPABASE_ERROR";
    e.details = error.details || "";
    e.hint = error.hint || "";
    throw e;
  }

  if (!data) {
    throw new Error("SECURE_RPC_EMPTY_RESULT");
  }

  if (data.ok === false) {
    console.error("[SECURE SAVE] RPC trả về thất bại:", data);

    const e = new Error(data.message || "SECURE_SAVE_FAILED");
    e.code = data.code || "RPC_REJECTED";
    e.details = data.details || "";
    e.hint = data.hint || "";
    throw e;
  }

  return data;
}
