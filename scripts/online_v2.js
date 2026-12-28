import {linkKhach15c,loiMoi15c,copy15c,zalo15c} from './online_loi_moi_v15c.js?v=15c';
// HOANTUYET ONLINE V2 — SMART AUTH: doc lap phien ban hang/CRM.
import {mountCRM} from './online_crm_v15b.js?v=19a4';
import {hubCRMChinhThuc} from './online_ai_search_hub_crm_v12.js?v=14';
import {taoStockQuickOnline} from './stockQuickPopup_online.js?v=312';
import {TRANSFER_KEY,DRAFT_KEY} from './gioHangBridge.js?v=3101';
import {khoiTaoDangNhapOnlineV2,goiApiOnlineV2,thoatOnlineV2} from './online_dang_nhap.js?v=313';
let sb=null;
// Chi dung anon client doc lap cho Realtime Broadcast; khong doc token Warehouse.
async function moRealtimeOnline(){
  try{const {createClient}=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');return createClient('https://rddjrmbyftlcvrgzlyby.supabase.co','eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJkZGpybWJ5ZnRsY3ZyZ3pseWJ5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDY3NjU4MDQsImV4cCI6MjA2MjM0MTgwNH0.-0xtqxn6b9OBz4unTTvJ4klxizWhHa1iSuYGm7cOYTM',{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false,storageKey:'ht_online_v2_realtime'}});}catch{return null;}
}
const $=id=>document.getElementById(id);
const syncTitle=()=>{$('shareTitle').value=$('title').value;};
$('title').addEventListener('input',syncTitle);$('shareTitle').addEventListener('input',()=>{$('title').value=$('shareTitle').value;});
syncTitle();
const openStockQuick=taoStockQuickOnline({api:(...a)=>onlineAPI(...a),isActive:()=>!!user});
const IMG_BASE='https://rddjrmbyftlcvrgzlyby.supabase.co/storage/v1/object/public/anhsanpham/';
let items=[], cartId=null, shareToken=null, busy=false, user=null, page=0, more=false, readOnly=false;
let linkedCustomerCode=null,linkedCustomer=null;
let historyTable=null,historyRows=[],historySelected=new Set();
let historyReady=false,historyLoading=null,staffLoading=null,staffReady=false,historySeq=0;
let historyTimer=null,historyAbort=null,historyAutoPending=false;
const auditBegin=n=>window.HTOnlineAudit?.begin(n)||(()=>{});
const auditPaint=n=>window.HTOnlineAudit?.paint(n);
const mobileView = matchMedia('(max-width:760px)');
const mobileTabs = {topCart:'new',productsPanel:'products',sharePanel:'share',historyTitle:'history',phongTuVanPanel:'chat'};
let mobileTab='new', previousMobileTab='new';
let crm15=null,chat15=null,pendingChat15=null;
function showMobileView(view, scroll=true){
 if(!Object.values(mobileTabs).includes(view))return;
 if(view==='chat'&&mobileTab!=='chat')previousMobileTab=mobileTab;
 const closing=view!=='chat'&&mobileTab==='chat';
 mobileTab=view;if(view==='share')syncTitle();if(closing)document.dispatchEvent(new Event('ht-online-v30-close-chat'));$('app').dataset.mobileView=view;
 for(const a of document.querySelectorAll('.appnav a')){const active=mobileTabs[a.hash.slice(1)]===view;if(active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');}
 if(mobileView.matches&&scroll)window.scrollTo(0,0);
 if(view==='history'&&user)void ensureHistory().catch(e=>say(e.message,true));
}
for(const a of document.querySelectorAll('.appnav a'))a.addEventListener('click',e=>{
 delete $('app').dataset.crmSpace;
 if(!mobileView.matches){if(a.hash==='#historyTitle'&&user)void ensureHistory().catch(e=>say(e.message,true));return;} e.preventDefault();showMobileView(mobileTabs[a.hash.slice(1)]);
 // Khi module chat chua tai, giu yeu cau mo; module se xu ly sau khi mount.
});
document.addEventListener('ht-online-v30-chat-open',()=>{if(mobileView.matches)showMobileView('chat',false);});
document.addEventListener('ht-online-v30-chat-closed',()=>{if(mobileTab==='chat')showMobileView(previousMobileTab,false);if($('app').dataset.crmMode==='chat')crm15?.resume();});
function applyMobileMode(){
 for(const id of ['mobileFindDetails','mobileHistoryFilters'])$(id).open=!mobileView.matches;
 if(!mobileView.matches&&historyTable)requestAnimationFrame(()=>historyTable?.redraw(true));
}
applyMobileMode();showMobileView('new',false);
mobileView.addEventListener('change',applyMobileMode);
$('mobileGoShare').onclick=()=>showMobileView('share');
$('ht141b-center').onclick=()=>{if(!user)return;showMobileView('share');if(!mobileView.matches)$('customerPanel').scrollIntoView({block:'start'});$('customerCode').focus();};
$('onlinePointSettings141b').onclick=async()=>{if(!user?.admin)return;try{const c=await onlineAPI('cau_hinh_tb_diem_v141b',{op:'doc'});const n=prompt('Ngưỡng gửi TỰ ĐỘNG (đồng). Nhập 0 để tắt tự động; nút gửi thủ công luôn gửi từ 1 điểm.',c.bat?String(c.nguong):'0');if(n===null)return;const raw=n.trim();const v=/^\d+$/.test(raw)?Number(raw):/^\d{1,3}([., ]\d{3})+$/.test(raw)?Number(raw.replace(/[., ]/g,'')):NaN;if(!Number.isInteger(v)||v<0||v>10000000||(v>0&&v<1000))throw Error('Nhập 0 hoặc số từ 1.000 đến 10.000.000');const saved=await onlineAPI('cau_hinh_tb_diem_v141b',{op:'luu',bat:v>0,nguong:v||c.nguong,bat_thu_cong:true});say('Đã lưu: '+(saved.bat?'tự động từ '+Number(saved.nguong).toLocaleString('vi-VN')+' đ':'tắt tự động')+'; thủ công từ 1 điểm.');}catch(e){say(e.message,true);}};

$('mobileAccountToggle').onclick=()=>{const b=$('mobileAccountToggle');b.setAttribute('aria-expanded',String(b.getAttribute('aria-expanded')!=='true'));};
let savedSignature="", openedUpdatedAt=null, pendingCodes=[], allowNavigation=false;
const signature=()=>JSON.stringify([cartId,$("title").value,$("channel").value,$("branch").value,linkedCustomerCode,getJsonItems()]);
const markClean=()=>{savedSignature=signature();};
const changed=()=>signature()!==savedSignature;
function confirmLeave(){return !changed()||confirm("Giỏ có thay đổi chưa lưu. Bỏ thay đổi?");}
$('quyenAiGio').onclick=async()=>{if(!user?.admin||!cartId||busy)return;const id=cartId;const btn=$('quyenAiGio');btn.disabled=true;try{const d=await onlineAPI('tuong_tac_nhan_vien_v211',{op:'ai_quyen_gio',payload:{gio_id:id}});if(cartId!==id)return;const bat=!d.bat;if(!confirm((d.bat?'Giỏ đang được phép AI. Tắt AI cho toàn bộ phòng?':'Giỏ chưa được phép AI. Cho phép AI cho giỏ này?')+'\nGiỏ '+id.slice(0,8)))return;await onlineAPI('tuong_tac_nhan_vien_v211',{op:'ai_quyen_gio',payload:{gio_id:id,bat}});say(bat?'Đã cấp phép AI cho giỏ. Cần giao phòng; phiên mới không cần xác nhận lặp lại.':'Đã tắt AI cho giỏ.');}catch(e){say(e.message,true);}finally{info();}};
function info(){syncTitle();$('quyenAiGio').hidden=!user?.admin;$('quyenAiGio').disabled=!cartId||busy; $("cartInfo").textContent=(cartId?"Giỏ "+cartId.slice(0,8):"Giỏ mới")+(readOnly?" · chỉ xem":""); }

async function onlineAPI(action,args={},signal){return goiApiOnlineV2(action,args,signal);}

const fmt=n=>Number(n||0).toLocaleString('vi-VN')+' đ';

// Popup anh lon dung chung cho anh san pham trong gio.
function openImage(src, alt='Ảnh sản phẩm') {
  const box=$('online-image-viewer');
  const img=$('online-image-full');
  const title=$('online-image-caption');
  img.src=src; img.alt=alt;
  title.textContent=alt;
  box.hidden=false;
  document.body.classList.add('online-modal-open');
  $('online-image-close').focus();
}
function closeImage(){
  const box=$('online-image-viewer');
  box.hidden=true;
  $('online-image-full').removeAttribute('src');
  document.body.classList.remove('online-modal-open');
}
$('online-image-close').addEventListener('click',closeImage);
$('online-image-viewer').addEventListener('click',e=>{if(e.target.id==='online-image-viewer')closeImage();});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('online-image-viewer').hidden)closeImage();});

