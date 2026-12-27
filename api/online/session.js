import {originChinhThucHub,trangThaiHub} from '../../lib/ai_search_hub/cau_hinh_v13.js';
import {timSanPhamTuVan,traLoiNhanh} from '../../lib/online_ai_tu_van_khach.js';
import {docTuDien,luuTuDien,phanLoai,MAC_DINH,nhomDangHoatDong} from '../../lib/online_ai_phan_loai.js';
import {docCauHinhSize,luuCauHinhSize} from '../../lib/online_cau_hinh_size.js';
import {dangNhapOnlineV2,khoiPhucPhienOnlineV2,docPhienOnlineV2,xoaPhienOnlineV2,thongTinOnlineV2,HANH_DONG_ONLINE_V2,CO_DAU_PHIEU_ONLINE_V2} from '../../lib/online_dang_nhap.js';
import {xuLyTuongTacKhach,xuLyTuongTacNhanVien} from '../../lib/online_xu_ly_tuong_tac_v211.js';
import {searchOnlineProducts, answerWithVerifiedProducts} from '../../lib/online_product_search.js';
import { cleanText, redactPII, summarizeProducts, makeTemplate, askGemini, pickIntent } from '../../lib/online_ai_helpers.js';
import { createClient } from '@supabase/supabase-js';
import crypto from 'node:crypto';
const URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const COOKIE = 'ht_online_sso';
const channels = new Set(['facebook', 'zalo', 'zalo_oa', 'instagram', 'dien_thoai', 'khac']);
const statuses = new Set(['moi', 'dang_tu_van', 'da_gui_mau', 'cho_khach', 'da_chot', 'khong_chot']);
const uidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const err = (message, status = 400) => Object.assign(new Error(message), { status });
function parseCookie(req) { const match = String(req.headers.cookie || '').split(';').map(s => s.trim()).find(s => s.startsWith(COOKIE + '=')); return match ? match.slice(COOKIE.length + 1) : null }
function verifyCookie(req) {
    const secret = process.env.ONLINE_CRM_SESSION_SECRET;
    if (!secret || secret.length < 32) return null;
    const cookie = parseCookie(req); if (!cookie) return null;
    const [body, sig, ...extra] = cookie.split('.'); if (!body || !sig || extra.length) return null;
    const expected = crypto.createHmac('sha256', secret).update(body).digest(); let given;
    try { given = Buffer.from(sig, 'base64url') } catch { return null }
    if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return null;
    try {
        const p = JSON.parse(Buffer.from(body, 'base64url').toString());
        if (p.v !== 1 || !['cs1', 'cs2'].includes(p.cs) || !p.manv || !/^[A-Z0-9_-]{1,50}$/.test(p.manv) || !Number.isInteger(p.exp) || p.exp <= Date.now() / 1000) return null;
        return p;
    } catch { return null }
}
const text = (v, max = 1000) => String(v ?? '').trim().slice(0, max);
function uuid(v) { return typeof v === 'string' && uidRe.test(v) ? v : null }

function assertOrigin(req) {
    const origin = String(req.headers.origin || "").trim();

    // Chỉ cho phép các tên miền chính thức của Hoàn Tuyết.
    const allowedOrigins = new Set([
        "https://hoantuyet.vn",
        "https://www.hoantuyet.vn",
        "https://app.hoantuyet.vn"
    ]);

    if (!origin) return false;

    try {
        const url = new globalThis.URL(origin);

        // Không chấp nhận đường dẫn hoặc thông tin bất thường.
        if (url.username || url.password) return false;
        if (url.pathname !== "/" || url.search || url.hash) {
            return false;
        }

        return allowedOrigins.has(url.origin);
    } catch (error) {
        return false;
    }
}

