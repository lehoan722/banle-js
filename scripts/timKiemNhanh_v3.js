import { getSupabaseClient, khoiTaoDangNhapDungChung, dangXuatDungChung } from "./authModule.js";
import { setupScanner } from "./scanner.js";
import { playSuccessBeep, setupBeepUnlockOnce } from "./soundBeep.js";
import { initYeuCauBayMau } from "./yeuCauBayMau.js?v=3";
import { getXaHangSuggestions, attachXaHangSuggestions } from "./xaHangRules.js?v=32";

window.TIM_KIEM_NHANH_BUILD = "3.2.3-VISUAL-INDEPENDENT";
console.log("[TimKiemNhanh V3] BUILD 3.2.3-VISUAL-INDEPENDENT");

const supabase = getSupabaseClient();

const SIZE_LIST=["38","39","40","41","42","43","44","45","46","47","48"];

const SIZE_FALLBACK_ZERO="0";

function stockForAny(sp,size){
  const x=sp?.ton_sizes?.[String(size)]||{};
  return Number(state.diadiem==="cs2"?x.ton_cs2:x.ton_cs1)||0;
}

function splitExactAndSizeZero(rows){
  const exact=[];
  const zeroOnly=[];
  const seen=new Set();

  for(const sp of (rows||[])){
    const key=norm(sp?.masp);
    if(!key||seen.has(key))continue;

    if(state.size && stockForAny(sp,state.size)>0){
      exact.push(sp);
      seen.add(key);
      continue;
    }

    if(stockForAny(sp,SIZE_FALLBACK_ZERO)>0){
      sp.__size0_fallback=true;
      zeroOnly.push(sp);
      seen.add(key);
    }
  }

  return {exact,zeroOnly,all:[...exact,...zeroOnly]};
}

const SIZE_CONVERSION={
  "38":["38","2","S","46","240","165"],
  "39":["39","3","M","48","245","170"],
  "40":["40","4","L","50","250","175"],
  "41":["41","5","XL","52","255","180"],
  "42":["42","6","2XL","54","260","185"],
  "43":["43","7","3XL","56","265","190"],
  "44":["44","8","4XL","58","270","195"],
  "45":["45","9","5XL","60","275","200"],
  "46":["46","10","6XL","62","280","205"],
  "47":["47","11","7XL","64","285","210"],
  "48":["48","12","8XL","66","290","215"]
};
const IMAGE_BASE="https://rddjrmbyftlcvrgzlyby.supabase.co/storage/v1/object/public/anhsanpham/";
const PENDING_KEY="sales_copilot_pending_v1";
const ACK_KEY="sales_copilot_ack_v1";
const CART_KEY="tim_kiem_nhanh_selected_v3";
const MAIN_GROUPS={
  AO_HE:{label:"Áo hè",defaultGroup:"AP",groups:["AP","SM","3LO","BOC"]},
  QUAN:{label:"Quần",defaultGroup:"QB",groups:["QB","QT","QV","NGO","QNI"]},
  AO_RET:{label:"Áo rét",defaultGroup:"AOKHOAC",groups:["AOKHOAC","TD","SO","LEN","AODA","BOD"]},
  GIAY_DEP:{label:"Giày dép",defaultGroup:"GIAYTHOITRANG",groups:["DEP","GIAYDA","GIAYSUC","GIAYTHOITRANG"]}
};

const state={
  manv:String(localStorage.getItem("manv")||"").trim(),
  tennv:String(localStorage.getItem("tennv")||"").trim(),
  diadiem:String(localStorage.getItem("diadiem")||"").trim().toLowerCase(),
  groups:[],colors:[],mainGroup:"",group:"",form:"",color:"",size:"",mode:"similar",referencePrice:0,
  sourceMasp:"",sourceProduct:null,sourceStockAfterCheck:null,sizeGuideOpen:false,products:[],offset:0,total:0,loading:false,selected:[],scanner:null,searchType:"manual",aiCandidates:[],aiQuery:"",aiSearchId:null,imageSearchId:null,aiLoaiKey:"",aiLoaiLabel:""
};

function refreshAuthState(){
  state.manv=String(localStorage.getItem("manv")||"").trim();
  state.tennv=String(localStorage.getItem("tennv")||"").trim();
  state.diadiem=String(localStorage.getItem("diadiem")||"").trim().toLowerCase();
  const info=$("nvInfo");
  if(info)info.textContent=`V3 AI · ${state.tennv||state.manv||"Chưa đăng nhập"} · ${validBranch()?state.diadiem.toUpperCase():"CHƯA CÓ CS"}`;
}

const AFTER_CHECK_CACHE=new Map(); // V2: giữ tương thích, luồng chính không dùng N+1
let pendingMissingSize="";
const $=id=>document.getElementById(id);
const norm=v=>String(v??"").trim().toUpperCase();
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const money=n=>Number(n||0).toLocaleString("vi-VN");
const validBranch=()=>["cs1","cs2"].includes(state.diadiem);
function sourceQty(size){
  const row=state.sourceStockAfterCheck?.[String(size)]||{};
  return Number(state.diadiem==="cs2"?row.ton_cs2:row.ton_cs1)||0;
}

function businessDate(){
  try{
    const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Ho_Chi_Minh",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());
    const map=Object.fromEntries(parts.map(x=>[x.type,x.value]));
    return `${map.year}-${map.month}-${map.day}`;
  }catch{return new Date().toISOString().slice(0,10)}
}
function formNorm(v){const x=norm(v).replace(/\s+/g,"_");if(["RONG","RỘNG","FORM_RONG"].includes(x))return"RONG";if(["VUA","VỪA","FORM_VUA"].includes(x))return"VUA";if(["BO","BÓ","OM","ÔM","FORM_BO"].includes(x))return"BO";return x}
function formLabel(v){return({RONG:"Rộng",VUA:"Vừa",BO:"Bó"})[formNorm(v)]||String(v||"")}
function toast(msg,ms=2300){const el=$("toast");el.textContent=msg;el.style.display="block";clearTimeout(window.__tknToast);window.__tknToast=setTimeout(()=>el.style.display="none",ms)}
function setLoading(v,visual=true){
  state.loading=!!v;
  if(visual)document.body.classList.toggle("loading",!!v);
  else if(!v)document.body.classList.remove("loading");
  const auto=$("autoLoadStatus");
  if(auto)auto.classList.toggle("show",!!v&&!visual);
}
function stockFor(sp,size){const x=sp?.ton_sizes?.[String(size)]||{};return Number(state.diadiem==="cs2"?x.ton_cs2:x.ton_cs1)||0}
function availableSizes(sp){return SIZE_LIST.filter(s=>stockFor(sp,s)>0)}
function compactFormSizes(sp){
  const form=formLabel(sp?.form)||"-";
  const sizes=availableSizes(sp);
  return `${form} . ${sizes.join(" ")||"-"}`;
}
function locationParts(sp){
  if(!sp)return {kho:"",mau:""};
  const isCs2=state.diadiem==="cs2";
  return {
    kho:String((isCs2?sp.vitrikho2:sp.vitrikho1)||"").trim(),
    mau:String((isCs2?sp.treomaucs2:sp.treomaucs1)||"").trim()
  };
}
function locationText(sp){
  const {kho,mau}=locationParts(sp);
  const parts=[];
  if(kho)parts.push(`Kho: ${kho}`);
  if(mau)parts.push(`Mẫu: ${mau}`);
  return parts.join(", ");
}
function renderSourceLocation(){
  const el=$("sourceLocation");
  if(!el)return;
  if(!state.sourceMasp){
    el.textContent="";
    el.classList.remove("show");
    el.removeAttribute("data-stock");
    return;
  }
  const {kho,mau}=locationParts(state.sourceProduct);
  el.innerHTML=`<span class="source-kho">KHO: ${esc((kho||"-").toUpperCase())}</span>   <span class="source-mau">MẪU: ${esc((mau||"-").toUpperCase())}</span>`;
  el.dataset.stock=state.sourceMasp;
  el.classList.add("show");
}
function mainKeyForGroup(code){for(const [k,cfg] of Object.entries(MAIN_GROUPS))if(cfg.groups.some(x=>norm(x)===norm(code)))return k;return""}
function groupRow(code){return state.groups.find(x=>norm(x.manhom)===norm(code))||null}
function groupDisplayName(code){const row=groupRow(code);return String(row?.ten_hien_thi||row?.manhom||code||"").trim()}
function saveSelected(){localStorage.setItem(CART_KEY,JSON.stringify(state.selected))}
function loadSelected(){try{const x=JSON.parse(localStorage.getItem(CART_KEY)||"[]");state.selected=Array.isArray(x)?x:[]}catch{state.selected=[]}}

function clearResults(message=""){
  state.products=[];state.offset=0;state.total=0;
  $("resultCount").textContent="";
  $("btnMore").style.display="none";
  $("productList").innerHTML=message?`<div class="empty initial-empty" style="grid-column:1/-1">${esc(message)}</div>`:"";
}