// Goi y ma hang va ten hang tu dmhanghoa, chi lay it dong va khong doc gia nhap.
let suggestTimer=null, suggestVersion=0;
const suggestionInput=$('masp'), suggestionList=$('online-product-suggestions');
suggestionInput.addEventListener('input',()=>{
  clearTimeout(suggestTimer);
  const query=suggestionInput.value.trim();
  const version=++suggestVersion;
  suggestionList.replaceChildren();
  if(query.length<2)return;
  suggestTimer=setTimeout(async()=>{
    try{
      if(!user)return;
      const rows=await onlineAPI('product_suggest_online_v2',{keyword:query});
      if(version!==suggestVersion)return;
      const seen=new Set();
      for(const p of rows||[]){
        const code=String(p.masp||'').trim();
        if(!code||seen.has(code))continue;
        seen.add(code);
        const opt=document.createElement('option');
        opt.value=code;opt.label=String(p.tensp||'');suggestionList.append(opt);
        if(seen.size>=20)break;
      }
    }catch(err){console.warn('[Online V1] Goi y ma hang:',err.message||err);}
  },280);
});
function say(msg,isError=false){$('status').textContent=msg;$('status').className='status '+(isError?'bad':'ok');$('appFeedback').textContent=msg;$('appFeedback').className='appFeedback '+(isError?'bad':'ok');}
function setBusy(v){busy=v;$('quyenAiGio').disabled=v||!cartId;updateDeleteButton(); $('app').setAttribute('aria-busy',String(v));for(const id of ['lookup','bulkAdd','save','share','clear','newCart','cloneCart','searchAdvanced','reload','prevPage','nextPage','refreshStock'])$(id).disabled=v; for(const id of ['lookup','bulkAdd','save','share','searchAdvanced','clear'])$(id).disabled=v||readOnly; $('prevPage').disabled=v||!historyReady||page===0; $('nextPage').disabled=v||!historyReady||!more; for(const el of $('cart').querySelectorAll('input,button:not(.online-stock-code)'))el.disabled=v||readOnly; for(const id of ['title','shareTitle','channel','branch','masp','bulk'])$(id).disabled=v||readOnly; $('previewCart').disabled=v||readOnly; $('applyIncoming').disabled=v||readOnly||!pendingCodes.length; $('discardIncoming').disabled=v; $('copyUrl').disabled=v||readOnly; updateCustomerControls();}
function imageUrl(masp){return IMG_BASE+encodeURIComponent(masp)+'.JPG';}
function getJsonItems(){return items.map(({masp,size,ghichu})=>({masp,size,ghichu}));}
function render(){
  $('count').textContent=items.length;const root=$('cart');root.replaceChildren();
  items.forEach((p,i)=>{
    const card=document.createElement('article');card.className='item';
    const im=document.createElement('img');im.alt=p.masp;im.src=imageUrl(p.masp);im.loading='lazy';
    im.onerror=()=>{im.style.display='none';};
    im.classList.add('online-zoomable');im.title='Bấm để xem ảnh lớn';
    im.addEventListener('click',()=>openImage(im.currentSrc||im.src,`${p.masp} · ${p.tensp||''}`));
    const name=document.createElement('div');name.className='meta';
    const codeButton=document.createElement('button');codeButton.type='button';codeButton.className='online-stock-code';codeButton.textContent=p.masp;codeButton.title='Xem tồn kho chi tiết';codeButton.onclick=()=>openStockQuick(p.masp);name.append(codeButton,document.createTextNode(' · '+(p.tensp||'')));
    const price=document.createElement('div');price.className='price-line';
    const net=Number(p.gia_sau_km??p.giale),gross=Number(p.giale);
    if(net<gross){const old=document.createElement('span');old.className='price-old';old.textContent=fmt(gross);price.append(old);}
    const final=document.createElement('span');final.className='price-net';final.textContent=fmt(net);price.append(final);name.append(price);
    const stock=document.createElement('div');stock.className='meta';
    stock.classList.add('online-item-stock');stock.dataset.code=p.masp;stock.textContent=stockText(p);
    const sizeLabel=document.createElement('label');sizeLabel.textContent='Size tư vấn';
    const size=document.createElement('input');size.value=p.size||'';size.maxLength=30;
    size.addEventListener('input',()=>{p.size=size.value;});sizeLabel.append(size);
    const noteLabel=document.createElement('label');noteLabel.textContent='Ghi chú hiển thị cho khách';
    const note=document.createElement('input');note.value=p.ghichu||'';note.maxLength=300;
    note.addEventListener('input',()=>{p.ghichu=note.value;});noteLabel.append(note);
    const remove=document.createElement('button');remove.className='danger';remove.textContent='Bỏ sản phẩm';
    remove.onclick=()=>{items.splice(i,1);render();};
    card.append(im,name,stock,sizeLabel,noteLabel,remove);root.append(card);for(const el of [size,note,remove])el.disabled=busy||readOnly;
  });
}
function stockText(p){return p.stockMissing?'Mã không còn kinh doanh hoặc không tìm thấy':!p.stockLoaded?'Tồn: chưa tải':'Size/tồn: '+(Object.keys(p.ton_sizes||{}).length?Object.entries(p.ton_sizes||{}).map(([sz,x])=>`${sz}: CS1 ${x.ton_cs1||0}/CS2 ${x.ton_cs2||0}`).join(' · '):'Không có tồn theo size');}
async function stockBatch(codes){
 const unique=[...new Set(codes.map(x=>String(x).trim().toUpperCase()).filter(Boolean))];
 if(!unique.length)return new Map();
 if(unique.length>50)throw new Error('Tối đa 50 mã mỗi lần.');
 const data=await onlineAPI('cart_stock_batch_v2',{codes:unique,branch:$('branch').value});
 return new Map((data||[]).map(p=>[p.masp.trim().toUpperCase(),p]));
}
let stockSeq=0;
async function refreshStock(onlyMissing=false){
 const snapshot=items.filter(p=>!onlyMissing||!p.stockLoaded),branch=$('branch').value,who=user,seq=++stockSeq;
 if(!snapshot.length)return;
 $('stockInfo').textContent='Đang tải tồn hiện tại…';
 const current=()=>user===who&&seq===stockSeq&&$('branch').value===branch&&snapshot.some(p=>items.includes(p));
 const paint=()=>{for(const node of $('cart').querySelectorAll('.online-item-stock')){const p=items.find(x=>x.masp===node.dataset.code);if(p)node.textContent=stockText(p);}};
 try{const map=await stockBatch(snapshot.map(p=>p.masp));if(!current())return;for(const p of snapshot){if(!items.includes(p))continue;const x=map.get(p.masp.trim().toUpperCase());p.ton_sizes=x?.ton_sizes||{};p.stockMissing=!x||x.active===false;p.stockLoaded=!!x;}paint();$('stockInfo').textContent='Tồn cập nhật '+new Date().toLocaleTimeString('vi-VN');}
 catch(e){if(!current())return;for(const p of snapshot){if(!items.includes(p))continue;p.stockLoaded=false;p.ton_sizes={};}paint();$('stockInfo').textContent='Không tải được tồn – bấm Tải tồn để thử lại.';console.warn(e);}
}
async function addCodes(codes){
 const existing=new Set(items.map(p=>p.masp.trim().toUpperCase()));
 const unique=[...new Set(codes.map(c=>String(c).trim().toUpperCase()).filter(Boolean))].filter(c=>!existing.has(c));
 const batch=unique.slice(0,50-items.length), failed=unique.slice(batch.length);
 const map=await stockBatch(batch);let ok=0;
 for(const code of batch){const p=map.get(code);if(!p||p.active===false){failed.push(code);continue;}items.push({masp:p.masp,tensp:p.tensp,giale:p.giale,gia_sau_km:p.gia_sau_km,ton_sizes:p.ton_sizes||{},stockLoaded:true,size:'',ghichu:''});ok++;}
 render();return {ok,failed};
}
async function lookup(code){const r=await addCodes([code]);if(r.failed.length)throw new Error('Không thêm được: '+r.failed.join(', '));say(r.ok?'Đã thêm '+code:'Mã đã có hoặc trống.');return !!r.ok;}
async function run(fn){if(busy)return;setBusy(true);try{await fn();}catch(e){console.error(e);say(e.message||'Có lỗi xảy ra',true);}finally{setBusy(false);}}
$('lookup').onclick=()=>run(async()=>{await lookup($('masp').value);$('masp').value='';$('masp').focus();});
$('masp').addEventListener('keydown',e=>{if(e.key==='Enter'){$('lookup').click();}});
$('bulkAdd').onclick=()=>run(async()=>{
  const lines=[...new Set($('bulk').value.split(/[\n,;]+/).map(x=>x.trim()).filter(Boolean))];
  const {ok,failed}=await addCodes(lines);say(`Đã thêm ${ok} mã.`+(failed.length?'\nKhông thêm: '+failed.join(', '):''),failed.length>0);
});
function resetCart(clone=false){if(busy||!confirmLeave())return false; if(clone&&!items.length){say('Giỏ chưa có sản phẩm.',true);return;} const old=items.map(x=>({...x}));cartId=null;mainSpaceId142b=null;openedUpdatedAt=null;shareToken=null;readOnly=false;setLinkedCustomer(null);$('url').value='';$('linkInfo').textContent='Chưa có link';$('title').value=clone?'Bản sao giỏ tư vấn':'Giỏ tư vấn sản phẩm';$('channel').value=clone?$('channel').value:'khac';if(!clone)$('branch').value=user?.cs||'cs1';items=clone?old.map(x=>({...x,ghichu:'',size:''})):[];$('masp').value='';$('bulk').value='';render();info();$('stockInfo').textContent='';if(!clone)markClean();setBusy(false);say(clone?'Đã nhân bản bản soạn; hãy lưu để tạo giỏ độc lập.':'Đã tạo giỏ mới trên màn hình.');return true;}
$('clear').onclick=$('newCart').onclick=()=>resetCart();$('cloneCart').onclick=()=>resetCart(true);
$('jumpHistory').onclick=()=>{void ensureHistory().catch(e=>say(e.message,true));if(mobileView.matches)showMobileView('history');else $('historyTitle').scrollIntoView({behavior:'smooth'});};
$('searchAdvanced').onclick=()=>{if(busy||readOnly)return;if(pendingCodes.length){say('Hãy xử lý danh sách mã đang chờ trước khi tìm thêm.',true);return;}try{sessionStorage.setItem(DRAFT_KEY,JSON.stringify({owner:user.id,manv:user.manv,sessionCs:user.cs,at:Date.now(),cartId,items,title:$('title').value,channel:$('channel').value,branch:$('branch').value,token:shareToken,url:$('url').value,savedSignature,openedUpdatedAt,customerCode:linkedCustomerCode}));allowNavigation=true;location.assign('/timkiemnhanh_v2.html?mode=tuvan');}catch(e){say(e.message,true);}};
$('previewCart').onclick=async()=>{if(changed()){say('Lưu giỏ trước khi xem bản đã gửi.',true);return;}if(!$('url').value){say('Chưa có link còn hạn.',true);return;}try{const link=new URL($('url').value).searchParams.get('t'),d=await onlineAPI('khong_gian_preview_v15c',{link});const dialog=document.createElement('dialog');dialog.className='customer-dialog';const h=document.createElement('h2');h.textContent=d.tieu_de||'Không gian mua sắm';const close=document.createElement('button');close.type='button';close.textContent='Đóng';close.onclick=()=>dialog.close();dialog.append(h,close);for(const item of d.items||[]){const line=document.createElement('div'),img=document.createElement('img'),txt=document.createElement('p');img.loading='lazy';img.style.cssText='width:96px;height:auto;float:left;margin:4px 10px 4px 0';img.src='https://rddjrmbyftlcvrgzlyby.supabase.co/storage/v1/object/public/anhsanpham/'+encodeURIComponent(item.masp)+'.JPG';txt.textContent=[item.tensp||item.masp,item.size,Number(item.gia_sau_km??item.gia_bao).toLocaleString('vi-VN')+' đ'].filter(Boolean).join(' · ');line.style.cssText='display:flow-root;border-bottom:1px solid #ddd';line.append(img,txt);dialog.append(line);}document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.showModal();}catch(e){say(e.message,true);}};