// Per-request trace, never collect query strings, bodies, credentials or IDs.
function db(trace=null) { if (!URL || !KEY) throw err('Chua cau hinh Supabase server', 500);
 const options={auth:{persistSession:false,autoRefreshToken:false}};
 if(trace)options.global={fetch:async (input,init)=>{
   let name='db_other';try{const path=new globalThis.URL(typeof input==='string'?input:input.url||String(input)).pathname;const m=path.match(/^\/rest\/v1\/(rpc\/)?([a-zA-Z0-9_]+)$/);if(m)name=(m[1]?'rpc_':'table_')+m[2];else if(path.startsWith('/auth/v1/'))name='auth_service';}catch{}
   const t=performance.now();try{return await globalThis.fetch(input,init);}finally{trace.add(name,performance.now()-t);}
 }};
 return createClient(URL, KEY, options);
}
async function identity(req, client, strictAdmin=false) {
    const p = verifyCookie(req);
    if (p) {
        // Ma trong cookie da duoc ky va chuyen thanh chu hoa. So khop khong phan biet hoa thuong,
        // escape dau gach duoi (wildcard LIKE) va kiem tra lai ma chinh xac; khong chap nhan ma trung.
        const mau = p.manv.replace(/[\\%_]/g, c => '\\' + c);
        const { data: ds, error: e } = await client.from('dmnhanvien').select('manv,tennv,user_id,trangthai').ilike('manv', mau).limit(2);
        if (e) { console.error('[Online] Loi doc dmnhanvien', e.code || 'DB_ERROR'); throw err('Không đọc được danh mục nhân viên. Kiểm tra Supabase/Vercel (NV_DB).', 503); }
        const khop = (ds || []).filter(x => String(x.manv).toUpperCase() === p.manv);
        if (khop.length !== 1) throw err(khop.length ? 'Mã nhân viên trùng khi không phân biệt hoa thường (NV_TRUNG).' : 'Không tìm thấy mã nhân viên của phiên đăng nhập (NV_KHONG_TIM_THAY).', 403);
        const n = khop[0];
        if (n.trangthai !== true) throw err('Nhân viên chưa hoạt động (NV_NGUNG).', 403);
        if (!n.user_id) throw err('Nhân viên chưa được liên kết user_id (NV_THIEU_UID). Liên hệ quản lý.', 403);
        return { uid: n.user_id, manv: n.manv, name: n.tennv, admin: false, cs: p.cs };
    }
    const header = String(req.headers.authorization || ''); if (!header.startsWith('Bearer ')) throw err('Chua dang nhap, hay dung login ban le', 401);
    const { data: { user }, error: e } = await client.auth.getUser(header.slice(7)); if (e || !user) throw err('Phien admin khong hop le', 401);
    const { data: a, error: ea } = await client.from('admin_users').select('manv,tenadmin,active,is_admin').eq('user_id', user.id).maybeSingle();
    if (ea || !a || a.active !== true || (strictAdmin&&a.is_admin!==true)) throw err('Khong co quyen Admin', 403);
    return { uid: user.id, manv: a.manv || 'ADMIN', name: a.tenadmin, admin: true };
}
async function rows(q) { const { data, error } = await q; if (error) throw err(error.message, 500); return data }
async function access(client, id, u) { const v = await rows(client.from('online_crm_tuvan').select('*').eq('id', id).maybeSingle()); if (!v) throw err('Khong tim thay phien', 404); if (!u.admin && v.created_by_uid !== u.uid && v.phu_trach_uid !== u.uid) throw err('Khong co quyen xu ly phien', 403); return v }
async function list(client, u) {
    let q = client.from('online_crm_tuvan').select('*').order('updated_at', { ascending: false }).limit(1000);
    if (!u.admin) q = q.or(`created_by_uid.eq.${u.uid},phu_trach_uid.eq.${u.uid}`);
    const data = await rows(q); const ids = [...new Set(data.map(r => r.phu_trach_uid).filter(Boolean))]; const gids = [...new Set(data.map(r => r.gio_id).filter(Boolean))];
    // Cac truy van doc lap: thuc hien dong thoi, khong thay doi phan quyen.
    const [n, a, g] = await Promise.all([
        ids.length ? rows(client.from('dmnhanvien').select('user_id,manv,tennv').in('user_id', ids)) : Promise.resolve([]),
        ids.length ? rows(client.from('admin_users').select('user_id,manv,tenadmin').in('user_id', ids)) : Promise.resolve([]),
        gids.length ? rows(client.from('online_gio_anh').select('id,tieu_de,share_token,share_expires_at').in('id', gids)) : Promise.resolve([])
    ]);
    const labels = new Map([...a, ...n].map(x => [x.user_id, x])); const carts = new Map(g.map(x => [x.id, x]));
    return data.map(x => ({ ...x, phu_trach: labels.get(x.phu_trach_uid)?.manv || '', ten_phu_trach: labels.get(x.phu_trach_uid)?.tennv || labels.get(x.phu_trach_uid)?.tenadmin || '', ten_gio: carts.get(x.gio_id)?.tieu_de || '', gio_token: carts.get(x.gio_id)?.share_token || null, gio_expires_at: carts.get(x.gio_id)?.share_expires_at || null }));
}
async function choices(client, u) {
    // Chỉ lấy giỏ sở hữu theo UID đã xác minh. Giỏ Warehouse cũ không tự chuyển chủ.
    const g = await rows(client.from('online_gio_anh').select('id,tieu_de,trang_thai,created_at,updated_at').eq('owner_uid', u.uid).order('updated_at', { ascending: false }).limit(100));
    const ids = g.map(x => x.id); const c = ids.length ? await rows(client.from('online_gio_anh_ct').select('gio_id').in('gio_id', ids)) : [];
    // O(n) thay vi loc lai toan bo chi tiet cho tung gio.
    const counts = new Map();
    for (const row of c) counts.set(row.gio_id, (counts.get(row.gio_id) || 0) + 1);
    return g.map(x => ({ id: x.id, title: x.tieu_de, status: x.trang_thai, created_at: x.created_at, item_count: counts.get(x.id) || 0 }));
}
async function save(client, u, b) {
    const old = uuid(b.p_id) ? await access(client, b.p_id, u) : null;
    const name = text(b.p_ten_khach, 121), contact = text(b.p_lien_he, 151), url = text(b.p_duong_dan_chat, 501), need = text(b.p_nhu_cau, 1001), note = text(b.p_ghi_chu, 1201);
    if (!name || name.length > 120 || contact.length > 150 || need.length > 1000 || note.length > 1200 || url.length > 500 || (!channels.has(b.p_kenh)) || !statuses.has(b.p_trang_thai)) throw err('Thong tin tu van khong hop le');
    if (url && !/^https:\/\/\S+$/i.test(url)) throw err('Link hoi thoai phai la HTTPS');
    const cid = uuid(b.p_gio_id); if (b.p_gio_id && !cid) throw err('ID gio khong hop le');
    if (cid && cid !== old?.gio_id) { const own = await rows(client.from('online_gio_anh').select('id').eq('id', cid).eq('owner_uid', u.uid).maybeSingle()); if (!own) throw err('Chi duoc gan gio do chinh tai khoan tao', 403) }
    let assignee = old?.phu_trach_uid || u.uid;
    if (u.admin) { assignee = uuid(b.p_phu_trach_uid) || assignee; if (assignee !== u.uid) { const n = await rows(client.from('dmnhanvien').select('user_id').eq('user_id', assignee).eq('trangthai', true).maybeSingle()); if (!n) throw err('Nhan vien duoc giao khong hop le') } }
    let date = null; if (b.p_ngay_hen) { date = new Date(b.p_ngay_hen).toISOString() }
    const payload = { phu_trach_uid: assignee, ten_khach: name, lien_he: contact, duong_dan_chat: url, kenh: b.p_kenh, nhu_cau: need, trang_thai: b.p_trang_thai, gio_id: cid, ghi_chu: note, ngay_hen: date, updated_at: new Date().toISOString() };
    const q = old ? client.from('online_crm_tuvan').update(payload).eq('id', old.id).select('id').single() : client.from('online_crm_tuvan').insert({ ...payload, created_by_uid: u.uid }).select('id').single();
    return (await rows(q)).id;
}
async function preview(client, u, b) {
    const gid = uuid(b.p_gio_id); if (!gid) throw err('ID gio khong hop le');
    const g = await rows(client.from('online_gio_anh').select('id,tieu_de,owner_uid').eq('id', gid).maybeSingle()); if (!g) throw err('Khong tim thay gio', 404);
    if (g.owner_uid !== u.uid) { const id = uuid(b.p_phien_id); if (!id) throw err('Gio chua duoc gan cho phien', 403); const v = await access(client, id, u); if (v.gio_id !== gid) throw err('Gio khong thuoc phien', 403) }
    const items = await rows(client.from('online_gio_anh_ct').select('masp,tensp,size,gia_bao,ghichu,stt').eq('gio_id', gid).order('stt'));
    return { id: gid, title: g.tieu_de, items };
}