function isAiSearch(){return state.searchType==="text_ai"||state.searchType==="image_ai"}
function canSearchCurrentContext(){return isAiSearch()?state.aiCandidates.length>0:!!(state.group&&state.size)}
function aiCandidateScore(masp){
  const key=norm(masp);const row=state.aiCandidates.find(x=>norm(x.masp)===key);return Number(row?.score||row?.diem_giong||0)||0;
}
// V3.2.1: Chế độ tìm kiếm phải tách biệt. Không để bộ ứng viên AI
// tiếp tục điều khiển bộ lọc phần mềm sau khi người dùng xóa ô tìm kiếm.
let searchGeneration=0;
let manualContextBeforeAi=null;
function snapshotManualContext(){
  return Object.fromEntries(["mainGroup","group","form","color","size","mode","referencePrice","sourceMasp","sourceProduct","sourceStockAfterCheck","sizeGuideOpen"].map(k=>[k,state[k]]));
}
function clearAiContext(){
  searchGeneration++;
  state.searchType="manual";state.aiCandidates=[];state.aiQuery="";state.aiSearchId=null;state.imageSearchId=null;state.aiLoaiKey="";state.aiLoaiLabel="";
}
function restoreManualFromAi({runSearch=true}={}){
  // Xóa toàn bộ AI ngay cả khi thao tác AI đang xử lý bất đồng bộ.
  const previous=manualContextBeforeAi;
  clearAiContext();
  manualContextBeforeAi=null;
  setLoading(false);
  if(previous){Object.assign(state,previous);}
  $("formSelect").value=state.form||"";
  $("colorSelect").value=state.color||"";
  $("refPrice").value=state.referencePrice||"";
  renderSourceLocation();renderGroups();renderSizes();renderModes();
  clearResults(state.group&&state.size?"Đang tải tìm kiếm phần mềm…":"Chọn nhóm hàng và size để tìm bằng phần mềm.");
  if(runSearch&&state.group&&state.size)void search(true);
}
function switchToManualFilters(){
  if(isAiSearch()||manualContextBeforeAi){
    clearAiContext();manualContextBeforeAi=null;setLoading(false);
    // Chọn bộ lọc thủ công là yêu cầu tách khỏi câu lệnh AI.
    if($("codeInput"))$("codeInput").value="";
  }
}
function isMaspLikeInput(text){
  const value=String(text||"").trim();
  // Mã máy quét thường là một chuỗi liền có số; văn bản mô tả có dấu cách
  // hoặc thuần từ ngữ (polo, dep...) phải vào Text AI.
  return /^[A-Za-z0-9_-]+$/.test(value)&&/\d/.test(value);
}
async function logDictionaryEventV3(type,masp,rank=null){
  if(state.searchType!=="text_ai"||!state.aiSearchId)return;
  try{await supabase.rpc("dictionary_ghi_su_kien_v21",{p_search_id:state.aiSearchId,p_loai_su_kien:type,p_masp:norm(masp),p_rank:rank,p_diem:aiCandidateScore(masp),p_metadata:{page:"timkiemnhanh_v3",diadiem:state.diadiem,query:state.aiQuery}})}catch(e){console.debug("[TKN V3] dictionary event",e)}
}
async function logImagePickV3(masp){
  if(state.searchType!=="image_ai"||!state.imageSearchId)return;
  try{await supabase.rpc("cap_nhat_nhat_ky_tim_kiem_anh_chon",{p_id:state.imageSearchId,p_masp_chon:norm(masp)})}catch(e){console.debug("[TKN V3] image pick",e)}
}
async function learnHybridAnchorV31(masp,event="chon"){
  if(state.searchType!=="text_ai"||!state.aiLoaiKey)return;
  try{await window.TimKiemTextAiV3?.learnAnchor?.({loaiKey:state.aiLoaiKey,masp:norm(masp),event})}catch(e){console.debug("[TKN V3.1] anchor learn",e)}
}
function showSizeWarning(text="Chọn size để tìm sản phẩm phù hợp"){
  const el=$("sizeWarning");
  el.textContent=text;
  el.classList.add("show");
}
function hideSizeWarning(){$("sizeWarning").classList.remove("show")}

async function loadConfig(){
  const [g,c]=await Promise.all([
    supabase.from("cauhinh_nhom_tu_van").select("*").eq("active",true).order("thu_tu"),
    supabase.from("dmmausac").select("mamau,tenmau").order("tenmau")
  ]);
  if(g.error)throw g.error;
  if(c.error)throw c.error;
  state.groups=g.data||[];state.colors=c.data||[];
  $("colorSelect").innerHTML='<option value="">Màu</option>'+state.colors.map(x=>`<option value="${esc(x.mamau)}">${esc(x.tenmau)}</option>`).join("");
}

function renderSizes(){
  const hasSource=!!state.sourceMasp;
  const hasStock=!!state.sourceStockAfterCheck;
  const box=$("sizeRow");

  // Sau khi quét/Enter mã: bung bảng quy đổi 9 cột x 6 dòng để nhân viên chọn đúng size.
  if(state.sizeGuideOpen&&hasSource&&hasStock&&!state.size){
    box.classList.add("guide-open");
    box.innerHTML=SIZE_LIST.map(s=>{
      const qty=sourceQty(s);
      const vals=SIZE_CONVERSION[s]||[s,"-","-","-","-","-"];
      return `<button type="button" class="size-guide-col ${qty>0?"has":"no"}" data-size="${s}" title="Tồn sau kiểm ${state.diadiem.toUpperCase()}: ${qty}">${vals.map((v,i)=>`<span class="size-guide-cell">${esc(i===0&&qty>0?`${v}.${qty}`:v)}</span>`).join("")}</button>`;
    }).join("");
    box.querySelectorAll(".size-guide-col").forEach(b=>b.onclick=()=>selectSizeFromUi(b.dataset.size,true));
    return;
  }

  box.classList.remove("guide-open");
  box.innerHTML=SIZE_LIST.map(s=>{
    const qty=hasStock?sourceQty(s):0;
    const cls=["size"];
    if(state.size===s)cls.push("on");
    if(hasSource&&hasStock)cls.push(qty>0?"has":"no");
    return `<button type="button" class="${cls.join(" ")}" data-size="${s}" title="${hasSource&&hasStock?`Tồn sau kiểm ${state.diadiem.toUpperCase()}: ${qty}`:""}">${s}</button>`;
  }).join("");
  box.querySelectorAll(".size").forEach(b=>b.onclick=()=>selectSizeFromUi(b.dataset.size,false));
}

async function selectSizeFromUi(selected,fromGuide=false){
  selected=String(selected||"");
  if(!SIZE_LIST.includes(selected))return;

  // Trong bảng quy đổi: chạm cột là xác nhận luôn. Ở hàng gọn: bấm lại size đang chọn thì bỏ chọn như trước.
  state.size=fromGuide?selected:(state.size===selected?"":selected);
  state.sizeGuideOpen=false;
  renderSizes();

  if(!state.size){
    if(state.sourceMasp)showSizeWarning();
    return;
  }

  // Mã vừa quét/nhập là sản phẩm đầu tiên khách đang quan tâm.
  if(state.sourceMasp&&state.sourceProduct){
    addSelected(state.sourceMasp,state.size);
  }

  if(state.sourceMasp&&state.sourceStockAfterCheck&&sourceQty(state.size)<=0){
    showMissingSizePrompt(state.size);
    return;
  }
  hideSizeWarning();
  if(canSearchCurrentContext())await search(true);
}

function showMissingSizePrompt(size){
  pendingMissingSize=String(size||"");
  const qty=sourceQty(pendingMissingSize);
  const text=$("stockCheckText");
  if(text)text.textContent=`Mã ${state.sourceMasp} hiện không còn tồn size ${pendingMissingSize} tại ${state.diadiem.toUpperCase()} theo tồn sau kiểm (tồn ${qty}). Bạn có muốn kiểm kho cho sản phẩm này không?`;
  const modal=$("stockCheckModal");
  modal?.classList.add("show");
  modal?.setAttribute("aria-hidden","false");
}
function closeMissingSizePrompt(){
  const modal=$("stockCheckModal");
  modal?.classList.remove("show");
  modal?.setAttribute("aria-hidden","true");
}
function openStockCheckPage(maspRaw){
  const masp=norm(maspRaw);
  if(!masp||!validBranch())return;
  const page=state.diadiem==="cs2"?"kiem_tonkho_cs2.html":"kiem_tonkho_cs1.html";
  const child=window.open(`${location.origin}/${page}`,"_blank");
  if(!child){toast("Trình duyệt đang chặn mở trang kiểm kho.",5000);return}
  let attempts=0;
  const timer=setInterval(()=>{
    attempts++;
    try{
      if(child.closed){clearInterval(timer);return}
      const doc=child.document;
      const input=doc?.getElementById("masp");
      if(input&&doc.readyState==="complete"){
        clearInterval(timer);
        setTimeout(()=>{
          try{
            input.value=masp;
            input.dispatchEvent(new child.Event("input",{bubbles:true}));
            input.dispatchEvent(new child.Event("change",{bubbles:true}));
            input.focus();
            input.dispatchEvent(new child.KeyboardEvent("keydown",{key:"Enter",code:"Enter",bubbles:true,cancelable:true}));
          }catch(e){console.warn("[TimKiemNhanh V3] Không đẩy được mã sang kiểm kho",e)}
        },500);
      }
    }catch(e){
      // Cùng domain app.hoantuyet.vn thì sẽ truy cập được sau khi trang tải xong.
    }
    if(attempts>=60){clearInterval(timer);toast("Đã mở trang kiểm kho nhưng chưa tự điền được mã. Hãy nhập mã thủ công.",5000)}
  },250);
}

