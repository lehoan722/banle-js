import {prepareSaleItems} from "./smartSizeTransferV1.js?v=20261227-1";
import {docGiaV2,docKhoangGiaV2,docTrangKhoangGia} from "./khoang_gia_v2.js?v=20261219-1";
import {taoQuanLyKhach,HAN_PHIEN_KHACH} from "./tim_kiem_nhanh_khach_hang_v2.js?v=271";
import { hienThiGiaKhuyenMai } from "./timKiemNhanhGiaKm.js?v=20261129-06";
import { getSupabaseClient, khoiTaoDangNhapDungChung, dangXuatDungChung } from "./authModule.js";
import { setupScanner } from "./scanner.js";
import { playSuccessBeep, setupBeepUnlockOnce } from "./soundBeep.js";
import { initYeuCauBayMau } from "./yeuCauBayMau.js?v=3";
import { getXaHangSuggestions, attachXaHangSuggestions } from "./xaHangRules.js?v=32";

window.TIM_KIEM_NHANH_BUILD = "V2-SMART-AI-1.3.1-SIZEFIX2-NO-STOCK-PROMPT-KHOANG-GIA1";
console.log("[TimKiemNhanh V2] BUILD 2.7.1-SMART-CUSTOMER");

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
const CART_KEY="tim_kiem_nhanh_selected_v2";
const RELATED_SHIRT_GROUPS = new Set(["AP", "APB", "APTR", "SM", "SMC", "SMD"]);

const LEGACY_MAIN_GROUPS={
  AO_HE:{label:"Áo hè",defaultGroup:"APB",groups:["APB","APTR","SM","SMC","SMD","3LO","BOC"]},
  QUAN:{label:"Quần",defaultGroup:"QB",groups:["QB","QT","QV","NGO","QNI"]},
  AO_RET:{label:"Áo rét",defaultGroup:"AOKHOAC",groups:["AOKHOAC","TD","SO","LEN","AODA","BOD"]},
  GIAY_DEP:{label:"Giày dép",defaultGroup:"GIAYTHOITRANG",groups:["DEP","GIAYDA","GIAYSUC","GIAYTHOITRANG"]}
};

let MAIN_GROUPS=LEGACY_MAIN_GROUPS;
let dynamicVersion=null, pendingConfig=null, settingsAdmin=false;
function applyDynamicConfig(payload){
  const groups=payload?.config?.groups;
  if(!Array.isArray(groups)||!groups.length||!payload.version)throw new Error("Cấu hình V2 không hợp lệ");
  const next=Object.create(null), rows=[];
  for(const g of groups){
    if(!g.active)continue;
    const items=g.items.filter(i=>i.active);
    next[g.id]={label:g.name,groups:items.map(i=>i.code)};
    rows.push(...items.map(i=>({manhom:i.code,ten_hien_thi:i.name})));
  }
  MAIN_GROUPS=next;state.groups=rows;dynamicVersion=payload.version;
  settingsAdmin=payload.is_admin===true;
  $("btnSettings").hidden=!settingsAdmin;
  state.mainGroup=state.group?mainKeyForGroup(state.group):(MAIN_GROUPS[state.mainGroup]?state.mainGroup:"");
}
async function readDynamicConfig(){
  const {data,error}=await supabase.rpc("tkn_v2_get_config");
  if(error||!data)throw error||new Error("Không có cấu hình V2");
  return data;
}
async function checkDynamicConfig(){
  try{const p=await readDynamicConfig();settingsAdmin=p.is_admin===true;$("btnSettings").hidden=!settingsAdmin;if(Number(p.version)>Math.max(Number(dynamicVersion||0),Number(pendingConfig?.version||0)))pendingConfig=p;}
  catch(e){console.warn("[V5.5] Không cập nhật được cấu hình",e);}
}
function applyPendingConfig(){
  if(!pendingConfig||Number(pendingConfig.version)<=Number(dynamicVersion||0))return;
  applyDynamicConfig(pendingConfig);pendingConfig=null;renderGroups();
}
async function openDynamicSettings(){
  try{
    const {openSettings}=await import("./timKiemNhanhSettings_v2.js?v=20261207-v282");
    await openSettings({supabase,onSaved:async p=>{
      if(!state.loading){if(Number(p.version)>=Number(pendingConfig?.version||0))pendingConfig=p;applyPendingConfig();if(aiPhien||(state.group&&state.size))await search(true);else clearResults("Chọn nhóm và size để bắt đầu tìm kiếm.");}
      else if(Number(p.version)>=Number(pendingConfig?.version||0))pendingConfig=p;
    }});
  }catch(e){toast("Cài đặt: "+(e.message||e),6000);}
}

const state={
  manv:String(localStorage.getItem("manv")||"").trim(),
  tennv:String(localStorage.getItem("tennv")||"").trim(),
  diadiem:String(localStorage.getItem("diadiem")||"").trim().toLowerCase(),
  groups:[],colors:[],mainGroup:"",group:"",form:"",color:"",size:"",mode:"similar",referencePrice:0,
  sourceMasp:"",sourceProduct:null,sourceStockAfterCheck:null,sizeGuideOpen:false,products:[],offset:0,total:0,loading:false,selected:[],scanner:null
};

function refreshAuthState(){
  state.manv=String(localStorage.getItem("manv")||"").trim();
  state.tennv=String(localStorage.getItem("tennv")||"").trim();
  state.diadiem=String(localStorage.getItem("diadiem")||"").trim().toLowerCase();
  const info=$("nvInfo");
  if(info)info.textContent=`V2.8.3 FAST + SMART AI 1.3.1 · Khoảng giá · ${state.tennv||state.manv||"Chưa đăng nhập"} · ${validBranch()?state.diadiem.toUpperCase():"CHƯA CÓ CS"}`;
}

