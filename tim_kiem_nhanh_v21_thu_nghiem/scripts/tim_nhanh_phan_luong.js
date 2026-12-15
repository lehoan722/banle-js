// V2.1 C1: phan luong cuc bo, khong goi API, khong tai AI.
export function phanLuong(raw, cheDo='auto') {
  const q=String(raw??'').trim();
  if(!q)return 'rong';
  if(cheDo==='code')return 'ma';
  if(cheDo==='ai'||cheDo==='fast')return 'mo_ta';
  // Tat ca ma mot cum (ke ca polo, jean, ma sai) giu duong ma goc.
  // Cum tu mo ta co khoang trang; ma bat thuong co the chon Ma SP.
  return /\s/u.test(q)&&/\p{L}/u.test(q)?'mo_ta':'ma';
}
