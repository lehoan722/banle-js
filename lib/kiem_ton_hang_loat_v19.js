// Module rieng cho KBM V1.9. Service key chi nam tren server.
import { createClient } from '@supabase/supabase-js';
import crypto from 'node:crypto';

const uuid = v => typeof v === 'string' && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(v);
const normalize = v => String(v ?? '').trim().toUpperCase();
const fail = (message,status=400) => Object.assign(new Error(message),{status});
const origins = new Set(['https://app.hoantuyet.vn','https://hoantuyet.vn','https://www.hoantuyet.vn']);
const cookieName = 'ht_online_sso';

function staffCookie(req) {
  const secret=process.env.ONLINE_CRM_SESSION_SECRET;
  if (!secret || secret.length<32) return null;
  const values=String(req.headers.cookie||'').split(';').map(s=>s.trim()).filter(s=>s.startsWith(cookieName+'='));
  if (values.length!==1) return null;
  const parts=values[0].slice(cookieName.length+1).split('.');
  if(parts.length!==2 || parts[0].length>1024 || parts[1].length>100) return null;
  try {
    const expected=crypto.createHmac('sha256',secret).update(parts[0]).digest();
    const given=Buffer.from(parts[1],'base64url');
    if(given.length!==expected.length || !crypto.timingSafeEqual(given,expected)) return null;
    const p=JSON.parse(Buffer.from(parts[0],'base64url').toString('utf8'));
    if(p.v!==1 || !['cs1','cs2'].includes(p.cs) || !/^[A-Z0-9_-]{1,50}$/.test(p.manv) ||
      !Number.isInteger(p.exp) || p.exp<=Date.now()/1000) return null;
    return p;
  } catch { return null; }
}

async function actor(req,db,b) {
  const h=String(req.headers.authorization||'');
  if(!h.startsWith('Bearer ')) throw fail('Cần đăng nhập lại',401);
  const {data,error}=await db.auth.getUser(h.slice(7));
  if(error || !data?.user?.id) throw fail('Phiên đăng nhập hết hạn',401);
  const u=data.user, email=String(u.email||'').trim().toLowerCase();
  const w1=String(process.env.WAREHOUSE_CS1_EMAIL||'').trim().toLowerCase();
  const w2=String(process.env.WAREHOUSE_CS2_EMAIL||'').trim().toLowerCase();
  if(!w1 || !w2 || w1===w2) throw fail('Thiếu cấu hình xác thực cơ sở trên Vercel',503);
  const manv=normalize(b.manv);
  if(!manv) throw fail('Chưa xác định nhân viên',400);
  if(b.kind==='admin') {
    // Khong cho token warehouse (ke ca co flag admin cu) duoc giam ton.
    if(!email || email===w1 || email===w2) throw fail('Hãy đăng nhập quản lý bằng tài khoản ADMIN riêng',403);
    const {data:a,error:e}=await db.from('admin_users').select('user_id,manv,tenadmin,active,is_admin').eq('user_id',u.id).maybeSingle();
    if(e) throw fail('Không xác minh được quyền quản lý',503);
    if(!a || a.active!==true || a.is_admin!==true || normalize(a.manv||'ADMIN')!==manv) throw fail('Phiên quản lý không khớp; đăng nhập lại',403);
    return {uid:u.id,manv,tennv:String(a.tenadmin||a.manv||'ADMIN'),admin:true};
  }
  if(b.kind!=='employee') throw fail('Chưa xác định loại đăng nhập',401);
  // Token warehouse + cookie SSO da ky sau khi xac thuc mat khau/passkey.
  // Bat buoc khop co so, ma nhan vien va token.
  const p=staffCookie(req);
  if(!p || p.cs!==b.coso || p.manv!==manv || email!==(b.coso==='cs1'?w1:w2)) {
    throw fail('Phiên nhân viên chưa được xác thực cho cơ sở này. Đăng nhập lại trang Kiểm bày mẫu.',401);
  }
  const pattern=manv.replace(/[\\%_]/g,c=>'\\'+c);
  const {data:nv,error:e}=await db.from('dmnhanvien').select('manv,tennv,trangthai,user_id').ilike('manv',pattern).limit(2);
  if(e) throw fail('Không đọc được danh mục nhân viên',503);
  const matches=(nv||[]).filter(x=>normalize(x.manv)===manv);
  if(matches.length!==1 || matches[0].trangthai!==true) throw fail('Nhân viên không hoạt động hoặc mã không duy nhất',403);
  return {uid:u.id,manv,tennv:String(matches[0].tennv||manv),admin:false};
}

export default async function xuLyKiemTonHangLoat(req,res) {
  res.setHeader('Cache-Control','no-store');
  try {
    if(req.method!=='POST') throw fail('Chỉ hỗ trợ POST',405);
    if(!origins.has(String(req.headers.origin||''))) throw fail('Nguồn yêu cầu không hợp lệ',403);
    const b=req.body?.args;
    if(!b || !uuid(b.phien_id) || !['cs1','cs2'].includes(b.coso) ||
       !['xem','luu'].includes(b.action)) throw fail('Dữ liệu yêu cầu không hợp lệ');
    const url=process.env.SUPABASE_URL||process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
    if(!url||!key) throw fail('Thiếu cấu hình Supabase server',503);
    const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
    const u=await actor(req,db,b);
    const args={p_phien_id:b.phien_id,p_coso:b.coso,p_uid:u.uid,p_manv:u.manv,p_admin:u.admin};
    let rpc='kbm_kiem_ton_hang_loat_xem_v19';
    if(b.action==='luu'){
      if(b.confirm_full_stock!==true || !uuid(b.request_id) || !b.chon || typeof b.chon!=='object' || Array.isArray(b.chon))
        throw fail('Cần xác nhận đã kiểm đủ toàn bộ kho và mẫu');
      const entries=Object.entries(b.chon);
      if(!entries.length||entries.length>1000||entries.some(([m,t])=>!m||m.length>150||typeof t!=='string'||!/^[0-9a-f]{32}$/.test(t)))
        throw fail('Danh sách chọn không hợp lệ');
      rpc='kbm_kiem_ton_hang_loat_luu_v19';
      Object.assign(args,{p_tennv:u.tennv,p_ma_yeu_cau:b.request_id,p_chon:b.chon});
    }
    const {data,error}=await db.rpc(rpc,args);
    if(error){
      console.warn('[KBM KTK]',error.code||'DB_ERROR');
      if(error.code==='55P03'||error.code==='40P01'||error.code==='57014') throw fail('Hệ thống đang ghi dữ liệu hoặc quá thời gian. Hãy thử lại; không tự tạo phiếu mới.',409);
      if(error.code==='P0001') throw fail(error.message,409);
      throw fail('Lỗi xử lý Supabase ('+(error.code||'DB')+'). Báo quản lý.',503);
    }
    return res.status(200).json({ok:true,data});
  } catch(e) {
    return res.status(e.status||500).json({ok:false,error:e.status?e.message:'Lỗi hệ thống kiểm tồn. Báo quản lý.'});
  }
}
