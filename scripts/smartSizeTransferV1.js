// SMART SIZE TRANSFER V1.0 — only used when pressing Sang bán.
const upper = v => String(v ?? "").trim().toUpperCase();
export function normalizeSaleItems(rows, products, groups, branch) {
  const dia = upper(branch);
  if (!["CS1", "CS2"].includes(dia)) throw new Error("Không xác định được cơ sở bán.");
  const byCode = new Map();
  for (const p of products) {
    const key = upper(p.masp);
    if (byCode.has(key)) throw new Error(`Danh mục trùng mã ${key}.`);
    byCode.set(key, p);
  }
  const byGroup = new Map();
  for (const g of groups) {
    const key = upper(g.manhom);
    if (byGroup.has(key)) throw new Error(`Danh mục trùng nhóm ${key}.`);
    byGroup.set(key, g);
  }
  return rows.map(r => {
    const p = byCode.get(upper(r.masp));
    if (!p) throw new Error(`Không tải được danh mục ${r.masp}.`);
    let managed = upper(p.chungloai) === "GD" || p.quanlykichco === true;
    if (!managed) {
      if (p.quanlykichco !== false && p.quanlykichco !== null) throw new Error(`Chưa rõ quản lý size của ${r.masp}.`);
      const group = upper(p.nhomhang);
      const g = byGroup.get(group);
      if (group && !g) throw new Error(`Chưa xác định được nhóm ${group} của ${r.masp}.`);
      if (g && g.quanlysize) {
        const scope = upper(g.diadiem);
        if (!["ALL", "CS1", "CS2"].includes(scope)) throw new Error(`Chưa rõ cơ sở quản size của nhóm ${group}.`);
        managed = scope === "ALL" || scope === dia;
      }
    }
    const size = managed ? String(r.size ?? "").trim() : "0";
    if (managed && !/^(38|39|4[0-8])$/.test(size)) throw new Error(`${r.masp}: cần chọn size hợp lệ trước khi sang bán.`);
    return {row_id:r.id, masp:r.masp, size, soluong:Number(r.soluong||1)};
  });
}
async function read(query) {
  const {data,error} = await query;
  if (error || !Array.isArray(data)) throw new Error(error?.message || "Không tải được danh mục.");
  return data;
}
export async function prepareSaleItems(db, rows, branch) {
  const codes = [...new Set(rows.map(r=>String(r.masp??"").trim()))];
  if (!codes.length || codes.some(c=>!c)) throw new Error("Thiếu mã sản phẩm.");
  const products = [];
  for (let i=0;i<codes.length;i+=100) {
    products.push(...await read(db.from("dmhanghoa").select("masp,chungloai,quanlykichco,nhomhang").in("masp",codes.slice(i,i+100))));
  }
  const groups=[];
  if (products.some(p=>upper(p.chungloai)!=="GD" && p.quanlykichco!==true && upper(p.nhomhang))) {
    for(let offset=0;;offset+=500) {
      const page=await read(db.from("dmnhomhang").select("manhom,quanlysize,diadiem").order("manhom").range(offset,offset+499));
      groups.push(...page);
      if(page.length<500)break;
    }
  }
  return normalizeSaleItems(rows,products,groups,branch);
}
