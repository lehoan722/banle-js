import {phanTich,khopUngVien} from './ai_nhan_dien_nhu_cau.js?v=c1-1';
let kho=null,thoiDiem=0;
export async function docMoTa(supabase,raw,nhom,mau){
  if(!kho||Date.now()-thoiDiem>300000){const {data,error}=await supabase.rpc('dictionary_lay_tu_dien');if(error||!Array.isArray(data))throw Error('Không đọc được từ điển V3: '+(error?.message||'dữ liệu không hợp lệ'));kho=data;thoiDiem=Date.now();}
  return phanTich(raw,{nhom,mau,tuDien:kho});
}
export function locUngVien(rows,dk){return rows.filter(x=>khopUngVien(x,dk));}
