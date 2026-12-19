// Giá trên thẻ V2 = giá mác trừ khuyến mại cơ bản. Không cộng gợi ý xả hàng.
import {tinhKhuyenMai} from "./khuyenmai.js";

export function docGiaV2(chuoi) {
  const s=String(chuoi??"").trim().replace(/\s*[đ₫]$/i,"");
  if(!/^(?:\d+|\d{1,3}(?:\.\d{3})+|\d{1,3}(?:,\d{3})+)$/.test(s))return null;
  const n=Number(s.replace(/[.,]/g,""));
  return Number.isSafeInteger(n)&&n>=0?n:null;
}
export function docKhoangGiaV2(tu,den) {
  const min=docGiaV2(tu),max=docGiaV2(den);
  if(min===null||max===null)return {loi:"Nhập đủ hai mức giá bằng đồng, ví dụ 500.000 và 700.000."};
  if(min>max)return {loi:"Từ giá phải nhỏ hơn hoặc bằng Đến giá."};
  return {min,max};
}
export function trongKhoangGiaV2(gia,{min,max}){
  return Number.isFinite(gia)&&gia>=min&&gia<=max;
}
const ma=x=>String(x??'').trim().toUpperCase();
export async function locTrangTheoGia(db,rows,khoang) {
  // KM không tăng giá. Đọc theo lô, chỉ lấy mã còn khả năng khớp.
  const list=rows.filter(x=>x.giale!=null&&String(x.giale).trim()&&Number.isFinite(+x.giale)&&+x.giale>=khoang.min);
  if(!list.length)return [];
  const codes=[...new Set(list.map(x=>x.masp))];
  const {data,error}=await db.from("dmhanghoa").select("masp,khuyenmai").in("masp",codes);
  if(error)throw error;
  const map=new Map((data||[]).map(x=>[ma(x.masp),x]));
  const result=[];
  for(const sp of list){
    const km=map.get(ma(sp.masp));
    if(!km||km.khuyenmai===undefined)throw Error("Chưa đọc đủ giá khuyến mại.");
    const g=Number(sp.giale),net=Math.max(0,g-tinhKhuyenMai(km,g));
    if(trongKhoangGiaV2(net,khoang))result.push({...sp,__giaLoc:net});
  }
  return result;
}

// Con trỏ của RPC đếm các dòng gốc, độc lập với số thẻ qua lọc.
// Đọc tiếp khi một trang không khớp. Không đổi thứ tự xếp hạng V2.
export async function docTrangKhoangGia({db,khoang,doc,offset,daCo,conHieuLuc,tienDo}){
  for(;;){
    if(!conHieuLuc())return null;
    const raw=await doc(offset);
    if(!conHieuLuc())return null;
    if(!Array.isArray(raw))throw Error("Không đọc được trang V2.");
    if(!raw.length)return {rows:[],offset,total:offset};
    const total=Number(raw[0].total_count);
    if(!Number.isSafeInteger(total)||total<0)throw Error("Thiếu số lượng kết quả V2.");
    const rows=await locTrangTheoGia(db,raw,khoang);
    if(!conHieuLuc())return null;
    const next=offset+raw.length;
    const unique=rows.filter(x=>{
      const k=ma(x.masp);
      if(!k||daCo.has(k))return false;
      daCo.add(k);return true;
    });
    if(unique.length||next>=total)return {rows:unique,offset:next,total};
    offset=next;
    tienDo(offset,total);
  }
}
