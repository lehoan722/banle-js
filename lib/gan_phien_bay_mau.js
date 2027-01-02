// BM V2.4 - lien ket phien Warehouse voi NV vua duoc API xac thuc.
// Khong dung ma NV tu request truc tiep, khong luu JWT/mat khau.
export async function ganPhienBayMau(admin,session,manv,diadiem) {
  try {
    const payload=JSON.parse(Buffer.from(session.access_token.split('.')[1],'base64url').toString('utf8'));
    const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
    if(!uuid.test(payload.session_id||'')||payload.sub!==session.user?.id||payload.role!=='authenticated')
      throw new Error('BM24_INVALID_SESSION');
    const {data,error}=await admin.rpc('ht_bm_gan_phien_v24',{
      p_phien:payload.session_id,p_uid:payload.sub,p_manv:manv,p_diadiem:diadiem
    });
    if(error||data!==true)throw new Error('BM24_BIND_FAILED');
    return true;
  }catch {
    // Khong anh huong login/ban hang; rieng lich su Da bay se tu choi neu chua gan.
    console.warn('[BM24] Khong gan duoc phien nhan vien de xem Da bay.');
    return false;
  }
}
