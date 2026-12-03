// SMART AUTH V2.13.1.2A — phien Online V2 doc lap voi Warehouse/CRM.
// Tai su dung RPC rate-limit + lichsu_dangnhap cua login-cs1; khong cap token kho.
import crypto from 'node:crypto';

const COOKIE = 'ht_online_v2_sso';
const HEADER = 'x-ht-online-v2';
const PAGE = 'hoantuyet_online_v2.html';
const TTL = 8 * 3600;
const MA_NV = /^[A-Z0-9_-]{1,50}$/;
const UID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HEX = /^[0-9a-f]{64}$/;
const CS = new Set(['cs1', 'cs2']);
const ACCOUNT = { scope: 'ACCOUNT_IP', window: 600, threshold: 5, block: 900 };
const IP = { scope: 'IP', window: 600, threshold: 30, block: 1800 };
const authError = (message, code, status = 403, extra = {}) => Object.assign(new Error(message), { status, code, ...extra });
const dbError = () => authError('Chưa kiểm tra được tài khoản Online. Vui lòng thử lại.', 'ONLINE_AUTH_DB', 503);
const mustLogin = () => authError('Phiên Online đã hết hạn hoặc tài khoản đã đổi ở tab khác. Vui lòng đăng nhập lại.', 'ONLINE_AUTH_PHIEN', 401);
const sha = value => crypto.createHash('sha256').update(String(value)).digest('hex');
const secret = () => {
  const s = process.env.ONLINE_CRM_SESSION_SECRET;
  if (typeof s !== 'string' || s.length < 32) throw authError('Thiếu cấu hình xác thực Online trên server.', 'ONLINE_AUTH_CAU_HINH', 503);
  return s;
};
const maBam = value => {
  const key = process.env.RATE_LIMIT_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw dbError();
  return crypto.createHmac('sha256', key).update(String(value)).digest('hex');
};
const safeEqual = (a, b) => {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};
const escapeLike = s => s.replace(/[\\%_]/g, ch => '\\' + ch);
const upper = v => String(v ?? '').trim().toUpperCase();
const iso = v => new Date(v).toISOString();