async function cartList(client, u) { return await rows(client.from('online_gio_anh').select('id,tieu_de,kenh,trang_thai,created_at,diadiem,updated_at,share_token,share_expires_at').eq('owner_uid', u.uid).order('updated_at', { ascending: false }).limit(100)) }
// V2: additive endpoints; legacy actions unchanged.
// V2.05: thong tin KH noi bo, chi qua API da xac thuc.
const customerFields='makh,tenkh,diem_hientai,hang_khach,so_lan_mua,tong_chi_tieu';
function customerCode(v){const k=String(v??'').trim();if(!/^\d{10}$/.test(k))throw err('Mã KH phải đủ 10 số');return k;}
async function customerRead(client,k){
 const [c,z]=await Promise.all([rows(client.from('dmkhachhang').select(customerFields+',active,la_ncc').eq('makh',k).maybeSingle()),rows(client.from('zalo_customer_status').select('da_gui_loi_moi,da_tham_gia_congdong').eq('makh',k).maybeSingle())]);
 if(!c)return null;
 if(c.la_ncc||c.active===false)throw err('Mã này là nhà cung cấp hoặc khách đã ngừng hoạt động');
 delete c.active;delete c.la_ncc;return {...c,da_gui_loi_moi:!!z?.da_gui_loi_moi,da_tham_gia_congdong:!!z?.da_tham_gia_congdong};
}
async function customerSuggest(client,a){
 const k=String(a.keyword??'').trim();
 if(!/^\d{1,10}$/.test(k))return [];
 const pattern=k.length<3?k+'%':'%'+k+'%';
 const data=await rows(client.from('dmkhachhang').select('makh,tenkh,diem_hientai,hang_khach,active,la_ncc').or(`makh.ilike.${pattern},dienthoai.ilike.${pattern}`).or('active.is.null,active.eq.true').or('la_ncc.is.null,la_ncc.eq.false').order('makh').limit(20));
 return data.filter(c=>/^\d{10}$/.test(c.makh)&&c.active!==false&&!c.la_ncc).map(({makh,tenkh,diem_hientai,hang_khach})=>({makh,tenkh,diem_hientai,hang_khach}));
}
async function customerCreate(client,u,a){
 const k=customerCode(a.makh),name=String(a.tenkh??'').trim(),age=String(a.tuoi??'').trim();
 if(!name||name.length>120)throw err('Tên khách phải từ 1–120 ký tự');
 if(age&&(!/^\d+$/.test(age)||Number(age)<16||Number(age)>80))throw err('Tuổi từ 16 đến 80 hoặc để trống');
 const old=await customerRead(client,k);if(old)return {customer:old,existing:true};
 const branch=u.cs||(['cs1','cs2'].includes(a.branch)?a.branch:null);
 const {error}=await client.from('dmkhachhang').insert({makh:k,tenkh:name,dienthoai:k,thangsinh:null,namsinh:age?Number(new Intl.DateTimeFormat('en',{year:'numeric',timeZone:'Asia/Ho_Chi_Minh'}).format(new Date()))-Number(age):null,diem_hientai:0,hang_khach:'THUONG',so_lan_mua:0,tong_chi_tieu:0,created_by_manv:u.manv,created_by_tennv:u.name||null,created_by_diadiem:branch});
 if(error&&error.code!=='23505')throw err(error.message,400);
 const c=await customerRead(client,k);if(!c)throw err('Không thể tạo khách');return {customer:c,existing:!!error};
}
async function customerZalo(client,u,a){
 const k=customerCode(a.makh),c=await customerRead(client,k);if(!c)throw err('Không tìm thấy khách',404);
 if(!['da_gui_loi_moi','da_tham_gia_congdong'].includes(a.field)||typeof a.checked!=='boolean')throw err('Trạng thái không hợp lệ');
 const payload={makh:k,tenkh:c.tenkh,dienthoai:k,[a.field]:a.checked,updated_by_manv:u.manv,updated_by_tennv:u.name||'',updated_at:new Date().toISOString()};
 await rows(client.from('zalo_customer_status').upsert(payload,{onConflict:'makh',defaultToNull:false}));
 return await customerRead(client,k);
}
async function cartSearchV2(client,u,a){
 const page=Math.max(0,Math.min(10000,Number.isInteger(a.page)?a.page:0));
 const owner=a.owner==='all'&&u.admin?null:(u.admin&&uuid(a.owner)?uuid(a.owner):u.uid);
 for(const d of [a.from,a.to])if(d&&!/^\d{4}-\d{2}-\d{2}$/.test(d))throw err('Ngày không hợp lệ');
 if(a.from&&a.to&&a.from>a.to)throw err('Khoảng ngày không hợp lệ');
 const filter={page,keyword:text(a.keyword,150),product:text(a.product,100).toUpperCase(),customer:text(a.customer,150),
 channel:['facebook','zalo','khac'].includes(a.channel)?a.channel:null,branch:['cs1','cs2'].includes(a.branch)?a.branch:null,
 from:a.from?a.from+'T00:00:00+07:00':null,to:a.to?new Date(Date.parse(a.to+'T00:00:00+07:00')+86400000).toISOString():null,
 link:['active','expired','none'].includes(a.link)?a.link:null};
 return rows(client.rpc('online_tim_gio_v32b',{p_uid:u.uid,p_admin:!!u.admin,p_owner:owner,p_filter:filter}));
}
async function cartDetailV2(client,u,id){
 const cid=uuid(id);if(!cid)throw err('ID không hợp lệ');
 let q=client.from('online_gio_anh').select('id,tieu_de,kenh,trang_thai,created_at,diadiem,updated_at,share_token,share_expires_at,owner_uid,makh,items:online_gio_anh_ct(masp,tensp,size,gia_bao,gia_sau_km,ghichu,stt)').eq('id',cid);
 if(!u.admin)q=q.eq('owner_uid',u.uid);
 const g=await rows(q.maybeSingle());if(!g)throw err('Không tìm thấy giỏ hoặc không có quyền',404);
 if((g.items||[]).some(x=>x.gia_sau_km==null)) g.items=await rows(client.rpc('online_v2_cart_price_items',{p_id:cid}));
 const archived=g.trang_thai==='thu_hoi'&&!!(await rows(client.from('online_gio_luu_tru_v32b').select('gio_id').eq('gio_id',cid).maybeSingle()));
 const sp=await rows(client.from('online_khong_gian_v14b').select('gio_id').eq('gio_id',cid).maybeSingle()); const editable=g.owner_uid===u.uid&&!archived;delete g.owner_uid;return {...g,khong_gian_chinh:!!sp,editable,share_token:editable?g.share_token:null,items:(g.items||[]).sort((a,b)=>a.stt-b.stt)};
}
async function cartDetail(client, u, id) {
    const cid = uuid(id); if (!cid) throw err('ID gio khong hop le');
    const g = await rows(client.from('online_gio_anh').select('id,tieu_de,kenh,trang_thai,created_at,diadiem,updated_at,share_token,share_expires_at,owner_uid').eq('id', cid).eq('owner_uid', u.uid).maybeSingle());
    if (!g) throw err('Gio khong thuoc tai khoan', 403);
    const items = await rows(client.from('online_gio_anh_ct').select('masp,tensp,size,gia_bao,ghichu,stt').eq('gio_id', cid).order('stt'));
    delete g.owner_uid; return { ...g, items };
}
async function cartSave(client, u, a) {
    const i = Array.isArray(a.p_items) ? a.p_items : null;
    if (!i || i.length < 1 || i.length > 50) throw err('Gio phai co 1-50 san pham');
    if (!['facebook', 'zalo', 'khac'].includes(a.p_kenh) || !['cs1', 'cs2'].includes(a.p_diadiem)) throw err('Kenh hoac co so khong hop le');
    const title = text(a.p_tieu_de, 151); if (!title || title.length > 150) throw err('Tieu de khong hop le');
    const clean = i.map(p => ({ masp: text(p.masp, 101).toUpperCase(), size: text(p.size, 31), ghichu: text(p.ghichu, 301) }));
    if (clean.some(p => !p.masp || p.masp.length > 100 || p.size.length > 30 || p.ghichu.length > 300)) throw err('San pham khong hop le');
    if (a.p_id) { const g = await rows(client.from('online_gio_anh').select('id').eq('id', uuid(a.p_id) || '00000000-0000-0000-0000-000000000000').eq('owner_uid', u.uid).maybeSingle()); if (!g) throw err('Khong du quyen sua gio', 403) }
    const { data, error } = await client.rpc('online_sso_luu_gio', { p_owner_uid: u.uid, p_id: uuid(a.p_id), p_tieu_de: title, p_kenh: a.p_kenh, p_diadiem: a.p_diadiem, p_items: clean });
    if (error) throw err(error.message, 400); return data;
}
async function cartSaveDynamic(client, u, a) {
    const i = Array.isArray(a.p_items) ? a.p_items : null;
    if (!i || i.length < 1 || i.length > 50) throw err('Gio phai co 1-50 san pham');
    if (!['facebook', 'zalo', 'khac'].includes(a.p_kenh) || !['cs1', 'cs2'].includes(a.p_diadiem)) throw err('Kenh hoac co so khong hop le');
    const title = text(a.p_tieu_de, 151); if (!title || title.length > 150) throw err('Tieu de khong hop le');
    const clean = i.map(p => ({ masp: text(p.masp, 101).toUpperCase(), size: text(p.size, 31), ghichu: text(p.ghichu, 301) }));
    if (clean.some(p => !p.masp || p.masp.length > 100 || p.size.length > 30 || p.ghichu.length > 300)) throw err('San pham khong hop le');
    if (a.p_id) { const g = await rows(client.from('online_gio_anh').select('id').eq('id', uuid(a.p_id) || '00000000-0000-0000-0000-000000000000').eq('owner_uid', u.uid).maybeSingle()); if (!g) throw err('Khong du quyen sua gio', 403) }
    const hasCustomer=Object.prototype.hasOwnProperty.call(a,'p_makh');
    if(a.p_id&&hasCustomer){
     const sp=await rows(client.from('online_khong_gian_v14b').select('makh').eq('gio_id',a.p_id).maybeSingle());
     if(sp&&String(a.p_makh||'')!==sp.makh)throw err('Không gian chính đã gắn cố định với khách. Không đổi hoặc bỏ mã khách; tạo giỏ tư vấn riêng nếu cần.',409);
    }
    const { data, error } = await client.rpc(hasCustomer?'online_v2_luu_gio_khach':'online_v2_luu_gio_dong', { ...(hasCustomer?{p_makh:a.p_makh==null||a.p_makh===''?null:customerCode(a.p_makh)}:{}), p_owner_uid: u.uid, p_id: uuid(a.p_id), p_tieu_de: title, p_kenh: a.p_kenh, p_diadiem: a.p_diadiem, p_items: clean, p_expected_updated_at: a.expected_updated_at || null });
    if (error) throw err(error.message, error.code==='40001'?409:error.code==='42501'?403:400); return data;
}
async function cartLinkDynamic(client,u,a){
 const id=uuid(a.id); if(!id||!['share','renew','revoke'].includes(a.operation))throw err('Thao tac khong hop le');
 // Canonical customer space keeps its existing public token until explicit revocation.
 if(a.operation!=='revoke'){
  const sp=await rows(client.from('online_khong_gian_v14b').select('gio_id,makh').eq('gio_id',id).maybeSingle());
  if(sp){
   const g=await rows(client.from('online_gio_anh').select('id,share_token,share_expires_at,updated_at,trang_thai,makh').eq('id',id).eq('owner_uid',u.uid).maybeSingle());
   if(!g||g.makh!==sp.makh)throw err('Không có quyền hoặc không gian đã đổi khách.',403);
   if(g.trang_thai==='chia_se'&&g.share_token&&(g.share_expires_at==='infinity'||Date.parse(g.share_expires_at)>Date.now()))return g;
   throw err('Không gian chính đã thu hồi. Dùng Tạo / mở không gian để mở lại có xác nhận.',409);
  }
 }
 const {data,error}=await client.rpc('online_v2_link_action',{p_owner_uid:u.uid,p_id:id,p_action:a.operation,p_expected_updated_at:a.expected_updated_at||null});
 if(error)throw err(error.message,error.code==='40001'?409:error.code==='42501'?403:400);return data;
}
async function cartAction(client, u, action, id) {
    const cid = uuid(id); if (!cid) throw err('ID gio khong hop le');
    const g = await rows(client.from('online_gio_anh').select('id').eq('id', cid).eq('owner_uid', u.uid).maybeSingle()); if (!g) throw err('Khong co quyen voi gio', 403);
    if (action === 'share') {
        const sp=await rows(client.from('online_khong_gian_v14b').select('gio_id,makh').eq('gio_id',cid).maybeSingle());
        if(sp){const active=await rows(client.from('online_gio_anh').select('share_token,share_expires_at,trang_thai,makh').eq('id',cid).eq('owner_uid',u.uid).maybeSingle());if(active?.makh===sp.makh&&active.trang_thai==='chia_se'&&active.share_token&&(active.share_expires_at==='infinity'||Date.parse(active.share_expires_at)>Date.now()))return active.share_token;throw err('Mở lại không gian chính qua Trung tâm khách hàng.',409);}
        const any = await rows(client.from('online_gio_anh_ct').select('id').eq('gio_id', cid).limit(1)); if (!any.length) throw err('Gio trong');
        const token = crypto.randomUUID(); await rows(client.from('online_gio_anh').update({ share_token: token, share_expires_at: new Date(Date.now() + 7 * 86400000).toISOString(), trang_thai: 'chia_se', updated_at: new Date().toISOString() }).eq('id', cid)); return token;
    }
    const updated = await rows(client.from('online_gio_anh').update({ share_token: null, share_expires_at: null, trang_thai: 'thu_hoi', updated_at: new Date().toISOString() }).eq('id', cid).select('id')); return updated.length > 0;
}