function renderGroups(){
  const main=$("mainGroups");
  main.innerHTML=Object.entries(MAIN_GROUPS).map(([k,c])=>{
    const active=k===state.mainGroup;
    const subText=active&&state.group?groupDisplayName(state.group):"";
    return `<button type="button" class="main-group ${active?"on":""}" data-main="${k}">${esc(c.label)}${subText?`<small>${esc(subText)}</small>`:""}</button>`;
  }).join("");

  main.querySelectorAll(".main-group").forEach(b=>b.onclick=async()=>{
    switchToManualFilters();
    const key=b.dataset.main;
    state.mainGroup=key;

    // KHONG tu dong chon nhom nho mac dinh nua.
    // Khi nguoi dung chon mot nhom lon, dat group ve rong va cho ho
    // chon cu the nhom nho ben duoi roi moi tim.
    state.group="";

    clearSourceForManualFilter();
    renderGroups();
    renderSubgroups(true);
    renderSizes();

    // Xoa ket qua cu de tranh hieu nham la da tim theo nhom lon moi.
    clearResults("Chọn một nhóm nhỏ để bắt đầu tìm kiếm.");
  });
  renderSubgroups(false);
}

function renderSubgroups(forceOpen=false){
  const box=$("subGroups"),cfg=MAIN_GROUPS[state.mainGroup];
  if(!cfg){box.innerHTML="";box.classList.remove("show");return}
  const rows=state.groups.filter(g=>cfg.groups.some(x=>norm(x)===norm(g.manhom)));
  const known=new Set(rows.map(x=>norm(x.manhom)));
  if(state.group&&cfg.groups.some(x=>norm(x)===norm(state.group))&&!known.has(norm(state.group))){rows.unshift({manhom:state.group,ten_hien_thi:state.group})}
  box.innerHTML=rows.map(g=>`<button type="button" class="subgroup ${norm(g.manhom)===norm(state.group)?"on":""}" data-group="${esc(g.manhom)}">${esc(g.ten_hien_thi||g.manhom)}</button>`).join("");
  box.classList.toggle("show",forceOpen);
  box.querySelectorAll(".subgroup").forEach(b=>b.onclick=async()=>{
    switchToManualFilters();
    state.group=b.dataset.group;
    clearSourceForManualFilter();
    renderGroups();
    box.classList.remove("show");
    renderSizes();

    // Chi den day moi duoc chay tim kiem theo nhom nho cu the.
    if(canSearchCurrentContext())await search(true);
  });
}

function renderModes(){
  document.querySelectorAll(".mode").forEach(b=>b.classList.toggle("on",b.dataset.mode===state.mode));
  $("refPriceBox").classList.toggle("show",["cheaper","premium"].includes(state.mode));
}

function params(offset){return{
  p_diadiem:state.diadiem,p_nhomhang:state.group,p_sizes:state.size?[state.size]:[],
  p_form:state.form||null,p_mausac:state.color||null,p_mode:state.mode,p_reference_price:Number(state.referencePrice||0),
  p_keyword:null,p_source_masp:state.sourceMasp||null,p_offset:offset,p_limit:40,p_den_ngay:businessDate()
}}

function paramsV2(offset=0,limit=40,mode=state.mode){return{
  p_diadiem:state.diadiem,
  p_nhomhang:state.group,
  p_size:state.size||"",
  p_form:state.form||null,
  p_mausac:state.color||null,
  p_mode:mode,
  p_reference_price:Number(state.referencePrice||0),
  p_source_masp:state.sourceMasp||null,
  p_offset:Math.max(0,Number(offset||0)),
  p_limit:Math.max(1,Number(limit||40))
}}

function normalizeFastRows(rows){
  return (rows||[]).map(x=>({...x,__size0_fallback:!!x.is_size0_fallback}));
}

function normalizeSizeKey(value){
  const raw=String(value??"").replace(/^size\s+/i,"").trim();
  const m=raw.match(/\d{1,2}/);return m?m[0]:raw;
}

async function fetchAfterCheckStockForMasp(maspRaw,{force=false}={}){
  const masp=norm(maspRaw);if(!masp)return{};
  const denNgay=businessDate();const key=`${masp}|${denNgay}`;
  if(!force&&AFTER_CHECK_CACHE.has(key))return await AFTER_CHECK_CACHE.get(key);

  const promise=(async()=>{
    const [stockRes,checkRes]=await Promise.all([
      supabase.rpc("xntnhanh",{p_masps:[masp],p_den_ngay:denNgay,p_tonghop_size:false}),
      supabase.rpc("rpc_stockquick_kiemton",{p_masp:masp})
    ]);
    if(stockRes?.error)throw stockRes.error;
    if(checkRes?.error)console.warn("[TimKiemNhanh V3] Không đọc được chênh lệch kiểm",masp,checkRes.error);

    const base={};
    (Array.isArray(stockRes?.data)?stockRes.data:[]).forEach(row=>{
      const s=normalizeSizeKey(row.size);if(!s)return;
      base[s]={ton_cs1:Number(row.ton_cs1||0),ton_cs2:Number(row.ton_cs2||0)};
    });
    const check=checkRes?.data||{};const out={};
    [...SIZE_LIST,SIZE_FALLBACK_ZERO].forEach(s=>{
      const b=base[s]||{ton_cs1:0,ton_cs2:0};
      const lech1=Number(check?.cs1?.lech?.[s]||0);const lech2=Number(check?.cs2?.lech?.[s]||0);
      out[s]={
        ton_cs1:Math.max(0,Number(b.ton_cs1||0)+lech1),
        ton_cs2:Math.max(0,Number(b.ton_cs2||0)+lech2)
      };
    });
    return out;
  })();

  AFTER_CHECK_CACHE.set(key,promise);
  try{const result=await promise;AFTER_CHECK_CACHE.set(key,result);return result}catch(e){AFTER_CHECK_CACHE.delete(key);throw e}
}

async function enrichProductsAfterCheck(rows){
  const result=(rows||[]).map(x=>({...x}));
  let cursor=0;const concurrency=Math.min(6,result.length);
  async function worker(){
    while(cursor<result.length){
      const i=cursor++;const sp=result[i];
      try{sp.ton_sizes=await fetchAfterCheckStockForMasp(sp.masp)}catch(e){console.warn("[TimKiemNhanh V3] Lỗi tồn sau kiểm",sp.masp,e)}
    }
  }
  await Promise.all(Array.from({length:concurrency},()=>worker()));
  return result;
}


async function fetchDiscountPageV24(offset=0,limit=40){
  const {data,error}=await supabase.rpc("timkiemnhanh_giamgia_v24",{
    p_diadiem:state.diadiem,
    p_nhomhang:state.group,
    p_size:state.size,
    p_offset:Math.max(0,Number(offset||0)),
    p_limit:Math.max(1,Number(limit||40)),
    p_den_ngay:businessDate()
  });
  if(error)throw error;
  return normalizeFastRows(data||[]);
}

async function fetchAiCandidatePageV3(offset=0,limit=40){
  const candidates=(state.aiCandidates||[]).map((x,i)=>({masp:norm(x.masp),score:Number(x.score??x.diem_giong??0),rank:Number(x.rank||i+1)})).filter(x=>x.masp);
  const {data,error}=await supabase.rpc("timkiemnhanh_ai_candidates_v3",{
    p_diadiem:state.diadiem,
    p_candidates:candidates,
    p_size:state.size||"",
    p_nhomhang:state.group||null,
    p_form:state.form||null,
    p_mausac:state.color||null,
    p_mode:state.mode||"similar",
    p_reference_price:Number(state.referencePrice||0),
    p_offset:Math.max(0,Number(offset||0)),
    p_limit:Math.max(1,Number(limit||40))
  });
  if(error)throw error;
  return normalizeFastRows(data||[]);
}

async function searchAiCandidates(reset=true){
  if(!validBranch()||!state.aiCandidates.length||state.loading)return;
  const off=reset?0:state.offset;
  const generation=searchGeneration;
  setLoading(true,reset);
  try{
    const raw=await fetchAiCandidatePageV3(off,40);
    if(generation!==searchGeneration||!isAiSearch())return [];
    const nextTotal=Number(raw[0]?.total_count||0);
    const xaMap=raw.length?await getXaHangSuggestions({supabase,masps:raw.map(x=>x.masp),denNgay:businessDate()}).catch(()=>new Map()):new Map();
    if(generation!==searchGeneration||!isAiSearch())return [];
    const rows=attachXaHangSuggestions(raw,xaMap);
    if(reset){state.products=rows;state.offset=raw.length;state.total=nextTotal;}
    else{
      const existing=new Set(state.products.map(x=>norm(x.masp)));
      const appendRows=rows.filter(x=>!existing.has(norm(x.masp)));
      state.products=state.products.concat(appendRows);state.offset=off+raw.length;state.total=nextTotal||state.total;
    }
    renderProducts({reset,rows});
    $("resultCount").textContent=`${state.products.length}/${state.total||state.products.length}`;
    $("btnMore").style.display="none";
    return rows;
  }catch(e){console.error(e);toast("Lỗi lọc kết quả AI V3: "+(e.message||e),6000);return[]}
  finally{if(generation===searchGeneration){setLoading(false,reset);requestAnimationFrame(maybeAutoLoadMore)}}
}