function applyLink(d){openedUpdatedAt=d.updated_at;shareToken=d.share_token;$('url').value=validUrl(d);$('linkInfo').textContent=d.trang_thai==='thu_hoi'?'Đã thu hồi':d.share_token?(d.share_expires_at==='infinity'?'Link không thời hạn':('Hạn link cũ '+new Date(d.share_expires_at).toLocaleString('vi-VN'))):'Chưa có link';}
async function save({refresh=true,force=false}={}){
 if(readOnly)throw new Error('Giỏ chỉ xem.');if($('customerCode').value!==(linkedCustomerCode||''))throw new Error('Mã KH đang nhập chưa được xác nhận. Bấm Tìm KH hoặc xóa mã đang nhập.');if(!items.length)throw new Error('Giỏ chưa có sản phẩm.');
 if(!changed()&&cartId&&!force)return;
 if(shareToken&&!confirm('Cập nhật giỏ sẽ thay đổi nội dung khách xem ngay nếu link còn hạn. Giá được lấy lại từ danh mục. Tiếp tục?'))throw new Error('Đã dừng lưu.');
 const detail=await onlineAPI('cart_save_dynamic_v2',{p_id:cartId,p_makh:linkedCustomerCode,p_tieu_de:$('title').value,p_kenh:$('channel').value,p_diadiem:$('branch').value,p_items:getJsonItems(),expected_updated_at:openedUpdatedAt});
 cartId=detail.id;applyLink(detail);items=detail.items.map(p=>({...p,giale:p.gia_bao,ton_sizes:items.find(x=>x.masp===p.masp)?.ton_sizes||{},stockLoaded:items.find(x=>x.masp===p.masp)?.stockLoaded,stockMissing:items.find(x=>x.masp===p.masp)?.stockMissing}));render();info();markClean();say('Đã lưu giỏ; không đổi link hoặc thời hạn.');if(refresh){historyReady=false;if(!mobileView.matches||mobileTab==='history')await loadHistory();}
}
$('refreshStock').onclick=()=>run(refreshStock);$('branch').addEventListener('change',()=>run(refreshStock));
// Ask before entering run(): run disables the input, so focus must happen outside it.
async function confirmCustomerBeforeSave(){
 if(busy||readOnly)return false;
 if(linkedCustomerCode){if($('customerCode').value!==linkedCustomerCode){$('customerNote').textContent='Hãy chọn đúng khách hoặc bỏ liên kết trước khi lưu.';focusCustomerInput();return false;}return true;}
 hideCustomerSuggestions();
 const dialog=$('customerMissingDialog');if(dialog.open)return false;
 const decision=await new Promise(resolve=>{
  dialog.returnValue='';
  $('missingEnter').onclick=()=>dialog.close('enter');
  $('missingSave').onclick=()=>dialog.close('save');
  dialog.addEventListener('close',()=>resolve(dialog.returnValue),{once:true});
  dialog.showModal();
 });
 if(decision==='enter'){focusCustomerInput();return false;}
 if(decision!=='save')return false;
 setLinkedCustomer(null);return true;
}
function focusCustomerInput(){if(mobileView.matches)showMobileView('share');const el=$('customerCode');el.scrollIntoView({block:'center',behavior:'auto'});el.focus({preventScroll:true});el.select();scheduleKh();}
$('save').onclick=async()=>{if(busy||readOnly)return;if(!items.length){say('Giỏ chưa có sản phẩm.',true);return;}if(await confirmCustomerBeforeSave())await run(()=>save({force:true}));};
let mainSpaceId142b=null;
async function linkAction(){
 if($('customerCode').value!==(linkedCustomerCode||''))throw new Error('Hãy xác nhận mã khách trước khi chia sẻ.');
 if(readOnly)throw new Error('Giỏ chỉ xem.');
 if(shareToken&&cartId!==mainSpaceId142b&&!confirm('Link cũ sẽ mất hiệu lực. Tạo link thay thế?'))return;
 if(changed()||!cartId)await save({refresh:false});
 const d=await onlineAPI('cart_link_dynamic_v2',{id:cartId,operation:'share',expected_updated_at:openedUpdatedAt});applyLink(d);say('Đã tạo link không thời hạn. Bấm sao chép để gửi khách.');historyReady=false;if(!mobileView.matches||mobileTab==='history')await loadHistory();
}
$('thuHoi17').onclick=()=>run(async()=>{
 if(readOnly||!cartId||!shareToken)throw new Error('Cần mở giỏ có link thuộc quyền quản lý.');
 if(!confirm('Ngắt link của giỏ này? Dữ liệu và lịch sử vẫn được giữ.'))return;
 const d=await onlineAPI('cart_link_dynamic_v2',{id:cartId,operation:'revoke',expected_updated_at:openedUpdatedAt});applyLink(d);say('Đã thu hồi link.');historyReady=false;await loadHistory();
});
$('share').onclick=async()=>{if(busy||readOnly)return;if(!items.length&&cartId===mainSpaceId142b&&shareToken){await run(()=>copyText($('url').value));return;}if(!items.length){say('Giỏ chưa có sản phẩm.',true);return;}if((changed()||!cartId||$('customerCode').value!==(linkedCustomerCode||''))&&!(await confirmCustomerBeforeSave()))return;await run(linkAction);};
async function copyText(s){if(!s){say('Chưa có nội dung để sao chép.',true);return;}
  await navigator.clipboard.writeText(s);say('Đã sao chép.');}