const AFTER_CHECK_CACHE=new Map(); // V2: giữ tương thích, luồng chính không dùng N+1
const $=id=>document.getElementById(id);
const norm=v=>String(v??"").trim().toUpperCase();
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const khachScope=()=>state.manv&&validBranch()&&String(localStorage.getItem("manv")||"").trim()===state.manv?`${state.manv}|${state.diadiem}`:"";
let khachV27, reloadAfterLogout=false;
const phienKey=()=>"tkn_phien_v27:"+khachScope();
function touchKhachSession(){if(khachScope())sessionStorage.setItem(phienKey(),String(Date.now()));}
function prepareKhachSession(){
  const key=khachScope();if(!key)return;
  const at=Number(sessionStorage.getItem(phienKey())||0);
  if(!at||Date.now()-at>HAN_PHIEN_KHACH){
    sessionStorage.removeItem("tkn_khach_v27:"+key);
    sessionStorage.removeItem(CART_KEY+":"+key);
  }
  touchKhachSession();
}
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
function setLoading(v,visual=true,noiDung=""){
  const panel=$("timKiemDangTai"),title=$("timKiemDangTaiTieuDe"),detail=$("timKiemDangTaiChiTiet");
  if(panel){
    panel.hidden=!v;
    if(v){
      panel.classList.toggle("tai-them",!visual&&!noiDung&&!aiDangTao&&!aiPhien);
      title.textContent=noiDung||(aiDangTao||aiPhien?"Đang tìm sản phẩm…":visual?"Đang tải dữ liệu…":"Đang tải thêm sản phẩm…");
      detail.textContent="Đang kết nối và kiểm tra dữ liệu hàng hóa";
    }
  }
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
  return `${form} . ${sizes.map(sz=>`${sz}(${stockFor(sp,sz)})`).join(" ")||"-"}`;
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
function saveSelected(){if(khachScope()){sessionStorage.setItem(CART_KEY+":"+khachScope(),JSON.stringify(state.selected));touchKhachSession();}}
function loadSelected(){try{const x=JSON.parse(sessionStorage.getItem(CART_KEY+":"+khachScope())||"[]");state.selected=Array.isArray(x)?x.map(r=>{delete r.khach_makh;delete r.khach_ten;return r}):[]}catch{state.selected=[]}}

// Preserve enough document height to avoid browser clamping scroll when results shrink.
function preservePageHeight(){
  const wrap=document.querySelector("main.wrap");
  if(!wrap)return;
  const y=window.scrollY||0;
  if(y<=0)return;
  const top=wrap.getBoundingClientRect().top+y;
  const required=Math.max(0,Math.ceil(y+window.innerHeight-top+8));
  wrap.style.minHeight=`${Math.max(parseFloat(wrap.style.minHeight)||0,required)}px`;
}
function releasePageHeight(){
  const wrap=document.querySelector("main.wrap");
  if(wrap)wrap.style.minHeight="";
}
// SMART AI 1.3.1 - chi hien thi trang thai cua luot tim da thuc hien.
let tomTatTimKiemDangCo=false, tomTatTimKiemRaf=0;
function tenMauTomTat(code){
  const raw=String(state.colors.find(x=>norm(x.mamau)===norm(code))?.tenmau||code||'').trim();
  const nhan={DEN:'đen',DO:'đỏ',TRANG:'trắng',NAU:'nâu',VANG:'vàng',XANH:'xanh',KEM:'kem',KE:'kẻ'};
  return nhan[norm(raw)]||raw;
}
function tomTatTimThuong(){
  const ten=groupDisplayName(state.group);
  const nhan={'QUAN VAI':'Quần vải','QUANVAI':'Quần vải','QUANVAI, QUAN AU':'Quần vải, quần âu'};
  const parts=[nhan[norm(ten)]||ten];
  if(state.size)parts.push('Size '+state.size);
  if(state.color&&(state.mode!=='discount'||dynamicVersion!==null))parts.push('Màu '+tenMauTomTat(state.color));
  if(state.form&&state.mode!=='discount')parts.push('Form '+formLabel(state.form));
  if(state.mode==='range')parts.push(tenKhoangGia());
  if(state.mode==='discount')parts.push('Giảm giá');
  if(['cheaper','premium'].includes(state.mode))parts.push((state.mode==='cheaper'?'Rẻ hơn':'Cao cấp hơn')+(state.referencePrice>0?' '+Number(state.referencePrice).toLocaleString('vi-VN')+'đ':''));
  return parts.filter(Boolean).join(' / ');
}
function tomTatTimAi(n){
  const parts=['AI',String(n.query||'').trim()];
  const loc=[];
  if(String(state.size||'')!==String(n.size||''))loc.push(state.size?'Size '+state.size:'Mọi size');
  if(norm(state.color)!==norm(n.mau))loc.push(state.color?'Màu '+tenMauTomTat(state.color):'Mọi màu');
  if(norm(state.form)!==norm(n.form))loc.push(state.form?'Form '+formLabel(state.form):'Mọi form');
  if(state.group&&n.nhomAi?.length>1)loc.push(groupDisplayName(state.group));
  const modeGoc=n.gia?.mode||'similar';
  if(state.mode==="range")loc.push(tenKhoangGia());
  else if(state.mode!==modeGoc||(['cheaper','premium'].includes(state.mode)&&Number(state.referencePrice||0)!==Number(n.gia?.ref||0))){
    loc.push(state.mode==='discount'?'Giảm giá':state.mode==='similar'?'Phù hợp':(state.mode==='cheaper'?'Rẻ hơn':'Cao cấp hơn')+(state.referencePrice>0?' '+Number(state.referencePrice).toLocaleString('vi-VN')+'đ':''));
  }
  if(loc.length)parts.push('Lọc: '+loc.join(', '));
  return parts.join(' / ');
}
function hienThiTomTatTimKiem(text=''){
  const el=$('timKiemTomTat'),noi=$('timKiemTomTatNoiChu');
  if(!el||!noi)return;
  tomTatTimKiemDangCo=!!text;
  el.textContent=text||'Tìm kiếm sản phẩm';noi.textContent=el.textContent;
  if(!text)$('timKiemTomTatNoi').hidden=true;
  henCapNhatTomTatNoi();
}
function capNhatTomTatNoi(){
  tomTatTimKiemRaf=0;
  const anchor=$('timKiemTieuDeKetQua'),bar=$('timKiemTomTatNoi'),section=$('resultsSection');
  if(!anchor||!bar||!section)return;
  if(!tomTatTimKiemDangCo||!anchor.getClientRects().length){bar.hidden=true;return;}
  const top=parseFloat(getComputedStyle(bar).top)||0;
  const a=anchor.getBoundingClientRect(),r=section.getBoundingClientRect();
  bar.hidden=!(a.top<top&&r.bottom>top);
}
function henCapNhatTomTatNoi(){if(!tomTatTimKiemRaf)tomTatTimKiemRaf=requestAnimationFrame(capNhatTomTatNoi);}
let tomTatTimKiemDaKhoiTao=false;
function khoiTaoTomTatTimKiem(){
  if(tomTatTimKiemDaKhoiTao)return;
  const dem=$('resultCount'),noiDem=$('timKiemTomTatNoiDem');
  if(!dem||!noiDem)return;
  tomTatTimKiemDaKhoiTao=true;
  const sync=()=>{noiDem.textContent=dem.textContent;henCapNhatTomTatNoi();};
  new MutationObserver(sync).observe(dem,{childList:true,characterData:true,subtree:true});
  window.addEventListener('scroll',henCapNhatTomTatNoi,{passive:true});
  window.addEventListener('resize',henCapNhatTomTatNoi,{passive:true});
  if(typeof ResizeObserver==='function')new ResizeObserver(henCapNhatTomTatNoi).observe($('resultsSection'));
  sync();
}
function clearResults(message="",giuTomTat=false){
  if(!giuTomTat)hienThiTomTatTimKiem();
  preservePageHeight();
  state.products=[];state.offset=0;state.total=0;
  $("resultCount").textContent="";
  $("btnMore").style.display="none";delete $("btnMore").dataset.aiMore;
  $("productList").innerHTML=message?`<div class="empty initial-empty" style="grid-column:1/-1">${esc(message)}</div>`:"";
}
function showSizeWarning(text="Chọn size để tìm sản phẩm phù hợp"){
  const el=$("sizeWarning");
  el.textContent=text;
  el.classList.add("show");
}
function hideSizeWarning(){$("sizeWarning").classList.remove("show")}

async function loadConfig(){
  const [p,c]=await Promise.all([readDynamicConfig().catch(e=>{console.warn("[V5.5] Dùng cấu hình V5.4",e);return null;}),supabase.from("dmmausac").select("mamau,tenmau").order("tenmau")]);
  if(c.error)throw c.error;
  if(p)applyDynamicConfig(p);
  else{const g=await supabase.from("cauhinh_nhom_tu_van").select("*").eq("active",true).order("thu_tu");if(g.error)throw g.error;state.groups=g.data||[];}
  state.colors=c.data||[];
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
  preservePageHeight();
  changedSearchConditions({keepMode:true,keepResults:true});
  state.size=fromGuide?selected:(state.size===selected?"":selected);
  state.sizeGuideOpen=false;
  renderSizes();

  if(aiPhien){await search(true);return;}
  if(!state.size){
    clearResults("Chọn size để bắt đầu tìm kiếm.");
    if(state.sourceMasp)showSizeWarning();
    return;
  }

  // Mã vừa quét/nhập là sản phẩm đầu tiên khách đang quan tâm.
  if(state.sourceMasp&&state.sourceProduct){
    addSelected(state.sourceMasp,state.size,{jump:false});
  }

  // Size hết tồn vẫn là tiêu chí tìm kiếm; không ép nhân viên kiểm kho.
  hideSizeWarning();
  if(state.group)await search(true);
  else clearResults("Chọn nhóm hàng để bắt đầu tìm kiếm.");
}

function renderGroups(){
  const main=$("mainGroups");
  main.innerHTML=Object.entries(MAIN_GROUPS).map(([k,c])=>{
    const active=k===state.mainGroup;
    const subText=active&&state.group?groupDisplayName(state.group):"";
    return `<button type="button" class="main-group ${active?"on":""}" data-main="${k}">${esc(c.label)}${subText?`<small>${esc(subText)}</small>`:""}</button>`;
  }).join("");

  main.querySelectorAll(".main-group").forEach(b=>b.onclick=async()=>{
    changedSearchConditions();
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
  const rows=dynamicVersion!==null?cfg.groups.map(code=>groupRow(code)).filter(Boolean):state.groups.filter(g=>cfg.groups.some(x=>norm(x)===norm(g.manhom)));
  if(dynamicVersion===null){
  const known=new Set(rows.map(x=>norm(x.manhom)));
  for (const code of cfg.groups) {
    if (RELATED_SHIRT_GROUPS.has(code) && !known.has(code)) {
      rows.push({manhom:code, ten_hien_thi:code});
      known.add(code);
    }
  }
  if(state.group&&cfg.groups.some(x=>norm(x)===norm(state.group))&&!known.has(norm(state.group))){rows.unshift({manhom:state.group,ten_hien_thi:state.group})}
  if(state.mainGroup==="AO_HE"){
    rows.sort((a,b)=>cfg.groups.indexOf(norm(a.manhom))-cfg.groups.indexOf(norm(b.manhom)));
  }
  }
  box.innerHTML=rows.map(g=>`<button type="button" class="subgroup ${norm(g.manhom)===norm(state.group)?"on":""}" data-group="${esc(g.manhom)}">${esc(g.ten_hien_thi||g.manhom)}</button>`).join("");
  box.classList.toggle("show",forceOpen);
  box.querySelectorAll(".subgroup").forEach(b=>b.onclick=async()=>{
    changedSearchConditions({keepResults:true});
    state.group=b.dataset.group;
    clearSourceForManualFilter();
    renderGroups();
    box.classList.remove("show");
    renderSizes();

    // Chi den day moi duoc chay tim kiem theo nhom nho cu the.
    if(aiPhien||state.size)await search(true);
    else clearResults("Chọn size để bắt đầu tìm kiếm.");
  });
}

// V4: phiên truy vấn mới vô hiệu hóa kết quả bất đồng bộ cũ.
// SMART AI: only the AI branch imports the independent module.
let aiPhien=null, aiDangTao=false, aiKhoaMa=false, aiModulePromise=null;
const laMoTaAi=(raw)=>!aiKhoaMa && /\s/.test(String(raw??'').trim());
function capNhatNutAi(){
  const b=$("btnTimMoTaAi"),k=$("btnKhoaAi");if(!b||!k)return;
  const ai=laMoTaAi($("codeInput")?.value);
  b.textContent=ai?"Tìm bằng mô tả AI":"Tìm kiếm nhanh";
  b.classList.toggle("ai-active",ai);k.textContent=aiKhoaMa?"🔒":"🔓";
  k.setAttribute("aria-pressed",String(aiKhoaMa));
  k.setAttribute("aria-label",aiKhoaMa?"Đang khóa tìm mã. Bấm để tự động":"Đang tự động. Bấm để khóa tìm mã");
  k.title=aiKhoaMa?"Khóa tìm mã – bấm để mở":"Tự động – bấm để khóa tìm mã";
}
function thoatAiV2(){
  aiPhien=null;aiDangTao=false;
  const more=$("btnMore");if(more)delete more.dataset.aiMore;
  const status=$("aiTrangThai");if(status){status.textContent="";status.hidden=true;}
}
function baoAiV2(msg){const el=$("aiTrangThai");if(el){el.textContent=msg;el.hidden=!msg;}if(state.loading&&$("timKiemDangTaiChiTiet"))$("timKiemDangTaiChiTiet").textContent=msg||"Đang kiểm tra dữ liệu…";}
function napAiV2(){if(!aiModulePromise)aiModulePromise=import("/ai_tim_kiem/ket_noi_v2.js?v=smart13-gia1").catch(e=>{aiModulePromise=null;throw e;});return aiModulePromise;}
let aiAdapter=null;
function cauNoiAiV2(){return {
  timKhoangGia,state,$,norm,validBranch,toast,invalidateLookup,thoatAiV2,laMoTaAi,applyPendingConfig,checkDynamicConfig,clearSourceForManualFilter,renderGroups,renderSizes,renderModes,clearResults:(message)=>clearResults(message,true),setLoading,baoAiV2,SIZE_LIST,supabase,mainKeyForGroup,normalizeFastRows,businessDate,getXaHangSuggestions,attachXaHangSuggestions,renderProducts,
  get requestVersion(){return requestVersion},set requestVersion(v){requestVersion=v},
  get aiPhien(){return aiPhien},set aiPhien(v){aiPhien=v},
  get aiDangTao(){return aiDangTao},set aiDangTao(v){aiDangTao=v},
  get dynamicVersion(){return dynamicVersion}
};}
async function timMoTaAiV2(raw){
  const v=requestVersion,q=String(raw??'').trim();
  if(q&&q.length<=240&&validBranch())hienThiTomTatTimKiem("AI / "+q);
  setLoading(true,false,"Đang chuẩn bị tìm kiếm AI…");
  try{const mod=await napAiV2();if(v!==requestVersion||!laMoTaAi($("codeInput")?.value)||String($("codeInput").value).trim()!==q)return;
    aiAdapter=mod;return await mod.timMoTaAiV2(q,cauNoiAiV2());
  }catch(e){if(v===requestVersion){setLoading(false);baoAiV2("Không tải được module AI. Tìm mã vẫn hoạt động.");toast("Lỗi tải AI: "+(e.message||e),6000);}}
  finally{if(v===requestVersion)setLoading(false);}
}
function timTrangAiV2(reset=true){if(reset&&aiPhien)hienThiTomTatTimKiem(tomTatTimAi(aiPhien));return aiAdapter?.timTrangAiV2(reset,cauNoiAiV2());}
async function xuLyNhapSmart(raw){
  if(laMoTaAi(raw))return timMoTaAiV2(raw);
  return processCode(raw,{openStockQuick:true});
}
let requestVersion=0;
let activeCode="";
let suggestionVersion=0;
function cancelSuggestions({hide=true}={}){
  clearTimeout(suggestTimer);
  suggestionVersion++;
  if(hide)$("suggestBox").style.display="none";
}
function invalidateLookup({keepSuggestions=false}={}){
  requestVersion++;
  if(aiDangTao){aiDangTao=false;baoAiV2("Đã hủy lượt AI đang chạy.");}
  activeCode="";
  cancelSuggestions({hide:!keepSuggestions});
  if(state.loading)setLoading(false);
}
function resetSearchModeToDefault(){
  state.mode="similar";
  renderModes();
}
function changedSearchConditions({keepMode=false,keepResults=false}={}){
  clearCodeAlignment();
  preservePageHeight();
  invalidateLookup();
  if(!keepMode&&state.mode!=="range")resetSearchModeToDefault();
  if(!keepResults)clearResults();
}

let giaDaApDung=null,loiTaiGia=false;
function tenKhoangGia(){
  return giaDaApDung?money(giaDaApDung.min)+" – "+money(giaDaApDung.max)+" đ":"Khoảng giá";
}
function nhacGia(msg="",loi=false){
  const el=$("nhacKhoangGia");
  el.textContent=msg||"Giá sau KM cơ bản, gồm cả hai mốc.";
  el.classList.toggle("loi",loi);
}
function datLaiGia(){
  $("khoangGiaV2").reset();
  giaDaApDung=null;loiTaiGia=false;nhacGia();
}
function ganKhoangGia(){
  const tu=$("tuGia"),den=$("denGia");
  for(const o of [tu,den]){
    o.oninput=()=>{
      if(state.mode!=="range")return;
      if(giaDaApDung||state.loading){
        invalidateLookup();giaDaApDung=null;
        clearResults("Bấm Lọc để áp dụng khoảng giá mới.");
      }
      nhacGia();
    };
    o.onblur=()=>{const n=docGiaV2(o.value);if(n!==null)o.value=money(n);};
  }
  tu.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();den.focus();den.select();}};
  $("khoangGiaV2").onsubmit=async e=>{
    e.preventDefault();
    if(state.mode!=="range")return;
    clearCodeAlignment();invalidateLookup();
    const k=docKhoangGiaV2(tu.value,den.value);
    if(k.loi){
      giaDaApDung=null;clearResults();nhacGia(k.loi,true);
      (docGiaV2(tu.value)===null?tu:den).focus();return;
    }
    tu.value=money(k.min);den.value=money(k.max);tu.blur();den.blur();
    nhacGia();giaDaApDung=k;
    if(!aiPhien&&(!state.group||!state.size)){
      clearResults("Đã đặt khoảng giá. Chọn nhóm hàng và size để tìm.");return;
    }
    await search(true);
  };
}
async function docTrangThuongGia(off){
  const args={...paramsV2(off,40,"similar"),p_reference_price:0};
  if(dynamicVersion!==null)args.p_config_version=dynamicVersion;
  const {data,error}=await supabase.rpc(dynamicVersion===null?"timkiemnhanh_search_v2_nhom_ao":"timkiemnhanh_search_v282_dynamic",args);
  if(error||!Array.isArray(data))throw error||Error("Chưa đọc được kết quả V2.");
  return normalizeFastRows(data);
}
async function timKhoangGia(reset,doc=docTrangThuongGia){
  const khoang=giaDaApDung,n=aiPhien;
  if(state.loading||!khoang||!validBranch())return;
  const version=++requestVersion;
  const conHieuLuc=()=>version===requestVersion&&state.mode==="range"&&giaDaApDung===khoang&&aiPhien===n;
  if(reset){
    clearResults("Đang lọc theo khoảng giá…",true);
    if(n?.hybrid)n.candidates=[];
  }
  loiTaiGia=false;
  const more=$("btnMore");
  more.style.display="none";delete more.dataset.aiMore;
  setLoading(true,reset);
  if(n)baoAiV2("Đang lọc kết quả theo giá sau KM cơ bản…");
  try{
    const page=await docTrangKhoangGia({
      db:supabase,khoang,doc,offset:state.offset,daCo:new Set(state.products.map(x=>norm(x.masp))),conHieuLuc,
      tienDo:(off,total)=>{$("timKiemDangTaiChiTiet").textContent="Đã kiểm tra "+off+"/"+total+" mã theo giá sau KM";}
    });
    if(!page||!conHieuLuc())return;
    const xa=page.rows.length?await getXaHangSuggestions({supabase,masps:page.rows.map(x=>x.masp),denNgay:businessDate()}).catch(()=>new Map()):new Map();
    if(!conHieuLuc())return;
    const rows=attachXaHangSuggestions(page.rows,xa).map(x=>n?.hybrid?{...x,__tang_ai:x.diem_thi_giac==null?2:0}:x);
    if(n?.hybrid)n.candidates.push(...rows.map(x=>({masp:x.masp,tang:x.__tang_ai})));
    state.offset=page.offset;state.total=page.total;state.products.push(...rows);
    const con=state.offset<state.total;
    renderProducts({reset,rows});
    $("resultCount").textContent=state.products.length+" mẫu"+(con?" · còn trang":"");
    if(n)baoAiV2("Đã lọc theo giá sau KM cơ bản · "+tenKhoangGia()+(n.hybrid?" · Xem ảnh để xác nhận kiểu dáng.":""));
    if(con){
      more.textContent="Tải thêm trong khoảng giá";
      more.dataset.aiMore="1";
    }
  }catch(e){
    if(!conHieuLuc())return;
    console.warn("[TKN V2] Lọc giá",e);
    loiTaiGia=true;
    const msg="Chưa tải đủ dữ liệu giá. Bấm thử lại để tiếp tục.";
    if(reset)clearResults(msg,true);else toast(msg,5000);
    if(n)baoAiV2(msg);
    more.textContent="Thử lại";more.dataset.aiMore="1";
  }finally{
    if(conHieuLuc()){
      setLoading(false,reset);
      if(!loiTaiGia&&!n)requestAnimationFrame(maybeAutoLoadMore);
    }
  }
}

function renderModes(){
  $("khoangGiaV2").hidden=state.mode!=="range";
  document.querySelectorAll(".modes .mode").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.mode===state.mode)));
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
    if(checkRes?.error)console.warn("[TimKiemNhanh] Không đọc được chênh lệch kiểm",masp,checkRes.error);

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
      try{sp.ton_sizes=await fetchAfterCheckStockForMasp(sp.masp)}catch(e){console.warn("[TimKiemNhanh] Lỗi tồn sau kiểm",sp.masp,e)}
    }
  }
  await Promise.all(Array.from({length:concurrency},()=>worker()));
  return result;
}


