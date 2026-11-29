import { tinhKhuyenMai } from "./khuyenmai.js";

// Chỉ đổi phần hiển thị. Không sửa state sản phẩm, tồn kho hoặc giá Sang bán.
const format = n => Number(n).toLocaleString("vi-VN") + " đ";
const key = s => String(s ?? "").trim().toUpperCase();
const BATCH = 50;
export async function hienThiGiaKhuyenMai(supabase, cards) {
  try {
    const targets = cards.map(card => ({card, price:card.querySelector("[data-ht-gia-mac]"), masp:card.dataset.card})).filter(x=>x.price && x.masp);
    const codes = [...new Set(targets.map(x=>x.masp))];
    if (!codes.length) return;
    const dataMap = new Map();
    for (let i=0;i<codes.length;i+=BATCH) {
      const {data,error}=await supabase.from("dmhanghoa").select("masp,khuyenmai").in("masp",codes.slice(i,i+BATCH));
      if(error) throw error;
      for(const row of data||[]) dataMap.set(key(row.masp),row);
    }
    for(const {card,price,masp} of targets) {
      // Bỏ qua thẻ cũ nếu người dùng đã đổi điều kiện tìm kiếm.
      if(!card.isConnected || !price.isConnected || !dataMap.has(key(masp))) continue;
      const raw=price.dataset.htGiaMac;
      if(raw==null || raw.trim()==="") continue;
      const gia=Number(raw);
      if(!Number.isFinite(gia)||gia<0) continue;
      const km=tinhKhuyenMai(dataMap.get(key(masp)),gia);
      if(!Number.isFinite(km)) continue;
      const net=Math.max(0,gia-km);
      if(net>=gia) continue;
      const old=document.createElement("del");old.className="ht-price-old";old.textContent=format(gia);
      const current=document.createElement("span");current.className="ht-price-net";current.textContent=format(net);
      price.classList.add("ht-price-dual");
      price.replaceChildren(old,current);
      price.title="Giá niêm yết và giá sau khuyến mại cơ bản (không gồm xả hàng)";
    }
  } catch(error) {
    // Không đoán mức KM khi không đọc được danh mục. Giữ giá gốc, tìm kiếm vẫn chạy.
    console.warn("[TimKiemNhanh Gia KM] Không tải được khuyến mại:",error);
  }
}