$('copyUrl').onclick=()=>run(async()=>{if(changed())throw new Error('Giỏ có thay đổi chưa lưu.');if(!cartId)throw new Error('Chưa lưu giỏ.');const d=await onlineAPI('cart_detail_v2',{id:cartId});if(d.updated_at!==openedUpdatedAt)throw new Error('Giỏ đã thay đổi. Hãy mở lại giỏ.');applyLink(d);await copyText($('url').value);});
function validUrl(x){return x.trang_thai==='chia_se'&&x.share_token&&(x.share_expires_at==='infinity'||Date.parse(x.share_expires_at)>Date.now())?new URL('/hoantuyet_gio_tuvan.html?t='+encodeURIComponent(x.share_token),location.origin).href:'';}
function updateDeleteButton(){const b=$('deleteCarts');if(b){b.disabled=busy||!user?.can_delete_carts||!historySelected.size;b.textContent=`Xóa vĩnh viễn đã chọn (${historySelected.size})`;}}
function historyStatus(x){return x.trang_thai==='thu_hoi'?'Thu hồi':x.trang_thai==='chia_se'?((x.share_expires_at==='infinity'||Date.parse(x.share_expires_at)>Date.now())?(x.share_expires_at==='infinity'?'Không thời hạn':'Còn hạn'):'Hết hạn'):'Nháp';}
function openHistoryButton(x){const b=document.createElement('button');b.className='secondary';b.textContent=x.editable?'Mở':'Xem';b.onclick=e=>{e.stopPropagation();if(!busy&&confirmLeave())run(()=>openCart(x));};return b;}
function historyActions(x){const wrap=document.createElement('div');wrap.style.cssText='display:flex;gap:6px;flex-wrap:wrap';wrap.append(openHistoryButton(x));if(user?.admin){const b=document.createElement('button');b.className='danger';b.textContent='Xóa';b.onclick=e=>{e.stopPropagation();deleteHistory([x],true);};wrap.append(b);}return wrap;}
function checkBox(x){const c=document.createElement('input');c.type='checkbox';c.dataset.cartId=x.id;c.checked=historySelected.has(x.id);c.setAttribute('aria-label','Chọn giỏ '+x.tieu_de);c.onclick=e=>e.stopPropagation();c.onchange=()=>{if(busy){c.checked=historySelected.has(x.id);return;}if(c.checked)historySelected.add(x.id);else historySelected.delete(x.id);for(const other of document.querySelectorAll('input[data-cart-id]'))if(other.dataset.cartId===x.id)other.checked=c.checked;updateDeleteButton();};return c;}
let tabulatorLoading=null;
async function ensureHistoryTabulator(){if(window.Tabulator)return true;if(tabulatorLoading)return tabulatorLoading;tabulatorLoading=new Promise(resolve=>{const script=document.createElement('script');script.src='https://cdn.jsdelivr.net/npm/tabulator-tables@6.6.1/dist/js/tabulator.min.js';script.onload=()=>resolve(!!window.Tabulator);script.onerror=()=>resolve(false);document.head.append(script);});try{return await tabulatorLoading;}finally{tabulatorLoading=null;}}
function drawFallback(data){const root=$('historyGrid');root.replaceChildren();const wrap=document.createElement('div');wrap.className='history-fallback';const t=document.createElement('table');const head=t.createTHead().insertRow();for(const label of [...(user.can_delete_carts?['Chọn']:[]),'Ngày','Tiêu đề','Mã KH','Tên KH','NV','Kênh','CS','Link','Mở']){const h=document.createElement('th');h.textContent=label;head.append(h);}const body=t.createTBody();for(const x of data){const r=body.insertRow();if(user.can_delete_carts)r.insertCell().append(checkBox(x));for(const v of [x.date_label,x.tieu_de,x.makh,x.tenkh,x.owner_label,x.kenh,x.diadiem,x.link_label])r.insertCell().textContent=v||'';r.insertCell().append(historyActions(x));}wrap.append(t);root.append(wrap);}
function drawMobileHistory(records){
 const root=$('historyMobileCards');root.replaceChildren();
 if(!records.length){root.textContent='Không có giỏ phù hợp';return;}
 for(const x of records){
  const card=document.createElement('article');card.className='mobile-history-card';
  const heading=document.createElement('strong');heading.textContent=x.tieu_de||'Giỏ tư vấn sản phẩm';
  const date=document.createElement('small');date.textContent=new Date(x.updated_at||x.created_at).toLocaleString('vi-VN');
  const customer=document.createElement('div');customer.textContent=[x.tenkh,x.makh].filter(Boolean).join(' · ')||'Chưa gắn khách';
  const meta=document.createElement('small');meta.textContent=[x.owner_label,x.kenh,String(x.diadiem||'').toUpperCase()].filter(Boolean).join(' · ');
  const actions=document.createElement('div');actions.className='mobile-history-actions';
  const state=document.createElement('span');state.textContent=x.link_label;state.dataset.state=x.link_label;
  if(user.can_delete_carts){const label=document.createElement('label');label.append(checkBox(x),document.createTextNode(' Chọn'));actions.append(label);}
  actions.append(state,historyActions(x));card.append(heading,date,customer,meta,actions);root.append(card);
 }
}
async function drawHistory(data,seq=historySeq){
 if(seq!==historySeq)return;
 const records=data.map(x=>({...x,date_label:new Date(x.created_at).toLocaleString('vi-VN'),link_label:historyStatus(x)}));
 historySelected.clear();updateDeleteButton();
 drawMobileHistory(records);
 if(mobileView.matches&&!historyTable)return;
 if(historyTable){await historyTable.replaceData(records);return;}
 const available=await ensureHistoryTabulator();if(seq!==historySeq)return;if(historyTable){await historyTable.replaceData(records);return;}if(!available){drawFallback(records);say('Không tải được Tabulator; đang dùng bảng dự phòng. Bộ lọc phía trên vẫn hoạt động.',true);return;}
 const cols=[...(user.can_delete_carts?[{title:'✓',width:42,minWidth:42,frozen:true,headerSort:false,resizable:false,formatter:c=>checkBox(c.getRow().getData())}]:[]),
 {title:'Ngày',field:'date_label',width:122,headerFilter:'input',sorter:(a,b,ar,br)=>Date.parse(ar.getData().created_at)-Date.parse(br.getData().created_at)},
 {title:'Tiêu đề',field:'tieu_de',minWidth:130,widthGrow:2,headerFilter:'input',formatter:'plaintext'},
 {title:'Mã KH',field:'makh',width:115,headerFilter:'input',formatter:'plaintext'},
 {title:'Tên KH',field:'tenkh',minWidth:130,headerFilter:'input',formatter:'plaintext'},
 {title:'NV',field:'owner_label',width:72,headerFilter:'input',formatter:'plaintext'},
 {title:'Kênh',field:'kenh',width:90,headerFilter:'input',formatter:'plaintext'},
 {title:'CS',field:'diadiem',width:60,headerFilter:'input',formatter:'plaintext'},
 {title:'Link',field:'link_label',width:90,headerFilter:'input',formatter:'plaintext'},
 {title:'Thao tác',width:user.admin?160:75,minWidth:75,frozen:true,headerSort:false,formatter:c=>historyActions(c.getRow().getData())}];
 historyTable=new window.Tabulator('#historyGrid',{data:records,index:'id',layout:'fitColumns',responsiveLayout:false,height:'min(55vh,560px)',placeholder:'Không có giỏ phù hợp',columns:cols,movableColumns:true});
 // Khi loc cot, bo chon dong bi an de tranh xoa nham.
 historyTable.on('renderComplete',()=>{for(const c of document.querySelectorAll('input[data-cart-id]'))c.checked=historySelected.has(c.dataset.cartId);});
 historyTable.on('dataFiltered',(_filters,visible)=>{const ids=new Set(visible.map(r=>r.getData().id));for(const id of historySelected)if(!ids.has(id))historySelected.delete(id);for(const c of document.querySelectorAll('input[data-cart-id]'))c.checked=historySelected.has(c.dataset.cartId);updateDeleteButton();});
 await new Promise(resolve=>historyTable.on('tableBuilt',resolve));
}
mobileView.addEventListener('change',()=>{if(!mobileView.matches&&user&&!historyTable){void drawHistory(historyRows).catch(e=>say(e.message,true));}else if(!mobileView.matches&&historyTable){requestAnimationFrame(()=>historyTable?.redraw(true));}});
async function loadHistory(){
 clearTimeout(historyTimer);historyAutoPending=false;historyAbort?.abort();const ctrl=new AbortController();historyAbort=ctrl;const seq=++historySeq,requestedPage=page;
 const end=auditBegin('ui.history.search');let ok=false;
 $('pageInfo').textContent='Đang tìm giỏ…';historyReady=false;historySelected.clear();updateDeleteButton();$('prevPage').disabled=true;$('nextPage').disabled=true;
 try{
 const data=await onlineAPI('cart_search_v2',{page:requestedPage,keyword:$('filterText').value,product:$('filterProduct').value,customer:$('filterCustomer').value,from:$('filterFrom').value,to:$('filterTo').value,channel:$('filterChannel').value,branch:$('filterBranch').value,owner:$('filterOwner').value,link:$('filterLink').value},ctrl.signal);
 if(seq!==historySeq||!user)return;
 more=data.more;historyRows=data.rows;const drawEnd=auditBegin('ui.history.render');try{await drawHistory(data.rows,seq);}finally{drawEnd();}if(seq!==historySeq||!user)return;
 $('pageInfo').textContent=`Trang ${requestedPage+1} · ${data.rows.length} giỏ`;historyReady=true;$('historyGrid').style.visibility='';$('prevPage').disabled=busy||page===0;$('nextPage').disabled=busy||!more;ok=true;auditPaint('ui.history.paint_after_render');
 }catch(e){if(seq===historySeq&&e.name!=='AbortError'){$('pageInfo').textContent='Không tải được kết quả. Bấm Tìm / tải lại.';throw e;}}
 finally{if(historyAbort===ctrl)historyAbort=null;end(ok);}
}
function scheduleHistory(){
 if(!user)return;clearTimeout(historyTimer);historySeq++;historyAbort?.abort();historyReady=false;historyAutoPending=true;historySelected.clear();updateDeleteButton();$('prevPage').disabled=true;$('nextPage').disabled=true;
 $('pageInfo').textContent='Đang chờ tìm…';
 // Không cho bấm/xóa nhầm các dòng thuộc từ khóa cũ.
 $('historyMobileCards').replaceChildren();$('historyGrid').style.visibility='hidden';historyRows=[];
 historyTimer=setTimeout(()=>{if(!user)return;if(busy){scheduleHistory();return;}page=0;void loadHistory().catch(e=>say(e.message,true));},220);
}
for(const id of ['filterText','filterCustomer'])$(id).addEventListener('input',scheduleHistory);
async function ensureStaff(){
 if(!user?.admin||staffReady)return;if(staffLoading)return staffLoading;
 staffLoading=(async()=>{const staff=await onlineAPI('online_v11_staff_choices');for(const x of staff)$('filterOwner').add(new Option(x.manv+' – '+x.tennv,x.uid));staffReady=true;})().finally(()=>staffLoading=null);return staffLoading;
}
async function ensureHistory(){
 if(historyAutoPending||historyAbort)return;
 if(historyReady)return;if(historyLoading)return historyLoading;
 historyLoading=loadHistory().finally(()=>historyLoading=null);return historyLoading;
}
$('filterOwner').addEventListener('focus',()=>void ensureStaff().catch(e=>say(e.message,true)));
$('deleteCarts').onclick=()=>deleteHistory(historyRows.filter(x=>historySelected.has(x.id)));
function deleteHistory(selected,archive=false){if(busy||!(archive?user?.admin:user?.can_delete_carts)||!selected.length)return;if(!confirm(`${archive?'Xóa khỏi danh sách và vô hiệu hóa link; giữ lịch sử.':'Xóa vĩnh viễn, link mất hiệu lực và không thể hoàn tác.'} ${selected.length} giỏ đã chọn?\n\n${selected.map(x=>x.tieu_de+' · '+x.diadiem+' · '+x.id.slice(0,8)).join('\n')}`))return;
 if(!archive&&prompt('Thao tác không thể hoàn tác. Nhập XOA để xác nhận xóa vĩnh viễn:')!=='XOA')return;
 if(selected.some(x=>x.id===cartId)&&!confirmLeave())return;
 run(async()=>{const n=await onlineAPI(archive?'cart_archive_v32b':'cart_delete_v2',{items:selected.map(x=>({id:x.id,updated_at:x.updated_at}))});if(selected.some(x=>x.id===cartId)){cartId=null;openedUpdatedAt=null;shareToken=null;readOnly=false;setLinkedCustomer(null);items=[];$('url').value='';$('linkInfo').textContent='Chưa có link';$('title').value='Giỏ tư vấn sản phẩm';$('stockInfo').textContent='';render();info();markClean();}historySelected.clear();page=0;await loadHistory();say(`Đã xóa ${n} giỏ.`);});};