async function fetchDiscountPageV24(offset=0,limit=40){
  const {data,error}=await supabase.rpc(dynamicVersion===null?"timkiemnhanh_giamgia_v24_nhom_ao":"timkiemnhanh_giamgia_v282_dynamic",{
    ...(dynamicVersion===null?{}:{p_config_version:dynamicVersion,p_mausac:state.color||null}),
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

async function search(reset=true){
  if(state.mode==="range"&&!giaDaApDung){clearResults("Nhập hai mức giá rồi bấm Lọc.");return;}
  if(aiPhien)return timTrangAiV2(reset);
  if(!validBranch()){toast("Không xác định được cơ sở đăng nhập. Hãy đăng nhập lại.",5000);return}
  if(!state.group||!state.size||state.loading)return;
  if(reset)applyPendingConfig();
  if(state.mode==="range"){
    if(reset)hienThiTomTatTimKiem(tomTatTimThuong());
    return timKhoangGia(reset);
  }
  const version=++requestVersion;
  const off=reset?0:state.offset;
  if(reset){preservePageHeight();hienThiTomTatTimKiem(tomTatTimThuong());}
  setLoading(true,reset);
  if(reset)$("resultCount").textContent="Đang tìm…";
  try{
    if(state.mode==="discount"){
      // V2.4: server xet TOAN BO ma con ban duoc theo size chon -> +1 -> -1 -> size 0.
      // ADMIN override RULE; trong tung nhom size, ADMIN xep truoc RULE; sau do moi phan trang 40 dong.
      const rows=await fetchDiscountPageV24(off,40);
      if(version!==requestVersion)return;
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
    const {data,error}=await supabase.rpc(dynamicVersion===null?"timkiemnhanh_search_v2_nhom_ao":"timkiemnhanh_search_v282_dynamic",{...paramsV2(off,40,state.mode),...(dynamicVersion===null?{}:{p_config_version:dynamicVersion})});
    if(error)throw error;
    if(version!==requestVersion)return;
    const raw=normalizeFastRows(data||[]);
    const nextTotal=Number(raw[0]?.total_count||0);

    // Luật xả chạy 1 batch trên chính 40 dòng đã trả về; không có N+1 tồn kho.
    const xaMap=raw.length?await getXaHangSuggestions({
      supabase,
      masps:raw.map(x=>x.masp),
      denNgay:businessDate()
    }).catch(err=>{
      console.warn("[TimKiemNhanh V2] Module gợi ý xả hàng lỗi, bỏ qua:",err);
      return new Map();
    }):new Map();
    if(version!==requestVersion)return;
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
    if(version===requestVersion){console.error(e);
    window.HT_KET_NOI?.report(e);
    if(reset)clearResults("Không tải được kết quả. Hãy chọn lại điều kiện tìm kiếm.",true);
    toast("Lỗi tìm sản phẩm V2: "+(e.message||e),5000);}
  }finally{
    if(version===requestVersion){setLoading(false,reset);
    requestAnimationFrame(maybeAutoLoadMore);}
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
  const form=formLabel(sp?.form)||"-";
  const sizeChoices=(sp.__size0_fallback ? [SIZE_FALLBACK_ZERO] : availableSizes(sp)).filter(sz=>stockFor(sp,sz)>0);
  const sizeButtons=sizeChoices.map(sz=>`<button type="button" class="pick-size has" data-add="${esc(sp.masp)}" data-size="${esc(sz)}" aria-label="Chọn ${esc(sp.masp)} size ${esc(sz)}, tồn ${stockFor(sp,sz)}"><span class="pick-size-number">${sz==="0"?"Size 0":esc(sz)}</span><span class="pick-size-stock">Tồn: ${stockFor(sp,sz)}</span></button>`).join("");
  const giaThe=Number.isFinite(sp.__giaLoc)&&sp.__giaLoc<Number(sp.giale)
    ? `<div class="price ht-price-dual"><del class="ht-price-old">${money(sp.giale)} đ</del><span class="ht-price-net">${money(sp.__giaLoc)} đ</span></div>`
    : `<div class="price" data-ht-gia-mac="${esc(sp.giale)}">${money(sp.giale)} đ</div>`;
  const orderText=state.mode==="range"?"#"+String(orderNo):sp.__source_reference?"Mã đang tìm · tham chiếu":orderNo>0?`${orderNo}/${totalNo||orderNo}`:"";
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
  const discountBadge=Number.isFinite(effectivePct)&&effectivePct>0?`<div class="search-discount-badge">${effectivePct}%</div>`:"";
  const matchedSize=String(sp.matched_size||"").trim();
  const sizeBadge=isDiscountView&&matchedSize?`<div class="search-size-badge">${esc(matchedSize)}</div>`:"";
  const badge=`${sizeBadge}${discountBadge}`;
  const size0Tag=sp.__size0_fallback
    ? `<div class="size0-fallback-tag">Không quản lý size</div>`
    : "";
  const nhanAi=sp.__tang_ai===undefined?"":({0:"Trong nhóm · xếp hạng ảnh",1:"Nhóm tương đương · có vector",2:"Trong nhóm · chưa có vector",3:"Nhóm tương đương · chưa có vector",4:"AI tìm thêm · ngoài nhóm"})[sp.__tang_ai];
  const theAi=nhanAi?`<div class="smart-ai-tier" data-tier="${esc(sp.__tang_ai)}">${esc(nhanAi)}</div>`:"";
  return `<article class="product${xaClass}${strongClass}" data-card="${esc(sp.masp)}"><div class="product-image-wrap"><img class="product-image" loading="lazy" decoding="async" src="${img}" alt="${esc(sp.masp)}" onerror="this.onerror=null;this.src='${IMAGE_BASE}NO-IMAGE.JPG'">${badge}</div><div class="pb"><button type="button" class="stock-link" data-stock="${esc(sp.masp)}">${esc(sp.masp)}</button><div class="product-info-line product-meta">${esc(form)}</div><div class="product-info-line product-kho">Kho: ${esc(kho||"-")}</div><div class="product-info-line product-mau">Mẫu: ${esc(mau||"-")}</div>${size0Tag}${theAi}<div class="price-row">${giaThe}<div class="product-order" ${xaTitle?`title="${xaTitle}"`:""}>${esc(orderXaText)}</div></div>${sizeButtons?`<div class="pick-size-hint">Chạm size để chọn ↓</div><div class="pick-sizes">${sizeButtons}</div>`:`<div class="pick-size-hint">Không có size còn tồn</div>`}</div></article>`;
}
function bindProductCards(cards){
  if(state.mode!=="range")void hienThiGiaKhuyenMai(supabase,cards);
  cards.forEach(card=>{
    card.querySelectorAll(".stock-link").forEach(b=>b.onclick=e=>window.StockQuick?.showFor(e.currentTarget,b.dataset.stock));
    card.querySelectorAll(".product-image").forEach(img=>img.onclick=e=>{e.preventDefault();e.stopPropagation();openImage(img.src,img.alt)});
    card.querySelectorAll(".pick-size").forEach(b=>b.onclick=()=>{if(!b.disabled&&!document.body.classList.contains("loading"))addSelected(b.dataset.add,b.dataset.size)});
  });
}
function renderProducts({reset=true,rows=[]}={}){
  const box=$("productList");
  const source=norm(state.sourceMasp);
  const sourceIndex=source?state.products.findIndex(x=>norm(x.masp)===source):-1;
  // If source appears on a later page, replace the reference and move real result first.
  if(sourceIndex>0){
    const [first]=state.products.splice(sourceIndex,1);
    state.products.unshift(first);
    reset=true;
  }
  if(sourceIndex===0&&box.querySelector("[data-source-reference]"))reset=true;
  const reference=state.mode!=="range"&&source&&sourceIndex<0&&norm(state.sourceProduct?.masp)===source
    ? {...state.sourceProduct,__source_reference:true,__size0_fallback:!availableSizes(state.sourceProduct).length&&stockFor(state.sourceProduct,"0")>0}
    : null;
  if(reset){
    preservePageHeight();
    if(!state.products.length&&!reference){
      const msg=state.mode==="range"?"Không có sản phẩm phù hợp trong khoảng giá này.":state.mode==="discount"
        ?"Không có sản phẩm giảm giá còn bán được ở size đã chọn, ±1 size hoặc size 0 tại cơ sở này."
        :"Không có sản phẩm còn đúng size tại cơ sở này theo tồn sau kiểm.";
      box.innerHTML=`<div class="empty" style="grid-column:1/-1">${esc(msg)}</div>`;return
    }
    const referenceHtml=reference?productCardHtml(reference).replace('<article ','<article data-source-reference="true" '):"";
    box.innerHTML=referenceHtml+state.products.map((sp,i)=>productCardHtml(sp,i+1,state.total||state.products.length)).join("");
    bindProductCards(Array.from(box.querySelectorAll(".product")));
    return;
  }
  if(!rows.length)return;
  box.querySelector(".empty")?.remove();
  const holder=document.createElement("div");
  const displayed=new Set(Array.from(box.querySelectorAll("[data-card]"),card=>norm(card.dataset.card)));
  const fresh=state.products.map((sp,i)=>({sp,i})).filter(({sp})=>!displayed.has(norm(sp.masp)));
  holder.innerHTML=fresh.map(({sp,i})=>productCardHtml(sp,i+1,state.total||state.products.length)).join("");
  const cards=Array.from(holder.children);
  cards.forEach(card=>box.appendChild(card));
  bindProductCards(cards);
}

let autoLoadObserver=null;
function maybeAutoLoadMore(){
  if(state.mode==="range"&&(!giaDaApDung||loiTaiGia))return;
  if(aiPhien||state.loading||!state.group||!state.size||state.offset>=state.total)return;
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
  clearCodeAlignment();
  const goBottom=isNearPageTop();
  releasePageHeight();
  const root=document.documentElement;
  const prev=root.style.scrollBehavior;root.style.scrollBehavior="auto";
  if(goBottom){window.scrollTo({top:Math.max(document.body.scrollHeight,document.documentElement.scrollHeight),behavior:"auto"});}
  else{window.scrollTo({top:0,behavior:"auto"});}
  requestAnimationFrame(()=>{root.style.scrollBehavior=prev;updatePageJumpButton();});
}
// V5.4: only the Mã button creates a bounded keyboard alignment session.
let codeAlignTimer=null, codeAlignViewportHandler=null, codeAlignDeadline=null;
let codeClickSelected=false;
function clearCodeAlignment(){
  clearTimeout(codeAlignTimer);clearTimeout(codeAlignDeadline);
  codeAlignTimer=null;codeAlignDeadline=null;
  if(codeAlignViewportHandler)window.visualViewport?.removeEventListener("resize",codeAlignViewportHandler);
  codeAlignViewportHandler=null;
}
function alignCodeNearTop(){
  const el=$("codeInput");
  if(!el||document.activeElement!==el)return;
  const bar=el.closest(".quickbar")||el;
  const y=window.scrollY||0;
  const target=Math.max(0,y+bar.getBoundingClientRect().top-(window.visualViewport?.offsetTop||0)-12);
  const wrap=document.querySelector("main.wrap");
  if(wrap){
    const top=wrap.getBoundingClientRect().top+y;
    wrap.style.minHeight=`${Math.max(parseFloat(wrap.style.minHeight)||0,Math.ceil(target+window.innerHeight-top+8))}px`;
  }
  window.scrollTo({top:target,behavior:"instant"});
}
function focusCodeNearTop(){
  const el=$("codeInput");if(!el)return;
  clearCodeAlignment();
  const mobile=window.matchMedia("(pointer: coarse)").matches;
  const wasFocused=document.activeElement===el;
  // Reserve scroll room before focus; do not scroll before iOS keyboard settles.
  const bar=el.closest(".quickbar")||el,wrap=document.querySelector("main.wrap");
  if(wrap){const top=wrap.getBoundingClientRect().top;const room=bar.getBoundingClientRect().top-top+Math.max(window.innerHeight,document.documentElement.clientHeight)-4;wrap.style.minHeight=`${Math.max(parseFloat(wrap.style.minHeight)||0,Math.ceil(room))}px`;}
  // Focus and select synchronously, then wait for native keyboard scrolling to settle.
  el.focus({preventScroll:true});el.select();codeClickSelected=true;
  if(!mobile||wasFocused){alignCodeNearTop();return;}
  const finish=()=>{clearCodeAlignment();alignCodeNearTop();};
  codeAlignViewportHandler=()=>{clearTimeout(codeAlignTimer);codeAlignTimer=setTimeout(finish,250);};
  window.visualViewport?.addEventListener("resize",codeAlignViewportHandler);
  codeAlignTimer=setTimeout(finish,700);
  codeAlignDeadline=setTimeout(finish,1200);
}
function initPageJump(){
  const btn=$("pageJumpBtn");if(!btn)return;
  btn.addEventListener("click",jumpPageEdge);
  window.addEventListener("scroll",()=>{
    if(pageJumpTicking)return;pageJumpTicking=true;
    requestAnimationFrame(()=>{pageJumpTicking=false;updatePageJumpButton();});
  },{passive:true});
  $("pageCodeBtn")?.addEventListener("click",focusCodeNearTop);
  $("codeInput")?.addEventListener("blur",clearCodeAlignment);
  document.addEventListener("pointerdown",e=>{if(!e.target.closest(".codebox,#pageCodeBtn"))clearCodeAlignment();},{passive:true});
  updatePageJumpButton();
}

function addSelected(masp,size,{jump=true}={}){
  if(saleBusy||!khachScope()){toast("Chưa thể thêm sản phẩm trong lúc chuyển bán hoặc phiên không hợp lệ.");return;}
  const sp=!jump&&norm(state.sourceProduct?.masp)===norm(masp)?state.sourceProduct:(state.products.find(x=>norm(x.masp)===norm(masp))||state.sourceProduct);if(!sp)return;
  if(state.selected.some(x=>norm(x.masp)===norm(masp)&&String(x.size)===String(size)&&!x.saleDone)){toast("Mã + size này đã có trong Sản phẩm đã chọn.");if(jump)scrollSelectedIntoView();return}
  state.selected=[...state.selected,{id:`${Date.now()}_${Math.random().toString(36).slice(2,7)}`,masp:sp.masp,size:String(size),soluong:1,giale:sp.giale,form:sp.form,mausac:sp.mausac,treomaucs1:sp.treomaucs1,treomaucs2:sp.treomaucs2,vitrikho1:sp.vitrikho1,vitrikho2:sp.vitrikho2,ton_sizes:sp.ton_sizes||{}}];
  renderSelected();
  try{saveSelected();toast(`Đã chọn ${sp.masp} / ${size}`)}catch(e){console.warn("[TimKiemNhanh] Không lưu được Hàng đã chọn",e);toast("Đã chọn trong trang này, nhưng không lưu được phiên. Không tải lại trang trước khi sang bán.",6000)}
  if(jump)scrollSelectedIntoView();
  const n=aiPhien,key=norm(sp.masp);if(n?.loaiKey&&!n.daGhi.has(key)&&n.candidates?.some(x=>norm(x.masp)===key&&(!n.hybrid||x.tang===0))){
    n.daGhi.add(key);void Promise.resolve().then(()=>supabase.rpc('timkiem_visual_anchor_hoc_v31',{p_loai_key:n.loaiKey,p_masp:key,p_event:'chon'})).then(({error})=>{if(error)console.warn('AI ghi tín hiệu:',error.message);}).catch(e=>console.warn('AI ghi tín hiệu:',e));
  }
}
// V2 GOC - cau noi giao dien tim anh: KHONG thay doi tim kiem, filter hay state.products.
// Chi cho phep them mot san pham da duoc lay thong tin bang RPC V2 hien co.
window.TimKiemNhanhV2ImageBridge = {
  getBranch: () => state.diadiem,
  addProduct(sp, size) {
    if(saleBusy||!khachScope())return {ok:false,message:"Chưa thể thêm sản phẩm trong lúc chuyển bán hoặc phiên không hợp lệ."};
    const masp=norm(sp?.masp), s=String(size ?? "");
    if(!masp || !validBranch() || !s) return {ok:false,message:"Thiếu mã, size hoặc cơ sở"};
    const qty=Number((state.diadiem==="cs2" ? sp?.ton_sizes?.[s]?.ton_cs2 : sp?.ton_sizes?.[s]?.ton_cs1) || 0);
    if(qty<=0) return {ok:false,message:`Mã ${masp} không còn tồn size ${s} tại ${state.diadiem.toUpperCase()}`};
    if(state.selected.some(x=>norm(x.masp)===masp && String(x.size)===s&&!x.saleDone)){
      return {ok:false,message:`${masp} / ${s} đã có trong Sản phẩm đã chọn`};
    }
    state.selected.push({
      id:`${Date.now()}_${Math.random().toString(36).slice(2,7)}`,
      masp, size:s, soluong:1, giale:sp.giale, form:sp.form, mausac:sp.mausac,
      treomaucs1:sp.treomaucs1, treomaucs2:sp.treomaucs2,
      vitrikho1:sp.vitrikho1, vitrikho2:sp.vitrikho2,
      ton_sizes:sp.ton_sizes || {}
    });
    saveSelected(); renderSelected(); toast(`Đã chọn ${masp} / ${s}`);
    // Khong scroll trang chinh trong khi cua so tim anh dang mo.
    return {ok:true};
  }
};

function jumpToElement(el,block="start"){
  if(!el)return;
  const root=document.documentElement;
  const prev=root.style.scrollBehavior;
  root.style.scrollBehavior="auto";
  el.scrollIntoView({behavior:"auto",block});
  requestAnimationFrame(()=>{root.style.scrollBehavior=prev});
}
function scrollSelectedIntoView(){clearCodeAlignment();setTimeout(()=>{releasePageHeight();jumpToElement($("selectedSection"),"start")},0)}
function scrollToProduct(masp){
  const card=$("productList").querySelector(`[data-card="${CSS.escape(String(masp))}"]`);
  if(!card){toast("Sản phẩm này không còn trong danh sách kết quả hiện tại.",3800);return}
  // Explicit Tìm tiếp is allowed to jump to the matching result.
  clearCodeAlignment();
  jumpToElement(card,"center");
  card.classList.add("product-focus");setTimeout(()=>card.classList.remove("product-focus"),1600);
}

function resetToInitialState(){
  if(khachV27?.isCreating()){toast("Đang lưu khách mới, vui lòng chờ.");return;}
  if((saleBusy||state.selected.some(r=>r.salePending))&&!cancelPreviousSale())return;
  khachV27?.clear();khachV27?.init();
  clearCodeAlignment();
  preservePageHeight();
  invalidateLookup();
  try{state.scanner?.stopScan?.()}catch{}
  $("scanOverlay")?.classList.remove("show");
  $("suggestBox").style.display="none";
  thoatAiV2();$("codeInput").value="";capNhatNutAi();
  state.mainGroup="";state.group="";state.form="";state.color="";state.size="";
  state.mode="similar";state.referencePrice=0;state.sourceMasp="";state.sourceProduct=null;state.sourceStockAfterCheck=null;state.sizeGuideOpen=false;
  state.products=[];state.offset=0;state.total=0;state.loading=false;
  datLaiGia();state.selected=[];saveSelected();
  $("formSelect").value="";$("colorSelect").value="";$("refPrice").value="";
  hideSizeWarning();renderSourceLocation();renderSelected();renderSizes();renderGroups();renderModes();
  clearResults("Quét mã hoặc nhập mã sản phẩm rồi nhấn Enter để bắt đầu.");
  // Keep current viewport on Thêm mới; use Mã for explicit focus/scroll.
  toast("Đã tạo lượt tìm kiếm mới.");
}

async function researchSelected(id){
  const row=state.selected.find(x=>String(x.id)===String(id));
  if(!row)return;
  await processCode(row.masp,{preselectedSize:String(row.size||""),autoSearch:true});
  // Keep current viewport on Tìm lại.
}

let saleBusy=false, activeSale=null;
function renderSelected(){
  preservePageHeight();
  const box=$("selectedList");$("selectedCount").textContent=`${state.selected.length} sản phẩm`;
  if(!state.selected.length){box.innerHTML='<div class="empty selected-empty">Chưa chọn sản phẩm.</div>';return}
  const count=state.selected.filter(r=>r.saleChecked).length;
  const done=state.selected.filter(r=>r.saleDone&&!r.salePending).length;
  box.innerHTML=state.selected.map((r,i)=>{
    const {kho,mau}=locationParts(r), formSizes=compactFormSizes(r);
    const pending=!!r.salePending, sold=!!r.saleDone&&!pending, checked=!!r.saleChecked;
    const disabled=saleBusy||pending||sold?"disabled":"";
    return `<div class="selected-item ${checked?'sale-checked':''}"><div class="sel-line"><button type="button" class="sel-code" data-sel-stock="${esc(r.masp)}">${esc(r.masp)}</button><span class="sel-index">${i+1}</span><span class="sel-size">Size ${esc(r.size)}</span></div><div class="selected-info-line"><span class="selected-kho">Kho: ${esc(kho||"-")}</span><span class="selected-mau">Mẫu: ${esc(mau||"-")}</span><span class="selected-formstock">${esc(formSizes)}</span></div><div class="sel-actions"><button type="button" class="continue" data-continue="${esc(r.masp)}">Tìm tiếp</button><button type="button" class="research" data-research="${esc(r.id)}">Tìm lại</button><button type="button" class="remove ${sold?'remove-sold':''}" data-remove="${esc(r.id)}" ${saleBusy?'disabled':''}>${sold&&done>1?`Bỏ (${done})`:'Bỏ'}</button><button type="button" class="sale" data-sale="${esc(r.id)}" >${pending||saleBusy?'Thử lại':sold?'Đã chuyển · thử lại':checked&&count>1?`Sang bán (${count})`:'Sang bán'}</button><button type="button" class="sale-tick ${checked?'active':''}" data-tick="${esc(r.id)}" aria-label="Chọn sang bán" aria-pressed="${checked}" ${disabled}>${checked?'✓':'□'}</button></div></div>`;
  }).join("");
  box.querySelectorAll("[data-sel-stock]").forEach(b=>b.onclick=e=>window.StockQuick?.showFor(e.currentTarget,b.dataset.selStock));
  box.querySelectorAll("[data-research]").forEach(b=>b.onclick=()=>researchSelected(b.dataset.research));
  box.querySelectorAll("[data-continue]").forEach(b=>b.onclick=()=>scrollToProduct(b.dataset.continue));
  box.querySelectorAll("[data-tick]").forEach(b=>b.onclick=()=>{const r=state.selected.find(x=>String(x.id)===b.dataset.tick);if(!r||r.saleDone||r.salePending||saleBusy)return;r.saleChecked=!r.saleChecked;saveSelected();renderSelected()});
  box.querySelectorAll("[data-remove]").forEach(b=>b.onclick=()=>{if(saleBusy)return;const r=state.selected.find(x=>String(x.id)===b.dataset.remove);if(!r)return;if(r.salePending&&!confirm("Chưa xác nhận kết quả. Bạn đã kiểm tra tab bán và muốn bỏ dòng này khỏi danh sách?"))return;state.selected=state.selected.filter(x=>r.saleDone&&!r.salePending?(!x.saleDone||!!x.salePending):String(x.id)!==String(r.id));saveSelected();renderSelected()});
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

function waitAckIsolated(id,ackKey,timeout=30000,job=null){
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
    if(job)job.stopWait=()=>finish(null);
    check(localStorage.getItem(ackKey));
  });
}

// ACK: success only if receiver verified invoice quantity. Never leave a final row locked.
function unlockSaleRow(r,uncertain=false){
  delete r.salePending;delete r.salePendingUntil;
  if(uncertain)r.saleNeedsCheck=true;else delete r.saleNeedsCheck;
}
function reconcileSaleAck(ack){
  if(!khachScope()||!ack?.id||!Array.isArray(ack.results))return false;
  const rows=state.selected.filter(r=>r.salePending===ack.id);
  if(!rows.length)return false;
  for(const r of rows){
    const result=ack.results.find(x=>String(x.row_id)===String(r.id));
    if(result?.ok===true){r.saleDone=true;r.saleChecked=false;unlockSaleRow(r);}
    else{delete r.saleDone;unlockSaleRow(r,!result||!["failed","not_processed"].includes(result.status));}
  }
  khachV27?.ack(ack,rows);for(const r of rows)delete r.saleCustomer;saveSelected();renderSelected();
  if(!saleBusy){try{localStorage.removeItem(saleTransferStorageKeys(ack.id).ack)}catch{}}
  return true;
}
function recoverSaleAcks(){
  if(!khachScope())return;
  let changed=false;
  for(const tx of new Set(state.selected.map(r=>r.salePending).filter(Boolean))){
    try{const ack=JSON.parse(localStorage.getItem(saleTransferStorageKeys(tx).ack)||"null");if(ack&&reconcileSaleAck(ack))continue;}catch{}
    if(!saleBusy){
      for(const r of state.selected.filter(r=>r.salePending===tx)){
        if(!r.salePendingUntil||Date.now()>=r.salePendingUntil){
          try{const k=saleTransferStorageKeys(tx);localStorage.setItem(k.pending+"_cancel",String(Date.now()));localStorage.removeItem(k.pending)}catch{}
          unlockSaleRow(r,true);changed=true;
        }
      }
    }
  }
  if(changed){saveSelected();renderSelected();toast("Có dòng chưa rõ kết quả chuyển. Kiểm tra tab bán trước khi gửi lại.",7000);}
}
window.addEventListener("storage",e=>{if(e.key?.startsWith("sales_copilot_ack_v2_")&&e.newValue){try{reconcileSaleAck(JSON.parse(e.newValue))}catch{}}});
window.addEventListener("focus",recoverSaleAcks);
window.addEventListener("pageshow",recoverSaleAcks);
setInterval(()=>{if(!saleBusy&&state.selected.some(r=>r.salePending))recoverSaleAcks()},5000);
function cancelPreviousSale(){
  if(!confirm("Hủy lượt chuyển trước? Hãy đóng hoặc hủy hóa đơn chưa lưu ở tab bán cũ; nếu đã lưu thì không gửi lại để tránh bán trùng."))return false;
  const txs=new Set(state.selected.map(r=>r.salePending).filter(Boolean));
  if(activeSale)txs.add(activeSale.id);
  try{for(const tx of txs){const k=saleTransferStorageKeys(tx);localStorage.setItem(k.pending+"_cancel",String(Date.now()));localStorage.removeItem(k.pending);}}
  catch(e){toast("Không hủy được lượt cũ. Kiểm tra bộ nhớ trình duyệt.");return false;}
  if(activeSale){activeSale.cancelled=true;activeSale.stopWait?.();activeSale=null;}
  for(const r of state.selected)if(txs.has(r.salePending)){unlockSaleRow(r,true);delete r.saleCustomer;}
  saleBusy=false;saveSelected();renderSelected();return true;
}
async function pushOneToSale(id,chosen=undefined,retryConfirmed=false){
  if(!khachScope()){toast("Phiên nhân viên đã thay đổi. Tải lại trang trước khi sang bán.",6000);return;}
  if(activeSale?.preparing){toast("Đang kiểm tra quản lý size. Vui lòng chờ.");return;}
  recoverSaleAcks();
  if(saleBusy||state.selected.some(r=>r.salePending)){if(!cancelPreviousSale())return;retryConfirmed=true;}
  const row=state.selected.find(x=>String(x.id)===String(id));if(!row)return;
  if(row.saleDone){if(!confirm("Sản phẩm đã được nhận ở tab bán trước. Chỉ gửi lại nếu hóa đơn cũ đã hủy hoặc chưa lưu. Tiếp tục?"))return;delete row.saleDone;delete row.saleNeedsCheck;saveSelected();renderSelected();}
  if(!validBranch()){toast("Không xác định được cơ sở bán.",5000);return}
  const rows=row.saleChecked?state.selected.filter(x=>x.saleChecked&&!x.salePending&&!x.saleDone):[row];
  if(!retryConfirmed&&rows.some(r=>r.saleNeedsCheck)){if(!confirm("Kiểm tra hóa đơn cũ đã hủy/chưa lưu trước khi gửi lại. Tiếp tục?"))return;retryConfirmed=true;}
  if(chosen===undefined&&khachV27){khachV27.selectForSale(rows,k=>pushOneToSale(id,{kh:k,ids:rows.map(r=>r.id).join('|')},retryConfirmed));return;}
  if(chosen&&chosen.ids!==rows.map(r=>r.id).join('|')){toast("Danh sách đã thay đổi. Chọn lại.");return;}
  const kh=chosen?.kh||null;
  const timeout=Math.max(180000,60000+rows.length*20000);
  const payloadId=`TKN_${Date.now()}_${Math.random().toString(36).slice(2,10)}`;
  const keys=saleTransferStorageKeys(payloadId);
  const payload={id:payloadId,transfer_id:payloadId,created_at:new Date().toISOString(),phien_id:null,diadiem:state.diadiem,makh:kh?.makh||null,tenkh:kh?.tenkh||null,tkn_customer_v27:true,manv:state.manv,tkn_batch_v1:true,items:[]};
  const job={id:payloadId,cancelled:false,preparing:true};activeSale=job;saleBusy=true;
  const scope=khachScope();
  let saleWindow=null, dispatched=false, prepareTimer;
  try{
    // Open synchronously to preserve the user gesture on mobile Safari/Chrome.
    saleWindow=window.open("about:blank","_blank");
    if(!saleWindow){toast("Trình duyệt chặn mở trang bán mới.",6000);return;}
    try{saleWindow.document.body.textContent="Đang kiểm tra quản lý size trước khi sang bán...";}catch{}
    renderSelected();
    const snapshot=rows.map(r=>({id:r.id,masp:r.masp,size:r.size,soluong:r.soluong}));
    payload.items=await Promise.race([
      prepareSaleItems(supabase,snapshot,payload.diadiem),
      new Promise((_,reject)=>{prepareTimer=setTimeout(()=>reject(new Error("Quá thời gian tải danh mục.")),15000);})
    ]);
    if(job.cancelled||activeSale!==job)return;
    if(khachScope()!==scope||saleWindow.closed||snapshot.some((r,i)=>!state.selected.includes(rows[i])||r.masp!==rows[i].masp||r.size!==rows[i].size||r.soluong!==rows[i].soluong))throw new Error("Phiên hoặc danh sách đã thay đổi. Chọn lại sản phẩm.");
    job.preparing=false;
    localStorage.setItem(keys.pending,JSON.stringify(payload));
    for(const r of rows){r.saleCustomer=kh?.makh||"";r.salePending=payloadId;r.salePendingUntil=Date.now()+timeout;}
    saveSelected();renderSelected();
    const page=state.diadiem==="cs2"?"/bannvcs2.html":"/bannvcs1.html";
    saleWindow.location.replace(`${page}?copilot_tx=${encodeURIComponent(payloadId)}`);
    dispatched=true;
    try{saleWindow.focus()}catch{}
    toast(`Đang chuyển ${rows.length} sản phẩm sang trang bán mới...`,4500);
    const ack=await waitAckIsolated(payloadId,keys.ack,timeout,job);
    if(job.cancelled)return;
    if(!ack||!Array.isArray(ack.results)){localStorage.setItem(keys.pending+"_cancel",String(Date.now()));localStorage.removeItem(keys.pending);for(const r of rows)if(r.salePending===payloadId)unlockSaleRow(r,true);saveSelected();toast("Chưa có xác nhận. Kiểm tra tab bán trước khi gửi lại.",9000);return;}
    reconcileSaleAck(ack);
    if(khachScope()){try{localStorage.removeItem(keys.ack)}catch{}}
    const ok=ack.results.filter(x=>x.ok===true).length;
    toast(`Đã sang bán ${ok}/${rows.length} sản phẩm.${ok<rows.length?' Kiểm tra các dòng chưa thành công.':''}${kh&&ack.customer?.ok!==true?' Chưa nạp khách, nhập mã khách tại trang bán.':''}`,7000);
  }catch(e){console.error(e);if(!job.cancelled)toast(dispatched?"Không hoàn tất chuyển dữ liệu. Kiểm tra tab bán trước khi thử lại.":`Chưa sang bán: ${e?.message||e}`,7000);}
  finally{clearTimeout(prepareTimer);if(!dispatched){try{saleWindow?.close()}catch{}}try{localStorage.removeItem(keys.pending)}catch{};if(activeSale===job){for(const r of rows)if(r.salePending===payloadId)unlockSaleRow(r,dispatched);activeSale=null;saleBusy=false;saveSelected();renderSelected();}}
}

let suggestTimer=null;
const suggestionCache=new Map();
let lastSuggestionRows=[],lastSuggestionBranch="",lastSuggestionTime=0,suggestionMarkup="";
function renderSuggestionRows(rows){
  const box=$("suggestBox");
  const markup=rows.map(x=>`<button type="button" data-code="${esc(x.masp)}"><b>${esc(x.masp)}</b><small>${esc(x.tensp||"")}</small></button>`).join("");
  box.style.display=rows.length?"block":"none";
  if(markup===suggestionMarkup)return;
  suggestionMarkup=markup;box.innerHTML=markup;
  box.querySelectorAll("button").forEach(b=>b.onclick=()=>processCode(b.dataset.code,{openStockQuick:true}));
}
async function loadSuggestions(text,version){
  const q=norm(text);if(!q)return;
  const branch=state.diadiem;
  const current=()=>version===suggestionVersion&&norm($("codeInput").value)===q&&state.diadiem===branch&&validBranch();
  if(!current())return;
  try{
    // Same direct lookup as retail autocomplete; retain original RPC as fallback.
    let result=q.length>=2?await supabase.from("dmhanghoa").select("masp,tensp").ilike("masp",`%${q}%`).limit(100):{data:[]};
    if(!current())return;
    if(result.error||!result.data?.length){
      result=await supabase.rpc("sales_copilot_goi_y_ma_v1111",{p_text:q,p_limit:12});
    }
    if(!current())return;
    if(result.error)throw result.error;
    const rows=result.data||[];
    lastSuggestionRows=rows;lastSuggestionBranch=branch;lastSuggestionTime=Date.now();
    suggestionCache.set(branch+":"+q,{rows,time:Date.now()});
    if(suggestionCache.size>80)suggestionCache.delete(suggestionCache.keys().next().value);
    renderSuggestionRows(rows);
  }catch(e){if(current())console.warn("[TimKiemNhanh] Lỗi gợi ý mã",e)}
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
    console.warn("[TimKiemNhanh] Không xóa được MASP/SIZE khỏi URL:",e);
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
    autoSearch:!!validIncomingSize,
    addSourceSelection:!!validIncomingSize
  });
  return true;
}

async function processCode(raw,options={}){
  const code=norm(raw);if(!code)return;
  const wasAi=!!(aiPhien||aiDangTao);thoatAiV2();
  if(wasAi){$("codeInput").value=String(raw).trim();capNhatNutAi();clearResults("Đang nạp mã sản phẩm…");state.group="";state.mainGroup="";state.size="";state.form="";state.color="";state.referencePrice=0;$("formSelect").value="";$("colorSelect").value="";$("refPrice").value="";renderGroups();renderSizes();}

  clearCodeAlignment();
  if(activeCode===code)return;
  if(!validBranch()){toast("Không xác định được cơ sở đăng nhập. Hãy đăng nhập lại.",6000);return}
  invalidateLookup();
  const version=requestVersion;
  activeCode=code;
  resetSearchModeToDefault();
  setLoading(true,false,"Đang tải mã sản phẩm…");
  try{
    // V2: 1 RPC trả cả thông tin hàng + tồn sau kiểm tất cả size.
    const {data,error}=await supabase.rpc("timkiemnhanh_lay_san_pham_v2",{
      p_masp:code,
      p_diadiem:state.diadiem
    });
    if(version!==requestVersion)return;
    if(error)throw error;
    const sp=(data||[])[0];
    if(!sp){toast("Mã sản phẩm không tồn tại.");return}

    $("codeInput").value=sp.masp;capNhatNutAi();$("suggestBox").style.display="none";
    clearResults("Chọn size để bắt đầu tìm kiếm.");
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
      // StockQuick chọn size cũng phải thêm mã gốc như bảng size V2. Không áp dụng cho Tìm lại.
      if(options.addSourceSelection)addSelected(state.sourceMasp,state.size,{jump:false});
      hideSizeWarning();
      activeCode="";
      setLoading(false);
      playSuccessBeep();$("codeInput").blur();
      await search(true);
      return;
    }else{
      const any=SIZE_LIST.some(s=>sourceQty(s)>0);
      if(any)showSizeWarning("Chọn size để tìm sản phẩm phù hợp");
      else showSizeWarning(`Mã này hiện không còn size tồn tại ${state.diadiem.toUpperCase()} theo tồn sau kiểm. Bạn vẫn có thể chọn size cần tìm.`);
    }

    if(options.openStockQuick===true){
      try{
        const popup=window.StockQuick?.showFor($("codeInput"),sp.masp);
        Promise.resolve(popup).catch(stockErr=>console.warn("[TimKiemNhanh V2] Lỗi mở StockQuickPopup:",stockErr));
      }
      catch(stockErr){console.warn("[TimKiemNhanh V2] Không mở được StockQuickPopup:",stockErr)}
    }
    playSuccessBeep();$("codeInput").blur();
  }catch(e){
    if(version===requestVersion){console.error(e);toast("Không lấy được mã sản phẩm V2: "+(e.message||e),5000)}
  }finally{if(version===requestVersion){activeCode="";setLoading(false)}}
}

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
    autoSearch:!!validSize,
    addSourceSelection:!!validSize
  });
  return true;
}

