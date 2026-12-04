// SQ V4.16 - Nhận mã từ tiêu đề B1/B2, chỉ chuẩn bị form phiếu mới.
import { supabase } from './supabaseClient.js';
import { tinhKhuyenMai } from './khuyenmai.js';

let daNap = false;
const trang = {cs1:'ccn1v2cs1.html', cs2:'ccn2v1cs2.html'};
const layO = id => document.getElementById(id);
const tien = v => parseInt(String(v ?? '').replace(/[.,\s]/g, ''), 10) || 0;

export function laPhieuTuStockQuick(coso) {
    const p = new URLSearchParams(location.search);
    return !!trang[coso] && location.pathname.split('/').pop() === trang[coso]
        && p.get('tu_stockquick') === '1' && p.get('diadiem') === coso
        && !p.has('sohd') && !!String(p.get('masp') || '').trim();
}

function formTrong(coso) {
    return layO('hd_state')?.value === 'moi'
        && layO('diadiem')?.value === coso
        && !window.dangXemHoaDon && !window.dangSuaHoaDon
        && !window.dangLuu && !layO('masp')?.readOnly && !layO('masp')?.disabled
        && !layO('masp')?.value.trim() && !layO('size')?.value.trim()
        && !document.querySelector('#bangketqua tbody tr')
        && !Object.keys(window.bangKetQua || {}).length;
}

export async function napMaChuyenTuStockQuick(coso) {
    if (daNap || !laPhieuTuStockQuick(coso)) return;
    const ma = String(new URLSearchParams(location.search).get('masp') || '').trim().toUpperCase();
    if (!formTrong(coso)) {
        alert('Không tự nạp mã: phiếu không ở trạng thái mới/trống hoặc sai cơ sở.');
        return;
    }
    daNap = true;
    const masp = layO('masp'), size = layO('size');
    if (!masp || !size || !layO('soluong')) return;
    try {
        // Cache có thể chỉ chứa một phần danh mục; tra chính xác mã nếu thiếu.
        let sp = Object.prototype.hasOwnProperty.call(window.sanPhamData || {}, ma)
            ? window.sanPhamData[ma] : null;
        if (!sp) {
            const {data, error} = await supabase.from('dmhanghoa').select('*').eq('masp', ma).maybeSingle();
            if (error) throw error;
            sp = data;
        }
        if (!sp || String(sp.masp || '').trim().toUpperCase() !== ma) throw new Error('Không tìm thấy mã sản phẩm ' + ma);
        // Không ghi đè nếu người dùng đã bắt đầu thao tác lúc đang tra mã.
        if (!formTrong(coso)) return;
        window.sanPhamData ||= {};
        Object.defineProperty(window.sanPhamData, ma, {value:sp, writable:true, configurable:true, enumerable:true});
        const gia = Math.round(tien(sp.giale));
        const km = tinhKhuyenMai(sp, gia) || 0;
        const set = (id, v) => {const el = layO(id); if (el) el.value = v;};
        masp.value = ma;
        set('soluong', '1');
        set('dvt', sp.dvt || '');
        set('gia', gia.toLocaleString());
        set('khuyenmai', km.toLocaleString());
        set('thanhtien', (gia-km).toLocaleString());
        set('vitri', (coso === 'cs1' ? sp.vitrikho1 : sp.vitrikho2) || '');
        size.value = '';
        window.masp_last = ma;
        window.closePopupMasp?.();
        window.hienThiAnhSanPhamTuMasp?.();
        size.focus();
        size.select?.();
        // KHÔNG phát Enter tại masp: luồng cũ có thể tự thêm size 0.
        // Enter tại size tiếp tục chạy chuyenFocus/themVaoBang như khi nhập tay.
    } catch (err) {
        console.warn('[CCN StockQuick] Không nạp được mã:', err);
        if (formTrong(coso)) {masp.value = ma; masp.focus(); masp.select?.();}
        alert('Không tự tải được thông tin sản phẩm. Kiểm tra mã rồi nhập lại theo cách thông thường.');
    }
}