async function search(reset=true){
  if(!validBranch()){toast("Không xác định được cơ sở đăng nhập. Hãy đăng nhập lại.",5000);return}
  if(isAiSearch())return await searchAiCandidates(reset);
  if(!state.group||!state.size||state.loading)return;
  const off=reset?0:state.offset;
  const generation=searchGeneration;
  setLoading(true,reset);
  try{
    if(state.mode==="discount"){
      // V2.4: server xet TOAN BO ma con ban duoc theo size chon -> +1 -> -1 -> size 0.
      // ADMIN override RULE; trong tung nhom size, ADMIN xep truoc RULE; sau do moi phan trang 40 dong.
      const rows=await fetchDiscountPageV24(off,40);
      if(generation!==searchGeneration||isAiSearch())return;
      const nextTotal=Number(rows[0]?.total_count||0);

      if(reset){
        state.products=rows;
        state.offset=rows.length;
        state.total=nextTotal;
      }else{
        const existing=new Set(state.products.map(x=>norm(x.masp)));
        const appendRows=rows.filter(x=>!existing.has(norm(x.masp)));
        state.products=state.products.concat(appendRows);
        state.offset=off+rows.length;
        state.total=nextTotal||state.total;
      }

      renderProducts({reset,rows});
      $("resultCount").textContent=`${state.products.length}/${state.total||state.products.length}`;
      $("btnMore").style.display="none";
      return;
    }

    // V2: 1 RPC duy nhất đã xử lý tồn hiện tại + chênh lệch kiểm + size 0 fallback.
    const {data,error}=await supabase.rpc("timkiemnhanh_search_v2",paramsV2(off,40,state.mode));
    if(error)throw error;
    if(generation!==searchGeneration||isAiSearch())return;
    const raw=normalizeFastRows(data||[]);
    const nextTotal=Number(raw[0]?.total_count||0);

    // Luật xả chạy 1 batch trên chính 40 dòng đã trả về; không có N+1 tồn kho.
    const xaMap=raw.length?await getXaHangSuggestions({
      supabase,
      masps:raw.map(x=>x.masp),
      denNgay:businessDate()
    }).catch(err=>{
      console.warn("[TimKiemNhanh V3] Module gợi ý xả hàng lỗi, bỏ qua:",err);
      return new Map();
    }):new Map();
    if(generation!==searchGeneration||isAiSearch())return;
    const rows=attachXaHangSuggestions(raw,xaMap);

    if(reset){
      state.products=rows;
      state.offset=raw.length;
      state.total=nextTotal;
    }else{
      const existing=new Set(state.products.map(x=>norm(x.masp)));
      const appendRows=rows.filter(x=>!existing.has(norm(x.masp)));
      state.products=state.products.concat(appendRows);
      state.offset=off+raw.length;
      state.total=nextTotal||state.total;
    }

    renderProducts({reset,rows});
    $("resultCount").textContent=`${state.products.length}/${state.total||state.products.length}`;
    $("btnMore").style.display="none";
  }catch(e){
    console.error(e);
    toast("Lỗi tìm sản phẩm V2: "+(e.message||e),5000);
  }finally{
    setLoading(false,reset);
    requestAnimationFrame(maybeAutoLoadMore);
  }
}
function openImage(src,alt=""){
  const overlay=$("imageOverlay"),img=$("imageOverlayImg");
  img.src=src;img.alt=alt;overlay.classList.add("show");document.body.classList.add("image-open");
}
function closeImage(){$("imageOverlay").classList.remove("show");$("imageOverlayImg").src="";document.body.classList.remove("image-open")}

function productCardHtml(sp,orderNo=0,totalNo=0){
  const img=`${IMAGE_BASE}${encodeURIComponent(norm(sp.masp))}.JPG`;
  const {kho,mau}=locationParts(sp);
  const formSizes=compactFormSizes(sp);
  const orderText=orderNo>0?`${orderNo}/${totalNo||orderNo}`:"";
  const rulePct=Number(sp.goi_y_xa_pct||0);
  const adminPct=Number(sp.giam_gia_admin_pct ?? sp.giam_gia_pct ?? 0);
  const effectivePct=adminPct>0 ? adminPct : Number(sp.giam_gia_hieu_luc||rulePct||0);
  const orderXaText=effectivePct?`${orderText} ${effectivePct}`:orderText;
  const xaTitle=effectivePct
    ? `Giảm hiệu lực ${effectivePct}% · nguồn ${esc(sp.giam_gia_nguon||"ADMIN")} · luật ${esc(sp.goi_y_xa_detail?.rule_code||"")}`
    : "";
  const xaClass=effectivePct?" discount-active":"";
  const strongClass=effectivePct>=50?" discount-strong":"";
  const isDiscountView=state.mode==="discount"&&effectivePct>0;
  const discountBadge=isDiscountView?`<div class="search-discount-badge">${effectivePct}%</div>`:(effectivePct>=50?`<div class="search-discount-badge">${effectivePct}%</div>`:"");
  const matchedSize=String(sp.matched_size||"").trim();
  const sizeBadge=isDiscountView&&matchedSize?`<div class="search-size-badge">${esc(matchedSize)}</div>`:"";
  const badge=`${sizeBadge}${discountBadge}`;
  const size0Tag=sp.__size0_fallback
    ? `<div class="size0-fallback-tag">Không quản lý size · Tồn size 0: ${stockForAny(sp,SIZE_FALLBACK_ZERO)}</div>`
    : "";
  return `<article class="product${xaClass}${strongClass}" data-card="${esc(sp.masp)}"><div class="product-image-wrap"><img class="product-image" loading="lazy" decoding="async" src="${img}" alt="${esc(sp.masp)}" onerror="this.onerror=null;this.src='${IMAGE_BASE}NO-IMAGE.JPG'">${badge}</div><div class="pb"><button type="button" class="stock-link" data-stock="${esc(sp.masp)}">${esc(sp.masp)}</button><div class="product-info-line product-meta">${esc(formSizes)}</div><div class="product-info-line product-kho">Kho: ${esc(kho||"-")}</div><div class="product-info-line product-mau">Mẫu: ${esc(mau||"-")}</div>${size0Tag}<div class="price-row"><div class="price">${money(sp.giale)} đ</div><div class="product-order" ${xaTitle?`title="${xaTitle}"`:""}>${esc(orderXaText)}</div></div><button type="button" class="pick" data-pick="${esc(sp.masp)}">Chọn</button><div class="pick-sizes" data-sizes="${esc(sp.masp)}">${sp.__size0_fallback ? `<button type="button" class="pick-size has" data-add="${esc(sp.masp)}" data-size="0">Size 0</button>` : SIZE_LIST.map(s=>`<button type="button" class="pick-size ${stockFor(sp,s)>0?"has":"no"}" data-add="${esc(sp.masp)}" data-size="${s}" ${stockFor(sp,s)>0?"":"disabled"}>${s}</button>`).join("")}</div></div></article>`;
}
function bindProductCards(cards){
  cards.forEach(card=>{
    card.querySelectorAll(".stock-link").forEach(b=>b.onclick=e=>{logDictionaryEventV3("click",b.dataset.stock);window.StockQuick?.showFor(e.currentTarget,b.dataset.stock)});
    card.querySelectorAll(".product-image").forEach(img=>img.onclick=e=>{e.preventDefault();e.stopPropagation();logDictionaryEventV3("click",img.alt);openImage(img.src,img.alt)});
    card.querySelectorAll(".pick").forEach(b=>b.onclick=()=>{const el=card.querySelector(`[data-sizes="${CSS.escape(b.dataset.pick)}"]`);el?.classList.toggle("show")});
    card.querySelectorAll(".pick-size").forEach(b=>b.onclick=()=>{if(!b.disabled)addSelected(b.dataset.add,b.dataset.size)});
  });
}
function renderProducts({reset=true,rows=[]}={}){
  const box=$("productList");
  if(reset){
    if(!state.products.length){
      const msg=isAiSearch()
        ?(state.size?`AI không còn sản phẩm phù hợp có size ${state.size} tại ${state.diadiem.toUpperCase()} theo tồn sau kiểm.`:`AI không còn sản phẩm phù hợp còn bán được tại ${state.diadiem.toUpperCase()}.`)
        :(state.mode==="discount"?"Không có sản phẩm giảm giá còn bán được ở size đã chọn, ±1 size hoặc size 0 tại cơ sở này.":"Không có sản phẩm còn đúng size tại cơ sở này theo tồn sau kiểm.");
      box.innerHTML=`<div class="empty" style="grid-column:1/-1">${esc(msg)}</div>`;return
    }
    box.innerHTML=state.products.map((sp,i)=>productCardHtml(sp,i+1,state.total||state.products.length)).join("");
    bindProductCards(Array.from(box.querySelectorAll(".product")));
    return;
  }
  if(!rows.length)return;
  box.querySelector(".empty")?.remove();
  const holder=document.createElement("div");
  const startNo=Math.max(0,state.products.length-rows.length);
  holder.innerHTML=rows.map((sp,i)=>productCardHtml(sp,startNo+i+1,state.total||state.products.length)).join("");
  const cards=Array.from(holder.children);
  cards.forEach(card=>box.appendChild(card));
  bindProductCards(cards);
}

