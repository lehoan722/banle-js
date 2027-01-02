// Adapter nhỏ cho bảng size dùng chung MenuComponent, không mount menu, không tạo QR.
export function khoiTaoChonSizeKiemBayMau({input,popup,coTheChon,onPick}) {
  const rows = window.MenuComponent?.getSizeRows?.() || [];
  for (const row of rows) {
    const button = document.createElement('button');
    button.type = 'button';
    button.tabIndex = -1;
    row.forEach(value => {
      const span = document.createElement('span');
      span.textContent = value;
      button.append(span);
    });
    button.addEventListener('click', () => {
      if (!coTheChon()) return;
      input.value = row[0];
      void onPick();
    });
    popup.append(button);
  }
  function dong() { popup.hidden = true; }
  function mo() { if (rows.length && coTheChon()) popup.hidden = false; }
  input.addEventListener('focus', mo);
  input.addEventListener('click', mo);
  input.addEventListener('keydown', e => { if (e.key === 'Escape') dong(); });
  popup.addEventListener('mousedown', e => e.preventDefault());
  document.addEventListener('pointerdown', e => {
    if (e.target !== input && !popup.contains(e.target)) dong();
  });
  return {mo,dong};
}