// V1.2: Moi hanh dong AI chay qua API SSO hien co, khong lo API key ra trinh duyet.
async function assistantGenerate(client,u,b,withAI=false){
 const q=cleanText(b.question,1500); if(q.length<3)throw err('Nhap cau hoi tu 3 ky tu tro len');
 const crmId=uuid(b.crm_id),cartId=uuid(b.cart_id);
 if(b.crm_id&&!crmId)throw err('Ma phien CRM khong hop le');
 if(b.cart_id&&!cartId)throw err('Ma gio khong hop le');
 let crm=null;
 if(crmId)crm=await access(client,crmId,u);
 if(cartId&&crm&&crm.gio_id!==cartId)throw err('Gio khong khop phien CRM',403);
 let items=[];
 if(cartId){const p=await preview(client,u,{p_gio_id:cartId,p_phien_id:crmId});items=p.items||[];}
 let dict=MAC_DINH;try{dict=(await docTuDien(client)).noi_dung;}catch{}const rule=phanLoai(q,dict);
 let found,quick=null;
 if(rule){const job={cau_hoi:q,gio:items,hoi_thoai:[],diadiem:u.cs||'cs1',ho_so:{}};const f=await timSanPhamTuVan(client,job,Date.now()+7500);quick=traLoiNhanh(job,f);found={need:f.need,items:f.staffProducts||[],verified:f.stockOk,message:f.quick||'Tìm bằng bộ máy tư vấn V3.3'};}
 else found=await searchOnlineProducts(client,q);
 const products=found.items.length?found.items:rule?[]:summarizeProducts(items);
 const template=quick?{intent:pickIntent(q),answer:quick.answer}:found.need.category?{...makeTemplate(q,products),answer:answerWithVerifiedProducts(q,found.items)}:makeTemplate(q,products);
 let ai=null,knowledge=[];
 if(withAI&&!quick){
   // Han che chi phi moi nhan vien: toi da 30 lan AI/ngay va 5 lan/5 phut.
   const sinceDay=new Date(Date.now()-24*3600*1000).toISOString();
   const sinceFive=new Date(Date.now()-5*60*1000).toISOString();
   const counts=await Promise.all([
     client.from('online_ai_tuvan_history').select('id',{count:'exact',head:true}).eq('owner_uid',u.uid).not('ai_model','is',null).gte('created_at',sinceDay),
     client.from('online_ai_tuvan_history').select('id',{count:'exact',head:true}).eq('owner_uid',u.uid).not('ai_model','is',null).gte('created_at',sinceFive)
   ]);
   if(counts.some(x=>x.error))throw err('Khong kiem tra duoc han muc AI',500);
   if((counts[0].count||0)>=30||(counts[1].count||0)>=5)throw err('Da den han muc AI (30/ngay hoac 5/5 phut). Hay dung Tra loi nhanh.',429);
   const known=await rows(client.from('online_ai_tuvan_history').select('final_answer,intent').eq('approved_for_knowledge',true).eq('intent',template.intent).order('approved_at',{ascending:false}).limit(3));
   knowledge=known.map(x=>cleanText(x.final_answer,280)).filter(Boolean);
   ai=await askGemini({question:q,products:products.map(({ton_sizes,...p})=>({...p,co_size_da_kiem_tra:!!p.ton_verified})),template:template.answer,knowledge});
 }
 // Luu cau hoi da an du lieu lien he va ket qua, khong luu cac tuyen hoi thoai goc.
 const record={owner_uid:u.uid,crm_id:crmId,cart_id:cartId,question_redacted:redactPII(q),product_context:products,intent:template.intent,template_answer:template.answer,ai_answer:ai?.answer||null,ai_model:ai?.model||null,ai_usage:ai?.usage||null,final_answer:ai?.answer||template.answer};
 const {data,error}=await client.from('online_ai_tuvan_history').insert(record).select('id,created_at').single();
 if(error)throw err('Khong luu duoc lich su AI: '+error.message,500);
 return {id:data.id,created_at:data.created_at,template:template.answer,ai:ai?.answer||null,model:ai?.model||null,usage:ai?.usage||null,intent:template.intent,has_verified_stock:found.verified&&found.items.length>0,products:found.items,search_message:found.message};
}
async function assistantHistory(client,u,b){
 const cid=uuid(b.crm_id);if(b.crm_id&&!cid)throw err('Ma phien khong hop le');
 if(cid)await access(client,cid,u);
 let query=client.from('online_ai_tuvan_history').select('id,created_at,question_redacted,intent,template_answer,ai_answer,ai_model,ai_usage,final_answer,feedback,approved_for_knowledge,owner_uid,crm_id').order('created_at',{ascending:false}).limit(40);
 if(cid)query=query.eq('crm_id',cid);
 // Chi nguoi tao xem lich su; admin xem lich su cua phien minh da duoc cap quyen neu co CRM id.
 if(!u.admin||!cid)query=query.eq('owner_uid',u.uid);
 return await rows(query);
}
async function assistantFeedback(client,u,b){
 const id=uuid(b.id);if(!id)throw err('Ma lich su khong hop le');
 const existing=await rows(client.from('online_ai_tuvan_history').select('id,owner_uid,crm_id,template_answer,ai_answer').eq('id',id).maybeSingle());
 if(!existing)throw err('Khong tim thay lich su',404);
 if(existing.owner_uid!==u.uid){if(!u.admin||!existing.crm_id)throw err('Khong co quyen sua',403);await access(client,existing.crm_id,u);}
 const fb=cleanText(b.feedback,30);
 if(!['tot','can_sua','khong_dung'].includes(fb))throw err('Danh gia khong hop le');
 const answer=cleanText(b.final_answer,2000);
 if(answer.length<5)throw err('Noi dung sau sua qua ngan');
 const patch={feedback:fb,final_answer:answer,approved_for_knowledge:false,approved_by_uid:null,approved_at:null};
 const updated=await rows(client.from('online_ai_tuvan_history').update(patch).eq('id',id).select('id'));
 if(!updated.length)throw err('Khong ghi duoc danh gia',500);
 return true;
}
async function assistantApprove(client,u,b){
 if(!u.admin)throw err('Chi Admin duoc duyet tri thuc',403);
 const id=uuid(b.id);if(!id)throw err('Ma lich su khong hop le');
 const record=await rows(client.from('online_ai_tuvan_history').select('id,feedback,final_answer').eq('id',id).maybeSingle());
 if(!record)throw err('Khong tim thay lich su',404);
 if(b.approve===true&&(record.feedback!=='tot'||!record.final_answer))throw err('Chi duyet cau tra loi da danh gia tot');
 const approved=b.approve===true;
 const changed=await rows(client.from('online_ai_tuvan_history').update({approved_for_knowledge:approved,approved_by_uid:approved?u.uid:null,approved_at:approved?new Date().toISOString():null}).eq('id',id).select('id'));
 return changed.length>0;
}