let autoLoadObserver=null;
function maybeAutoLoadMore(){
  if(state.loading||!canSearchCurrentContext()||state.offset>=state.total)return;
  const sentinel=$("loadMoreSentinel");if(!sentinel)return;
  const rect=sentinel.getBoundingClientRect();
  if(rect.top<=window.innerHeight+1200)search(false);
}
function initAutoLoad(){
  const sentinel=$("loadMoreSentinel");if(!sentinel)return;
  if("IntersectionObserver" in window){
    autoLoadObserver?.disconnect?.();
    autoLoadObserver=new IntersectionObserver(entries=>{
      if(entries.some(x=>x.isIntersecting))maybeAutoLoadMore();
    },{root:null,rootMargin:"1200px 0px",threshold:0});
    autoLoadObserver.observe(sentinel);
  }else{
    window.addEventListener("scroll",maybeAutoLoadMore,{passive:true});
  }
}
let pageJumpTicking=false;
function isNearPageTop(){
  return (window.scrollY||document.documentElement.scrollTop||0) <= 80;
}
function updatePageJumpButton(){
  const btn=$("pageJumpBtn");if(!btn)return;
  const goBottom=isNearPageTop();
  btn.textContent=goBottom?"↓":"↑";
  btn.title=goBottom?"Cuối trang":"Đầu trang";
  btn.setAttribute("aria-label",goBottom?"Đi đến cuối trang":"Trở về đầu trang");
}
function jumpPageEdge(){
  const goBottom=isNearPageTop();
  const root=document.documentElement;
  const prev=root.style.scrollBehavior;root.style.scrollBehavior="auto";
  if(goBottom){window.scrollTo({top:Math.max(document.body.scrollHeight,document.documentElement.scrollHeight),behavior:"auto"});}
  else{window.scrollTo({top:0,behavior:"auto"});}
  requestAnimationFrame(()=>{root.style.scrollBehavior=prev;updatePageJumpButton();});
}
function initPageJump(){
  const btn=$("pageJumpBtn");if(!btn)return;
  btn.addEventListener("click",jumpPageEdge);
  window.addEventListener("scroll",()=>{
    if(pageJumpTicking)return;pageJumpTicking=true;
    requestAnimationFrame(()=>{pageJumpTicking=false;updatePageJumpButton();});
  },{passive:true});
  updatePageJumpButton();
}

function addSelected(masp,size,{product=null,stayInModal=false}={}){
  const sp=product||state.products.find(x=>norm(x.masp)===norm(masp))||state.sourceProduct;if(!sp)return;
  if(state.selected.some(x=>norm(x.masp)===norm(masp)&&String(x.size)===String(size))){toast("Mã + size này đã có trong Sản phẩm đã chọn.");if(!stayInModal)scrollSelectedIntoView();return}
  state.selected=[...state.selected,{id:`${Date.now()}_${Math.random().toString(36).slice(2,7)}`,masp:sp.masp,size:String(size),soluong:1,giale:sp.giale,form:sp.form,mausac:sp.mausac,treomaucs1:sp.treomaucs1,treomaucs2:sp.treomaucs2,vitrikho1:sp.vitrikho1,vitrikho2:sp.vitrikho2,ton_sizes:sp.ton_sizes||{}}];
  saveSelected();renderSelected();logDictionaryEventV3("chon",sp.masp);logImagePickV3(sp.masp);learnHybridAnchorV31(sp.masp,"chon");toast(`Đã chọn ${sp.masp} / ${size}`);if(!stayInModal)scrollSelectedIntoView();
}
function jumpToElement(el,block="start"){
  if(!el)return;
  const root=document.documentElement;
  const prev=root.style.scrollBehavior;
  root.style.scrollBehavior="auto";
  el.scrollIntoView({behavior:"auto",block});
  requestAnimationFrame(()=>{root.style.scrollBehavior=prev});
}
function scrollSelectedIntoView(){setTimeout(()=>jumpToElement($("selectedSection"),"start"),0)}
function scrollToProduct(masp){
  const card=$("productList").querySelector(`[data-card="${CSS.escape(String(masp))}"]`);
  if(!card){toast("Sản phẩm này không còn trong danh sách kết quả hiện tại.",3800);return}
  jumpToElement(card,"center");
  card.classList.add("product-focus");setTimeout(()=>card.classList.remove("product-focus"),1600);
}

function resetToInitialState(){
  closeMissingSizePrompt();
  try{state.scanner?.stopScan?.()}catch{}
  $("scanOverlay")?.classList.remove("show");
  $("suggestBox").style.display="none";
  $("codeInput").value="";
  state.mainGroup="";state.group="";state.form="";state.color="";state.size="";
  clearAiContext();manualContextBeforeAi=null;
  state.mode="similar";state.referencePrice=0;state.sourceMasp="";state.sourceProduct=null;state.sourceStockAfterCheck=null;state.sizeGuideOpen=false;
  state.products=[];state.offset=0;state.total=0;state.loading=false;
  state.selected=[];saveSelected();
  $("formSelect").value="";$("colorSelect").value="";$("refPrice").value="";
  hideSizeWarning();renderSourceLocation();renderSelected();renderSizes();renderGroups();renderModes();
  clearResults("Quét mã, nhập mã hoặc mô tả sản phẩm rồi nhấn Enter để bắt đầu.");
  jumpToElement($("selectedSection"),"start");
  setTimeout(()=>$("codeInput")?.focus(),0);
  toast("Đã tạo lượt tìm kiếm mới.");
}

async function researchSelected(id){
  const row=state.selected.find(x=>String(x.id)===String(id));
  if(!row)return;
  await processCode(row.masp,{preselectedSize:String(row.size||""),autoSearch:true});
  jumpToElement(document.querySelector("main.wrap > section.card:not(#selectedSection)"),"start");
}

function renderSelected(){
  const box=$("selectedList");$("selectedCount").textContent=`${state.selected.length} sản phẩm`;
  if(!state.selected.length){box.innerHTML='<div class="empty selected-empty">Chưa chọn sản phẩm.</div>';return}
  box.innerHTML=state.selected.map(r=>{
    const {kho,mau}=locationParts(r);
    const formSizes=compactFormSizes(r);
    return `<div class="selected-item"><div class="sel-line"><button type="button" class="sel-code" data-sel-stock="${esc(r.masp)}">${esc(r.masp)}</button><span class="sel-size">Size ${esc(r.size)}</span></div><div class="selected-info-line"><span class="selected-kho">Kho: ${esc(kho||"-")}</span><span class="selected-mau">Mẫu: ${esc(mau||"-")}</span><span class="selected-formstock">${esc(formSizes)}</span></div><div class="sel-actions"><button type="button" class="continue" data-continue="${esc(r.masp)}">Tìm tiếp</button><button type="button" class="research" data-research="${esc(r.id)}">Tìm lại</button><button type="button" class="remove" data-remove="${esc(r.id)}">Bỏ</button><button type="button" class="sale" data-sale="${esc(r.id)}">Sang bán</button></div></div>`
  }).join("");
  box.querySelectorAll("[data-sel-stock]").forEach(b=>b.onclick=e=>window.StockQuick?.showFor(e.currentTarget,b.dataset.selStock));
  box.querySelectorAll("[data-research]").forEach(b=>b.onclick=()=>researchSelected(b.dataset.research));
  box.querySelectorAll("[data-continue]").forEach(b=>b.onclick=()=>scrollToProduct(b.dataset.continue));
  box.querySelectorAll("[data-remove]").forEach(b=>b.onclick=()=>{state.selected=state.selected.filter(x=>String(x.id)!==String(b.dataset.remove));saveSelected();renderSelected()});
  box.querySelectorAll("[data-sale]").forEach(b=>b.onclick=()=>pushOneToSale(b.dataset.sale));
}

