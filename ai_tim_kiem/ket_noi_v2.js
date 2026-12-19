import {taoTimKiem,locNhom,docNhomHienHanh} from "./tim_san_pham.js?v=smart13";
import {phanTichMoTa} from "./phan_tich_nhom_v13.js?v=smart13";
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
    // Chi luong AI moi doc cau hinh va danh muc nhom hien hanh.
    if(ctx.checkDynamicConfig){await ctx.checkDynamicConfig();if(!conHieuLuc())return;applyPendingConfig();}
    if(ctx.dynamicVersion===null)throw Error('Cần cấu hình nhóm động V2.');
    const configVersion=ctx.dynamicVersion,cs=state.diadiem;
    const groups=await docNhomHienHanh(supabase,cs,configVersion);if(!conHieuLuc())return;
    const dk=phanTichMoTa(q,groups,state.colors);
    if(!dk){clearResults('Chưa xác định nhóm hàng đang hoạt động. Hãy mô tả rõ hơn hoặc chọn nhóm V2.');baoAiV2('Không tìm ngoài nhóm.');return;}
    let n={...dk,vectors:null,loaiKey:'',configVersion,cs,query:q,daGhi:new Set(),candidates:[],hybrid:!dk.coCauTruc};
    if(!dk.coCauTruc){
      baoAiV2('Đang chuẩn bị xếp hạng hình ảnh trong nhóm '+dk.nhomAi.join(', ')+'…');
      if(!boMayAiV2)boMayAiV2=(ctx.taoTimKiem||taoTimKiem)(supabase);
      const v=await boMayAiV2.taoVectorTrongNhom(dk.moTaThiGiac,{conHieuLuc,baoTienDo:msg=>{if(conHieuLuc())baoAiV2(msg);}});
      if(!conHieuLuc())return;
      n={...n,vectors:v.vectors,loaiKey:(v.nhomTax||[]).some(g=>dk.nhomAi.includes(norm(g)))?v.loaiKey:''};
    }
    if(!conHieuLuc())return;
    ctx.aiPhien=n;
    if(dk.nhomAi.length===1){state.group=dk.nhomAi[0];state.mainGroup=ctx.mainKeyForGroup(state.group);}
    state.size=SIZE_LIST.includes(String(dk.size))?String(dk.size):'';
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
  if(String(n.configVersion)!==String(ctx.dynamicVersion)||n.cs!==state.diadiem){clearResults("Cấu hình nhóm vừa đổi. Bấm tìm lại mô tả để cập nhật nhóm.");return;}
  if(state.mainGroup&&!state.group){clearResults("Chọn nhóm nhỏ hoặc nhập lại mô tả để tìm toàn bộ nhóm.");return;}
  const active=new Set(state.groups.map(x=>norm(x.manhom)));
  const allowed=n.nhomAi.filter(g=>active.has(norm(g)));
  if(state.group&&!allowed.includes(norm(state.group))){clearResults("Nhóm này nằm ngoài mô tả. Xóa mô tả để tìm thường V2.");return;}
  if(!allowed.length){clearResults("Không có nhóm AI đang hoạt động trong cấu hình V2.");return;}
  if(ctx.dynamicVersion===null){clearResults("AI cần cấu hình nhóm động V2. Tìm mã vẫn hoạt động.");return;}
  if(state.mode==="discount"&&!state.size){clearResults("Chọn size để xem hàng giảm giá theo nghiệp vụ V2.");baoAiV2("AI: chọn size để tìm giảm giá.");return;}
  if(["cheaper","premium"].includes(state.mode)&&!(state.referencePrice>0)){clearResults("Nhập giá mốc để so sánh.");baoAiV2("AI: nhập giá mốc (giá mác như V2).");return;}
  if(state.mode==="range")return ctx.timKhoangGia(reset,async offset=>normalizeFastRows(await locNhom(supabase,{
    vectors:n.vectors,cs:state.diadiem,size:state.size,nhom:state.group,nhomAi:allowed,form:state.form,
    mau:state.color,mode:"similar",ref:0,offset,limit:40,configVersion:ctx.dynamicVersion,denNgay:businessDate()
  })));
  const version=++ctx.requestVersion,off=reset?0:state.offset;
  if(reset)clearResults("Đang lọc ứng viên theo nghiệp vụ V2…");
  setLoading(true,reset);baoAiV2(n.coCauTruc?"Đang tìm toàn bộ hàng đúng nhóm, màu và size…":"Đang lọc tồn kho V2 và chấm điểm hình ảnh trong nhóm…");
  try{
    const raw=normalizeFastRows(await locNhom(supabase,{vectors:n.vectors,cs:state.diadiem,size:state.size,nhom:state.group,nhomAi:allowed,form:state.form,mau:state.color,mode:state.mode,ref:state.referencePrice,offset:off,limit:40,configVersion:ctx.dynamicVersion,denNgay:businessDate()}));
    if(version!==ctx.requestVersion||ctx.aiPhien!==n)return;
    const total=Number(raw[0]?.total_count||0);
    const xaMap=state.mode!=="discount"&&raw.length?await getXaHangSuggestions({supabase,masps:raw.map(x=>x.masp),denNgay:businessDate()}).catch(()=>new Map()):null;
    if(version!==ctx.requestVersion||ctx.aiPhien!==n)return;
    const rows=(xaMap?attachXaHangSuggestions(raw,xaMap):raw).map(x=>n.hybrid?{...x,__tang_ai:x.diem_thi_giac==null?2:0}:x);
    if(n.hybrid){if(reset)n.candidates=[];n.candidates.push(...rows.map(x=>({masp:x.masp,tang:x.__tang_ai})));}
    if(reset)state.products=rows;else{const seen=new Set(state.products.map(x=>norm(x.masp)));state.products=state.products.concat(rows.filter(x=>!seen.has(norm(x.masp))));}
    state.offset=off+raw.length;state.total=reset?total:(total||state.total);
    if(!raw.length)state.offset=state.total; // stop empty-page retries after live stock changes
    renderProducts({reset,rows});
    if(reset&&!rows.length)clearResults(n.coCauTruc?"Không có hàng theo điều kiện đã chọn.":"Không có hàng trong nhóm theo điều kiện đã chọn.");
    $("resultCount").textContent=`${state.products.length}/${state.total} · ${n.coCauTruc?"V2":"AI nhóm"}`;
    $("btnMore").textContent="Tải thêm sản phẩm AI";$("btnMore").style.display=state.offset<state.total?"block":"none";$("btnMore").dataset.aiMore=state.offset<state.total?"1":"0";
    baoAiV2(`${n.coCauTruc?"V2 · toàn bộ nhóm phù hợp":`AI trong nhóm ${allowed.join(", ")}`} · ${state.size?'size '+state.size:'mọi size còn hàng'}${["cheaper","premium"].includes(state.mode)?' · giá mốc theo giá mác V2':''}${n.coCauTruc?' · lọc theo dữ liệu hàng hóa':' · kết quả tương đồng, cần xem ảnh xác nhận đặc điểm'}.`);
  }catch(e){if(version===ctx.requestVersion){console.error(e);if(reset)clearResults("Không tải được ứng viên AI.");baoAiV2("Lỗi lọc AI: "+(e.message||e));toast("Lỗi lọc AI: "+(e.message||e),6000);}}
  finally{if(version===ctx.requestVersion){setLoading(false,reset);}}
}
