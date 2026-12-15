// V3.4B.2: independent, server-only policy router. No product search or Gemini for policy answers.
import {docChinhSachCuaHang} from './ai_chinh_sach.js';
const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/đ/g,'d').replace(/[^a-z0-9]+/g,' ').trim();
const has=(s,p)=>(' '+s+' ').includes(' '+p+' ');
const aliases={doi_hang:['doi hang','doi tra','tra hang','doi san pham','doi mau','doi size','doi co','doi duoc','duoc doi','doi khong','doi dc','doi lai','doi sang','hoan tien','lay lai tien','lay tien ve','tra lai tien','khong vua co doi'],bao_hanh:['bao hanh','bong keo','bat chi','bung chi','dut chi','sua chua','sua mien phi'],hang_loi:['hang loi','san pham loi','bi loi','giao sai','gui sai','loi san xuat','hang hong'],tich_diem:['tich diem','tich luy','diem thuong','diem thanh vien','doi diem','dung diem','cong diem','tru diem','diem het han','mot diem','1 diem','diem sinh nhat'],giao_nhan:['giao hang','phi ship','van chuyen','ship','giao nhan','cod'],thanh_toan:['hinh thuc thanh toan','thanh toan bang','co nhan chuyen khoan','co thanh toan','thanh toan the'],gio_mo_cua:['gio mo cua','mo cua luc','dong cua luc','may gio mo','may gio dong','mo cua may gio','dong cua may gio'],dia_chi:['dia chi','shop o dau','cua hang o dau','co so 1 o dau','co so 2 o dau'],khuyen_mai:['khuyen mai','uu dai','chuong trinh giam gia','chuong trinh sale','co sale khong','dang sale','sale gi','giam gia gi','co giam gia khong','co chuong trinh nao','chuong trinh uu dai']};
const fallback='Dạ, em chưa có thông tin chính sách đã công bố phù hợp để xác nhận chính xác. Anh/chị có thể nhờ nhân viên Hoàn Tuyết kiểm tra thêm ạ.';
const result=(answer,source='chinh_sach_v34b2',handoff=false)=>({answer,cards:[],handoff,quick:true,policy:true,source});
export function nhanDienChinhSach(q){
 const n=norm(q);if(!n)return null;
 // Real transaction or explicit human assistance stays with the old flow.
 if(/\b(nhan vien|nguoi that|khieu nai|da chuyen khoan|gui so tai khoan|so tai khoan|giu hang|chot don|dat hang cho|dat don|huy don)\b/.test(n))return null;
 const ds=Object.keys(aliases).filter(k=>aliases[k].some(p=>has(n,p)));
 const productSearch=/\b(tim|gui|xem|chon|goi y)\b.*\b(mau|ao|quan|giay|dep|san pham|hang)\b/.test(n);
 // Keep normal sale-product search and product comparison untouched.
 if(/\b(doi mau|doi size|doi co)\b/.test(n)&&/\b(sang|den|trang|xanh|size [0-9]+)\b/.test(n)&&!/\b(mua|hoa don|chua su dung|da mac|doi hang|doi tra|may ngay)\b/.test(n))return null;
 if(/\b(ao|quan|giay|dep|mau nay|san pham nay)\b/.test(n)&&ds.length===1&&ds[0]==='khuyen_mai'&&!/\b(chuong trinh|chinh sach|uu dai)\b/.test(n))return null;
 if(productSearch&&ds.every(k=>k==='khuyen_mai'||k==='doi_hang'))return null;
 if(/\b(re hon|dat hon|cao cap hon)\b/.test(n)&&ds.every(k=>k==='khuyen_mai'))return null;
 if(ds.length)return {n,ds,custom:false};
 // "doi" by itself is ambiguous (change color/product vs exchange). Require a purchase/return context.
 if(/\b(doi|tra lai)\b/.test(n)&&/\b(mua|da mua|mua ve|mua ben|da mac|chua mac|chua su dung|may ngay|hoa don|khong vua)\b/.test(n))return {n,ds:['doi_hang'],custom:false};
 if(/\b(chinh sach|quy dinh|che do)\b/.test(n))return {n,ds:[],custom:true};
 // Custom topic lookup on general FAQ-like questions, not on normal search/size/price.
 if(!productSearch&&!/\b(size|kg|cm|bao nhieu tien|gia|con hang|het hang|ao|quan|giay|dep)\b/.test(n)&&/\b(co|duoc|khong|the nao|nhu the nao|bao lau|la gi|the nao|bao nhieu|may gio|may ngay)\b/.test(n))return {n,ds:[],custom:true,optional:true};
 return null;
}
export async function traLoiChinhSach(db,job,deadline=Date.now()+2500){
 const intent=nhanDienChinhSach(job.cau_hoi);if(!intent)return null;
 const {n,ds,custom,optional}=intent;
 if(Date.now()>=deadline)return optional?null:result(fallback,'chinh_sach_loi_v34b2');
 // Public album is online; do not apply CS1/CS2-only offers to the online customer.
 const branch=!/\b(online|ca hai|2 co so|hai co so)\b/.test(n)&&!(/\b(co so|cs)\s*1\b/.test(n)&&/\b(co so|cs)\s*2\b/.test(n))?/\b(co so|cs)\s*([12])\b/.exec(n):null;const scope=branch?'cs'+branch[2]:'online';
 const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),Math.max(1,Math.min(2500,deadline-Date.now())));
 let data;try{data=await docChinhSachCuaHang(db,{pham_vi:scope,signal:ac.signal});}catch{return optional?null:result(fallback,'chinh_sach_loi_v34b2');}finally{clearTimeout(timer);}
 const rows=data.du_lieu.filter(x=>x.pham_vi==='tat_ca'||x.pham_vi===scope);
 // Exact topic or known alias; matching custom topics requires whole words and at least two words.
 const matches=(x,k)=>x.chu_de===k||aliases[k]?.some(a=>has(norm(x.chu_de),a));
 const selected=rows.filter(x=>ds.some(k=>k==='khuyen_mai'?x.loai==='khuyen_mai':x.loai==='chinh_sach'&&matches(x,k))||custom&&[norm(x.chu_de),norm(x.tieu_de)].some(p=>p.split(' ').length>=2&&p.length>=5&&has(n,p)));
 if(!selected.length){if(optional)return null;return result(ds.length===1&&ds[0]==='khuyen_mai'?'Dạ, em chưa thấy chương trình khuyến mại đã công bố đang hiệu lực cho phạm vi anh/chị hỏi. Giá từng mẫu vẫn cần kiểm tra theo hệ thống bán hàng ạ.':custom&&!ds.length?'Dạ, anh/chị muốn hỏi chính sách đổi hàng, bảo hành, tích điểm hay nội dung nào khác ạ?':fallback);}
 const missing=ds.filter(k=>!selected.some(x=>k==='khuyen_mai'?x.loai==='khuyen_mai':x.loai==='chinh_sach'&&matches(x,k)));
 const prefix=branch?`Dạ, thông tin công bố áp dụng tại Cơ sở ${branch[2]} (không tự áp dụng cho đơn Online):\n`:'Dạ, chính sách/ưu đãi hiện hành của Hoàn Tuyết:\n';
 const blocks=selected.map(x=>`${x.tieu_de}: ${x.noi_dung}${x.dieu_kien?'\nĐiều kiện: '+x.dieu_kien:''}`);
 const extra=(selected.some(x=>x.loai==='khuyen_mai')?'\nƯu đãi trên để tham khảo; shop cần xác nhận điều kiện và giá thực tế trước khi mua.':'')+(missing.length?'\nCác nội dung còn lại em chưa có chính sách công bố để xác nhận ạ.':'');
 // Completion RPC accepts at most 1000 chars. Never cut off conditions or silently omit selected rules.
 const answer=prefix+blocks.join('\n\n')+extra;
 if(answer.length>1000)return result('Dạ, em đã tìm được thông tin công bố nhưng nội dung và điều kiện khá dài. Anh/chị muốn hỏi cụ thể phần nào để em kiểm tra hoặc nhờ nhân viên giải thích đầy đủ ạ?');
 return result(answer);
}
