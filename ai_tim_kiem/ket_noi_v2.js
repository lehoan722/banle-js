import {taoTimKiem,locUngVien,xepHangKetHop} from "./tim_san_pham.js?v=smart12";
import {docDieuKien,docMoTaCoCauTruc,nhanDienNhomChinh,chuanMoTaThiGiac} from "./dieu_kien_v2.js?v=smart12";
let boMayAiV2=null;
export async function timMoTaAiV2(raw,ctx){
  const {state,$,norm,validBranch,toast,invalidateLookup,thoatAiV2,laMoTaAi,applyPendingConfig,clearSourceForManualFilter,renderGroups,renderSizes,renderModes,clearResults,setLoading,baoAiV2,SIZE_LIST,supabase}=ctx;
  const q=String(raw??'').trim();if(!q)return;
  if(!validBranch()){toast("Không xác định được cơ sở đăng nhập.");return;}
  if(q.length>240){toast("Mô tả tối đa 240 ký tự.");return;}
  invalidateLookup();thoatAiV2();
  const version=ctx.requestVersion, conHieuLuc=()=>version===ctx.requestVersion&&validBranch()&&laMoTaAi($("codeInput")?.value)&&String($("codeInput").value).trim()===q;
  applyPendingConfig();clearSourceForManualFilter();
  // Mô tả mới không mang theo size/màu/form/giá của lần tìm trước.
  state.group="";state.mainGroup="";state.size="";state.form="";state.color="";state.referencePrice=0;state.mode="similar";
  $("formSelect").value="";$("colorSelect").value="";$("refPrice").value="";
  renderGroups();renderSizes();renderModes();clearResults("Đang tìm bằng mô tả AI…");
  ctx.aiDangTao=true;setLoading(true,false);baoAiV2("Đang phân tích mô tả sản phẩm…");
  try{
    if(!conHieuLuc())return;
    const coCauTruc=docMoTaCoCauTruc(q,state.colors,state.groups);
    const nhomChinh=nhanDienNhomChinh(q,state.groups);
    let n;
    if(coCauTruc){
      // NULL la yeu cau tim toan bo danh muc trong cac nhom da nhan dien, KHONG phai mang rong.
      n={candidates:null,nhomAi:coCauTruc.nhomAi,size:coCauTruc.size,loaiKey:'',coCauTruc:true};
      baoAiV2("Tìm theo dữ liệu V2: đang kiểm tra toàn bộ nhóm hàng…");
    }else{
      baoAiV2("Đang nạp bộ tìm văn bản V3…");
      if(!boMayAiV2)boMayAiV2=(ctx.taoTimKiem||taoTimKiem)(supabase);
      n=await boMayAiV2.timBangVanBan(chuanMoTaThiGiac(q),{hybrid:nhomChinh.length>0,conHieuLuc,baoTienDo:msg=>{if(conHieuLuc())baoAiV2(msg);}});
    }
    if(!conHieuLuc())return;
    if(!n.coCauTruc&&nhomChinh.length){
      if(ctx.dynamicVersion===null)throw Error('Cần cấu hình nhóm động V2.');
      baoAiV2('Đang lấy đủ nhóm V2 và chấm điểm hình ảnh…');
      const ranked=await xepHangKetHop(supabase,{nhomChinh,nhomHoatDong:state.groups.map(x=>norm(x.manhom)),candidates:n.candidates,vectors:n.vectors,configVersion:ctx.dynamicVersion});
      if(!conHieuLuc())return;
      // Bo vector khoi phien sau khi cham diem; chi giu ma va tang.
      n={...n,vectors:undefined,candidates:ranked.ung_vien,nhomAi:[],hybrid:true,nhomChinh,nhomTuongDuong:ranked.nhom_tuong_duong||[],configVersion:ctx.dynamicVersion};
    }
    if(!n.coCauTruc&&!n.candidates.length){clearResults("Không có ứng viên AI cho mô tả này.");baoAiV2("AI không tìm được ứng viên; thử mô tả khác.");return;}
    // Taxonomy groups are a constraint only when V3 identified a type with a valid mapping.
    const active=new Set(state.groups.map(x=>norm(x.manhom)));
    const dk=coCauTruc||docDieuKien(q,state.colors);
    const nhomNhanDien=n.hybrid?[]:(n.nhomAi?.length?n.nhomAi:dk.nhomAi);
    const nhomAi=nhomNhanDien.filter(x=>active.has(norm(x)));
    if(nhomNhanDien.length&&!nhomAi.length){clearResults("Nhóm AI chưa có ánh xạ hợp lệ trong cấu hình V2.");baoAiV2("Kiểm tra cấu hình nhóm hàng trước khi tìm lại.");return;}
    ctx.aiPhien={...n,nhomAi,query:q,daGhi:new Set(),tangTheoMa:n.hybrid?new Map(n.candidates.map(x=>[norm(x.masp),x.tang])):null};
    if(nhomAi.length===1){state.group=nhomAi[0];state.mainGroup=ctx.mainKeyForGroup(state.group);}
    state.size=SIZE_LIST.includes(String(n.size))?String(n.size):"";
    if(!state.size&&dk.size)state.size=dk.size;
    state.color=dk.mau;state.form=dk.form;
    $("colorSelect").value=state.color;$("formSelect").value=state.form;
    if(dk.gia){state.mode=dk.gia.mode;state.referencePrice=dk.gia.ref;$("refPrice").value=String(dk.gia.ref);}
    renderGroups();renderSizes();renderModes();$("codeInput").blur();setLoading(false);ctx.aiDangTao=false;
    await timTrangAiV2(true,ctx);
  }catch(e){if(conHieuLuc()){console.error(e);clearResults("Không chạy được tìm mô tả AI. Nhập mã hoặc khóa tìm nhanh để tiếp tục.");baoAiV2("Lỗi AI: "+(e.message||e));toast("Lỗi AI: "+(e.message||e),6000);}}
  finally{if(version===ctx.requestVersion){ctx.aiDangTao=false;setLoading(false);}}
}
export async function timTrangAiV2(reset=true,ctx){
  const {state,$,norm,validBranch,applyPendingConfig,clearResults,setLoading,baoAiV2,normalizeFastRows,supabase,businessDate,getXaHangSuggestions,attachXaHangSuggestions,renderProducts,toast}=ctx;
  const n=ctx.aiPhien;if(!n||!validBranch()||state.loading)return;
  if(reset)applyPendingConfig();
  if(n.hybrid&&String(n.configVersion)!==String(ctx.dynamicVersion)){clearResults("Cấu hình nhóm vừa đổi. Bấm tìm lại mô tả để cập nhật Hybrid.");return;}
  if(state.mainGroup&&!state.group){clearResults("Chọn nhóm nhỏ hoặc nhập lại mô tả để tìm toàn bộ nhóm.");return;}
  const active=new Set(state.groups.map(x=>norm(x.manhom)));
  const allowed=n.nhomAi.length?n.nhomAi.filter(g=>active.has(norm(g))):[...active];
  if(!allowed.length){clearResults("Không có nhóm AI đang hoạt động trong cấu hình V2.");return;}
  if(ctx.dynamicVersion===null){clearResults("AI cần cấu hình nhóm động V2. Tìm mã vẫn hoạt động.");return;}
  if(state.mode==="discount"&&!state.size){clearResults("Chọn size để xem hàng giảm giá theo nghiệp vụ V2.");baoAiV2("AI: chọn size để tìm giảm giá.");return;}
  if(["cheaper","premium"].includes(state.mode)&&!(state.referencePrice>0)){clearResults("Nhập giá mốc để so sánh.");baoAiV2("AI: nhập giá mốc (giá mác như V2).");return;}
  const version=++ctx.requestVersion,off=reset?0:state.offset;
  if(reset)clearResults("Đang lọc ứng viên theo nghiệp vụ V2…");
  setLoading(true,reset);baoAiV2(n.coCauTruc?"Đang tìm toàn bộ hàng đúng nhóm, màu và size…":"Đang kiểm tra tồn sau kiểm và bộ lọc…");
  try{
    const raw=normalizeFastRows(await locUngVien(supabase,{candidates:n.candidates,hybrid:!!n.hybrid,cs:state.diadiem,size:state.size,nhom:state.group,nhomAi:allowed,form:state.form,mau:state.color,mode:state.mode,ref:state.referencePrice,offset:off,limit:40,configVersion:ctx.dynamicVersion,denNgay:businessDate()}));
    if(version!==ctx.requestVersion||ctx.aiPhien!==n)return;
    const total=Number(raw[0]?.total_count||0);
    const xaMap=state.mode!=="discount"&&raw.length?await getXaHangSuggestions({supabase,masps:raw.map(x=>x.masp),denNgay:businessDate()}).catch(()=>new Map()):null;
    if(version!==ctx.requestVersion||ctx.aiPhien!==n)return;
    const rows=(xaMap?attachXaHangSuggestions(raw,xaMap):raw).map(x=>n.hybrid?{...x,__tang_ai:n.tangTheoMa.get(norm(x.masp))}:x);
    if(reset)state.products=rows;else{const seen=new Set(state.products.map(x=>norm(x.masp)));state.products=state.products.concat(rows.filter(x=>!seen.has(norm(x.masp))));}
    state.offset=off+raw.length;state.total=reset?total:(total||state.total);
    if(!raw.length)state.offset=state.total; // stop empty-page retries after live stock changes
    renderProducts({reset,rows});
    if(reset&&!rows.length)clearResults(n.coCauTruc?"Không có hàng theo điều kiện đã chọn.":"Không có ứng viên AI còn hàng theo điều kiện đã chọn.");
    $("resultCount").textContent=`${state.products.length}/${state.total} · ${n.coCauTruc?"V2":n.hybrid?"Hybrid":"AI"}`;
    $("btnMore").textContent="Tải thêm sản phẩm AI";$("btnMore").style.display=state.offset<state.total?"block":"none";$("btnMore").dataset.aiMore=state.offset<state.total?"1":"0";
    baoAiV2(`${n.coCauTruc?"V2 · toàn bộ nhóm phù hợp":n.hybrid?`Hybrid · nhóm ${n.nhomChinh.join(", ")} · nhóm tương đương ${n.nhomTuongDuong.join(", ")||"–"}`:"AI V3"} · ${state.size?'size '+state.size:'mọi size còn hàng'}${["cheaper","premium"].includes(state.mode)?' · giá mốc theo giá mác V2':''}${n.coCauTruc?' · lọc theo dữ liệu hàng hóa':' · kết quả tương đồng, cần xem ảnh xác nhận đặc điểm'}.`);
  }catch(e){if(version===ctx.requestVersion){console.error(e);if(reset)clearResults("Không tải được ứng viên AI.");baoAiV2("Lỗi lọc AI: "+(e.message||e));toast("Lỗi lọc AI: "+(e.message||e),6000);}}
  finally{if(version===ctx.requestVersion){setLoading(false,reset);}}
}