function saleBridgeName(){return `BAN_NV_HOAN_TUYET_${state.diadiem.toUpperCase()}`}
function saleBridgeChannelName(){return `sales_copilot_bridge_v2_${state.diadiem}`}
function waitAck(id,timeout=20000){
  return new Promise(resolve=>{
    let finished=false;
    let channel=null;
    const finish=value=>{
      if(finished)return;finished=true;
      clearInterval(timer);clearTimeout(timeoutTimer);
      window.removeEventListener("storage",onStorage);
      try{channel?.close()}catch{}
      resolve(value);
    };
    const check=value=>{
      try{
        const ack=typeof value==="string"?JSON.parse(value):value;
        if(ack?.id===id)finish(ack);
      }catch{}
    };
    const onStorage=event=>{if(event.key===ACK_KEY&&event.newValue)check(event.newValue)};
    window.addEventListener("storage",onStorage);
    try{
      channel=new BroadcastChannel(saleBridgeChannelName());
      channel.onmessage=event=>{if(event?.data?.type==="ACK")check(event.data.ack)};
    }catch{}
    const timer=setInterval(()=>check(localStorage.getItem(ACK_KEY)),200);
    const timeoutTimer=setTimeout(()=>finish(null),timeout);
    check(localStorage.getItem(ACK_KEY));
  });
}
function saleTransferStorageKeys(id){
  const safe=String(id||"").replace(/[^A-Za-z0-9_-]/g,"_");
  return {
    pending:`sales_copilot_pending_v2_${safe}`,
    ack:`sales_copilot_ack_v2_${safe}`
  };
}

function waitAckIsolated(id,ackKey,timeout=30000){
  return new Promise(resolve=>{
    let finished=false;
    const finish=value=>{
      if(finished)return;
      finished=true;
      clearInterval(timer);
      clearTimeout(timeoutTimer);
      window.removeEventListener("storage",onStorage);
      resolve(value);
    };
    const check=value=>{
      try{
        const ack=typeof value==="string"?JSON.parse(value):value;
        if(ack?.id===id)finish(ack);
      }catch{}
    };
    const onStorage=event=>{if(event.key===ackKey&&event.newValue)check(event.newValue)};
    window.addEventListener("storage",onStorage);
    const timer=setInterval(()=>check(localStorage.getItem(ackKey)),200);
    const timeoutTimer=setTimeout(()=>finish(null),timeout);
    check(localStorage.getItem(ackKey));
  });
}

async function pushOneToSale(id){
  const row=state.selected.find(x=>String(x.id)===String(id));if(!row)return;
  if(!validBranch()){toast("Không xác định được cơ sở bán.",5000);return}

  // V1.2.14: mỗi lần Sang bán là một phiên chuyển riêng, chỉ tab bán MỚI được nhận.
  const payloadId=`TKN_${Date.now()}_${Math.random().toString(36).slice(2,8)}_${row.masp}_${row.size}`;
  const keys=saleTransferStorageKeys(payloadId);
  const payload={
    id:payloadId,
    transfer_id:payloadId,
    created_at:new Date().toISOString(),
    phien_id:null,
    diadiem:state.diadiem,
    makh:null,
    tenkh:null,
    items:[{masp:row.masp,size:row.size,soluong:Number(row.soluong||1)}]
  };

  try{
    localStorage.removeItem(keys.ack);
    localStorage.setItem(keys.pending,JSON.stringify(payload));
  }catch(e){
    console.error("[TimKiemNhanh V3] Không tạo được phiên Sang bán:",e);
    toast("Không chuẩn bị được dữ liệu Sang bán.",5000);
    return;
  }

  // Gắn transfer_id vào URL + _blank: không tái sử dụng bất kỳ tab bán đang mở nào.
  const page=state.diadiem==="cs2"?"/bannvcs2.html":"/bannvcs1.html";
  const saleUrl=`${page}?copilot_tx=${encodeURIComponent(payloadId)}`;
  const saleWindow=window.open(saleUrl,"_blank");
  if(!saleWindow){
    localStorage.removeItem(keys.pending);
    toast("Trình duyệt đang chặn mở trang bán mới. Hãy cho phép pop-up cho app.hoantuyet.vn.",7000);
    return;
  }
  try{saleWindow.focus()}catch{}

  const ackPromise=waitAckIsolated(payloadId,keys.ack,30000);
  toast(`Đã mở trang bán mới cho ${row.masp} / ${row.size}. Đang chờ nhận dữ liệu...`,4500);
  const ack=await ackPromise;
  try{localStorage.removeItem(keys.ack)}catch{}

  if(!ack){
    toast("Trang bán mới chưa xác nhận dữ liệu. Hãy kiểm tra tab vừa mở.",7000);
    return;
  }
  logDictionaryEventV3("sang_ban",row.masp);
  learnHybridAnchorV31(row.masp,"sang_ban");
  toast(`Đã đưa ${row.masp} / ${row.size} sang trang bán mới.`);
}

let suggestTimer=null;
async function loadSuggestions(text){
  const q=String(text||"").trim();if(!q){$("suggestBox").style.display="none";return}
  const {data,error}=await supabase.rpc("sales_copilot_goi_y_ma_v1111",{p_text:q,p_limit:12});if(error)return;
  const box=$("suggestBox");box.innerHTML=(data||[]).map(x=>`<button type="button" data-code="${esc(x.masp)}"><b>${esc(x.masp)}</b><small>${esc(x.tensp||"")}</small></button>`).join("");box.style.display=(data||[]).length?"block":"none";
  box.querySelectorAll("button").forEach(b=>b.onclick=()=>processCode(b.dataset.code));
}

function getIncomingMaspFromUrl(){
  try{
    return norm(new URLSearchParams(window.location.search).get("masp")||"");
  }catch{
    return "";
  }
}

function getIncomingSizeFromUrl(){
  try{
    const raw=new URLSearchParams(window.location.search).get("size")||"";
    return String(raw).replace(/^size\s+/i,"").trim();
  }catch{
    return "";
  }
}

function removeIncomingProductParamsFromUrl(){
  try{
    const url=new URL(window.location.href);
    const hadMasp=url.searchParams.has("masp");
    const hadSize=url.searchParams.has("size");
    if(!hadMasp&&!hadSize)return;
    url.searchParams.delete("masp");
    url.searchParams.delete("size");
    const next=url.pathname+(url.searchParams.toString()?`?${url.searchParams.toString()}`:"")+url.hash;
    window.history.replaceState({},document.title,next);
  }catch(e){
    console.warn("[TimKiemNhanh V3] Không xóa được MASP/SIZE khỏi URL:",e);
  }
}

async function processIncomingMaspFromUrl(maspRaw=""){
  const masp=norm(maspRaw||getIncomingMaspFromUrl());
  if(!masp)return false;

  const incomingSize=getIncomingSizeFromUrl();
  const validIncomingSize=SIZE_LIST.includes(incomingSize)?incomingSize:"";

  const input=$("codeInput");
  if(input)input.value=masp;

  // Xóa masp/size khỏi thanh địa chỉ sau khi đã đọc; giữ lại cs để phiên cơ sở vẫn rõ ràng.
  removeIncomingProductParamsFromUrl();

  await processCode(masp,{
    preselectedSize:validIncomingSize,
    autoSearch:!!validIncomingSize
  });
  return true;
}

async function processCode(raw,options={}){
  const code=norm(raw);if(!code||state.loading)return false;
  if(!validBranch()){toast("Không xác định được cơ sở đăng nhập. Hãy đăng nhập lại.",6000);return false}
  setLoading(true,false);
  try{
    // V2: 1 RPC trả cả thông tin hàng + tồn sau kiểm tất cả size.
    const {data,error}=await supabase.rpc("timkiemnhanh_lay_san_pham_v2",{
      p_masp:code,
      p_diadiem:state.diadiem
    });
    if(error)throw error;
    const sp=(data||[])[0];
    if(!sp){if(!options.silentNotFound)toast("Mã sản phẩm không tồn tại.");return false}

    clearAiContext();manualContextBeforeAi=null;
    $("codeInput").value=sp.masp;$("suggestBox").style.display="none";
    state.sourceMasp=sp.masp;
    state.sourceProduct={...sp};
    state.group=String(sp.nhomhang||"").trim();
    state.mainGroup=mainKeyForGroup(state.group);
    state.form=formNorm(sp.form);
    state.color=String(sp.mausac||"").trim();
    state.referencePrice=Number(sp.giale||0);
    state.size=SIZE_LIST.includes(String(options.preselectedSize||""))?String(options.preselectedSize):"";
    state.sourceStockAfterCheck=sp.ton_sizes||{};
    state.sourceProduct.ton_sizes=state.sourceStockAfterCheck;
    state.sizeGuideOpen=!(options.autoSearch&&state.size);

    $("formSelect").value=state.form||"";
    $("colorSelect").value=state.color||"";
    $("refPrice").value=state.referencePrice||"";
    renderSourceLocation();renderGroups();renderSizes();

    if(options.autoSearch&&state.size){
      hideSizeWarning();
      setLoading(false);
      await search(true);
    }else{
      const any=SIZE_LIST.some(s=>sourceQty(s)>0);
      if(any)showSizeWarning("Chọn size để tìm sản phẩm phù hợp");
      else showSizeWarning(`Mã này hiện không còn size tồn tại ${state.diadiem.toUpperCase()} theo tồn sau kiểm. Bạn vẫn có thể chọn size cần tìm.`);
    }

    if(options.openStockQuick===true){
      try{window.StockQuick?.showFor($("codeInput"),sp.masp)}
      catch(stockErr){console.warn("[TimKiemNhanh V3] Không mở được StockQuickPopup:",stockErr)}
    }
    playSuccessBeep();$("codeInput").blur();
    return true;
  }catch(e){
    console.error(e);toast("Không lấy được mã sản phẩm V3: "+(e.message||e),5000);return false
  }finally{setLoading(false)}
}