// Hub -> editable cart draft, never call the cart save or messaging endpoint here.
async function themBanNhapHub(c,selected,stillCurrent){
 if(!hubCRMChinhThuc()||!user||busy||!stillCurrent())throw new Error('Phiên đã đổi hoặc giỏ đang bận.');
 if(changed()||pendingCodes.length)throw new Error('Giỏ đang soạn có thay đổi chưa lưu. Hãy lưu hoặc bỏ thay đổi, rồi thử lại.');
 if(!Array.isArray(selected)||!selected.length||selected.length>50)throw new Error('Danh sách mẫu không hợp lệ.');
 if(!confirm('Mở đúng giỏ '+c.gio_id.slice(0,8)+' · '+c.co_so.toUpperCase()+' và đưa '+selected.length+' mẫu vào bản nháp? Chưa lưu, chưa gửi khách.'))throw new Error('Đã hủy.');
 const who=user;setBusy(true);
 try{
  const d=await onlineAPI('cart_detail_v2',{id:c.gio_id});
  if(d?.id!==c.gio_id||d.editable!==true||String(d.diadiem).toLowerCase()!==c.co_so||!Array.isArray(d.items)||!d.updated_at)throw new Error('Không có quyền sửa giỏ hoặc cơ sở đã thay đổi.');
  if(user!==who||!stillCurrent()||changed()||pendingCodes.length)throw new Error('Phòng hoặc bản soạn đã thay đổi. Hãy thử lại.');
  const existing=new Set(d.items.map(p=>String(p.masp).toUpperCase()));
  const selectedMap=new Map();for(const p of selected){
   const code=String(p.masp||'').trim().toUpperCase(),size=String(p.size||'');
   if(!code||code.length>100||! /^(?:0|3[89]|4[0-8])$/.test(size))throw new Error('Mã hoặc size không hợp lệ.');
   if(!existing.has(code)&&!selectedMap.has(code))selectedMap.set(code,size);
  }
  const skipped=selected.length-selectedMap.size;
  if(!selectedMap.size)throw new Error('Các mẫu đã có trong giỏ. Không thêm trùng hoặc đổi size cũ.');
  if(d.items.length+selectedMap.size>50)throw new Error('Giỏ tối đa 50 mẫu. Hãy chọn ít hơn.');
  const data=await onlineAPI('cart_stock_batch_v2',{codes:[...selectedMap.keys()],branch:c.co_so});
  if(!Array.isArray(data))throw new Error('Không xác minh được giá và tồn.');
  const map=new Map(data.map(p=>[String(p.masp).toUpperCase(),p])),missing=[],add=[];
  for(const [code,size] of selectedMap){
   const p=map.get(code),key=c.co_so==='cs1'?'ton_cs1':'ton_cs2',g=Number(p?.giale),net=Number(p?.gia_sau_km);
   if(!p||p.active!==true||p.giale==null||p.gia_sau_km==null||!Number.isFinite(g)||!Number.isFinite(net)||g<=0||net<0||net>g||!(Number(p.ton_sizes?.[size]?.[key])>0)){missing.push(code+' size '+size);continue;}
   add.push({masp:p.masp,tensp:p.tensp,giale:g,gia_sau_km:net,ton_sizes:p.ton_sizes,stockLoaded:true,size,ghichu:''});
  }
  if(missing.length)throw new Error('Tồn/giá đã đổi, chưa thêm mẫu nào: '+missing.join(', ')+' — tìm lại.');
  if(user!==who||!stillCurrent()||changed()||pendingCodes.length)throw new Error('Phòng hoặc bản soạn đã thay đổi. Hãy thử lại.');
  // openCart accepts supplied verified detail and sets the current optimistic version.
  // No awaits between final context guard and applying the cart.
  openLegacy15('products');
  await openCart(d);
  items.push(...add);render();info();
  document.dispatchEvent(new Event('ht-online-v30-close-chat'));
  if(mobileView.matches)showMobileView('products');else $('productsPanel').scrollIntoView({block:'start'});
  say('Đã thêm '+add.length+' mẫu AI vào BẢN NHÁP. '+(skipped?'Bỏ qua '+skipped+' mã đã có. ':'')+'Kiểm tra và bấm Lưu giỏ. Chưa gửi tin nhắn cho khách.');
 }finally{setBusy(false);}
}
async function openCart(x){
 const end=auditBegin('ui.cart.open');let ok=false;try{const d=Array.isArray(x.items)?x:await onlineAPI('cart_detail_v2',{id:x.id});cartId=d.id;mainSpaceId142b=d.khong_gian_chinh?d.id:null;openedUpdatedAt=d.updated_at;readOnly=d.editable===false;shareToken=d.share_token;$('title').value=d.tieu_de;$('channel').value=d.kenh;$('branch').value=d.diadiem||'cs1';items=(d.items||[]).map(p=>({...p,giale:p.gia_bao,ton_sizes:{}}));applyLink(d);setLinkedCustomer(d.makh||null);render();info();markClean();say(readOnly?'Giỏ của nhân viên khác: chỉ xem hoặc nhân bản.':'Đã mở giỏ. Đang tải tồn và thông tin khách.');if($('app').dataset.crmSpace==='1'){showMobileView('share');$('customerPanel').scrollIntoView({block:'start'});}else if(mobileView.matches)showMobileView('products');else $('productsPanel').scrollIntoView({block:'start'});ok=true;auditPaint('ui.cart.paint_after_render');void Promise.all([loadLinkedCustomer(),refreshStock()]);
 }finally{end(ok);}
}
$('reload').onclick=()=>run(async()=>{page=0;await loadHistory();});$('prevPage').onclick=()=>run(async()=>{if(page>0){page--;await loadHistory();}});$('nextPage').onclick=()=>run(async()=>{if(more){page++;await loadHistory();}});
function drawPending(){ $('incomingPanel').hidden=!pendingCodes.length; $('incomingCount').textContent=pendingCodes.length; $('incomingList').textContent=pendingCodes.join(', '); }
async function applyPending(){if(readOnly)throw new Error('Chọn giỏ có quyền sửa.');const {failed}=await addCodes(pendingCodes);pendingCodes=failed;drawPending();if(failed.length){const old=JSON.parse(sessionStorage.getItem(TRANSFER_KEY)||'{}');sessionStorage.setItem(TRANSFER_KEY,JSON.stringify({...old,codes:failed,at:Date.now()}));say('Một số mã chưa thêm được: '+failed.join(', ')+' — có thể thử lại.',true);}else{sessionStorage.removeItem(TRANSFER_KEY);history.replaceState(null,'',location.pathname);say('Đã đưa sản phẩm vào giỏ đang soạn. Hãy kiểm tra và lưu giỏ.');}}
$('applyIncoming').onclick=()=>run(async()=>{await applyPending();if(mobileView.matches)showMobileView('products');});
$('discardIncoming').onclick=()=>{if(confirm('Bỏ danh sách mã chưa đưa vào giỏ?')){pendingCodes=[];sessionStorage.removeItem(TRANSFER_KEY);drawPending();setBusy(false);}};
window.addEventListener('beforeunload',e=>{if(user&&!allowNavigation&&(changed()||pendingCodes.length)){e.preventDefault();e.returnValue='';}});
async function restoreTransfer(){
 const params=new URLSearchParams(location.search);if(!params.has('transfer')&&!params.has('return'))return;
 const draft=JSON.parse(sessionStorage.getItem(DRAFT_KEY)||'null');const transfer=JSON.parse(sessionStorage.getItem(TRANSFER_KEY)||'null');
 const isReturn=params.has('return')||transfer?.fromConsult===true;
 if(isReturn&&draft){if(draft.owner!==user.id)throw new Error('Tài khoản đã thay đổi. Không mở bản soạn của người khác.');if(Date.now()-draft.at>=3600000)throw new Error('Bản soạn đã quá 1 giờ. Hãy kiểm tra giỏ đã lưu trước khi nhập lại.');cartId=draft.cartId;items=draft.items;shareToken=draft.token;openedUpdatedAt=draft.openedUpdatedAt;$('title').value=draft.title;$('channel').value=draft.channel;$('branch').value=draft.branch;$('url').value=draft.url;$('linkInfo').textContent=draft.token?'Đã mở lại bản soạn; kiểm tra hạn link sau khi lưu hoặc mở lại giỏ.':'Chưa có link';setLinkedCustomer(draft.customerCode||null);savedSignature=draft.savedSignature;render();info();void loadLinkedCustomer();for(const p of items)p.stockLoaded=false;}
 if(params.has('transfer')&&transfer&&Date.now()-transfer.at<3600000){if(transfer.manv&&String(user.manv).toUpperCase()!==transfer.manv.toUpperCase())throw new Error('Tài khoản đã thay đổi. Không nhập danh sách từ phiên khác.');if(!Array.isArray(transfer.codes))throw new Error('Danh sách chuyển không hợp lệ.');pendingCodes=transfer.codes;drawPending();if(mobileView.matches)showMobileView('products');else $('productsPanel').scrollIntoView({block:'start'});say('Đang tự thêm sản phẩm từ Tìm nhanh…');await applyPending();}
 sessionStorage.removeItem(DRAFT_KEY);if(!pendingCodes.length)history.replaceState(null,'',location.pathname);
}
// V2.05: customer state is distinct from the public cart and from POS invoice points.
function updateCustomerControls(){
 for(const id of ['customerCode','customerFind','customerNew','smartSpace14b'])$(id).disabled=busy||readOnly;
 $('customerUnlink').disabled=busy||readOnly||!linkedCustomerCode;
 $('customerPos141b').hidden=!user?.admin;$('customerPos141b').disabled=busy||!linkedCustomerCode||$('customerCode').value!==linkedCustomerCode;
 $('customerHistory').disabled=busy||!linkedCustomerCode||$('customerCode').value!==(linkedCustomerCode||'');
 for(const id of ['customerInvited','customerJoined'])$(id).disabled=busy||readOnly||!linkedCustomer||$('customerCode').value!==(linkedCustomerCode||'');
}
function drawCustomer(){
 const pending=$('customerCode').value!==(linkedCustomerCode||'');
 $('customerName').textContent=pending?'—':linkedCustomer?.tenkh||(linkedCustomerCode?'Chưa tải được khách':'Chưa gắn khách');
 $('customerPoints').textContent=!pending&&linkedCustomer?Number(linkedCustomer.diem_hientai||0).toLocaleString('vi-VN'):'—';
 $('customerRank').textContent=!pending&&linkedCustomer?.hang_khach||'—';
 $('customerInvited').checked=!pending&&!!linkedCustomer?.da_gui_loi_moi;
 $('customerJoined').checked=!pending&&!!linkedCustomer?.da_tham_gia_congdong;
 $('customerCare').textContent=linkedCustomer?`Số lần mua: ${Number(linkedCustomer.so_lan_mua||0)} · Tổng chi tiêu: ${fmt(linkedCustomer.tong_chi_tieu)}`:'Chưa có dữ liệu.';
 updateCustomerControls();
}
function setLinkedCustomer(code,data=null){hideCustomerSuggestions();linkedCustomerCode=code||null;linkedCustomer=data;$('customerCode').value=linkedCustomerCode||'';$('customerNote').textContent='';drawCustomer();}
async function loadLinkedCustomer(){const code=linkedCustomerCode,owner=user,id=cartId;if(!code)return;const current=()=>user===owner&&cartId===id&&linkedCustomerCode===code;try{const data=await onlineAPI('customer_lookup_v2',{makh:code});if(!current())return;linkedCustomer=data;drawCustomer();if(!linkedCustomer)$('customerNote').textContent='Không còn khách trong danh mục. Có thể bỏ liên kết.';}catch(e){if(!current())return;$('customerNote').textContent='Không tải được khách: '+e.message;drawCustomer();}}
let khTimer,khSeq=0,khRows=[],khIndex=-1,khAbort=null;
const khCache=new Map();
function cacheKh(k,data){khCache.delete(k);khCache.set(k,{at:Date.now(),data});while(khCache.size>24)khCache.delete(khCache.keys().next().value);}
function getKhCache(k){const c=khCache.get(k);return c&&Date.now()-c.at<30000?c.data:null;}
// Goi y qua API Online da xac thuc; khong dung Warehouse JWT/RLS dung chung.
async function searchCustomerFast(k,seq){
 if(!user||!/^\d{1,10}$/.test(k))return [];
 const ctrl=new AbortController();khAbort=ctrl;
 const current=()=>seq===khSeq&&!ctrl.signal.aborted&&!readOnly&&!busy&&$('customerCode').value===k;
 const data=await onlineAPI('customer_suggest_v2',{keyword:k},ctrl.signal);
 return current()?data:[];
}
function hideCustomerSuggestions(){clearTimeout(khTimer);khAbort?.abort();khAbort=null;khSeq++;khRows=[];khIndex=-1;$('customerSuggestions').hidden=true;$('customerCode').setAttribute('aria-expanded','false');$('customerCode').removeAttribute('aria-activedescendant');}
function positionKh(){
 const box=$('customerSuggestions');if(box.hidden)return;
 const r=$('customerCode').getBoundingClientRect(),v=window.visualViewport;
 const left=v?.offsetLeft||0,top=v?.offsetTop||0,w=v?.width||innerWidth,h=v?.height||innerHeight;
 const width=Math.min(350,w-16),x=Math.max(left+8,Math.min(r.left,left+w-width-8));
 const below=top+h-r.bottom-8,above=r.top-top-8;
 const useAbove=below<100&&above>below;const height=Math.max(48,Math.min(220,useAbove?above:below));
 box.style.width=width+'px';box.style.left=x+'px';box.style.maxHeight=height+'px';
 box.style.top=(useAbove?Math.max(top+8,r.top-Math.min(box.scrollHeight,height)):r.bottom)+'px';
}
window.addEventListener('scroll',positionKh,{passive:true});window.addEventListener('resize',positionKh);window.visualViewport?.addEventListener('resize',positionKh);window.visualViewport?.addEventListener('scroll',positionKh);
function showKhMessage(msg){const box=$('customerSuggestions');box.replaceChildren();const el=document.createElement('div');el.textContent=msg;box.append(el);box.hidden=false;$('customerCode').setAttribute('aria-expanded','true');positionKh();}
function highlightKh(){[...$('customerSuggestions').querySelectorAll('button')].forEach((el,i)=>el.setAttribute('aria-selected',String(i===khIndex)));if(khIndex>=0)$('customerCode').setAttribute('aria-activedescendant','kh-option-'+khIndex);}
async function chooseKh(k){hideCustomerSuggestions();$('customerCode').value=k;await run(async()=>{const c=await onlineAPI('customer_lookup_v2',{makh:k});if(!c)throw new Error('Không tìm thấy khách');setLinkedCustomer(k,c);$('customerCode').blur();});}
function renderKh(data,provisional=false){khRows=Array.isArray(data)?data:[];const box=$('customerSuggestions');box.replaceChildren();if(!khRows.length){showKhMessage(provisional?'Đang tìm khách…':'Không có khách phù hợp. Enter để thêm mới.');return;}khRows.forEach((c,i)=>{const btn=document.createElement('button');btn.type='button';btn.id='kh-option-'+i;btn.setAttribute('role','option');btn.setAttribute('aria-selected',String(i===0));const strong=document.createElement('b');strong.textContent=c.makh;const small=document.createElement('small');small.textContent=`Điểm: ${c.diem_hientai||0} | Hạng: ${c.hang_khach||'THUONG'}`;btn.append(strong,document.createTextNode(' - '+(c.tenkh||'')),small);btn.addEventListener('mousedown',e=>e.preventDefault());btn.onclick=()=>chooseKh(c.makh);box.append(btn);});khIndex=0;highlightKh();box.hidden=false;$('customerCode').setAttribute('aria-expanded','true');positionKh();}
function scheduleKh(){hideCustomerSuggestions();const k=$('customerCode').value,seq=khSeq;if(!user||busy||readOnly||k.length<1||k===linkedCustomerCode)return;const exact=getKhCache(k);if(exact)renderKh(exact);else{let preview=[];for(let n=k.length-1;n>=1;n--){const prev=getKhCache(k.slice(0,n));if(prev){preview=prev.filter(c=>(k.length<3?String(c.makh).startsWith(k):String(c.makh).includes(k)));break;}}renderKh(preview,true);}khTimer=setTimeout(async()=>{try{const data=await searchCustomerFast(k,seq);if(seq!==khSeq||busy||readOnly||$('customerCode').value!==k)return;cacheKh(k,Array.isArray(data)?data:[]);renderKh(data);}catch(e){if(e.name!=='AbortError'&&seq===khSeq&&!busy&&!readOnly)showKhMessage('Không tải được danh sách khách: '+e.message);}},25);}
function openCustomerDialog(code=''){if(readOnly)return;smartNew14b=false;hideCustomerSuggestions();$('customerNewCode').value=code;$('customerNewPhone').value=code;$('customerNewName').value='';$('customerNewAge').value='';$('customerError').textContent='';$('customerDialog').showModal();$('customerNewCode').focus();$('customerNewCode').select();}
$('customerNewCode').addEventListener('input',()=>{const el=$('customerNewCode');el.value=el.value.replace(/[^0-9]/g,'').slice(0,10);$('customerNewPhone').value=el.value;});
$('customerCode').addEventListener('input',()=>{$('customerCode').value=$('customerCode').value.replace(/[^0-9]/g,'').slice(0,10);$('customerNote').textContent=$('customerCode').value!==(linkedCustomerCode||'')?'Chọn khách hoặc Enter để xác nhận.':'';drawCustomer();scheduleKh();});
$('customerCode').addEventListener('focus',()=>{$('customerCode').select();scheduleKh();});
$('customerCode').addEventListener('keydown',e=>{if(e.key==='Escape'){hideCustomerSuggestions();return;}if(['ArrowDown','ArrowUp'].includes(e.key)&&khRows.length){e.preventDefault();khIndex=khIndex<0?(e.key==='ArrowDown'?0:khRows.length-1):(khIndex+(e.key==='ArrowDown'?1:khRows.length-1))%khRows.length;highlightKh();return;}if(e.key==='Enter'){e.preventDefault();if(khIndex>=0&&khRows[khIndex]&&$('customerCode').value.length<10)chooseKh(khRows[khIndex].makh);else $('customerFind').click();}});
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.khlookup')&&!e.target.closest('#customerSuggestions'))hideCustomerSuggestions();});
$('customerFind').onclick=()=>{hideCustomerSuggestions();const k=$('customerCode').value.trim();if(!k)return;if(k.length<10){openCustomerDialog(k);return;}run(async()=>{const c=await onlineAPI('customer_lookup_v2',{makh:k});if(c){setLinkedCustomer(k,c);$('customerCode').blur();}else openCustomerDialog(k);});};
$('smartInviteClose14b').onclick=()=>{$('smartInvite14b').close();$('smartInviteUrl14b').value='';};
$('smartInvite14b').addEventListener('close',()=>{$('smartInviteUrl14b').value='';const c=$('smartInviteQR141b');c.getContext('2d')?.clearRect(0,0,c.width,c.height);});
$('smartInviteCopy14b').onclick=async()=>{$('smartInviteNote14b').textContent=await copy15c(loiMoi15c($('smartInviteUrl14b').value),$('smartInviteText15c'))?'Đã sao chép lời mời.':'Hãy sao chép lời mời đã chọn.';};
let smartNew14b=false;
$('smartSpace14b').onclick=()=>run(async()=>{
 const k=$('customerCode').value.trim();
 if(!/^0[0-9]{9}$/.test(k))throw Error('Nhập số điện thoại 10 chữ số của khách.');
 if(k!==linkedCustomerCode||!linkedCustomer){const c=await onlineAPI('customer_lookup_v2',{makh:k});if(!c){openCustomerDialog(k);smartNew14b=true;say('Lưu khách mới để mở không gian và nhận link thẻ.');return;}setLinkedCustomer(k,c);}
 if(!confirm('Tạo hoặc mở không gian cho '+linkedCustomer.tenkh+' · '+k+'? Chỉ gửi link cho đúng khách.'))return;
 if(changed()&&items.length)throw Error('Có mẫu hoặc thay đổi chưa lưu. Hãy lưu giỏ trước hoặc mở giỏ mới để tránh mất bản soạn.');
 const args={makh:k,cs:$('branch').value,kenh:$('channel').value,gio:cartId};
 let d=await onlineAPI('khong_gian_v14b',args);
 if(d.status==='revoked'){if(!confirm('Link đã thu hồi hoặc hết hạn. Mở lại không gian với link mới?'))return;d=await onlineAPI('khong_gian_v14b',{...args,mo_lai:true});}
 if(d.status!=='ok')throw Error('Chưa tạo được không gian.');
 if(d.owned!==false||user.admin)await openCart({id:d.id});
 const url=new URL(linkKhach15c(d));
 $('smartInviteUrl14b').value=url.href;
 $('smartInviteZalo15c').onclick=()=>zalo15c(k,url.href,$('smartInviteText15c'),$('smartInviteNote14b'));
 $('smartInviteText15c').value=loiMoi15c(url.href);
 $('smartInviteTransfer15c').hidden=!(user.admin&&d.bound);
 $('smartInviteTransfer15c').onclick=async()=>{if(!confirm('Đã kiểm tra đúng khách? Quyền trên máy cũ sẽ bị thu hồi khi khách nhận lời mời mới.'))return;try{const z=await onlineAPI('khong_gian_v14b',{...args,chuyen_thiet_bi:true});if(z.status!=='ok')throw Error('Chưa cấp được lời mời.');const l=linkKhach15c(z);$('smartInviteUrl14b').value=l;$('smartInviteText15c').value=loiMoi15c(l);$('smartInviteZalo15c').onclick=()=>zalo15c(k,l,$('smartInviteText15c'),$('smartInviteNote14b'));new window.QRious({element:$('smartInviteQR141b'),value:l,size:360,level:'M',padding:30});$('smartInviteTransfer15c').hidden=true;$('smartInviteNote14b').textContent='Đã cấp lời mời chuyển máy, gửi đúng khách.';}catch(e){$('smartInviteNote14b').textContent=e.message;}};
$('smartMainUrl142b').value=url.origin+url.pathname+url.search;try{new window.QRious({element:$('smartInviteQR141b'),value:url.href,size:360,level:'M',padding:30});}catch{};$('smartInviteNote14b').textContent='';$('smartInvite14b').showModal();
 $('smartInviteNote14b').textContent=d.moi?'Gửi lời mời riêng cho đúng khách.':'Khách đã có thiết bị; gửi lại link chính.';
});
$('customerNew').onclick=()=>{if(!busy)openCustomerDialog($('customerCode').value);};
$('customerCancel').onclick=()=>{$('customerDialog').close();$('customerCode').value=linkedCustomerCode||'';$('customerNote').textContent='';drawCustomer();};
$('customerDialog').addEventListener('cancel',e=>{if(busy){e.preventDefault();return;}$('customerCode').value=linkedCustomerCode||'';$('customerNote').textContent='';drawCustomer();});
$('customerForm').onsubmit=async e=>{e.preventDefault();if(busy||readOnly)return;setBusy(true);$('customerSubmit').disabled=true;$('customerCancel').disabled=true;try{const r=await onlineAPI('customer_create_v2',{makh:$('customerNewCode').value,tenkh:$('customerNewName').value,tuoi:$('customerNewAge').value,branch:$('branch').value});setLinkedCustomer(r.customer.makh,r.customer);$('customerDialog').close();say(r.existing?'Khách đã tồn tại, sử dụng hồ sơ cũ.':'Đã tạo khách mới trong danh mục chung.');if(smartNew14b){smartNew14b=false;setTimeout(()=>$('smartSpace14b').click(),0);}}catch(e){$('customerError').textContent=e.message;}finally{$('customerSubmit').disabled=false;$('customerCancel').disabled=false;setBusy(false);}};
$('customerUnlink').onclick=()=>{if(!busy&&!readOnly&&confirm('Bỏ liên kết khách khỏi giỏ này? Hồ sơ khách vẫn giữ nguyên.'))setLinkedCustomer(null);};
for(const [id,field] of [['customerInvited','da_gui_loi_moi'],['customerJoined','da_tham_gia_congdong']])$(id).onchange=()=>{const checked=$(id).checked;run(async()=>{try{linkedCustomer=await onlineAPI('customer_zalo_v2',{makh:linkedCustomerCode,field,checked});say('Đã lưu trạng thái Zalo của khách.');}finally{drawCustomer();}});};
$('customerHistory').onclick=()=>run(async()=>{$('filterCustomer').value=linkedCustomerCode;for(const id of ['filterText','filterProduct','filterFrom','filterTo','filterChannel','filterBranch','filterLink'])$(id).value='';$('filterOwner').value=user.admin?'all':'';page=0;await loadHistory();if(mobileView.matches)showMobileView('history');else $('historyTitle').scrollIntoView({behavior:'smooth'});});
$('customerPos141b').onclick=async()=>{if(!user?.admin||!linkedCustomerCode)return;try{const {moHoSo}=await import('./online_ho_so_pos_v141b.js?v=141b1');if(user?.admin)moHoSo(onlineAPI,linkedCustomerCode);}catch(e){say(e.message,true);}};
// Thoat chi phien Online V2, khong logout trang ban le / CRM.
window.addEventListener('ht-online-v2-het-phien',()=>{allowNavigation=true;user=null;pendingChat15=null;chat15=null;khCache.clear();hideCustomerSuggestions();});
$('logout-online').onclick=async()=>{
  if(user&&!confirmLeave())return;
  const b=$('logout-online');b.disabled=true;
  try{await thoatOnlineV2();allowNavigation=true;user=null;sessionStorage.removeItem(DRAFT_KEY);sessionStorage.removeItem(TRANSFER_KEY);location.replace(location.pathname);}
  catch(e){b.disabled=false;alert('Chưa đăng xuất được trên máy chủ. Vui lòng thử lại: '+e.message);}
};
// CRM shell: legacy actions remain mounted and are entered explicitly.
function mode15(mode){
 const a=$('app');a.dataset.crmMode=mode;
 $('crm15Root').hidden=mode==='legacy';$('crm15Return').hidden=mode!=='legacy';
 if(mode!=='legacy')delete a.dataset.crmSpace;
}
function returnCRM15(){mode15('crm');showMobileView('new',false);}
function openLegacy15(view='new',space=false){
 mode15('legacy');if(space)$('app').dataset.crmSpace='1';else delete $('app').dataset.crmSpace;
 showMobileView(view,false);
 const id={new:'topCart',products:'productsPanel',share:'sharePanel',history:'historyPanel'}[view];
 if(id)requestAnimationFrame(()=>$(id).scrollIntoView({block:'start'}));
}
function crmSpace15(makh){
 if(!user||busy)return;
 if(pendingCodes.length){openLegacy15('products');say('Có danh sách mã đang chờ. Xử lý trước khi mở khách khác.',true);return;}
 if(!resetCart())return;
 openLegacy15('share',true);
 if(makh&&/^0[0-9]{9}$/.test(makh)){$('customerCode').value=makh;drawCustomer();$('smartSpace14b').click();}
 else {$('customerCode').focus();$('customerCode').select();}
}
function crmChat15(id=null,filter='all'){
 if(!user)return;mode15('chat');crm15?.markChat();showMobileView('chat',false);
 if(!chat15){pendingChat15={id,filter};return;}
 if(id)void chat15.openRoom(id);else chat15.openList(filter);
}
$('crm15ReturnBtn').onclick=()=>crm15?.resume();
for(const b of document.querySelectorAll('#onlineAccountTools [data-legacy]'))b.onclick=()=>{$('mobileAccountToggle').setAttribute('aria-expanded','false');openLegacy15(b.dataset.legacy);};
$('crm19PublicConfig').onclick=()=>{if(user?.admin){$('mobileAccountToggle').setAttribute('aria-expanded','false');crm15?.show('publicConfig');}};

