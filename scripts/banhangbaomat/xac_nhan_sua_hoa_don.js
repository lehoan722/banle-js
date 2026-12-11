// 3C.2B.2B pilot - only RAM, no token in invoice payload or web storage.
import { supabase } from '../supabaseClient.js';
const page = location.pathname.toLowerCase().split('/').pop();
const cs = page === 'banlemtcs1.html' ? 'cs1' : page === 'banlemtcs2.html' ? 'cs2' : null;
let ticket = null;
let busy = false;
export const laTrangThuNghiem = () => cs !== null;
export function layMaXacNhan(payload) {
  if (!ticket || ticket.sohd !== payload?.invoice?.sohd || ticket.cs !== String(payload?.invoice?.diadiem || '').toLowerCase() || Date.now() >= ticket.expires) return null;
  const value = ticket.token;
  ticket = null;
  return value;
}
export async function xacNhanSuaSecureSave() {
  if (!cs || busy || window.dangLuu) return;
  const manvEl = document.getElementById('xacmanv');
  const pwEl = document.getElementById('xacmatkhau');
  const btn = document.getElementById('btnXacNhanSua');
  const sohd = String(document.getElementById('sohd')?.value || '').trim();
  const manv = String(manvEl?.value || '').trim().toUpperCase();
  let passwordNV = String(pwEl?.value || '');
  if (pwEl) pwEl.value = '';
  if (!sohd || !manv || !passwordNV) { alert('Nhập mã nhân viên và mật khẩu có quyền sửa hóa đơn.'); return; }
  busy = true; if (btn) btn.disabled = true; ticket = null;
  try {
    const {data,error} = await supabase.auth.getSession();
    if (error || !data?.session?.access_token) throw new Error('Phiên đăng nhập đã hết.');
    const resp = await fetch('/api/login-cs1', {method:'POST',cache:'no-store',credentials:'same-origin',headers:{'Content-Type':'application/json',Authorization:'Bearer '+data.session.access_token},body:JSON.stringify({hanhdong:'xac_nhan_sua_secure_save',manv,passwordNV,diadiem:cs,sohd})});
    passwordNV = '';
    const r = await resp.json();
    if (!resp.ok || r.ok !== true || !/^[0-9a-f]{64}$/.test(r.ma_xac_nhan || '')) throw new Error(r.error || 'Không cấp được xác nhận.');
    if (String(document.getElementById('sohd')?.value || '').trim() !== sohd) throw new Error('Hóa đơn đã đổi. Hãy xác nhận lại.');
    ticket = {token:r.ma_xac_nhan,sohd,cs,expires:Date.now()+14*60*1000};
    window.dangSuaHoaDon=true; window.choPhepSua=true;
    window.HD_CTX={...(window.HD_CTX||{}),mode:'EDIT',fromConfirm:true,edit_at:new Date().toISOString()};
    window.__xacNhanSuaBaoMat_OK=true;
    const hdState=document.getElementById('hd_state');
    if(hdState){hdState.value='sua';hdState.setAttribute('data-state','sua');}
    const popup=document.getElementById('popupXacThucSua');if(popup)popup.style.display='none';
    document.getElementById('btn-luu')?.click();
  } catch(e) { ticket=null; alert(e?.message || 'Không xác nhận được thao tác sửa.'); }
  finally { passwordNV='';busy=false;if(btn)btn.disabled=false; }
}
