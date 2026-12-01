# Chạy tại thư mục repo; không tự ghi đè nếu mã nguồn khác điểm chèn.
from pathlib import Path
import sys
p=Path(sys.argv[1] if len(sys.argv)>1 else 'scripts/stockQuickPopup.js')
s=p.read_text(encoding='utf-8-sig')
if 'cdv3Loading' in s: raise SystemExit('Đã có V3, dừng.')
ops = [('  .sq-red { color:#dc2626; font-weight:700; }\n', '  .sq-stock-popup td.sq-cdv3-open {cursor:pointer;color:#a40000;font-weight:bold;text-decoration:underline;}\n  .sq-red { color:#dc2626; font-weight:700; }\n'), ('          <td class="num sq-col-k1">\n', '          <td class="num sq-col-k1${isAdmin && Number(r.ton_cs1 || 0) < 0 ? " sq-cdv3-open" : ""}" ${isAdmin && Number(r.ton_cs1 || 0) < 0 ? \'data-cdv3-coso="cs1" tabindex="0" role="button" title="Bấm để phân tích tồn âm V3"\' : ""}>\n'), ('          <td class="num sq-col-k2">\n', '          <td class="num sq-col-k2${isAdmin && Number(r.ton_cs2 || 0) < 0 ? " sq-cdv3-open" : ""}" ${isAdmin && Number(r.ton_cs2 || 0) < 0 ? \'data-cdv3-coso="cs2" tabindex="0" role="button" title="Bấm để phân tích tồn âm V3"\' : ""}>\n'), ('    // bind click dòng size mở sản phẩm cùng nhóm\n', "    // V3.2: chỉ nạp module khi admin bấm ô tồn âm; giữ nguyên thao tác dòng size khác.\n    let cdv3Loading = false;\n    const cdv3Cell = e => e.target.closest?.('[data-cdv3-coso]');\n    const cdv3Stop = e => { if (cdv3Cell(e)) e.stopPropagation(); };\n    popup.addEventListener('pointerup', cdv3Stop, true);\n    popup.addEventListener('pointerdown', cdv3Stop, true);\n    const cdv3Open = async e => {\n      const td = cdv3Cell(e);\n      if (!td || (e.type === 'keydown' && !['Enter',' '].includes(e.key))) return;\n      e.preventDefault(); e.stopPropagation();\n      if (cdv3Loading) return;\n      cdv3Loading = true;\n      try {\n        await import('/scripts/can_doi_ton_kho_v3.js?v=31');\n        await import('/scripts/can_doi_ton_kho_popup_v3.js?v=31');\n        if (popup.isConnected) await window.CanDoiTonKhoPopupV3.mo(popup, masp, td.dataset.cdv3Coso.toUpperCase() + ' / size ' + td.closest('tr').dataset.size);\n      } catch (err) { alert('Không mở được phân tích V3: ' + err.message); }\n      finally { cdv3Loading = false; }\n    };\n    popup.addEventListener('click', cdv3Open, true);\n    popup.addEventListener('keydown', cdv3Open, true);\n\n    // bind click dòng size mở sản phẩm cùng nhóm\n")]
for old,new in ops:
    if s.count(old)!=1: raise SystemExit('Không khớp điểm chèn, không thay đổi file: '+old[:100])
    s=s.replace(old,new,1)
backup=p.with_suffix('.js.truoc_v3.bak')
if backup.exists(): raise SystemExit('File backup đã tồn tại, dừng.')
backup.write_bytes(p.read_bytes())
p.write_text(s,encoding='utf-8')
print('Đã chèn V3. Backup:',backup)