window.TimKiemNhanh=Object.assign(window.TimKiemNhanh||{},{
  openFromStockQuick
});

function bind(){
  setupBeepUnlockOnce(document);
  $("btnNew").onclick=resetToInitialState;
  $("btnLogout").onclick=async()=>{
    if(saleBusy||khachV27?.isCreating()||state.selected.some(r=>r.salePending)){toast("Đang xử lý dữ liệu. Vui lòng chờ kết quả trước khi đổi cơ sở.");return;}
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
      thoatAiV2();invalidateLookup();
      khachV27?.clear();
      reloadAfterLogout=true;
      state.selected=[];state.diadiem="";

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
      console.error("[TimKiemNhanh] Đăng xuất lỗi:",e);
      if(btn){btn.disabled=false;btn.textContent="Đăng xuất";}
      toast("Không đăng xuất được. Hãy thử lại.",5000);
    }
  };
  const codeInput=$("codeInput");
  codeInput.addEventListener("input",e=>{
    thoatAiV2();capNhatNutAi();
    preservePageHeight();
    invalidateLookup({keepSuggestions:true});
    if(state.mode!=="similar")resetSearchModeToDefault();
    const hadSource=!!(state.sourceMasp||state.sourceStockAfterCheck||state.sizeGuideOpen);
    if(hadSource){clearSourceForManualFilter();renderSizes();}
    const message="Nhập hoặc chọn mã sản phẩm để tiếp tục.";
    if(state.products.length||$("productList").textContent.trim()!==message)clearResults(message);
    if(laMoTaAi(e.target.value)){renderSuggestionRows([]);clearResults("Nhấn Enter hoặc Tìm bằng mô tả AI.");return;}
    const value=norm(e.target.value),version=suggestionVersion;
    if(!value){renderSuggestionRows([]);return;}
    const cached=suggestionCache.get(state.diadiem+":"+value);
    const preview=cached&&Date.now()-cached.time<30000?cached.rows:(lastSuggestionBranch===state.diadiem&&Date.now()-lastSuggestionTime<30000?lastSuggestionRows.filter(x=>norm(x.masp).includes(value)):[]);
    renderSuggestionRows(preview);
    // Never auto-confirm from suggestions. Refresh even after a local preview.
    suggestTimer=setTimeout(()=>loadSuggestions(value,version),120);
  });

  // First tap selects all; next tap puts the caret at the end, without scrolling.
  codeInput.addEventListener("click",()=>{
    if(codeClickSelected){
      codeInput.setSelectionRange(codeInput.value.length,codeInput.value.length);
      codeClickSelected=false;
    }else{
      codeInput.select();
      codeClickSelected=!!codeInput.value;
    }
  });
  codeInput.addEventListener("blur",()=>{codeClickSelected=false;});
  codeInput.addEventListener("input",()=>{codeClickSelected=false;});

  // Enter = nạp thông tin mã + tự mở StockQuickPopup của đúng mã đó.
  codeInput.addEventListener("keydown",e=>{
    if(e.key!=="Enter"||e.isComposing)return;
    e.preventDefault();
    xuLyNhapSmart(e.currentTarget.value);
  });
  $("btnTimMoTaAi").onclick=()=>{const raw=codeInput.value;if(raw.trim())xuLyNhapSmart(raw);else if(state.group&&state.size)search(true);else toast("Nhập mã hoặc chọn nhóm và size.");};
  $("btnKhoaAi").onclick=()=>{
    aiKhoaMa=!aiKhoaMa;
    const had=!!(aiPhien||aiDangTao);thoatAiV2();invalidateLookup();capNhatNutAi();
    if(had){clearResults("Đã thoát tìm AI. Nhập mã hoặc mô tả để tìm lại.");state.group="";state.mainGroup="";state.size="";state.form="";state.color="";state.referencePrice=0;$("formSelect").value="";$("colorSelect").value="";$("refPrice").value="";renderGroups();renderSizes();renderModes();}
    toast(aiKhoaMa?"Đã khóa tìm theo mã sản phẩm.":"Đã bật tự động nhận diện mô tả.");
  };
  ganKhoangGia();
  $("btnMore").onclick=()=>{if(state.mode==="range")search(!state.products.length);else if(aiPhien)search(false);};
  capNhatNutAi();
  $("sourceLocation").onclick=e=>{
    const masp=state.sourceMasp||norm($("codeInput")?.value);
    if(masp)window.StockQuick?.showFor(e.currentTarget,masp);
  };
  $("sourceLocation").onkeydown=e=>{
    if(e.key==="Enter"||e.key===" "){e.preventDefault();e.currentTarget.click()}
  };
  document.addEventListener("click",e=>{if(!e.target.closest(".codebox"))cancelSuggestions()});
  $("formSelect").onchange=async e=>{changedSearchConditions({keepResults:true});state.form=e.target.value;clearSourceForManualFilter();renderSizes();if(aiPhien||(state.group&&state.size))await search(true);else clearResults("Chọn nhóm và size để bắt đầu tìm kiếm.")};
  $("colorSelect").onchange=async e=>{changedSearchConditions({keepMode:true,keepResults:true});state.color=e.target.value;clearSourceForManualFilter();renderSizes();if(aiPhien||(state.group&&state.size))await search(true);else clearResults("Chọn nhóm và size để bắt đầu tìm kiếm.")};
  document.querySelectorAll(".modes .mode").forEach(b=>b.onclick=async()=>{
    clearCodeAlignment();preservePageHeight();invalidateLookup();
    const cu=state.mode;
    state.mode=b.dataset.mode;renderModes();
    if(state.mode==="range"){
      giaDaApDung=null;nhacGia();
      clearResults("Nhập hai mức giá rồi bấm Lọc.");
      if(aiPhien)baoAiV2("");
      $("tuGia").focus();$("tuGia").select();return;
    }
    if(cu==="range")clearResults("Chọn nhóm và size để bắt đầu tìm kiếm.");
    if(aiPhien||(state.group&&state.size))await search(true);
  });
  $("refPrice").onchange=async e=>{clearCodeAlignment();preservePageHeight();invalidateLookup();state.referencePrice=Number(e.target.value||0);if(aiPhien||(state.group&&state.size))await search(true)};
  $("btnScan").onclick=async()=>{$("scanOverlay").classList.add("show");await state.scanner.startScan()};
  $("btnCloseScan").onclick=()=>{state.scanner.stopScan();$("scanOverlay").classList.remove("show")};
  $("flashBtn").onclick=()=>state.scanner.toggleTorch();
  $("pickImage").onchange=e=>state.scanner.decodeFromFile(e.target.files?.[0]);
  $("imageOverlay").onclick=closeImage;
  initAutoLoad();
  initPageJump();
}