async function handleUnifiedInput(raw){
  const text=String(raw||"").trim();
  if(!text){restoreManualFromAi();return true;}
  if(state.loading)return false;
  $("suggestBox").style.display="none";
  // MASP (kể cả mã không tồn tại) KHÔNG bao giờ bị chuyển nhầm sang AI.
  if(isMaspLikeInput(text)){
    if(isAiSearch()||manualContextBeforeAi)restoreManualFromAi({runSearch:false});
    const found=await processCode(text,{openStockQuick:true,silentNotFound:true});
    if(!found){
      toast("Không tìm thấy mã sản phẩm. Đã trở về tìm kiếm phần mềm.",4500);
      if(state.group&&state.size)void search(true);
    }
    return found;
  }
  // Cho phép mã chữ thuần được kiểm tra chính xác; nếu không tồn tại thì là câu mô tả AI.
  const exact=await processCode(text,{openStockQuick:true,silentNotFound:true});
  if(exact)return true;
  const ai=window.TimKiemTextAiV3;
  if(!ai?.searchText){toast("AI văn bản V3 chưa sẵn sàng. Hãy tải lại trang.",5000);return false}
  return await ai.searchText(text);
}

async function searchByCandidatesV3({source="text_ai",query="",candidates=[],size="",searchId=null,imageSearchId=null,loaiKey="",loaiLabel=""}={}){
  const seen=new Set();
  const clean=[];
  for(const [i,x] of (candidates||[]).entries()){
    const masp=norm(x?.masp);if(!masp||seen.has(masp))continue;seen.add(masp);
    clean.push({masp,score:Number(x?.score??x?.diem_giong??0)||0,rank:Number(x?.rank||i+1)});
  }
  if(!clean.length){clearResults("AI không tạo được ứng viên sản phẩm.");return[]}
  if(source!=="image_ai"&&String($("codeInput")?.value||"").trim()!==String(query||"").trim()){
    // Người dùng đã xóa/thay câu tìm kiếm trong lúc model tính toán.
    return [];
  }
  if(!isAiSearch()&&!manualContextBeforeAi)manualContextBeforeAi=snapshotManualContext();
  searchGeneration++; // vô hiệu hóa RPC cũ trước khi vào phiên AI mới
  state.searchType=source==="image_ai"?"image_ai":"text_ai";
  state.aiCandidates=clean;state.aiQuery=String(query||"");state.aiSearchId=searchId||null;state.imageSearchId=imageSearchId||null;state.aiLoaiKey=String(loaiKey||"");state.aiLoaiLabel=String(loaiLabel||"");
  state.sourceMasp="";state.sourceProduct=null;state.sourceStockAfterCheck=null;state.sizeGuideOpen=false;
  state.group="";state.mainGroup="";state.form="";state.color="";state.mode="similar";state.referencePrice=0;
  state.size=SIZE_LIST.includes(String(size||""))?String(size):"";
  $("formSelect").value="";$("colorSelect").value="";$("refPrice").value="";
  renderSourceLocation();renderGroups();renderSizes();renderModes();hideSizeWarning();
  const rows=await searchAiCandidates(true);
  if(rows?.length)jumpToElement($("resultsSection"),"start");
  return rows||[];
}
function setAiLearningMetaV3({searchId=null,imageSearchId=null,loaiKey=undefined,loaiLabel=undefined}={}){if(searchId!==undefined)state.aiSearchId=searchId;if(imageSearchId!==undefined)state.imageSearchId=imageSearchId;if(loaiKey!==undefined)state.aiLoaiKey=String(loaiKey||"");if(loaiLabel!==undefined)state.aiLoaiLabel=String(loaiLabel||"")}
function getAiResultSnapshotV3(){return {searchType:state.searchType,rows:state.products.slice(),total:state.total,candidates:state.aiCandidates.slice(),size:state.size,diadiem:state.diadiem,loaiKey:state.aiLoaiKey,loaiLabel:state.aiLoaiLabel}}

window.TimKiemNhanhV3=Object.assign(window.TimKiemNhanhV3||{}, {searchByCandidates:searchByCandidatesV3,setAiLearningMeta:setAiLearningMetaV3,getAiResultSnapshot:getAiResultSnapshotV3,handleUnifiedInput});
// V3.2.2: Cổng chỉ phục vụ cửa sổ tìm bằng ảnh, không thay đổi state tìm kiếm chính.
// Dùng lại nguyên thẻ kết quả và hàm chọn của Tìm kiếm nhanh V3.
function renderVisualCardsV322(container,rows){
  if(!container)return;
  container.innerHTML=(rows||[]).map((sp,i)=>{
    const code=norm(sp.masp);
    const score=Number(sp.ai_score||0);
    const pct=Number.isFinite(score)?(score*100).toFixed(1):"";
    return `<div class="vs-match-card"><div class="vs-match-rank">${i+1}</div>${productCardHtml(sp,i+1,rows.length)}<div class="vs-match-score">Giống ${pct}%</div></div>`;
  }).join("");
  (rows||[]).forEach((sp,i)=>{
    const card=container.children[i];if(!card)return;
    // Mặc định tìm ảnh như V2: có thể thấy ảnh đã hết hàng.
    // Tuyệt đối không cho đẩy mã hết hàng vào danh sách đã chọn.
    const anyStock=Object.values(sp.ton_sizes||{}).some(q=>Number(state.diadiem==="cs2"?q?.ton_cs2:q?.ton_cs1)>0);
    if(!anyStock){
      const pick=card.querySelector(".pick");
      if(pick){pick.disabled=true;pick.textContent="Hết hàng tại cơ sở";pick.style.background="#9ca3af";}
    }
    card.querySelector(".stock-link")?.addEventListener("click",e=>{e.preventDefault();e.stopPropagation();try{Promise.resolve(window.StockQuick?.showFor(e.currentTarget,sp.masp)).catch(err=>console.error("[V3.2.4 StockQuick]",err))}catch(err){console.error("[V3.2.4 StockQuick]",err)}});
    card.querySelector(".product-image")?.addEventListener("click",e=>{
      e.preventDefault();e.stopPropagation();
      const modal=document.getElementById("visualSearchModal");
      // Giữ cửa sổ ảnh; xem ảnh phóng to phải nổi lên phía trên nó.
      const overlay=document.getElementById("imageOverlay");
      if(overlay)overlay.style.zIndex="65000";
      openImage(e.currentTarget.src,sp.masp);
    });
    card.querySelector(".pick")?.addEventListener("click",()=>card.querySelector(".pick-sizes")?.classList.toggle("show"));
    card.querySelectorAll(".pick-size").forEach(b=>b.addEventListener("click",()=>{
      if(!b.disabled){
        addSelected(sp.masp,b.dataset.size,{product:sp,stayInModal:true});
        const status=document.getElementById("visualSearchStatus");
        if(status){status.textContent=`Đã gửi ${sp.masp} / size ${b.dataset.size} vào khu vực Sản phẩm đã chọn. Bạn có thể chọn thêm ngay tại đây.`;status.className="vs-status ok";}
      }
    }));
  });
}
window.TimKiemNhanhV3=Object.assign(window.TimKiemNhanhV3||{}, {renderVisualCards:renderVisualCardsV322});


function clearSourceForManualFilter(){
  state.sourceMasp="";state.sourceProduct=null;state.sourceStockAfterCheck=null;state.sizeGuideOpen=false;hideSizeWarning();renderSourceLocation();
}

// V20261101 - cổng gọi nội bộ cho StockQuick trên Tìm kiếm nhanh V2.
// Dùng lại processCode hiện có của V2, nên giữ nguyên toàn bộ logic tìm kiếm + tìm kiếm bằng ảnh.
async function openFromStockQuick(maspRaw,sizeRaw=""){
  const masp=norm(maspRaw);
  if(!masp)return false;

  const size=String(sizeRaw||"").replace(/^size\s+/i,"").trim();
  const validSize=SIZE_LIST.includes(size)?size:"";

  const input=$("codeInput");
  if(input)input.value=masp;

  await processCode(masp,{
    preselectedSize:validSize,
    autoSearch:!!validSize
  });
  return true;
}

window.TimKiemNhanhV3=Object.assign(window.TimKiemNhanhV3||{},{
  openFromStockQuick
});
window.TimKiemNhanh=Object.assign(window.TimKiemNhanh||{},{openFromStockQuick});