// V1.5: Gui mot cau tra loi da duoc Admin duyet toi dung nguoi nhan Messenger.
// Luon doi chieu sender/page tren DB, khong tin recipient do browser gui den.
async function sendMetaReply(client,u,args){
 if(!u.admin)throw err('Chi Admin duoc gui Messenger o giai doan thu nghiem',403);
 const id=Number(args.inbox_id);
 if(!Number.isSafeInteger(id)||id<=0)throw err('Tin nhan goc khong hop le');
 const requestId=uuid(args.request_id);if(!requestId)throw err('Ma chong gui trung khong hop le');
 const message=String(args.message||'').trim();
 if(message.length<2||message.length>2000)throw err('Noi dung phai tu 2 den 2000 ky tu');
 const pageId=process.env.META_PAGE_ID;
 const pageToken=process.env.META_PAGE_ACCESS_TOKEN;
 if(!pageId||!pageToken)throw err('Chua cau hinh META_PAGE_ID/META_PAGE_ACCESS_TOKEN',503);
 const src=await rows(client.from('online_meta_inbox').select('id,page_id,sender_id,received_at,message_type').eq('id',id).maybeSingle());
 if(!src||String(src.page_id)!==String(pageId)||!/^[0-9]{5,40}$/.test(String(src.sender_id||'')))throw err('Khong tim thay khach Messenger hop le',404);
 // Gioi han 24 gio tinh theo tin nhan cuoi cung cua khach, khong phai tin duoc chon.
 const latest=await rows(client.from('online_meta_inbox').select('received_at').eq('page_id',pageId).eq('sender_id',src.sender_id).order('received_at',{ascending:false}).limit(1).maybeSingle());
 const stamp=Date.parse(latest?.received_at||'');
 if(!Number.isFinite(stamp)||stamp>Date.now()+60000||Date.now()-stamp>23*60*60*1000)throw err('Ngoai cua so an toan 23 gio: khong gui qua API, hay tra loi thu cong theo quy dinh Meta',409);
 // Dat cho truoc khi goi API. Neu mat mang/timeout, KHONG tu thu lai de tranh gui hai lan.
 const {error:reserveError}=await client.from('online_meta_outbox').insert({request_id:requestId,page_id:String(pageId),sender_id:String(src.sender_id),inbox_id:id,body:message,created_by_uid:u.uid,status:'sending'});
 if(reserveError){
  if(reserveError.code==='23505')throw err('Yeu cau nay da duoc xu ly. Hay kiem tra lich su, khong bam gui lai',409);
  throw err('Khong ghi duoc nhat ky gui: '+reserveError.message,500);
 }
 const update=async fields=>{const {error}=await client.from('online_meta_outbox').update(fields).eq('request_id',requestId);if(error)console.error('Meta outbox update failed',error.code)};
 let response,payload;
 try{
  response=await fetch('https://graph.facebook.com/v23.0/me/messages',{
   method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+pageToken},
   body:JSON.stringify({recipient:{id:String(src.sender_id)},messaging_type:'RESPONSE',message:{text:message}}),
   signal:AbortSignal.timeout(6500)
  });
  payload=await response.json().catch(()=>({}));
 }catch(e){await update({status:'unknown',error_code:'transport_uncertain'});throw err('Khong xac dinh Meta da nhan tin hay chua. KHONG bam gui lai; kiem tra Messenger va nhat ky',504)}
 if(!response.ok||!payload.message_id){
  const code=String(payload?.error?.code||response.status).slice(0,50);
  await update({status:'failed',error_code:code});
  throw err('Meta tu choi gui (ma '+code+'). Kiem tra quyen pages_messaging, token va cua so 24 gio',502);
 }
 await update({status:'sent',meta_message_id:String(payload.message_id).slice(0,250),sent_at:new Date().toISOString(),error_code:null});
 return {ok:true,request_id:requestId,message_id:String(payload.message_id)};
}

