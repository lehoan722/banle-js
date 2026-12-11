const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export default async function handler(req, res) {
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
  res.setHeader('Referrer-Policy','no-referrer');
  const { code, oa_id, error, error_description } = req.query||{};

  if (error) {
    return res.status(400).send(`
      <h3>Lỗi Zalo OAuth</h3>
      <p>${esc(error)}</p>
      <p>${esc(error_description)}</p>
    `);
  }

  if (!code) {
    return res.status(400).send("Không có code từ Zalo");
  }

  return res.status(200).send(`
    <h3>Lấy code thành công</h3>
    <p>Copy đoạn code dưới đây:</p>
    <textarea style="width:100%;height:120px;">${esc(code)}</textarea>
    <p>OA ID: ${esc(oa_id)}</p>
  `);
}