async function initScanner(){
  state.scanner=setupScanner({videoEl:$("scanVideo"),selectEl:$("cameraSelect"),statusEl:$("scanStatus"),onResult:async text=>{state.scanner.stopScan();$("scanOverlay").classList.remove("show");await processCode(text,{openStockQuick:true})}})
}

let appStarted=false;
let khoiTaoChoKetNoi=false;
window.addEventListener("ht:ket-noi-phuc-hoi",()=>{
  if(khoiTaoChoKetNoi&&!appStarted)void startApp();
});
async function startApp(){
  if(appStarted)return;
  appStarted=true;
  khoiTaoChoKetNoi=false;
  refreshAuthState();

  // Nhận MASP từ StockQuick thật sớm để mã xuất hiện ngay trên ô nhập.
  const incomingMasp=getIncomingMaspFromUrl();
  const input=$("codeInput");
  if(incomingMasp&&input)input.value=incomingMasp;

  prepareKhachSession();
  if(!khachV27)khachV27=taoQuanLyKhach({supabase,scope:khachScope,rows:()=>state.selected,busy:()=>saleBusy,toast,onChange:renderSelected,touch:touchKhachSession,onSize:async(group,size)=>{const g=mainKeyForGroup(group);if(!g||!SIZE_LIST.includes(String(size))){toast("Nhóm hoặc size chưa có trong cấu hình tìm kiếm.");return;}thoatAiV2();changedSearchConditions();clearSourceForManualFilter();state.mainGroup=g;state.group=MAIN_GROUPS[g].groups.find(c=>norm(c)===norm(group));state.size=String(size);$("codeInput").value="";capNhatNutAi();renderGroups();renderSizes();await search(true);}});
  khachV27.init();loadSelected();recoverSaleAcks();renderSourceLocation();renderSelected();renderSizes();renderModes();clearResults("Quét mã hoặc nhập mã sản phẩm rồi nhấn Enter để bắt đầu.");
  try{
    if(!validBranch())throw new Error("Không xác định được CS1/CS2 từ phiên đăng nhập.");
    try { await loadConfig(); } catch(e) {
      window.HT_KET_NOI?.report(e);
      khoiTaoChoKetNoi=["offline","retry","waiting"].includes(window.HT_KET_NOI?.getState());
      throw e;
    }
    renderGroups();
    bind();
    khoiTaoTomTatTimKiem();
    $("btnSettings").onclick=openDynamicSettings;
    window.addEventListener("focus",checkDynamicConfig);
    setInterval(()=>{if(!document.hidden)checkDynamicConfig();},60000);

    // Xử lý MASP trước scanner/bày mẫu để module phụ không thể chặn luồng này.
    await processIncomingMaspFromUrl(incomingMasp);

    try{await initScanner();}
    catch(scannerErr){console.warn("[TimKiemNhanh] Scanner lỗi nhưng không chặn tìm kiếm:",scannerErr);}

    try{
      initYeuCauBayMau({supabase,diadiem:state.diadiem,manvDangNhap:state.manv});
    }catch(bayMauErr){
      console.warn("[TimKiemNhanh] Yêu cầu bày mẫu lỗi nhưng không chặn tìm kiếm:",bayMauErr);
    }

    // No automatic focus on page startup (especially on iOS).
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

    const prevScope=`${state.manv}|${state.diadiem}`;
    refreshAuthState();
    if(appStarted&&(reloadAfterLogout||prevScope!==`${state.manv}|${state.diadiem}`)){
      // URL cũ ?cs=cs1 không được ghi đè cơ sở mới sau khi đổi địa điểm.
      try{const url=new URL(location.href);url.searchParams.delete("diadiem");url.searchParams.set("cs",cs);history.replaceState({},document.title,url.href);}catch{}
      location.reload();return true;
    }
    await startApp();
    return true;
  }
});