export default async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
    if (!assertOrigin(req)) return res.status(403).json({ error: 'Origin khong hop le' });
    const action = String(req.body?.action || '');
    // Only staff V2 endpoints; opt-in header, no changes to guest or other API behavior.
    const audit=req.headers['x-ht-online-audit']==='1'&&(HANH_DONG_ONLINE_V2.has(action)||['dang_nhap_online_v2','khoi_phuc_online_v2','online_v11_staff_choices'].includes(action));
    const started=performance.now(), timings=[];let verifiedForTiming=false;
    const trace=audit?{add(name,ms){if(timings.length<40)timings.push(`${name}_${timings.length};dur=${Math.round(ms*10)/10}`);}}:null;
    if(trace){const json=res.json;res.json=function(body){if(!res.headersSent){res.setHeader('Server-Timing',[`total;dur=${Math.round((performance.now()-started)*10)/10}`,...(verifiedForTiming||res.statusCode===200?timings:[])].join(', '));}return json.call(this,body);};}
    try {
        // KBM V1.9.1: module doc lap, tu xac thuc rieng; khong them Vercel Function.
        if (action === 'kbm_kiem_ton_hang_loat_v19') {
            const {default: xuLyKiemTonHangLoat} = await import('../../lib/kiem_ton_hang_loat_v19.js');
            return await xuLyKiemTonHangLoat(req, res);
        }
        if (action === 'logout') { res.setHeader('Set-Cookie', `${COOKIE}=; HttpOnly; Secure; SameSite=Strict; Path=/api/online; Max-Age=0`); return res.status(200).json({ ok: true }) }
        const client = db(trace);
        if (action === "doc_tem_ke_v1") {
            const { docTem } = await import("../../lib/doc_tem_ke.js");
            return docTem(req, res, client);
        }
        if (action === 'khoi_phuc_secure_save_v3') {
            const {khoiPhucSecureSave}=await import('../../lib/khoi_phuc_secure_save_v3.js');
            return res.status(200).json({data:await khoiPhucSecureSave(req,client,req.body.args||{})});
        }
        if (action === 'pos_trung_tam_v141b') {
            const {posTrungTam}=await import('../../lib/online_trung_tam_v141b.js');
            return res.status(200).json({data:await posTrungTam(client,await identity(req,client,true),req.body.args||{})});
        }
        if (action === 'smartshop_mo_v17') {const {publicShop}=await import('../../lib/online_mua_sam_mo_v17.js');return res.status(200).json({data:await publicShop(req,res,client,req.body.args||{})});}
        if (action === 'khong_gian_khach_v15c') {const {khoiTao}=await import('../../lib/online_khong_gian_v15c.js');return res.status(200).json({data:await khoiTao(req,res,client,req.body.args||{})});}
        if (action === 'khong_gian_preview_v15c') {const {preview}=await import('../../lib/online_khong_gian_v15c.js');return res.status(200).json({data:await preview(client,await docPhienOnlineV2(req,client),req.body.args?.link)});}
        if (action === 'khong_gian_khach_v14b') {const {khongGianKhach}=await import('../../lib/online_khong_gian_v14b.js');return res.status(200).json({data:await khongGianKhach(req,client,req.body.args||{})});}
        if (action === 'the_khach_nhan_dien_v14') {const {theKhachNhanDien}=await import('../../lib/online_the_khach_v14.js');return res.status(200).json({data:await theKhachNhanDien(req,client,req.body.args||{})});}
        if (action === 'the_khach_v13') {const {theKhach}=await import('../../lib/online_the_khach_v13.js');return res.status(200).json({data:await theKhach(req,res,client,req.body.args||{})});}
        if (action === 'tuong_tac_khach_v211') {
            const a=req.body.args||{}, {quyenTuongTac}=await import('../../lib/online_khong_gian_v15c.js');
            const verifiedBam=await quyenTuongTac(req,client,a);
            return res.status(200).json({data:await xuLyTuongTacKhach(client,a,{hubProduction:originChinhThucHub(req),verifiedBam,recheck:verifiedBam?()=>quyenTuongTac(req,client,a):null})});
        }
        if (action === 'dang_nhap_online_v2') return res.status(200).json({data:await dangNhapOnlineV2(req,res,client,createClient)});
        if (action === 'khoi_phuc_online_v2') return res.status(200).json({data:await khoiPhucPhienOnlineV2(req,client)});
        if (action === 'dang_xuat_online_v2') return res.status(200).json({data:await xoaPhienOnlineV2(req,res,client)});
        // Cac API rieng cua V2 bat buoc phien moi, khong fallback ve cookie Warehouse/CRM.
        const v2 = HANH_DONG_ONLINE_V2.has(action) || CO_DAU_PHIEU_ONLINE_V2(req);
        if(v2 && !HANH_DONG_ONLINE_V2.has(action) && action!=='online_v11_staff_choices') throw err('Thao tac khong thuoc Online V2',403);
        const authStart=performance.now(); const u = v2 ? await docPhienOnlineV2(req,client) : await identity(req, client); verifiedForTiming=true;if(trace)trace.add('authorize',performance.now()-authStart); let data; const actionStart=performance.now();
        switch (action) {
            case 'smartshop_quan_ly_v17': {const {adminShop}=await import('../../lib/online_mua_sam_mo_v17.js');data=await adminShop(client,u,req.body.args||{});break;}
            case 'smart_crm_v15b': {const {smartCRM}=await import('../../lib/online_crm_v15b.js');data=await smartCRM(client,u,req.body.args||{});break;}
            case 'ho_so_pos_v141b': {const {hoSoAdmin}=await import('../../lib/online_trung_tam_v141b.js');data=await hoSoAdmin(client,u,req.body.args||{});break;}
            case 'cau_hinh_tb_diem_v141b': {const {cauHinhAdmin}=await import('../../lib/online_trung_tam_v141b.js');data=await cauHinhAdmin(client,u,req.body.args||{});break;}
            case 'khong_gian_v14b': {const {moKhongGian}=await import('../../lib/online_khong_gian_v14b.js');data=await moKhongGian(client,u,req.body.args||{});break;}
            case 'the_khach_nhan_vien_v13': {const {theKhachNhanVien}=await import('../../lib/online_the_khach_v13.js');data=await theKhachNhanVien(client,u,req.body.args||{});break;}
            case 'ai_chinh_sach_quan_ly_v34b1':
            case 'ai_chinh_sach_luu_v34b1':
            case 'ai_chinh_sach_thu_v34b1': {if(!u.admin)throw err('Chỉ quản lý',403);const {xuLyChinhSach}=await import('../../lib/ai_chinh_sach_quan_tri.js');data=await xuLyChinhSach(client,u,action,req.body.args||{});break;}
            case 'ai_ngan_hang_doc_v34b':
            case 'ai_ngan_hang_luu_v34b': {if(!u.admin)throw err('Chỉ quản lý',403);const {xuLyNganHang}=await import('../../lib/ai_ngan_hang_quan_tri.js');data=await xuLyNganHang(client,u,action,req.body.args||{});break;}
            case 'huan_luyen_v19': {
                if(!u.admin)throw err('Chỉ quản lý Online',403);
                const {quanLy19}=await import('../../lib/ai_search_hub/quy_tac_v19.js');
                data=await quanLy19(client,u,req.body.args||{});break;
            }
            case 'hoc_tu_v16': {
                if(!u.admin)throw err('Chỉ quản lý',403);
                const {quanLyTu}=await import('../../lib/ai_search_hub/hoc_v16.js');
                data=await quanLyTu(client,u,req.body.args||{});break;
            }
            case 'cai_dat_ai_doc_v33': {if(!u.admin)throw err('Chỉ quản lý',403);const [d,g]=await Promise.all([docTuDien(client),client.rpc('online_tkn_v2_get_config_v331',{})]);data={...d,nhom_v2:g.error?[]:nhomDangHoatDong(g.data)};break;}
            case 'cai_dat_ai_luu_v33': data=await luuTuDien(client,u,req.body.args||{});break;
            case 'cai_dat_size_doc_v32': if(!u.admin)throw err('Chỉ quản lý được mở cài đặt',403);data=await docCauHinhSize(client);break;
            case 'cai_dat_size_luu_v32': data=await luuCauHinhSize(client,u,req.body.args||{});break;
            case 'identity_v2': data=thongTinOnlineV2(u);break;
            case 'product_suggest_online_v2': {
                const k=String(req.body.args?.keyword??'').trim();
                if(k.length<2||k.length>100){data=[];break;}
                const pattern='%'+k.replace(/[\\%_]/g,ch=>'\\'+ch)+'%';
                const base=()=>client.from('dmhanghoa').select('masp,tensp').eq('active',true).limit(12);
                const results=await Promise.all([base().ilike('masp',pattern),base().ilike('tensp',pattern)]);
                if(results.every(x=>x.error))throw err('Chưa tải được gợi ý sản phẩm',503);
                const seen=new Map();for(const result of results)for(const x of result.data||[])if(x.masp&&!seen.has(x.masp))seen.set(x.masp,{masp:x.masp,tensp:x.tensp});
                data=[...seen.values()].slice(0,20);break;
            }
            case 'tuong_tac_nhan_vien_v211': {
                const args=req.body.args||{};
                if(args.op==='hub_crm_v12'){
                    if(!v2)throw err('Cần phiên Online V2',403);
                    const {goiYHubCRM}=await import('../../lib/ai_search_hub/online_crm_v12.js');
                    data=await goiYHubCRM({req,db:client,u,args,docPhong:xuLyTuongTacNhanVien,docGio:cartDetailV2});
                }else {
                    data=await xuLyTuongTacNhanVien(client,u,args);
                    if(v2&&args.op==='detail'&&data&&typeof data==='object')Object.assign(data,trangThaiHub(req,data.id));
                }
                break;
            }
            case 'identity': data = { id: u.uid, manv: u.manv, name: u.name, admin: u.admin }; break;
            case 'online_v11_admin_ok': data = u.admin; break;
            case 'online_v1_staff_ok': data = true; break;
            case 'online_v11_list': data = await list(client, u); break;
            case 'meta_v15_status': data = { version: 'V1.5.1', meta_send_reply: true, configured: !!(process.env.META_PAGE_ID && process.env.META_PAGE_ACCESS_TOKEN), admin: !!u.admin }; break;
            case 'meta_send_reply': data = await sendMetaReply(client,u,req.body.args||{}); break;
            case 'meta_inbox_list': if (!u.admin) throw err('Chi Admin duoc xem hop thu Messenger trong V1.4A', 403); data = await rows(client.from('online_meta_inbox').select('id,sender_id,message_text,message_type,received_at,page_id').order('received_at',{ascending:false}).limit(100)); break;
            case 'online_v11_staff_choices': {
                if (!u.admin) throw err('Chi Admin duoc phan cong', 403);
                data=(await rows(client.from('dmnhanvien').select('manv,tennv,user_id').eq('trangthai',true).not('user_id','is',null).order('manv'))).map(x=>({manv:x.manv,tennv:x.tennv,uid:x.user_id}));
                if(v2){const seen=new Set(data.map(x=>x.uid));const old=await rows(client.from('admin_users').select('user_id,manv,tenadmin').eq('active',true).eq('is_admin',true));for(const x of old){if(!seen.has(x.user_id)){data.push({manv:x.manv||'ADMIN',tennv:(x.tenadmin||'Admin')+' (giỏ Admin Auth)',uid:x.user_id});seen.add(x.user_id);}}}
                break;
            }
            case 'online_v11_cart_choices': data = await choices(client, u); break;
            case 'online_v11_save': data = await save(client, u, req.body.args || {}); break;
            case 'online_v11_cart_preview': data = await preview(client, u, req.body.args || {}); break;
            case 'stockquick_online_v311': {
                const masp=String(req.body.args?.masp??'').trim().toUpperCase();
                if(!masp||masp.length>100||/[\x00-\x1f]/.test(masp))throw err('Mã sản phẩm không hợp lệ');
                const denNgay=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
                const [snap,hh,kiem,mc,xn]=await Promise.all([
                  client.rpc('online_stockquick_xnt_v311',{p_masps:[masp],p_den_ngay:denNgay,p_tonghop_size:false}),
                  client.from('dmhanghoa').select('masp,tensp,vitrikho1,vitrikho2,treomaucs1,treomaucs2,giale,nhomhang,form').eq('masp',masp).maybeSingle(),
                  client.rpc('rpc_stockquick_kiemton',{p_masp:masp}),
                  client.from('manocanh').select('size,coso').eq('masp',masp),
                  client.rpc('rpc_stockquick_kiemnhap_xn_v1',{p_masp:masp})
                ]);
                if(snap.error||hh.error)throw err('Chưa tải được thông tin tồn kho. Vui lòng thử lại.',503);
                if(!hh.data)throw err('Không tìm thấy sản phẩm',404);
                const sizes=(Array.isArray(snap.data)?snap.data:[]).map(r=>({size:String(r.size??'').trim()||'0',ton_cs1:Number(r.ton_cs1||0),ton_cs2:Number(r.ton_cs2||0),ban_cs1:Number(r.ban_cs1||0),ban_cs2:Number(r.ban_cs2||0),tong_nhap:Number(r.tong_nhap||0),tong_ton:Number(r.tong_ton||0)}));
                const lech={};for(const cs of ['cs1','cs2']){lech[cs]={};for(const [k,v] of Object.entries(kiem.data?.[cs]?.lech||{})){if(/^\d{1,3}$/.test(k)&&Number.isFinite(Number(v)))lech[cs][k]=Number(v);}}
                data={product:hh.data,sizes,lech,manocanh:(mc.data||[]).map(r=>({size:String(r.size),coso:String(r.coso).toLowerCase()})),kiemOk:!kiem.error,mcOk:!mc.error,xnOk:!xn.error,xn:(Array.isArray(xn.data)?xn.data:[]).map(r=>({size:String(r.size??'0').trim().replace(/^size\s+/i,''),from:String(r.from_branch||'').toLowerCase(),to:String(r.to_branch||'').toLowerCase(),qty:Number(r.qty||0)})).filter(r=>['cs1','cs2'].includes(r.from)&&['cs1','cs2'].includes(r.to)),denNgay};break;
            }
            case 'cart_stock_batch_v2': {
                const a=req.body.args||{};
                if(!Array.isArray(a.codes)||a.codes.length<1||a.codes.length>50||!['cs1','cs2'].includes(a.branch)||a.codes.some(x=>typeof x!=='string'||!x.trim()||x.length>100))throw err('Danh sách mã hoặc cơ sở không hợp lệ');
                const codes=[...new Set(a.codes.map(x=>x.trim().toUpperCase()))];
                const result=await client.rpc('online_v2_stock_priced',{p_masps:codes,p_diadiem:a.branch});
                if(result.error)throw err(result.error.message,400);
                data=result.data;break;
            }
            case 'cart_archive_v32b': {
                if(!u.admin)throw err('Chỉ quản lý được xóa giỏ khỏi danh sách',403);
                const list=req.body.args?.items;
                if(!Array.isArray(list)||list.length<1||list.length>30||list.some(x=>!uuid(x?.id)||typeof x.updated_at!=='string'||!Number.isFinite(Date.parse(x.updated_at))))throw err('Danh sách xóa không hợp lệ');
                const result=await client.rpc('online_luu_tru_gio_v32b',{p_uid:u.uid,p_items:list.map(x=>({id:x.id,updated_at:x.updated_at}))});
                if(result.error)throw err(result.error.message,result.error.code==='40001'?409:result.error.code==='42501'?403:400);data=result.data;break;
            }
            case 'cart_delete_v2': {
                if(!u.admin||u.kind!=='admin'||u.trusted)throw err('Chỉ Admin vừa đăng nhập bằng email được xóa giỏ vĩnh viễn',403);
                const list=req.body.args?.items;
                if(!Array.isArray(list)||list.length<1||list.length>30||list.some(x=>!uuid(x?.id)||typeof x.updated_at!=='string'||!Number.isFinite(Date.parse(x.updated_at))))throw err('Danh sách xóa không hợp lệ');
                const result=await client.rpc('online_v2_delete_carts',{p_admin_uid:u.uid,p_items:list.map(x=>({id:x.id,updated_at:x.updated_at}))});
                if(result.error)throw err(result.error.message,result.error.code==='40001'?409:result.error.code==='42501'?403:400);
                data=result.data;break;
            }
            case 'customer_suggest_v2': data=await customerSuggest(client,req.body.args||{});break;
            case 'customer_lookup_v2': data=await customerRead(client,customerCode(req.body.args?.makh));break;
            case 'customer_create_v2': data=await customerCreate(client,u,req.body.args||{});break;
            case 'customer_zalo_v2': data=await customerZalo(client,u,req.body.args||{});break;
            case 'cart_search_v2': data = await cartSearchV2(client,u,req.body.args||{}); break;
            case 'cart_detail_v2': data = await cartDetailV2(client,u,req.body.args?.id); break;
            case 'cart_list': data = await cartList(client, u); break;
            case 'cart_detail': data = await cartDetail(client, u, req.body.args?.id); break;
            case 'cart_save_dynamic_v2': data = await cartSaveDynamic(client,u,req.body.args||{}); break;
            case 'cart_link_dynamic_v2': data = await cartLinkDynamic(client,u,req.body.args||{}); break;
            case 'cart_save': data = await cartSave(client, u, req.body.args || {}); break;
            case 'cart_share': data = await cartAction(client, u, 'share', req.body.args?.id); break;
            case 'cart_revoke': data = await cartAction(client, u, 'revoke', req.body.args?.id); break;
            case 'online_v13_product_search': data = await searchOnlineProducts(client,text(req.body.args?.question,500)); break;
            case 'assist_approve_chat_v33': data=await assistantApprove(client,u,req.body.args||{});break;
            case 'assist_learn_chat_v33': {
                if(!u.admin)throw err('Chỉ quản lý được lưu tri thức hội thoại',403);
                const b=req.body.args||{},id=uuid(b.room),mid=String(b.mid||'');
                if(!id||!/^\d{1,18}$/.test(mid))throw err('Tin nhắn không hợp lệ');
                const d=await xuLyTuongTacNhanVien(client,u,{op:'detail',room:id,payload:{}});
                const m=await rows(client.from('online_tin_nhan').select('id,phong_id,do_ai_gui,nguoi_gui').eq('id',mid).eq('phong_id',id).maybeSingle());
                if(!m?.do_ai_gui||m.nguoi_gui!=='staff'||!d?.gio_id)throw err('Không tìm thấy tin AI',404);
                const question=redactPII(cleanText(b.question,500)),answer=redactPII(cleanText(b.answer,1000));
                if(question.length<5||answer.length<5||b.confirm_general!==true)throw err('Cần câu hỏi và câu trả lời đã tổng quát hóa');
                const rec=await rows(client.from('online_ai_tuvan_history').insert({owner_uid:u.uid,cart_id:d.gio_id,question_redacted:question,product_context:[],intent:pickIntent(question),template_answer:answer,final_answer:answer,feedback:'tot',approved_for_knowledge:false}).select('id').single());
                data=rec;break;
            }
            case 'assist_template': data = await assistantGenerate(client,u,req.body.args||{},false); break;
            case 'assist_ai': data = await assistantGenerate(client,u,req.body.args||{},true); break;
            case 'assist_history': data = await assistantHistory(client,u,req.body.args||{}); break;
            case 'assist_feedback': data = await assistantFeedback(client,u,req.body.args||{}); break;
            case 'assist_approve': data = await assistantApprove(client,u,req.body.args||{}); break;
            default: throw err('Action khong duoc cho phep', 400);
        }
        if(trace)trace.add('action',performance.now()-actionStart);
        return res.status(200).json({ data });
    } catch (e) {
        if(e.retryAfter)res.setHeader('Retry-After',String(e.retryAfter));
        const code=typeof e.code==='string'&&(e.code.startsWith('ONLINE_AUTH_')||e.code==='LOGIN_RATE_LIMITED')?e.code:undefined;
        return res.status(e.status || 500).json({error:e.message || 'Loi server',...(code?{code}:{})});
    }
}