function readIp(req) {
  const raw = req.headers?.['x-forwarded-for'] || req.headers?.['x-real-ip'] || req.socket?.remoteAddress || 'unknown';
  return String(Array.isArray(raw) ? raw[0] : raw).split(',')[0].trim().slice(0, 128) || 'unknown';
}
async function readResult(q, label) {
  const { data, error } = await q;
  if (error) { console.error('[Smart Auth]', label, error.code || 'DB_ERROR'); throw dbError(); }
  return data;
}
async function rateRpc(db, name, key, cfg) {
  const args = { p_key_hash: key, p_scope: cfg.scope, p_window_seconds: cfg.window };
  if (name === 'auth_rate_limit_fail') Object.assign(args, { p_threshold: cfg.threshold, p_block_seconds: cfg.block });
  const data = await readResult(db.rpc(name, args), name);
  const row = Array.isArray(data) ? data[0] : data;
  // Fail closed: khong bo qua gioi han neu RPC loi/khong tra ve dung kieu.
  if (!row || typeof row.allowed !== 'boolean') throw dbError();
  return row;
}
function checkBlocked(results) {
  const blocked = results.filter(x => !x.allowed);
  if (!blocked.length) return;
  const retry = Math.max(1, ...blocked.map(x => Number(x.retry_after_seconds) || 60));
  throw authError(`Đăng nhập bị tạm khóa. Vui lòng thử lại sau ${Math.ceil(retry/60)} phút.`, 'LOGIN_RATE_LIMITED', 429, { retryAfter: retry });
}
async function audit(db, ctx, ketqua, lydo, manv = null, solan = null) {
  // Cung bang nhat ky dang nhap; khong ghi mat khau, cookie, proof, JWT hay email.
  try {
    const { error } = await db.from('lichsu_dangnhap').insert({
      thoigian: iso(Date.now()), loai_taikhoan: ctx.kind === 'nv' ? 'nhanvien' : 'admin',
      manv_nhap: ctx.kind === 'nv' ? ctx.identifier : null, manv_xacnhan: manv,
      diadiem: ctx.cs, ketqua, lydo: `ONLINE_V2_${lydo}`,
      solan_sai: solan, diachi_ip_tho: ctx.ip, diachi_ip_bam: ctx.ipHash,
      taikhoan_ip_bam: ctx.accountHash, thongtin_thietbi: ctx.ua,
      ma_yeucau: ctx.requestId, thoigian_phanhoi_ms: Date.now() - ctx.start,
      dangnhap_bang: 'matkhau',
    });
    if (error) console.warn('[Smart Auth] Nhat ky', error.code || 'DB_ERROR');
  } catch { console.warn('[Smart Auth] Khong ghi duoc nhat ky'); }
}
async function badCredentials(db, ctx) {
  const results = await Promise.all([
    rateRpc(db, 'auth_rate_limit_fail', ctx.accountHash, ACCOUNT),
    rateRpc(db, 'auth_rate_limit_fail', ctx.ipHash, IP),
  ]);
  await audit(db, ctx, results.some(x => !x.allowed) ? 'BI_KHOA' : 'THATBAI', 'SAI_TAI_KHOAN_MAT_KHAU', null, Number(results[0].failure_count) || 0);
  checkBlocked(results);
  throw authError('Mã nhân viên/email hoặc mật khẩu không đúng.', 'ONLINE_AUTH_SAI_MAT_KHAU', 401);
}
async function employee(db, code, withPassword = false) {
  const fields = 'manv,tennv,user_id,trangthai,is_admin' + (withPassword ? ',matkhau' : '');
  const ds = await readResult(db.from('dmnhanvien').select(fields).ilike('manv', escapeLike(code)).limit(2), 'dmnhanvien');
  const matched = (ds || []).filter(n => upper(n.manv) === code);
  if (matched.length > 1) throw authError('Có mã nhân viên trùng. Liên hệ quản lý.', 'ONLINE_AUTH_NV_TRUNG');
  return matched[0] || null;
}
async function adminProfile(db, uid) {
  const ds = await readResult(db.from('admin_users').select('user_id,manv,tenadmin,active,is_admin').eq('user_id', uid).eq('active', true).eq('is_admin', true).limit(2), 'admin_users');
  if ((ds || []).length > 1) throw authError('Định danh quản trị trùng. Liên hệ quản lý.', 'ONLINE_AUTH_ADMIN_TRUNG');
  return ds?.[0] || null;
}
async function hasPage(db, manv) {
  // RPC hien co trong scripts/auth_guard.js; 2 bien the path giong guard ban hang.
  const rr = await Promise.all([PAGE, '/' + PAGE].map(path => db.rpc('has_access_path', { p_manv: manv, p_path: path })));
  if (rr.some(x => !x.error && x.data === true)) return true;
  if (rr.some(x => x.error || typeof x.data !== 'boolean')) {
    console.error('[Smart Auth] has_access_path', rr.map(x => x.error?.code || 'OK').join(','));
    throw authError('Chưa kiểm tra được quyền trang Online. Chạy SQL kiểm tra SMART AUTH.', 'ONLINE_AUTH_QUYEN_DB', 503);
  }
  return false;
}
async function authorizeEmployee(db, n, cs, expectedUid = null) {
  if (!n || n.trangthai !== true) throw authError('Nhân viên không còn hoạt động.', 'ONLINE_AUTH_NV_NGUNG');
  if (!n.user_id || !UID.test(String(n.user_id))) throw authError(`Nhân viên ${upper(n.manv)} chưa có user_id hợp lệ (NV_THIEU_UID). Liên hệ quản lý.`, 'ONLINE_AUTH_NV_THIEU_UID');
  if (expectedUid && String(n.user_id).toLowerCase() !== expectedUid.toLowerCase()) throw mustLogin();
  const [duplicates, admin] = await Promise.all([
    readResult(db.from('dmnhanvien').select('manv').eq('user_id', n.user_id).limit(2), 'uid uniqueness'),
    adminProfile(db, n.user_id),
  ]);
  if (!Array.isArray(duplicates) || duplicates.length !== 1 || upper(duplicates[0].manv) !== upper(n.manv)) throw authError('UID nhân viên bị trùng hoặc liên kết không nhất quán. Liên hệ quản lý.', 'ONLINE_AUTH_UID_TRUNG');
  // RPC hoi thoai/AI coi active=true & is_admin=true trong admin_users la admin.
  // Khong cap quyen admin cua RPC chi bang mat khau NV. Admin that phai xac thuc email.
  if (admin) throw authError('Tài khoản này có quyền Admin Online. Vui lòng đăng nhập bằng email Supabase Auth của Admin.', 'ONLINE_AUTH_ADMIN_CAN_EMAIL');
  if (!await hasPage(db, upper(n.manv))) throw authError(`Tài khoản ${upper(n.manv)} chưa được cấp quyền trang Online V2. Liên hệ quản lý để cấp quyền.`, 'ONLINE_AUTH_KHONG_CO_QUYEN_TRANG');
  return { uid: String(n.user_id), manv: upper(n.manv), name: String(n.tennv || n.manv), admin: false, admin_dmnv: n.is_admin === true, cs, kind: 'nv' };
}
function authorizeAdmin(a, cs) {
  if (!a || a.active !== true || a.is_admin !== true || !UID.test(String(a.user_id))) throw authError('Tài khoản chưa có quyền Admin Online đang hoạt động.', 'ONLINE_AUTH_ADMIN_KHONG_QUYEN');
  return { uid: String(a.user_id), manv: String(a.manv || 'ADMIN').trim(), name: String(a.tenadmin || a.manv || 'ADMIN'), admin: true, admin_dmnv: false, cs, kind: 'admin' };
}
function cookieValue(req) {
  const values = String(req.headers?.cookie || '').split(';').map(x => x.trim()).filter(x => x.startsWith(COOKIE+'='));
  return values.length === 1 ? values[0].slice(COOKIE.length+1) : '';
}
function signature(body) { return crypto.createHmac('sha256', secret()).update('HT_ONLINE_V2|'+body).digest('base64url'); }
function readSigned(req) {
  const value = cookieValue(req), proof = String(req.headers?.[HEADER] || '');
  if (!value || value.length > 2048 || !HEX.test(proof)) throw mustLogin();
  const [body, sig, ...extra] = value.split('.');
  if (!body || !sig || extra.length || !safeEqual(sig, signature(body))) throw mustLogin();
  let p;
  try { p = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')); } catch { throw mustLogin(); }
  const now = Math.floor(Date.now()/1000);
  if (!p || typeof p!=='object' || p.v !== 2 || !['nv','admin'].includes(p.kind) || !CS.has(p.cs) || !UID.test(String(p.uid)) || !Number.isInteger(p.iat) || !Number.isInteger(p.exp) || p.iat > now+60 || p.exp <= now || p.exp-p.iat !== TTL || !safeEqual(p.proof, sha(proof)) || (p.kind === 'nv' && !MA_NV.test(p.manv || ''))) throw mustLogin();
  return p;
}
function issueCookie(res, u) {
  const proof = crypto.randomBytes(32).toString('hex');
  const now = Math.floor(Date.now()/1000);
  const p = {v:2,kind:u.kind,uid:u.uid,manv:u.manv,cs:u.cs,iat:now,exp:now+TTL,proof:sha(proof)};
  const body = Buffer.from(JSON.stringify(p)).toString('base64url');
  res.setHeader('Set-Cookie', `${COOKIE}=${body}.${signature(body)}; HttpOnly; Secure; SameSite=Strict; Path=/api/online; Max-Age=${TTL}`);
  return proof;
}
export function xoaPhienOnlineV2(req, res) {
  // Tab cu khong duoc xoa cookie cua tab vua dang nhap tai khoan khac.
  try { readSigned(req); } catch { return {ok:true}; }
  res.setHeader('Set-Cookie', `${COOKIE}=; HttpOnly; Secure; SameSite=Strict; Path=/api/online; Max-Age=0`);
  return {ok:true};
}
export async function docPhienOnlineV2(req, db) {
  const p = readSigned(req);
  if (p.kind === 'admin') return authorizeAdmin(await adminProfile(db,p.uid), p.cs);
  return authorizeEmployee(db, await employee(db,p.manv), p.cs, p.uid);
}
export function thongTinOnlineV2(u) {
  return {id:u.uid,manv:u.manv,name:u.name,admin:u.admin,admin_dmnv:u.admin_dmnv,cs:u.cs,kind:u.kind};
}
export async function dangNhapOnlineV2(req,res,db,createClient) {
  secret(); // fail closed truoc khi xac thuc neu chua co secret.
  const a = req.body?.args;
  if (!a || typeof a !== 'object' || Array.isArray(a) || typeof a.identifier !== 'string' || typeof a.password !== 'string' || !CS.has(a.diadiem)) throw authError('Thông tin đăng nhập không hợp lệ.', 'ONLINE_AUTH_DU_LIEU', 400);
  const raw = a.identifier.trim(), kind = raw.includes('@') ? 'admin' : 'nv';
  const identifier = kind === 'nv' ? upper(raw) : raw.toLowerCase();
  const password = kind === 'nv' ? a.password.trim() : a.password;
  if (!password || password.length > 256 || (kind === 'nv' ? !MA_NV.test(identifier) : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier) || identifier.length > 254)) throw authError('Kiểm tra lại mã nhân viên/email và mật khẩu.', 'ONLINE_AUTH_DU_LIEU', 400);
  const ip = readIp(req), cs = a.diadiem;
  const ctx = {kind,identifier,cs,ip,ipHash:maBam(`IP|${ip}`),accountHash:maBam(`ACCOUNT_IP|${cs}|${kind === 'nv' ? identifier : identifier.toUpperCase()}|${ip}`),ua:String(req.headers?.['user-agent'] || '').slice(0,500),requestId:crypto.randomUUID(),start:Date.now()};
  try {
    checkBlocked(await Promise.all([
      rateRpc(db,'auth_rate_limit_check',ctx.accountHash,ACCOUNT),rateRpc(db,'auth_rate_limit_check',ctx.ipHash,IP),
    ]));
  } catch (e) {
    await audit(db,ctx,e.status===429?'BI_KHOA':'LOI_HE_THONG',e.status===429?'DANG_KHOA':'RATE_LIMIT');throw e;
  }
  let u;
  if (kind === 'nv') {
    const n = await employee(db,identifier,true);
    const stored = String(n?.matkhau ?? '').trim();
    if (!n || !stored || !safeEqual(sha(stored),sha(password))) return badCredentials(db,ctx);
    // Mat khau chi dung de so sanh; khong tra ve client hay dua vao session.
    delete n.matkhau;
    try { u = await authorizeEmployee(db,n,cs); }
    catch(e){await audit(db,ctx,e.status===503?'LOI_HE_THONG':'TAIKHOAN_BI_KHOA',String(e.code||'KHONG_QUYEN').slice(0,80),n.manv);throw e;}
  } else {
    const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anon = process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !anon) throw authError('Chưa cấu hình Supabase Auth cho đăng nhập email Admin.', 'ONLINE_AUTH_ADMIN_ENV', 503);
    const authClient = createClient(url,anon,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
    const result = await authClient.auth.signInWithPassword({email:identifier,password});
    if (result.error || !result.data?.user?.id || !result.data?.session) {
      if (result.error && (Number(result.error.status)>=500 || Number(result.error.status)===429)) throw authError('Supabase Auth đang bận. Vui lòng thử lại.', 'ONLINE_AUTH_ADMIN_BAN', Number(result.error.status)===429?429:503);
      return badCredentials(db,ctx);
    }
    try { u = authorizeAdmin(await adminProfile(db,result.data.user.id),cs); }
    catch(e){await audit(db,ctx,e.status===503?'LOI_HE_THONG':'TAIKHOAN_BI_KHOA',String(e.code||'KHONG_QUYEN').slice(0,80));throw e;}
    finally { try { await authClient.auth.signOut({scope:'local'}); } catch {} }
  }
  // Cung bo dem voi login ban hang; khong reset IP tong.
  try { await db.rpc('auth_rate_limit_reset',{p_key_hash:ctx.accountHash}); } catch {}
  await audit(db,ctx,'THANHCONG','DANG_NHAP',u.manv,0);
  return {ma_xac_nhan:issueCookie(res,u),tai_khoan:thongTinOnlineV2(u)};
}

// Chi cac hanh dong V2 duoc dung phien V2. Legacy CRM giu co che cu.
export const HANH_DONG_ONLINE_V2 = new Set([
  'identity_v2','tuong_tac_nhan_vien_v211','cart_stock_batch_v2','cart_delete_v2',
  'customer_suggest_v2','customer_lookup_v2','customer_create_v2','customer_zalo_v2',
  'cart_search_v2','cart_detail_v2','cart_save_dynamic_v2','cart_link_dynamic_v2',
  'product_suggest_online_v2',
]);
export const CO_DAU_PHIEU_ONLINE_V2 = req => Object.hasOwn(req.headers || {},HEADER);