async function start(verified){
  const endReady=auditBegin('ui.login.to_app_ready');user=verified;
  $('online-account').textContent=user.manv+' · '+(user.name||'')+' · '+user.cs.toUpperCase()+' · '+(user.admin?'Admin Online':'Nhân viên Online')+(user.trusted?' · Thiết bị tin cậy':'');
  const roleNote=$('online-role-note');roleNote.hidden=!(user.admin_dmnv&&!user.admin)&&user.kind!=='nv_admin'&&!(user.trusted&&user.admin);
  roleNote.textContent=roleNote.hidden?'':user.trusted&&user.admin?'Đã khôi phục phiên thiết bị; xóa vĩnh viễn cần đăng xuất và đăng nhập email Admin.':user.kind==='nv_admin'?'Đã xác minh Admin Auth; sử dụng đúng chủ sở hữu giỏ lịch sử. Xóa vĩnh viễn chỉ qua đăng nhập email Admin.':'Tài khoản có cờ Admin trong danh mục nhân viên nhưng chưa có quyền Admin Online riêng.';
  $('online-account-bar').hidden=false;$('crm19PublicConfig').hidden=!user.admin;
  $('onlinePointSettings141b').hidden=!user.admin;$('onlineDayAI').hidden=!user.admin; $('onlineDayAI').onclick=async()=>{try{const {dayAI}=await import('./online_day_ai.js?v=19');if(user?.admin)await dayAI({api:onlineAPI});}catch(e){say(e.message,true);}};
  $('onlineSmartSettings').hidden=!user.admin;$('onlineSmartSettings').onclick=async()=>{try{if(!user?.admin)return;const {moCaiDatSmartShop}=await import('./online_smartshop_cai_dat_v12.js?v=16');if(user?.admin)await moCaiDatSmartShop({api:onlineAPI});}catch(e){say(e.message,true);}};
  $('onlineMemberCard').hidden=false;$('onlineMemberCard').onclick=async()=>{try{const {moQuanLyTheKhach}=await import('./online_the_khach_nhan_vien_v13.js?v=14a');if(user)moQuanLyTheKhach({api:onlineAPI,admin:user.admin});}catch(e){say(e.message,true);}};
  $('onlineSettings').hidden=!user.admin; $('onlineSettings').onclick=async()=>{try{const {moCaiDatOnline}=await import('./online_cai_dat.js?v=hub16');if(user?.admin)await moCaiDatOnline({api:onlineAPI});}catch(e){say(e.message,true);}};
  $('branch').value=user.cs;
  $('loading').hidden=true;$('app').hidden=false;markClean();info();drawPending();drawCustomer();endReady();auditPaint('ui.login.paint_after_ready');
  const params=new URLSearchParams(location.search),target=params.get('gio');
  crm15=mountCRM({api:onlineAPI,user,openLegacy:openLegacy15,openSpace:crmSpace15,openRoom:id=>crmChat15(id),openMessages:filter=>crmChat15(null,filter),returnCRM:returnCRM15,
   openCart:id=>{if(!busy&&confirmLeave()){openLegacy15('products');void run(()=>openCart({id}));}},
   openPOS:async makh=>{if(!user?.admin)return;try{const {moHoSo}=await import('./online_ho_so_pos_v141b.js?v=141b1');if(user?.admin)moHoSo(onlineAPI,makh);}catch(e){say(e.message,true);}}
  });
  crm15.show('home');
  if(params.has('transfer')||params.has('return')||target)openLegacy15('products');
  if(params.has('room')){mode15('chat');crm15?.markChat();showMobileView('chat',false);}
  if(user.admin){$('historyAdmin').hidden=!user.can_delete_carts;$('filterOwner').add(new Option('Tất cả nhân viên','all'));$('filterOwner').value='all';$('filterBranch').value='';}
  // Khong cho tai CDN, lich su, danh sach NV chan man hinh chinh.
  const endModule=auditBegin('ui.chat.module_import');import('./online_tuong_tac_nhan_vien_v211.js?v=19a4').then(({khoiTaoTuongTacNhanVien})=>{
    endModule();if(!user)return;const chat=khoiTaoTuongTacNhanVien({api:onlineAPI,user,sb:null,getCartId:()=>cartId,openStockQuick,themBanNhapHub,onCRMRows:r=>crm15?.refreshRows(r),onCRMProfile:makh=>crm15?.showProfile(makh),onCRMOrders:(makh,room)=>crm15?.showOrders(makh,room),onCRMCart:id=>{if(!busy&&confirmLeave()){openLegacy15('products');void run(()=>openCart({id}));}}});chat15=chat;if(pendingChat15){const p=pendingChat15;pendingChat15=null;if($('app').dataset.crmMode==='chat')crmChat15(p.id,p.filter);}
    void moRealtimeOnline().then(client=>{if(user&&client)chat?.setRealtimeClient(client);});
  }).catch(e=>{endModule(false);console.error('Online interaction',e);$('phongTuVanPanel').append(document.createTextNode('Không tải được module tư vấn. Kiểm tra các tệp cập nhật.'));if($('app').dataset.crmMode==='chat'){crm15?.resume();say('Không tải được module tư vấn. Kiểm tra các tệp cập nhật.',true);}});
  if(params.has('transfer')||params.has('return'))await run(async()=>{await restoreTransfer();if(mobileView.matches&&(items.length||pendingCodes.length)&&!params.has('room'))showMobileView('products');if(items.some(p=>!p.stockLoaded))void refreshStock(true);});
  if(target)await run(()=>openCart({id:target}));
  if(!mobileView.matches&&!params.has('room')&&$('app').dataset.crmMode==='legacy')void ensureHistory().catch(e=>say(e.message,true));

}
khoiTaoDangNhapOnlineV2(start);
if($('online-login-panel').hidden===false)$('online-login-submit').disabled=false;
if($('online-login-status').textContent==='Đang tải bộ đăng nhập…')$('online-login-status').textContent='';