function bind(){
  setupBeepUnlockOnce(document);
  $("btnNew").onclick=resetToInitialState;
  $("btnLogout").onclick=async()=>{
    const branch=validBranch()?state.diadiem.toUpperCase():"cơ sở hiện tại";
    if(!window.confirm(`Bạn có chắc muốn đăng xuất khỏi ${branch}?\n\nSau khi đăng xuất, bạn có thể chọn lại CS1 hoặc CS2 để đăng nhập.`))return;
    const btn=$("btnLogout");
    if(btn){btn.disabled=true;btn.textContent="Đang đổi…";}
    try{
      // Đăng xuất session hiện tại nhưng KHÔNG reload ngay.
      // Sau đó chủ động xóa địa điểm để form đăng nhập bắt buộc người dùng chọn lại CS1/CS2.
      // Làm như vậy cũng tránh ?cs=... trên URL tự ghi lại cơ sở cũ khi reload.
      await dangXuatDungChung({
        loginContainerId:"login-container",
        appContainerId:"app-container",
        clearDraft:false,
        reloadPage:false
      });

      try{localStorage.removeItem("diadiem");}catch{}
      try{sessionStorage.removeItem("diadiem");}catch{}
      try{window.diadiem="";}catch{}
      state.diadiem="";

      // Xóa trắng riêng ô Cơ sở; vẫn giữ mã nhân viên/identifier để đăng nhập lại nhanh.
      const csSelect=document.getElementById("login-cs");
      if(csSelect)csSelect.value="";

      // Bảo đảm form đăng nhập đang hiện và con trỏ ở ô chọn cơ sở.
      const login=document.getElementById("login-container");
      const app=document.getElementById("app-container");
      if(app)app.style.display="none";
      if(login)login.style.display="flex";
      try{csSelect?.focus();}catch{}
    }catch(e){
      console.error("[TimKiemNhanh V3] Đăng xuất lỗi:",e);
      if(btn){btn.disabled=false;btn.textContent="Đăng xuất";}
      toast("Không đăng xuất được. Hãy thử lại.",5000);
    }
  };
  const codeInput=$("codeInput");
  codeInput.addEventListener("input",e=>{
    clearTimeout(suggestTimer);
    const value=String(e.target.value||"").trim();
    if(!value){
      $("suggestBox").style.display="none";
      restoreManualFromAi();
      return;
    }
    if(isAiSearch()&&value!==state.aiQuery){
      // Không cho kết quả/ứng viên AI của câu cũ lọt sang câu mới.
      clearAiContext();setLoading(false);
      clearResults("Nhấn Enter để tìm theo nội dung mới.");
    }
    suggestTimer=setTimeout(()=>loadSuggestions(value),150);
  });

  // Chạm/focus vào ô mã sản phẩm: bôi đen toàn bộ để nhập/quét mã mới nhanh hơn.
  const selectAllCode=()=>setTimeout(()=>{try{codeInput.select()}catch{}},0);
  codeInput.addEventListener("focus",selectAllCode);
  codeInput.addEventListener("click",selectAllCode);

  // V3: Enter thử MASP trước; nếu không phải MASP thì chuyển sang Text AI.
  codeInput.addEventListener("keydown",e=>{
    if(e.key!=="Enter")return;
    e.preventDefault();
    handleUnifiedInput(e.currentTarget.value);
  });
  $("sourceLocation").onclick=e=>{
    const masp=state.sourceMasp||norm($("codeInput")?.value);
    if(masp)window.StockQuick?.showFor(e.currentTarget,masp);
  };
  $("sourceLocation").onkeydown=e=>{
    if(e.key==="Enter"||e.key===" "){e.preventDefault();e.currentTarget.click()}
  };
  document.addEventListener("click",e=>{if(!e.target.closest(".codebox"))$("suggestBox").style.display="none"});
  $("formSelect").onchange=async e=>{if(!$("codeInput").value.trim())switchToManualFilters();state.form=e.target.value;clearSourceForManualFilter();renderSizes();if(canSearchCurrentContext())await search(true)};
  $("colorSelect").onchange=async e=>{if(!$("codeInput").value.trim())switchToManualFilters();state.color=e.target.value;clearSourceForManualFilter();renderSizes();if(canSearchCurrentContext())await search(true)};
  document.querySelectorAll(".mode").forEach(b=>b.onclick=async()=>{if(!$("codeInput").value.trim())switchToManualFilters();state.mode=b.dataset.mode;renderModes();if(canSearchCurrentContext())await search(true)});
  $("refPrice").onchange=async e=>{state.referencePrice=Number(e.target.value||0);if(canSearchCurrentContext())await search(true)};
  $("btnScan").onclick=async()=>{$("scanOverlay").classList.add("show");await state.scanner.startScan()};
  $("btnCloseScan").onclick=()=>{state.scanner.stopScan();$("scanOverlay").classList.remove("show")};
  $("flashBtn").onclick=()=>state.scanner.toggleTorch();
  $("pickImage").onchange=e=>state.scanner.decodeFromFile(e.target.files?.[0]);
  $("btnStockCheckLater").onclick=async()=>{
    closeMissingSizePrompt();
    hideSizeWarning();
    if(canSearchCurrentContext())await search(true);
  };
  $("btnStockCheckYes").onclick=()=>{
    closeMissingSizePrompt();
    openStockCheckPage(state.sourceMasp);
  };
  $("stockCheckModal").addEventListener("click",e=>{if(e.target===$("stockCheckModal"))closeMissingSizePrompt()});
  $("imageOverlay").onclick=closeImage;
  initAutoLoad();
  initPageJump();
}

async function initScanner(){
  state.scanner=setupScanner({videoEl:$("scanVideo"),selectEl:$("cameraSelect"),statusEl:$("scanStatus"),onResult:async text=>{state.scanner.stopScan();$("scanOverlay").classList.remove("show");await processCode(text,{openStockQuick:true})}})
}

let appStarted=false;
async function startApp(){
  if(appStarted)return;
  appStarted=true;
  refreshAuthState();

  // Nhận MASP từ StockQuick thật sớm để mã xuất hiện ngay trên ô nhập.
  const incomingMasp=getIncomingMaspFromUrl();
  const input=$("codeInput");
  if(incomingMasp&&input)input.value=incomingMasp;

  loadSelected();renderSourceLocation();renderSelected();renderSizes();renderModes();clearResults("Quét mã, nhập mã hoặc mô tả sản phẩm rồi nhấn Enter để bắt đầu.");
  try{
    if(!validBranch())throw new Error("Không xác định được CS1/CS2 từ phiên đăng nhập.");
    await loadConfig();
    renderGroups();
    bind();

    // Xử lý MASP trước scanner/bày mẫu để module phụ không thể chặn luồng này.
    const openedFromStockQuick=await processIncomingMaspFromUrl(incomingMasp);

    try{await initScanner();}
    catch(scannerErr){console.warn("[TimKiemNhanh V3] Scanner lỗi nhưng không chặn tìm kiếm:",scannerErr);}

    try{
      initYeuCauBayMau({supabase,diadiem:state.diadiem,manvDangNhap:state.manv});
    }catch(bayMauErr){
      console.warn("[TimKiemNhanh V3] Yêu cầu bày mẫu lỗi nhưng không chặn tìm kiếm:",bayMauErr);
    }

    if(!openedFromStockQuick)setTimeout(()=>$('codeInput')?.focus(),50);
  }catch(e){
    appStarted=false;
    console.error(e);
    toast("Không khởi tạo được Tìm kiếm nhanh: "+(e.message||e),7000);
  }
}

// Xác định cơ sở khi mở Tìm kiếm nhanh.
// Thứ tự ưu tiên: URL (?cs=cs1/cs2) -> sessionStorage -> localStorage -> để trống cho người dùng chọn.
function getInitialBranch(){
  let fromUrl="";
  try{
    const qs=new URLSearchParams(location.search);
    fromUrl=String(qs.get("cs")||qs.get("diadiem")||"").trim().toLowerCase();
  }catch{}

  if(["cs1","cs2"].includes(fromUrl)){
    // authModule hiện dùng localStorage để auto-hydrate; đồng bộ ngay để session sẵn cũng vào đúng cơ sở.
    try{sessionStorage.setItem("diadiem",fromUrl)}catch{}
    try{localStorage.setItem("diadiem",fromUrl)}catch{}
    return fromUrl;
  }

  let fromSession="";
  try{fromSession=String(sessionStorage.getItem("diadiem")||"").trim().toLowerCase()}catch{}
  if(["cs1","cs2"].includes(fromSession))return fromSession;

  let fromLocal="";
  try{fromLocal=String(localStorage.getItem("diadiem")||"").trim().toLowerCase()}catch{}
  if(["cs1","cs2"].includes(fromLocal))return fromLocal;

  return "";
}

const initialBranch=getInitialBranch();

khoiTaoDangNhapDungChung({
  loginContainerId:"login-container",
  appContainerId:"app-container",
  macDinhDiaDiem:initialBranch,
  tuDongKhoaCoSo:false,
  onLoginSuccess:async(_nhanvien,context)=>{
    // Nếu người dùng chọn lại CS trên form đăng nhập, bảo đảm tab Tìm kiếm nhanh ghi nhận đúng CS đó.
    const cs=String(context?.diadiem||localStorage.getItem("diadiem")||initialBranch||"").trim().toLowerCase();
    if(["cs1","cs2"].includes(cs)){
      try{sessionStorage.setItem("diadiem",cs)}catch{}
      try{localStorage.setItem("diadiem",cs)}catch{}
    }

    refreshAuthState();
    await startApp();
    return true;
  }
});
