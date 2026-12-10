// V2.13.1A.2B - server only. Never import in browser.
import crypto from 'node:crypto';
export function diaChiIpXacThuc(req) {
  const h=req.headers||{};
  const raw=h['x-forwarded-for']||h['x-real-ip']||req.socket?.remoteAddress||'unknown';
  return String(Array.isArray(raw)?raw[0]:raw).split(',')[0].trim().slice(0,128)||'unknown';
}
export async function xacThucMatKhauNhanVien(db,req,manv,password,diadiem='cs1') {
  const code=String(manv??'').trim().toUpperCase();
  if (!code || code.length>100 || typeof password!=='string' || !password.trim() || password.length>256)
    return {ok:false,blocked:false,failure_count:0};
  const secret=process.env.RATE_LIMIT_SECRET||process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) throw Error('AUTH_DB_UNAVAILABLE');
  const ip=diaChiIpXacThuc(req), cs=diadiem==='cs2'?'cs2':'cs1';
  const h=x=>crypto.createHmac('sha256',secret).update(x).digest('hex');
  const {data,error}=await db.rpc('xac_thuc_mat_khau_nhan_vien',{
    p_manv:code,p_password:password,p_account_hash:h(`ACCOUNT_IP|${cs}|${code}|${ip}`),p_ip_hash:h(`IP|${ip}`)
  });
  if(error||!data||typeof data.ok!=='boolean'||typeof data.blocked!=='boolean'||(data.ok&&(!data.employee||typeof data.employee.manv!=='string'||data.employee.trangthai!==true)))
    throw Error('AUTH_DB_UNAVAILABLE');
  return data;
}
export function traLoiLoiXacThuc(res,r) {
  if(r.blocked){const retry=Math.max(1,Number(r.retry_after_seconds)||60);res.setHeader('Retry-After',String(retry));return res.status(429).json({ok:false,code:'LOGIN_RATE_LIMITED',retry_after_seconds:retry,error:`Đăng nhập bị tạm khóa. Thử lại sau ${Math.ceil(retry/60)} phút.`});}
  return res.status(401).json({ok:false,error:'Mã nhân viên hoặc mật khẩu không đúng, hoặc tài khoản đã ngừng hoạt động.'});
}
